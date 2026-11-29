import React from 'react';

export const AboutPage: React.FC = () => {
  return (
    <article className="mx-auto max-w-5xl px-4 py-12 text-brand-text">
      <img src="/images/hero-campus.jpg" alt="" className="mb-6 aspect-video w-full rounded-card object-cover" />
      <h1 className="text-4xl font-bold text-brand-primary">About UniGerman</h1>
      <p className="mt-4">A campus pathway from Egypt to German universities.</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-4">
        {['5+ years', '1000+ students', '10+ partners', '4 sectors'].map((item) => (
          <li key={item} className="rounded-card bg-brand-purple-soft p-4">{item}</li>
        ))}
      </ul>
      <h2 className="mt-8 text-2xl">Values</h2>
      <ul className="mt-2 list-disc ps-5">
        <li>Academic precision</li>
        <li>Transparency and integrity</li>
        <li>Pedagogical excellence</li>
        <li>Bilateral academic bridges</li>
      </ul>
    </article>
  );
};
