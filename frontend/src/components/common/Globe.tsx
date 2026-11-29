import React from 'react';

export const Globe: React.FC = () => {
  return (
    <svg viewBox="0 0 200 120" role="img" aria-label="Cairo to Germany" className="w-full max-w-xs motion-reduce:animate-none">
      <circle cx="100" cy="60" r="48" fill="#F3EFF8" stroke="#24133F" strokeWidth="2" />
      <path d="M40 70 C 80 20, 120 100, 170 40" fill="none" stroke="#E84A5B" strokeWidth="2" />
      <circle cx="58" cy="62" r="4" fill="#24133F" />
      <circle cx="150" cy="46" r="4" fill="#F28A32" />
      <text x="48" y="80" fontSize="8" fill="#292536">Cairo</text>
      <text x="132" y="40" fontSize="8" fill="#292536">Germany</text>
    </svg>
  );
};
