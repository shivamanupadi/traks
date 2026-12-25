import { useEffect, useId, useRef, type ReactElement, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** A modal on the native element, which brings the focus trap and Escape.
 *  Mount it to open it. */
export function Dialog({
  title,
  wide = false,
  onClose,
  children,
}: {
  title: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}): ReactElement {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={wide ? 'w' : undefined}
      aria-labelledby={titleId}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => {
        // The backdrop is the dialog element itself; its content is inside .dg.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dg">
        <div className="dh">
          <h2 id={titleId}>{title}</h2>
          <button className="ib" onClick={onClose} aria-label="Close">
            <X className="i" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
