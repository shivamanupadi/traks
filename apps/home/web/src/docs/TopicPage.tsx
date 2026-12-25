import type { ReactElement } from 'react';
import { TOC } from './toc';
import { TOPICS } from './topics';
import { Article } from './ui';

export function TopicPage({ id }: { id: string }): ReactElement {
  const { lead, Body } = TOPICS[id];
  return (
    <Article title={TOC.find(t => t.id === id)!.label} lead={lead}>
      <Body />
    </Article>
  );
}
