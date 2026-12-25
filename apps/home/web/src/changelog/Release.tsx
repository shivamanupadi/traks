import type { ReactElement } from 'react';
import { SECTIONS, formatDate, type ReleaseEntry, type SectionKey } from './data';

/** A bullet's `code` spans as <code>; everything else is text. */
function Text({ text }: { text: string }): ReactElement {
  return (
    <>
      {text
        .split(/(`[^`]+`)/g)
        .filter(Boolean)
        .map((part, i) => (/^`.+`$/.test(part) ? <code key={i}>{part.slice(1, -1)}</code> : part))}
    </>
  );
}

/** The first sentence says what changed; the rest explains it. */
function Item({ text }: { text: string }): ReactElement {
  const m = /^(.+?[.:?])\s+(?=[A-Z`"])([\s\S]+)$/.exec(text);
  if (!m || m[1].length >= 170) {
    return (
      <li>
        <b>
          <Text text={text} />
        </b>
      </li>
    );
  }
  return (
    <li>
      <b>
        <Text text={m[1]} />
      </b>
      <p>
        <Text text={m[2]} />
      </p>
    </li>
  );
}

export function Release({ entry, only }: { entry: ReleaseEntry; only?: SectionKey }): ReactElement {
  const sections = SECTIONS.filter(s => entry.sections[s.key]?.length && (!only || s.key === only));
  return (
    <section className="rel" id={`v${entry.version}`}>
      <div>
        <h2 className="num">
          <a href={`#v${entry.version}`}>{entry.version}</a>
        </h2>
        <time className="soft" dateTime={entry.date}>
          {formatDate(entry.date)}
        </time>
      </div>
      <div>
        {sections.map(s => (
          <div key={s.key}>
            <h3>{s.label}</h3>
            <ul>
              {entry.sections[s.key].map((text, i) => (
                <Item key={i} text={text} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
