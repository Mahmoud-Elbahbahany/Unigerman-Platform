import React from 'react';

export const Badge: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-flex min-h-[24px] items-center rounded-full bg-brand-purple-soft px-2 text-xs font-medium text-brand-primary">
    {children}
  </span>
);
