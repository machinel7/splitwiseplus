'use client';

import { useRouter } from 'next/navigation';
import { useAuthStore } from '../store/auth.store';
import api from '../lib/api';

export function useAuth() {
  const router = useRouter();
  const { user, isAuthenticated, setAuth, clearAuth } = useAuthStore();

  const login = async (email: string, password: string) => {
    const { data } = await api.post('/auth/login', { email, password });
    setAuth(data.user, data.accessToken, data.refreshToken);
    router.push('/dashboard');
    return data;
  };

  const register = async (name: string, email: string, password: string) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    setAuth(data.user, data.accessToken, data.refreshToken);
    router.push('/dashboard');
    return data;
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    try {
      await api.post('/auth/logout', { refreshToken });
    } catch {}
    clearAuth();
    router.push('/login');
  };

  return { user, isAuthenticated, login, register, logout };
}
