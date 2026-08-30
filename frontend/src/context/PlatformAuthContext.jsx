import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { getPlatformToken, setPlatformToken, clearPlatformToken } from '../api/client';
import { login as loginRequest, fetchMe } from '../api/auth';

const PlatformAuthContext = createContext(null);

export function PlatformAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUser() {
      const token = getPlatformToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const data = await fetchMe('platform');
        setUser(data.user);
      } catch {
        clearPlatformToken();
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await loginRequest({ email, password });
    setPlatformToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearPlatformToken();
    setUser(null);
  }, []);

  return (
    <PlatformAuthContext.Provider value={{ user, loading, login, logout }}>{children}</PlatformAuthContext.Provider>
  );
}

export function usePlatformAuth() {
  const ctx = useContext(PlatformAuthContext);
  if (!ctx) throw new Error('usePlatformAuth must be used within PlatformAuthProvider');
  return ctx;
}
