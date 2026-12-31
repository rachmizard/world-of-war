import { useStore } from 'zustand';
import { ui } from '../game/state.ts';
import { skipGuide } from '../game/tutorial.ts';
import { Cap } from './Cap.tsx';
import { word } from './hudKit.tsx';

function useGuideSentence() {
  const guide = useStore(ui, (s) => s.guide);
  const touch = useStore(ui, (s) => s.touch);
  return guide && !guide.tip ? word(guide.t, touch) : null;
}
function SkipGuide({ id, className }: { id: string; className: string }) {
  return (
    <button
      type="button"
      id={id}
      aria-keyshortcuts="L"
      className={`flex items-center gap-1.5 border-0 bg-transparent p-0 text-[14.5px] font-medium text-pale ${className}`}
      onClick={skipGuide}
    >
      <span className="underline">Lewati panduan</span>
      <Cap k="L" className="" />
    </button>
  );
}

export { SkipGuide, useGuideSentence };
