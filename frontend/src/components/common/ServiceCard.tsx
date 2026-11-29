import React from 'react';

export const ServiceCard: React.FC<{ title: string; body: string; image: string }> = ({ title, body, image }) => (
  <article className="overflow-hidden rounded-card bg-white shadow-card">
    <img src={image} alt="" className="aspect-video w-full object-cover" />
    <div className="p-4">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-brand-muted">{body}</p>
    </div>
  </article>
);
