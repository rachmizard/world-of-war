import type { MessageIcon } from '../game/state.ts';

// The shapes live in src/index.html
type Glyph =
  | 'i-gren'
  | 'i-go'
  | 'i-stop'
  | 'i-back'
  | 'i-x'
  | 'i-all'
  | 'i-prev'
  | 'i-plus'
  | 'i-pause'
  | 'i-snd'
  | 'i-mute'
  | 'i-check'
  | 'i-house'
  | 'i-lock'
  | 'i-map'
  | 'garrison-locked';
function Icon({ k, className = 'size-[26px]' }: { k: MessageIcon | Glyph; className?: string }) {
  return (
    <svg className={`flex-none fill-current ${className}`} aria-hidden="true">
      <use href={`#${k}`} />
    </svg>
  );
}

export { Icon };
export type { Glyph };
