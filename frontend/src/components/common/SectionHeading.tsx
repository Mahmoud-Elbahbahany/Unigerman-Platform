import React from 'react';

export const SectionHeading: React.FC<{ title: string; eyebrow?: string }> = ({ title, eyebrow }) => (
  <header className="mb-6">
    {eyebrow ? <p className="text-sm text-brand-muted">{eyebrow}</p> : null}
    <h2 className="text-2xl font-bold text-brand-primary">{title}</h2>
  </header>
);
