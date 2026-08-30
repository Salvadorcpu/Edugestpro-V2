import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { getToken, setToken, clearToken } from '../api/client';
import { login as loginRequest, fetchMe } from '../api/auth';
import { fetchMyBranding } from '../api/schools';
import { applyBranding, resetBranding } from '../utils/applyBranding';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [school, setSchool] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (school) applyBranding(school);
  }, [school]);

  useEffect(() => {
    async function loadUser() {
      const token = getToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const data = await fetchMe();
        setUser(data.user);
        fetchMyBranding()
          .then(setSchool)
          .catch(() => {});
      } catch {
        clearToken();
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await loginRequest({ email, password });
    setToken(data.token);
    setUser(data.user);
    fetchMyBranding()
      .then(setSchool)
      .catch(() => {});
    return data.user;
  }, []);

  const refreshSchool = useCallback(() => {
    return fetchMyBranding()
      .then(setSchool)
      .catch(() => {});
  }, []);

  const refreshUser = useCallback(() => {
    return fetchMe()
      .then((data) => setUser(data.user))
      .catch(() => {});
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    setSchool(null);
    resetBranding();
  }, []);

  return (
    <AuthContext.Provider value={{ user, school, loading, login, logout, refreshSchool, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
