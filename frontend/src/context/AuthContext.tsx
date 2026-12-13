import React, { createContext, useContext, useState, useEffect } from 'react';
import { AdminName, User } from '../types';
import { ACTIVE_ADMIN_KEY, api, TOKEN_KEY } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAdmin: boolean;
  activeAdmin: AdminName;
  setActiveAdmin: (name: AdminName) => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeAdminName(name?: string | null): AdminName {
  return name === 'Akash' ? 'Akash' : 'Honey';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem(TOKEN_KEY));
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeAdmin, setActiveAdminState] = useState<AdminName>(() =>
    normalizeAdminName(localStorage.getItem(ACTIVE_ADMIN_KEY))
  );

  const setActiveAdmin = (name: AdminName) => {
    localStorage.setItem(ACTIVE_ADMIN_KEY, name);
    setActiveAdminState(name);
  };

  const fetchProfile = async () => {
    try {
      const res = await api.getMe();
      if (res.success) {
        setUser(res.user);
        if (!localStorage.getItem(ACTIVE_ADMIN_KEY)) {
          const detected = normalizeAdminName(res.user.name);
          localStorage.setItem(ACTIVE_ADMIN_KEY, detected);
          setActiveAdminState(detected);
        }
      }
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchProfile();
    } else {
      setIsLoading(false);
    }
  }, [token]);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await api.login({ email, password });
      if (res.success && res.token) {
        localStorage.setItem(TOKEN_KEY, res.token);
        setToken(res.token);
        setUser(res.user);
        const detected = normalizeAdminName(res.user?.name);
        localStorage.setItem(ACTIVE_ADMIN_KEY, detected);
        setActiveAdminState(detected);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ACTIVE_ADMIN_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAdmin: user?.role === 'ADMIN',
        activeAdmin,
        setActiveAdmin,
        login,
        logout,
        refreshUser: fetchProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
