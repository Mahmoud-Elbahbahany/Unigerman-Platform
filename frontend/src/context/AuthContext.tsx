/**
 * React Authentication Context adhering strictly to Constitution Principle III:
 * - Session-based authentication via HttpOnly/Secure/SameSite cookies
 * - Zero JWTs, passwords, or tokens stored in localStorage or sessionStorage
 * - Automatic CSRF cookie initialization and synchronization
 * - TanStack Query cached user state
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../services/authApi';
import { clearCsrfToken } from '../api/client';
import { LoginFormValues, RegisterFormValues, User } from '../types/auth';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (values: LoginFormValues) => Promise<User>;
  register: (values: RegisterFormValues) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;

  // Modal controls for unified UX
  isLoginOpen: boolean;
  isRegisterOpen: boolean;
  isForgotPasswordOpen: boolean;
  openLogin: () => void;
  closeLogin: () => void;
  openRegister: () => void;
  closeRegister: () => void;
  openForgotPassword: () => void;
  closeForgotPassword: () => void;
  switchToRegister: () => void;
  switchToLogin: () => void;
  switchToForgotPassword: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);

  // Initialize CSRF cookie on application mount
  useEffect(() => {
    authApi.getCsrfCookie().catch(() => {
      // Non-blocking fallback; client will retry on request
    });
  }, []);

  // Fetch current session user
  const { data: user, isLoading, refetch } = useQuery<User | null>({
    queryKey: ['currentUser'],
    queryFn: async () => {
      try {
        return await authApi.getCurrentUser();
      } catch (err: any) {
        if (err.status === 401 || err.status === 403) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000,
  });

  const loginMutation = useMutation({
    mutationFn: async (values: LoginFormValues) => {
      const loggedInUser = await authApi.login(values);
      return loggedInUser;
    },
    onSuccess: (data) => {
      clearCsrfToken();
      queryClient.setQueryData(['currentUser'], data);
      setIsLoginOpen(false);
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (values: RegisterFormValues) => {
      const registeredUser = await authApi.register(values);
      return registeredUser;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['currentUser'], data);
      setIsRegisterOpen(false);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await authApi.logout();
    },
    onSuccess: () => {
      clearCsrfToken();
      queryClient.setQueryData(['currentUser'], null);
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });

  const openLogin = () => {
    setIsRegisterOpen(false);
    setIsForgotPasswordOpen(false);
    setIsLoginOpen(true);
  };

  const closeLogin = () => setIsLoginOpen(false);

  const openRegister = () => {
    setIsLoginOpen(false);
    setIsForgotPasswordOpen(false);
    setIsRegisterOpen(true);
  };

  const closeRegister = () => setIsRegisterOpen(false);

  const openForgotPassword = () => {
    setIsLoginOpen(false);
    setIsRegisterOpen(false);
    setIsForgotPasswordOpen(true);
  };

  const closeForgotPassword = () => setIsForgotPasswordOpen(false);

  const switchToRegister = () => {
    setIsLoginOpen(false);
    setIsForgotPasswordOpen(false);
    setIsRegisterOpen(true);
  };

  const switchToLogin = () => {
    setIsRegisterOpen(false);
    setIsForgotPasswordOpen(false);
    setIsLoginOpen(true);
  };

  const switchToForgotPassword = () => {
    setIsLoginOpen(false);
    setIsRegisterOpen(false);
    setIsForgotPasswordOpen(true);
  };

  const refreshUser = async () => {
    await refetch();
  };

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        isAuthenticated: !!user,
        login: loginMutation.mutateAsync,
        register: registerMutation.mutateAsync,
        logout: logoutMutation.mutateAsync,
        refreshUser,
        isLoginOpen,
        isRegisterOpen,
        isForgotPasswordOpen,
        openLogin,
        closeLogin,
        openRegister,
        closeRegister,
        openForgotPassword,
        closeForgotPassword,
        switchToRegister,
        switchToLogin,
        switchToForgotPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    return {
      user: null,
      isLoading: false,
      isAuthenticated: false,
      login: async () => { throw new Error('Auth not initialized'); },
      register: async () => { throw new Error('Auth not initialized'); },
      logout: async () => {},
      refreshUser: async () => {},
      isLoginOpen: false,
      isRegisterOpen: false,
      isForgotPasswordOpen: false,
      openLogin: () => {},
      closeLogin: () => {},
      openRegister: () => {},
      closeRegister: () => {},
      openForgotPassword: () => {},
      closeForgotPassword: () => {},
      switchToRegister: () => {},
      switchToLogin: () => {},
      switchToForgotPassword: () => {},
    };
  }
  return context;
};
