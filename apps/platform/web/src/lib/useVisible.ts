import { useCallback, useState } from 'react';

/** True once the element has come near the viewport, and from then on. For
 *  panels far down a page, whose queries shouldn't run until looked at. */
export function useVisible(margin = '300px'): [(el: HTMLElement | null) => void, boolean] {
  const [visible, setVisible] = useState(false);
  const ref = useCallback(
    (el: HTMLElement | null) => {
      if (!el || visible) return;
      const observer = new IntersectionObserver(
        entries => {
          if (entries.some(e => e.isIntersecting)) {
            setVisible(true);
            observer.disconnect();
          }
        },
        { rootMargin: margin }
      );
      observer.observe(el);
      return () => observer.disconnect();
    },
    [visible, margin]
  );
  return [ref, visible];
}
