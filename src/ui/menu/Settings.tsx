import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { QS } from '../../game/materials.ts';
import { mute, open, setCameraSpeed, setEdgeScroll, setGfx, setLevel } from '../../game/menu.ts';
import type { Channel } from '../../game/menu.ts';
import { ui } from '../../game/state.ts';
import type { Tier } from '../../game/state.ts';
import { Choices, Plate, STEEL, Slider, Switch } from './kit.tsx';

const TIERS: (readonly [Tier | 'auto', string])[] = [
  ['auto', 'Otomatis'],
  ...(Object.keys(QS) as Tier[]).map((tier) => [tier, QS[tier].n] as const),
];
const CHANNELS: [Channel, string][] = [
  ['sfx', 'Efek'],
  ['amb', 'Suasana'],
  ['mus', 'Musik'],
];

function Group({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <div className="border-t border-line pt-3 pb-3 first-of-type:border-t-0 first-of-type:pt-0 short:pt-1.5 short:pb-1.5">
      <h2 className="mb-1.5 flex items-baseline justify-between gap-3 text-lg/tight font-bold short:text-base/tight">
        {title}
        {aside && <span className="text-[15px] font-medium text-mute">{aside}</span>}
      </h2>
      {children}
    </div>
  );
}

function Settings() {
  const state = useStore(ui);
  const running = `${state.gset === 'auto' ? `${QS[state.tier].n}, ` : ''}${state.fps} fps`;
  return (
    <Plate title="Pengaturan">
      <Group title="Grafis" aside={state.fps ? running : undefined}>
        <Choices id="gb" label="Grafis" options={TIERS} value={state.gset} choose={setGfx} />
      </Group>
      <Group title="Suara">
        <Switch id="mute" label="Bisukan semua" on={state.muted} flip={mute} />
        <div className={state.muted ? 'opacity-60' : ''}>
          {CHANNELS.map(([channel, name]) => (
            <Slider
              key={channel}
              id={channel}
              label={name}
              value={state[channel]}
              change={(level) => setLevel(channel, level)}
            />
          ))}
        </div>
      </Group>
      <Group title="Kamera">
        {!state.touch && (
          <Switch
            id="edge"
            label="Geser saat kursor di tepi layar"
            on={state.edgeScroll}
            flip={() => setEdgeScroll(!state.edgeScroll)}
          />
        )}
        <Slider
          id="speed"
          label="Kecepatan"
          value={state.cameraSpeed}
          min={0.5}
          max={2}
          step={0.1}
          change={setCameraSpeed}
        />
      </Group>
      <button
        type="button"
        id="b2"
        data-first
        className={`${STEEL} mt-1 w-full`}
        onClick={() => open('root')}
      >
        Kembali
      </button>
    </Plate>
  );
}

export { Settings };
