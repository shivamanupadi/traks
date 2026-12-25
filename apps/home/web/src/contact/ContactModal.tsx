import { useRef, type ReactElement } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { EVENTS, track } from '@/lib/track';
import { GITHUB_URL } from '@/lib/config';
import { CopyButton } from '@/ui/Code';
import { Dialog } from '@/ui/Dialog';

const CONTACT_EMAIL = 'hello@traks.dev';

/**
 * How to reach us, shown in place rather than handing off to a mail client
 * (a mailto: does nothing on machines without one configured): the address as
 * selectable text with a copy button, and GitHub issues.
 */
export function ContactModal({ onClose }: { onClose: () => void }): ReactElement {
  const email = useRef<HTMLElement>(null);
  return (
    <Dialog title="Contact" onClose={onClose}>
      <p className="soft">
        A deploy that will not finish, a number that looks wrong, or something you wish it did.
        Write to us.
      </p>
      <div className="kv">
        <b ref={email}>{CONTACT_EMAIL}</b>
        <CopyButton
          text={CONTACT_EMAIL}
          fallback={() => email.current}
          onCopied={() => track(EVENTS.CONTACT_COPY)}
        />
      </div>
      <a className="nl" href={`${GITHUB_URL}/issues`} target="_blank" rel="noopener noreferrer">
        <span className="grow">Report a bug or ask for a feature on GitHub</span>
        <ArrowUpRight className="i" />
      </a>
    </Dialog>
  );
}
