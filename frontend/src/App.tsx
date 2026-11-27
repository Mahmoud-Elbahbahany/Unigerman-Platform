import React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './api/queryKeys';
import { AppRoutes } from './routes';
import { ToastContainer } from './components/cart/ToastContainer';
import { AuthProvider } from './context/AuthContext';

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppRoutes />
        <ToastContainer />
      </AuthProvider>
    </QueryClientProvider>
  );
};
