import { useEffect, useState } from 'react';

const HORIZONTAL_QUERY = '(min-width: 768px), (orientation: landscape) and (min-width: 580px)';

/**
 * Returns true when running on a tablet, desktop, or horizontal/landscape screen
 * (>= 768px wide, OR landscape orientation on >= 580px wide devices).
 */
export function useIsHorizontalDock(): boolean {
  const getMatch = (): boolean => {
    if (typeof window === 'undefined') return false;
    if (typeof window.matchMedia === 'function') {
      return window.matchMedia(HORIZONTAL_QUERY).matches;
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    return w >= 768 || (w > h && w >= 580);
  };

  const [isHorizontal, setIsHorizontal] = useState<boolean>(getMatch);

  useEffect(() => {
    const update = () => setIsHorizontal(getMatch());
    update();
    const mql = typeof window.matchMedia === 'function' ? window.matchMedia(HORIZONTAL_QUERY) : null;
    mql?.addEventListener('change', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      mql?.removeEventListener('change', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isHorizontal;
}
