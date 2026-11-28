import { useEffect } from 'react';
import { resolveFragment } from './sections';

export function useFragmentScroll(hash: string): void {
  useEffect(() => {
    const id = resolveFragment(hash);
    if (!id) {
      window.scrollTo({ top: 0 });
      return;
    }
    const node = document.getElementById(id);
    if (!node) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }, [hash]);
}
