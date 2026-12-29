import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './auth.jsx';
import { Icon } from './components/Icons.jsx';
import { Logo } from './components/Logo.jsx';
import { Claims } from './pages/Claims.jsx';
import { Insights } from './pages/Insights.jsx';
import { Login } from './pages/Login.jsx';
import { Upload } from './pages/Upload.jsx';
import { Users } from './pages/Users.jsx';
import { ToastProvider } from './toast.jsx';

const KNOWN = ['upload', 'claims', 'insights', 'users'];

/** "#/claims" -> "claims". Hash routing keeps refresh and the back button working without server-side routes. */
function useHashRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

function Shell() {
  const { auth, isAdmin, logout } = useAuth();
  const requested = useHashRoute();
  const current = KNOWN.includes(requested) && (requested !== 'users' || isAdmin) ? requested : 'claims';

  const items = [
    { id: 'upload', label: 'Sample batch', icon: 'upload' },
    { id: 'claims', label: 'Claims', icon: 'list' },
    { id: 'insights', label: 'Insights', icon: 'chart' },
    ...(isAdmin ? [{ id: 'users', label: 'Users', icon: 'users' }] : []),
  ];

  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo size={38} inverse tagline />
        <nav className="nav" aria-label="Main">
          {items.map((item) => (
            <a key={item.id} className="nav-link" href={`#/${item.id}`} aria-current={current === item.id ? 'page' : undefined}>
              <Icon name={item.icon} />{item.label}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="user-chip">
            <span className="avatar" aria-hidden="true">{auth.user.charAt(0)}</span>
            <div className="user-meta">
              <strong>{auth.user}</strong>
              <span>{isAdmin ? 'Bank admin' : 'CSC operator'}</span>
            </div>
          </div>
          <button type="button" className="nav-link" onClick={() => logout()}>
            <Icon name="logout" />Log out
          </button>
        </div>
      </aside>
      <main className="content">
        <p className="muted">Demo · Fictional data · Refresh to reset changes · Messaging disabled</p>
        {current === 'upload' && <Upload />}
        {current === 'claims' && <Claims />}
        {current === 'insights' && <Insights />}
        {current === 'users' && isAdmin && <Users />}
      </main>
    </div>
  );
}

function Gate() {
  const { auth } = useAuth();
  return auth ? <Shell /> : <Login />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </ToastProvider>
  );
}
