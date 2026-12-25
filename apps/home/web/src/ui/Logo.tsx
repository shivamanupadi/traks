import type { ReactElement } from 'react';

/** The mark, inline so the dark parts follow the theme. */
export function Logo(): ReactElement {
  return (
    <svg className="logo" viewBox="4 6 56 52" aria-hidden="true">
      <path
        fill="var(--ink)"
        d="M14.5 16V11.5a5.5 5.5 0 0 1 11 0V16ZM38.5 16V11.5a5.5 5.5 0 0 1 11 0V16ZM14.5 33H25.5V40.5a6.5 6.5 0 0 0 13 0V33H49.5V40.5a17.5 17.5 0 0 1-35 0Z"
      />
      <rect x="4" y="19.5" width="56" height="10" rx="5" fill="var(--p)" />
    </svg>
  );
}
