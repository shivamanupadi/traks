/**
 * Plays the scenes on the landing page. Each scene is rendered in its finished
 * state, so it reads fine without any motion; `run` replays how it got there
 * and the player then puts everything back. Motion runs on the browser's own
 * animation engine, only while a scene is on screen, and never when the visitor
 * asked for reduced motion or paused it.
 */

export interface Scene {
  /** Draws the parts that depend on size. Called again when the width changes. */
  mount?: (el: HTMLElement) => void;
  run: (t: Player) => Promise<unknown>;
  /** Play a single time instead of looping. */
  once?: boolean;
  /** Milliseconds before the first run, after a run, and before the next. */
  lead?: number;
  hold?: number;
  gap?: number;
}

type Target = Element | null | undefined;
type Many = Target | Target[];
type Frames = PropertyIndexedKeyframes | Keyframe[];
interface Timing {
  easing?: string;
  delay?: number;
  /** Extra delay per element. */
  gap?: number;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

/** Thrown inside a run when its scene stops, to unwind it. */
const HALT = Symbol('halt');
const EASE = 'cubic-bezier(.3,.7,.2,1)';
const POINTER =
  '<span class="ptr"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z"/></svg></span>';

const list = (e: Many): Element[] => [e].flat().filter((x): x is Element => Boolean(x));

export class Player {
  private dead = false;
  private animations: Animation[] = [];
  private timers = new Map<number, (reason: symbol) => void>();
  private undo: (() => void)[] = [];
  private texts = new Map<Element, string>();
  private pointer: Element | null = null;
  private pointerAt: { x: number; y: number } | null = null;

  constructor(readonly el: HTMLElement) {}

  q<T extends Element = HTMLElement>(selector: string, root: Element = this.el): T {
    return root.querySelector<T>(selector)!;
  }
  qq<T extends Element = HTMLElement>(selector: string, root: Element = this.el): T[] {
    return [...root.querySelectorAll<T>(selector)];
  }

  wait(ms: number): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.dead) return reject(HALT);
      const id = window.setTimeout(() => {
        this.timers.delete(id);
        resolve();
      }, ms);
      this.timers.set(id, reject);
    });
  }

  /** Animate and keep the end state until the scene resets. */
  go(target: Many, frames: Frames, ms = 500, t: Timing = {}): void {
    this.check();
    list(target).forEach((e, i) =>
      this.animations.push(
        e.animate(frames, {
          duration: ms,
          fill: 'both',
          easing: t.easing ?? EASE,
          delay: (t.delay ?? 0) + i * (t.gap ?? 0),
        })
      )
    );
  }

  text(e: Target, value: string | number): void {
    this.check();
    if (!e) return;
    if (!this.texts.has(e)) this.texts.set(e, e.textContent ?? '');
    e.textContent = String(value);
  }

  toggle(target: Many, name: string, on = true): void {
    this.check();
    for (const e of list(target)) {
      if (e.classList.contains(name) === on) continue;
      e.classList.toggle(name, on);
      this.undo.push(() => e.classList.toggle(name, !on));
    }
  }

  /** Adds an element for the length of the run. `html` is a constant of the scene. */
  add(parent: Element, html: string): HTMLElement {
    this.check();
    const template = document.createElement('template');
    template.innerHTML = html;
    const node = template.content.firstElementChild as HTMLElement;
    parent.append(node);
    this.undo.push(() => node.remove());
    return node;
  }

  async count(
    e: Target,
    from: number,
    to: number,
    ms: number,
    format: (n: number) => string
  ): Promise<void> {
    const n = Math.max(1, Math.round(ms / 45));
    for (let i = 0; i <= n; i++) {
      this.text(e, format(from + (to - from) * (1 - (1 - i / n) ** 3)));
      await this.wait(45);
    }
  }

  async type(e: Target, value: string, ms: number): Promise<void> {
    for (let i = 1; i <= value.length; i++) {
      this.text(e, value.slice(0, i));
      await this.wait(ms);
    }
  }

  /** Where an element sits inside the scene. */
  at(e: Element): Box {
    const r = e.getBoundingClientRect();
    const b = this.el.getBoundingClientRect();
    const x = r.left - b.left;
    const y = r.top - b.top;
    return { x, y, w: r.width, h: r.height, cx: x + r.width / 2, cy: y + r.height / 2 };
  }

  /** Move an element along a drawn path. */
  along(
    e: Element,
    path: SVGPathElement,
    ms: number,
    t: Timing & { to?: number; fade?: boolean } = {}
  ): void {
    const length = path.getTotalLength() * (t.to ?? 1);
    const frames = Array.from({ length: 21 }, (_, i) => {
      const p = path.getPointAtLength((length * i) / 20);
      return {
        transform: `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`,
        opacity: t.fade && (i === 0 || i === 20) ? 0 : 1,
      };
    });
    this.go(e, frames, ms, { easing: t.easing ?? 'linear', delay: t.delay });
  }

  /** Bring the mouse pointer to an element and click it. */
  async point(e: Element, ms = 650, across = 0.5): Promise<void> {
    const p = this.at(e);
    const to = { x: p.x + p.w * across, y: p.cy };
    if (!this.pointer) {
      this.pointer = this.add(this.el, POINTER);
      this.pointerAt = { x: to.x + 70, y: to.y + 90 };
      this.go(this.pointer, { opacity: [0, 1] }, 200);
    }
    const from = this.pointerAt!;
    this.go(
      this.pointer,
      {
        transform: [`translate(${from.x}px,${from.y}px)`, `translate(${to.x}px,${to.y}px)`],
      },
      ms
    );
    this.pointerAt = to;
    await this.wait(ms + 60);
    this.go(
      this.pointer.firstElementChild,
      { transform: ['scale(1)', 'scale(.78)', 'scale(1)'] },
      260
    );
    await this.wait(150);
  }

  hidePointer(): void {
    if (this.pointer) this.go(this.pointer, { opacity: [1, 0] }, 250);
    this.pointer = null;
    this.pointerAt = null;
  }

  /** Start something alongside the run; it ends with the scene. */
  also(work: Promise<unknown>): void {
    work.catch(unwound);
  }

  /** Back to the finished state the scene was rendered in. */
  reset(): void {
    this.animations.splice(0).forEach(a => a.cancel());
    while (this.undo.length) this.undo.pop()!();
    this.texts.forEach((value, e) => (e.textContent = value));
    this.texts.clear();
    this.pointer = null;
    this.pointerAt = null;
  }

  stop(): void {
    this.dead = true;
    this.timers.forEach((reject, id) => {
      window.clearTimeout(id);
      reject(HALT);
    });
    this.timers.clear();
    this.reset();
  }

  private check(): void {
    if (this.dead) throw HALT;
  }
}

function unwound(e: unknown): void {
  if (e !== HALT) throw e;
}

/* ── which scenes play ───────────────────────────────────────── */

const scenes = new Map<HTMLElement, Scene>();
const playing = new Map<HTMLElement, Player>();
const visible = new Set<HTMLElement>();
let paused = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

async function play(el: HTMLElement): Promise<void> {
  const scene = scenes.get(el);
  if (!scene || playing.has(el) || paused || reduced.matches || document.hidden) return;
  const player = new Player(el);
  playing.set(el, player);
  try {
    await player.wait(scene.lead ?? 500);
    for (;;) {
      await scene.run(player);
      if (scene.once) break;
      await player.wait(scene.hold ?? 3200);
      player.reset();
      await player.wait(scene.gap ?? 900);
    }
  } catch (e) {
    if (e !== HALT) {
      player.stop();
      throw e;
    }
  }
}

function halt(el: HTMLElement): void {
  playing.get(el)?.stop();
  playing.delete(el);
}
const haltAll = (): void => [...playing.keys()].forEach(halt);
const resume = (): void => visible.forEach(el => void play(el));

const onScreen = new IntersectionObserver(
  entries => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      const enough = e.intersectionRatio > 0.35 || e.intersectionRect.height > innerHeight * 0.4;
      if (e.isIntersecting && enough) {
        visible.add(el);
        void play(el);
      } else if (!e.isIntersecting) {
        visible.delete(el);
        halt(el);
      }
    }
  },
  { threshold: [0, 0.2, 0.36, 0.6] }
);

const widths = new Map<HTMLElement, number>();
/** Measured scenes are drawn again when their width changes; text that wraps
 *  or a late font changes the height alone, which redraws them too. */
const onResize = new ResizeObserver(entries => {
  for (const e of entries) {
    const el = e.target as HTMLElement;
    const size = Math.round(e.contentRect.width) * 1e4 + Math.round(e.contentRect.height);
    if (widths.get(el) === size) continue;
    widths.set(el, size);
    const was = playing.has(el);
    if (was) halt(el);
    scenes.get(el)?.mount?.(el);
    if (was) void play(el);
  }
});

document.addEventListener('visibilitychange', () => (document.hidden ? haltAll() : resume()));
reduced.addEventListener('change', () => (reduced.matches ? haltAll() : resume()));

export function addScene(el: HTMLElement, scene: Scene): () => void {
  scenes.set(el, scene);
  if (scene.mount) {
    scene.mount(el);
    onResize.observe(el);
  }
  onScreen.observe(el);
  return () => {
    onScreen.unobserve(el);
    onResize.unobserve(el);
    halt(el);
    visible.delete(el);
    scenes.delete(el);
    widths.delete(el);
  };
}

export function setPaused(on: boolean): void {
  paused = on;
  if (on) haltAll();
  else resume();
}
