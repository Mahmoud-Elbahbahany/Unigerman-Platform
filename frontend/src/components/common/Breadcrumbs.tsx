import React from 'react';
import { Link } from 'react-router-dom';

export const Breadcrumbs: React.FC<{ items: { href?: string; label: string }[] }> = ({ items }) => (
  <nav aria-label="Breadcrumb" className="text-sm text-brand-muted">
    <ol className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item.label}>
          {item.href ? <Link to={item.href} className="underline">{item.label}</Link> : <span>{item.label}</span>}
        </li>
      ))}
    </ol>
  </nav>
);
