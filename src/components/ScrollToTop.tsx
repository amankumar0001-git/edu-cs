import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Scrolls to the top of the page on navigation. Skips transitions within the
 * curriculum (opening/closing the subject drawer) so the explorer's scroll
 * position is preserved when a subject overlay opens or closes.
 */
export const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  const prev = useRef(pathname);

  useEffect(() => {
    const inCurriculum = (p: string) => p.startsWith('/app/curriculum');
    const isDrawerToggle = inCurriculum(prev.current) && inCurriculum(pathname);
    prev.current = pathname;
    if (!isDrawerToggle) window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  return null;
};
