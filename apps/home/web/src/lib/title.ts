import { useEffect } from 'react';

const DEFAULT = 'Traks: Privacy-friendly web analytics';

/** Names the tab for as long as the page is open. */
export function useTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} | Traks`;
    return () => {
      document.title = DEFAULT;
    };
  }, [title]);
}
