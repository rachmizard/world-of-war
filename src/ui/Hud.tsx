import { useEffect, useLayoutEffect, useRef } from 'react';
import type { PointerEvent } from 'react';
import { useStore } from 'zustand';
import { C, SC, U, cam } from '../game/core.ts';
import { ui } from '../game/state.ts';
import type { HudView, Txt } from '../game/state.ts';
import { aimGo, aimGren, buy, drawMini, pick, pickAll, retreat, stop, unpick } from '../game/hud.ts';
import { endGuide } from '../game/tutorial.ts';
import { mute, pause } from '../game/menu.ts';
import { Cap } from './Cap.tsx';
import { Icon } from './Icon.tsx';

const pct = (v: number) => v * 100 + '%', hpColor = (h: number) => h > .6 ? '#8fe05a' : h > .35 ? '#ffcf3a' : '#ff5b3a';

const Bar = ({ v, className = 'h-1.5', fill = '', color }: { v: number; className?: string; fill?: string; color?: string }) => <span className={'block overflow-hidden rounded-[3px] bg-[#0006] ' + className}><i className={'block h-full ' + fill} style={{ width: pct(v), background: color }} /></span>;
const ACT = 'pointer-events-auto shadow-[0_2px_0_#0005] max-[480px]:px-2 min-[481px]:min-w-[92px]', AIM = ' aria-pressed:border-go aria-pressed:bg-go aria-pressed:text-go-ink', SMALL = 'w-11 bg-glass p-0';

const word = (t: Txt, touch: boolean) => typeof t === 'string' ? t : t[+touch];

function Score({ h }: { h: HudView }) {
  return <div id="top" className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 p-2 *:pointer-events-auto short:pr-[140px]"><div id="score" className="mx-auto grid max-w-[520px] flex-1 grid-cols-[auto_1fr_auto] items-center gap-x-2.5 gap-y-0.5 rounded-lg border border-line bg-glass px-2.5 pt-[5px] pb-[7px]">
    <b id="tk0" className="text-[22px]/none font-bold text-blue-soft">{Math.ceil(h.tick[0])}</b>
    <div id="pts" className="flex justify-center gap-1.5">{C.points.map((p, i) => <i key={p.n} className="grid size-[26px] place-items-center rounded-full font-bold text-white not-italic" style={{ background: SC[h.own[i]] ?? '#6d7560' }}>{p.n}</i>)}</div>
    <b id="tk1" className="text-right text-[22px]/none font-bold text-red-soft">{Math.ceil(h.tick[1])}</b>
    <div id="bars" className="col-span-full grid grid-cols-2 gap-1.5"><Bar v={h.tick[0] / C.tickets} fill="bg-blue" /><Bar v={h.tick[1] / C.tickets} fill="ml-auto bg-red" /></div>
  </div></div>;
}
function Say() {
  const guide = useStore(ui, s => s.guide), msgs = useStore(ui, s => s.msgs), touch = useStore(ui, s => s.touch);
  return <div id="say" className="pointer-events-none absolute top-20 right-[92px] left-2 grid justify-items-start gap-1.5 lap:right-[150px] short:top-[62px] short:right-[140px]">
    {guide && <div id="guide" className="pointer-events-auto max-w-[420px] rounded-lg bg-go px-3 py-[9px] text-[17px]/[1.28] text-go-ink shadow-[0_3px_0_#0005]"><div>{word(guide.t, touch)}</div>{guide.skip && <button id="skip" className="min-h-8 border-0 bg-transparent p-0 text-[15px] font-medium text-[#4a3c00] underline" onClick={endGuide}>Lewati panduan</button>}</div>}
    <div id="msg" className="grid justify-items-start gap-1" aria-live="polite">{msgs.map(m => <p key={m.id} className="rounded-md bg-glass px-2.5 py-1 text-[15px]">{m.t}</p>)}</div>
  </div>;
}
function Mini({ h }: { h: HudView }) {
  const ref = useRef<HTMLCanvasElement>(null); useLayoutEffect(() => drawMini(ref.current!), [h]);
  const go = (e: PointerEvent<HTMLCanvasElement>) => { if (!e.buttons && e.type !== 'pointerdown') return; const { offsetX: x, offsetY: y } = e.nativeEvent, c = e.currentTarget; cam.x = x / c.clientWidth * C.W - C.W / 2; cam.z = y / c.clientHeight * C.H - C.H / 2; };
  return <canvas ref={ref} id="mini" className="h-[106px] w-[72px] touch-none rounded-md border border-line bg-[#48562f] lap:h-44 lap:w-[120px] short:h-[106px] short:w-[72px]" width="120" height="176" aria-label="Peta kecil" onPointerDown={go} onPointerMove={go} />;
}
function Side({ h }: { h: HudView }) {
  const muted = useStore(ui, s => s.muted);
  return <div id="side" className="absolute top-20 right-2 grid justify-items-end gap-1.5 short:top-2 short:flex short:flex-row-reverse"><Mini h={h} /><div className="grid content-start gap-1.5"><button id="pause" className={SMALL} aria-label="Jeda" aria-keyshortcuts="Escape" onClick={pause}>II</button><button id="snd" className={SMALL} aria-label="Suara" aria-pressed={!muted} style={{ opacity: muted ? .5 : 1 }} onClick={mute}>♪</button></div></div>;
}
function Acts({ h }: { h: HudView }) {
  return <div id="acts" className="pointer-events-none absolute inset-x-0 bottom-full m-auto flex flex-wrap justify-center gap-1.5 px-2 pb-2 min-[481px]:gap-2">
    {h.gren !== null && <button id="gr" className={ACT + AIM} aria-pressed={h.aim === 'gren'} aria-keyshortcuts="G" disabled={h.gren > 0} onClick={aimGren}>{h.gren > 0 ? 'Granat ' + Math.ceil(h.gren) : 'Granat'}<Cap k="G" /></button>}
    {h.able > 0 && <><button id="go" className={ACT + AIM} aria-pressed={h.aim === 'go'} aria-keyshortcuts="A" onClick={aimGo}>Serbu<Cap k="A" /></button><button id="st" className={ACT} aria-keyshortcuts="S" onClick={stop}>Berhenti<Cap k="S" /></button></>}
    {h.sel > 0 && <button id="re" className={ACT} aria-keyshortcuts="R" onClick={retreat}>Mundur<Cap k="R" /></button>}
    {h.units > h.sel ? <button id="al" className={ACT} aria-keyshortcuts="Q" onClick={pickAll}>Pilih semua<Cap k="Q" /></button> : h.sel > 0 && <button id="no" className={ACT} aria-keyshortcuts="Escape" onClick={unpick}>Batal pilih<Cap k="Esc" /></button>}
  </div>;
}
const buyNote = (b: HudView['buy'][number], sup: number) => b.n ? 'Dikirim' + (b.n > 1 ? ' ×' + b.n : '…') : b.why === 'full' ? 'Regu penuh' : b.why === 'poor' ? 'Kurang ' + (U[b.k].cost - sup) : 'Harga ' + U[b.k].cost;
function Dock({ h }: { h: HudView }) {
  const ref = useRef<HTMLDivElement>(null);
  // The dock height sets the 3D canvas height through --dk
  useEffect(() => { const s = document.body.style, d = ref.current!, o = new ResizeObserver(() => s.setProperty('--dk', d.offsetHeight + 'px')); o.observe(d); return () => { o.disconnect(); s.removeProperty('--dk'); }; }, []);
  return <div id="dock" ref={ref} className="absolute inset-x-0 bottom-0 grid justify-items-center gap-2 border-t border-line bg-field px-2 pt-2 pb-2.5 *:w-full *:max-w-[640px] short:flex short:items-stretch short:justify-center short:py-1.5 short:*:w-auto short:*:max-w-none">
    <Acts h={h} />
    <div id="cards" className="grid grid-cols-6 gap-1.5 short:min-w-[294px] short:flex-[5]">
      {h.cards.map((c, i) => c ? <button key={c.id} className="relative grid min-h-[54px] justify-items-center gap-[3px] px-[5px] pb-1.5 short:min-h-11 short:content-center text-blue-pale aria-pressed:border-go aria-pressed:bg-[#4b5636] aria-pressed:shadow-[inset_0_0_0_1px_var(--color-go)]" data-u={c.id} aria-pressed={c.on} aria-label={U[c.k].n} aria-keyshortcuts={c.keys} onClick={() => pick(c.id)}>{c.keys && <Cap k={c.keys} className="absolute top-1 left-1 max-[480px]:hidden" />}<Icon k={c.k} /><Bar v={c.hp} className="h-[5px] w-full" color={hpColor(c.hp)} /></button> : <div key={'free' + i} className="min-h-[54px] rounded-md border border-dashed border-line short:min-h-11" />)}
    </div>
    <div className="short:flex-none"><div id="res" className="flex justify-between text-[15px] short:h-full short:flex-col short:justify-center short:text-[14px]/[1.2]"><span>Pasokan <b className="text-[17px] font-bold text-go">{h.sup}</b></span><span className="text-mute">+{h.inc.toFixed(1).replace('.', ',')} per detik</span></div></div>
    <div id="buy" className="grid grid-cols-3 gap-1.5 short:flex-[7]">{h.buy.map(b => <button key={b.k} data-k={b.k} className={'relative grid grid-cols-[auto_1fr] items-center gap-x-[7px] overflow-hidden px-2 py-[5px] text-left text-[15px]/[1.15] short:gap-x-[5px] short:px-1.5 short:py-0.5 short:max-lap:grid-cols-1 short:max-lap:content-center ' + (b.pulse ? 'animate-beckon' : '')} disabled={!!b.why} onClick={() => buy(b.k)}><Icon k={b.k} className="row-[1/3] max-[351px]:hidden short:size-5 short:max-lap:hidden" /><span>{U[b.k].n}</span><small className="text-[14px] font-medium text-mute max-[351px]:text-[13px]">{buyNote(b, h.sup)}</small>{b.prog !== null && <i className="absolute bottom-0 left-0 h-1 bg-go" style={{ width: pct(b.prog) }} />}</button>)}</div>
  </div>;
}
// Inert behind a menu: a covered button must not take the focus or an order.
// Clicked buttons do not take focus: a disabled button that still has focus swallows shortcuts in some browsers, and Space would press it again
function Hud() { const h = useStore(ui, s => s.hud), mode = useStore(ui, s => s.mode); return h && <div id="hud" inert={mode !== 'play'} onMouseDown={e => e.preventDefault()}><Score h={h} /><Say /><Side h={h} /><Dock h={h} /></div>; }

export { Hud };
