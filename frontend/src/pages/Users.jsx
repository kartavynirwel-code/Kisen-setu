import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { useToast } from '../toast.jsx';

const USERNAME = /^[A-Za-z0-9._-]{3,50}$/;
const ROLE_LABEL = { BANK_ADMIN: 'Bank admin', CSC_OPERATOR: 'CSC operator' };

export function Users() {
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('CSC_OPERATOR');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.users().then(setUsers).catch((e) => setLoadError(e.message));
  }, []);
  useEffect(load, [load]);

  async function onSubmit(event) {
    event.preventDefault();
    if (!USERNAME.test(username)) { setError('Username must be 3-50 letters, digits, ".", "_" or "-".'); return; }
    if (password.length < 12) { setError('Password must be at least 12 characters.'); return; }
    setError('');
    setBusy(true);
    try {
      const created = await api.createUser({ username, password, role });
      toast(`User "${created.username}" created.`);
      setUsername('');
      setPassword('');
      setRole('CSC_OPERATOR');
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <h2>Users</h2>
        <p>Only bank admins can create accounts. Give CSC operators the operator role: they can upload files and view claims, but not change claim status or manage users.</p>
      </div>

      <form className="card" onSubmit={onSubmit}>
        <div className="card-head"><h3>Add a user</h3></div>
        <div className="user-form">
          <label className="field">
            <span>Username</span>
            <input className="input" autoComplete="off" maxLength={50} value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>
          <div className="field">
            <label className="field-label" htmlFor="new-password">Password</label>
            <div className="input-wrap">
              <input id="new-password" className="input" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
                     maxLength={72} aria-describedby="password-hint" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="icon-button" onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}>
                <Icon name={showPassword ? 'eyeOff' : 'eye'} />
              </button>
            </div>
            <span id="password-hint" className="hint">At least 12 characters.</span>
          </div>
          <label className="field">
            <span>Role</span>
            <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="CSC_OPERATOR">CSC operator</option>
              <option value="BANK_ADMIN">Bank admin</option>
            </select>
          </label>
          {error && <div className="alert alert-error full" role="alert"><Icon name="alert" />{error}</div>}
          <div className="full">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? <Spinner /> : <Icon name="plus" size={18} />}Create user
            </button>
          </div>
        </div>
      </form>

      <section className="card">
        <div className="card-head"><h3>People with access</h3></div>
        {loadError && <div className="alert alert-error" role="alert"><Icon name="alert" />{loadError}</div>}
        {!users && !loadError && <div className="loading"><Spinner />Loading users...</div>}
        {users && (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>ID</th><th>Username</th><th>Role</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="mono">#{u.id}</td>
                    <td>{u.username}</td>
                    <td>{ROLE_LABEL[u.role] || u.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
