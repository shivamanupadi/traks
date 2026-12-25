import type { ReactElement } from 'react';
import { Link2 } from 'lucide-react';
import {
  siBluesky,
  siDuckduckgo,
  siFacebook,
  siGithub,
  siGoogle,
  siInstagram,
  siMastodon,
  siMedium,
  siPerplexity,
  siPinterest,
  siProducthunt,
  siReddit,
  siThreads,
  siTiktok,
  siX,
  siYcombinator,
  siYoutube,
  type SimpleIcon,
} from 'simple-icons';

/** Marks for the referrers most sites see. Drawn from the bundle: fetching a
 *  referrer's own favicon would tell that site who is reading this page. */
const ICONS: [RegExp, SimpleIcon, string?][] = [
  [/(^|\.)google\.[a-z.]+$|^google$/, siGoogle, '#4285F4'],
  [/(^|\.)(news\.ycombinator\.com|ycombinator\.com)$/, siYcombinator, '#F0652F'],
  [/(^|\.)reddit\.com$/, siReddit, '#FF4500'],
  [/(^|\.)github\.(com|io)$|^github$/, siGithub],
  [/(^|\.)duckduckgo\.com$/, siDuckduckgo, '#DE5833'],
  [/(^|\.)(facebook\.com|fb\.com)$|^facebook$/, siFacebook, '#0866FF'],
  [/(^|\.)instagram\.com$|^instagram$/, siInstagram, '#FF0069'],
  [/(^|\.)(youtube\.com|youtu\.be)$|^youtube$/, siYoutube, '#FF0000'],
  [/^(www\.|mobile\.)?(x\.com|twitter\.com|t\.co)$|^twitter$|^x$/, siX],
  [/(^|\.)producthunt\.com$|^producthunt$/, siProducthunt, '#DA552F'],
  [/(^|\.)perplexity\.ai$|^perplexity$/, siPerplexity, '#1FB8CD'],
  [/(^|\.)bsky\.app$/, siBluesky, '#1185FE'],
  [/(^|\.)threads\.(net|com)$/, siThreads],
  [/(^|\.)tiktok\.com$/, siTiktok],
  [/(^|\.)pinterest\.[a-z.]+$/, siPinterest, '#BD081C'],
  [/(^|\.)medium\.com$/, siMedium],
  [/(^|\.)mastodon\.[a-z]+$/, siMastodon, '#6364FF'],
];

export function SourceIcon({ name }: { name: string }): ReactElement {
  const key = name.toLowerCase();
  const hit = ICONS.find(([test]) => test.test(key));
  if (!hit) return <Link2 className="h-4 w-4 text-faint" strokeWidth={1.8} />;
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className="h-4 w-4"
      style={{ fill: hit[2] ?? 'currentColor' }}
    >
      <path d={hit[1].path} />
    </svg>
  );
}
