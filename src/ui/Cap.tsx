import { useStore } from 'zustand';
import { ui } from '../game/state.ts';

// Shortcut on a button, only for players who use a mouse
const Cap = ({ k, className = 'ml-2' }: { k: string; className?: string }) =>
  useStore(ui, (s) => s.touch) ? null : (
    <kbd
      className={
        'inline-block rounded-[3px] border border-current/40 px-1 font-sans text-[13px]/[1.25] font-medium ' +
        className
      }
      aria-hidden
    >
      {k}
    </kbd>
  );

export { Cap };
