import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, onUnauthorized, session } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => (session.token ? { user: session.user, role: session.role } : null));
  const [notice, setNotice] = useState('');

  const logout = useCallback((message) => {
    session.clear();
    setAuth(null);
    setNotice(typeof message === 'string' ? message : '');
  }, []);

  useEffect(() => {
    onUnauthorized(() => logout('Your session has ended. Please log in again.'));
    return () => onUnauthorized(null);
  }, [logout]);

  const login = useCallback(async (username, password) => {
    const result = await api.login(username.trim(), password);
    session.save(result);
    setAuth({ user: result.username, role: result.role });
    setNotice('');
  }, []);

  const value = useMemo(
    () => ({ auth, notice, login, logout, isAdmin: auth?.role === 'BANK_ADMIN' }),
    [auth, notice, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
