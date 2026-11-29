import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SECTOR_HASHES = new Set(['#study', '#business', '#agriculture', '#cars', '#events']);

export const ScrollToTop: React.FC = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (SECTOR_HASHES.has(hash)) {
      const id = hash.slice(1);
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
};
