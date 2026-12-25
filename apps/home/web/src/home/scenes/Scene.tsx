import { memo, useEffect, useRef, type ReactElement } from 'react';
import { addScene, type Scene } from '../player';

/** One scene: what it shows when finished, and how it moves. */
export interface SceneSpec extends Scene {
  /** What the scene shows, in words, for people who cannot see it. */
  label: string;
  className: string;
  View: () => ReactElement;
}

/** Memoised on purpose: the player changes this DOM directly, so React must
 *  not render it a second time. */
export const Play = memo(function Play({ scene }: { scene: SceneSpec }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => addScene(ref.current!, scene), [scene]);
  return (
    <div ref={ref} className={`sc ${scene.className}`} role="img" aria-label={scene.label}>
      <scene.View />
    </div>
  );
});
