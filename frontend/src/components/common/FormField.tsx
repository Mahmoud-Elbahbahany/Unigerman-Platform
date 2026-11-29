import React from 'react';

export const FormField: React.FC<{ label: string; error?: string; children: React.ReactNode }> = ({ label, error, children }) => (
  <label className="block space-y-1 text-sm">
    <span className="font-medium">{label}</span>
    {children}
    {error ? <span className="text-brand-danger">{error}</span> : null}
  </label>
);
