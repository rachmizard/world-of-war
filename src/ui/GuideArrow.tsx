import { useLayoutEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { ui } from '../game/state.ts';
import type { HudView } from '../game/state.ts';
import type { HudTarget } from '../game/lessons.ts';

const RING_PIXELS = 3;
const ARROW_PIXELS = 38;
const GAP_PIXELS = 6;
const PANELS_ON_FIELD = ['guide', 'system', 'rail', 'supply', 'orders', 'dock'];
const PANELS_ON_COMMAND_MAP = ['map-orders'];
const SELECTORS: Record<Exclude<HudTarget['kind'], 'squadCard' | 'sector'>, string> = {
  sendTruck: '#truck-send',
  build: '#garrison-build',
  rally: '#rally',
  openShop: '#cards [data-free][aria-expanded]',
  buyInfantry: '#buy [data-k=inf]',
  supplies: '#res',
  queue: '#cards [data-q]',
  closeMap: '#map-close',
};
function elementOf(target: HudTarget, isMapOpen: boolean) {
  const root = document.getElementById(isMapOpen ? 'command-map' : 'hud');
  const find = (selector: string) => root?.querySelector<HTMLElement>(selector) ?? null;
  if (target.kind === 'squadCard') return find(`#cards [data-u="${target.id}"]`);
  if (target.kind !== 'sector') return find(SELECTORS[target.kind]);
  return find(
    isMapOpen
      ? `[data-map-sector="${target.id}"] [data-sector-name]`
      : `[data-sector="${target.id}"]`,
  );
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const squareAround = (x: number, y: number): Box => ({
  left: x - ARROW_PIXELS / 2,
  top: y - ARROW_PIXELS / 2,
  right: x + ARROW_PIXELS / 2,
  bottom: y + ARROW_PIXELS / 2,
});
const touches = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const WAYS = [
  { across: 0, down: -1, turn: 90 },
  { across: -1, down: 0, turn: 0 },
  { across: 0, down: 1, turn: -90 },
  { across: 1, down: 0, turn: 180 },
];
const PIXELS_PER_TRY = 2;
function placeBeside(target: Box, panels: Box[]) {
  const middleX = (target.left + target.right) / 2;
  const middleY = (target.top + target.bottom) / 2;
  const halfWidth = (target.right - target.left) / 2;
  const halfHeight = (target.bottom - target.top) / 2;
  const isFree = (spot: Box) =>
    spot.left >= 0 &&
    spot.top >= 0 &&
    spot.right <= window.innerWidth &&
    spot.bottom <= window.innerHeight &&
    !panels.some((panel) => touches(spot, panel));
  const spots = WAYS.flatMap(({ across, down, turn }) => {
    const nearest = (across ? halfWidth : halfHeight) + GAP_PIXELS + ARROW_PIXELS / 2;
    for (let far = nearest; far < window.innerHeight + window.innerWidth; far += PIXELS_PER_TRY) {
      const x = middleX + across * far;
      const y = middleY + down * far;
      if (isFree(squareAround(x, y))) return [{ x, y, turn, extra: far - nearest }];
    }
    return [];
  });
  return spots.sort((a, b) => a.extra - b.extra)[0];
}

function GuideArrow({ h }: { h: HudView }) {
  const target = useStore(ui, ({ guide, mode }) => (mode === 'play' ? guide?.target : undefined));
  const ring = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLDivElement>(null);
  const isMapOpen = !!h.commandMap;
  useLayoutEffect(() => {
    if (!ring.current || !arrow.current || target?.on !== 'hud') return;
    const element = elementOf(target, isMapOpen);
    ring.current.hidden = !element;
    arrow.current.hidden = !element;
    if (!element) return;
    const box = element.getBoundingClientRect();
    Object.assign(ring.current.style, {
      left: `${box.left - RING_PIXELS}px`,
      top: `${box.top - RING_PIXELS}px`,
      width: `${box.width + 2 * RING_PIXELS}px`,
      height: `${box.height + 2 * RING_PIXELS}px`,
    });
    const panels = (isMapOpen ? PANELS_ON_COMMAND_MAP : PANELS_ON_FIELD).flatMap((id) => {
      const panel = document.getElementById(id)?.getBoundingClientRect();
      return panel?.width ? [panel] : [];
    });
    const spot = placeBeside(box, panels);
    arrow.current.hidden = !spot;
    if (!spot) return;
    Object.assign(arrow.current.style, {
      left: `${spot.x - ARROW_PIXELS / 2}px`,
      top: `${spot.y - ARROW_PIXELS / 2}px`,
      rotate: `${spot.turn}deg`,
    });
  }, [h, target, isMapOpen]);
  if (target?.on !== 'hud') return null;
  return (
    <div aria-hidden="true" className="pointer-events-none">
      <div
        ref={ring}
        id="guide-ring"
        className="fixed z-20 rounded-[4px] shadow-[inset_0_0_0_3px_var(--color-go),inset_0_0_0_4px_var(--color-go-ink)]"
      />
      <div ref={arrow} id="guide-arrow" className="fixed z-20 size-[38px]">
        <svg viewBox="-19 -19 38 38" className="size-full animate-beckon">
          <path
            d="M18 0L1 -14V-6H-17V6H1V14z"
            fill="var(--color-go)"
            stroke="var(--color-go-ink)"
            strokeWidth="2"
          />
        </svg>
      </div>
    </div>
  );
}

export { GuideArrow };
