const open: (() => void)[] = [];

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') open[open.length - 1]?.();
}

/** Escape closes only the overlay on top, never the form underneath it. */
export function closeOnEscape(close: () => void): () => void {
  if (open.length === 0) document.addEventListener('keydown', onKey);
  open.push(close);
  return () => {
    const at = open.lastIndexOf(close);
    if (at !== -1) open.splice(at, 1);
    if (open.length === 0) document.removeEventListener('keydown', onKey);
  };
}

/** A dialog, drawer or palette is open. */
export const overlayOpen = (): boolean => open.length > 0;
