export interface CorporateSector {
  id: 'cars' | 'agriculture' | 'events';
  fragment: '#cars' | '#agriculture' | '#events';
  heading: { en: string; ar: string };
  summary: { en: string; ar: string };
}

export const CORPORATE_SECTORS: CorporateSector[] = [
  {
    id: 'cars',
    fragment: '#cars',
    heading: { en: 'Car Trading and Rental', ar: 'تجارة وتأجير السيارات' },
    summary: {
      en: 'Commercial fleet leasing and luxury rentals.',
      ar: 'تأجير الأساطيل التجارية والسيارات الفاخرة.',
    },
  },
  {
    id: 'agriculture',
    fragment: '#agriculture',
    heading: { en: 'Agricultural Investment', ar: 'الاستثمار الزراعي' },
    summary: {
      en: 'Sustainable desert land reclamation and investment in Egypt.',
      ar: 'استصلاح الأراضي الصحراوية والاستثمار الزراعي المستدام في مصر.',
    },
  },
  {
    id: 'events',
    fragment: '#events',
    heading: { en: 'Exhibition Management', ar: 'إدارة المعارض' },
    summary: {
      en: 'International educational fairs and exhibitions.',
      ar: 'المعارض والملتقيات التعليمية الدولية.',
    },
  },
];

export function resolveFragment(hash: string): CorporateSector['id'] | null {
  const normalized = hash.startsWith('#') ? hash : hash ? `#${hash}` : '';
  return CORPORATE_SECTORS.find((sector) => sector.fragment === normalized)?.id ?? null;
}
