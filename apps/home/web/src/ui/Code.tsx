import { useEffect, useRef, useState, type ReactElement } from 'react';

/** Copies `text`. Where the browser refuses (permissions, insecure origin) it
 *  selects `fallback`'s contents, so a manual copy is one keystroke away. */
export function CopyButton({
  text,
  fallback,
  onCopied,
}: {
  text: string;
  fallback: () => Element | null;
  onCopied?: () => void;
}): ReactElement {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      onCopied?.();
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      const el = fallback();
      if (el) window.getSelection()?.selectAllChildren(el);
    }
  };

  return (
    <button type="button" className="btn s" onClick={() => void copy()}>
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

export function CodeBlock({ title, code }: { title: string; code: string }): ReactElement {
  const pre = useRef<HTMLPreElement>(null);
  return (
    <div className="code">
      <div className="ct">
        <span>{title}</span>
        <CopyButton text={code} fallback={() => pre.current} />
      </div>
      <pre ref={pre}>{code}</pre>
    </div>
  );
}
