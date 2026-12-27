import { useEffect, useLayoutEffect, useRef } from 'react';
import type { PointerEvent } from 'react';
import { useStore } from 'zustand';
import { C, SC, U, cam } from '../game/core.ts';
import { ui } from '../game/state.ts';
import type { HudView } from '../game/state.ts';
import { aimGren, buy, drawMini, pick, pickAll, retreat, unpick } from '../game/hud.ts';
import { endGuide } from '../game/tutorial.ts';
import { mute, pause } from '../game/menu.ts';
import { Icon } from './Icon.tsx';

const pct = (v: number) => v * 100 + '%', hpColor = (h: number) => h > .6 ? '#8fe05a' : h > .35 ? '#ffcf3a' : '#ff5b3a';

function Score({ h }: { h: HudView }) {
  return <div id="top"><div id="score">
    <b id="tk0">{Math.ceil(h.tick[0])}</b>
    <div id="pts">{C.points.map((p, i) => <i key={p.n} style={{ background: SC[h.own[i]] ?? '#6d7560' }}>{p.n}</i>)}</div>
    <b id="tk1">{Math.ceil(h.tick[1])}</b>
    <div id="bars">{h.tick.map((t, i) => <div key={i} className="tb"><i style={{ width: pct(t / C.tickets) }} /></div>)}</div>
  </div></div>;
}
function Say() {
  const guide = useStore(ui, s => s.guide), msgs = useStore(ui, s => s.msgs);
  return <div id="say">
    {guide && <div id="guide"><div>{guide.t}</div>{guide.skip && <button id="skip" onClick={endGuide}>Lewati panduan</button>}</div>}
    <div id="msg" aria-live="polite">{msgs.map(m => <p key={m.id} className="m">{m.t}</p>)}</div>
  </div>;
}
function Mini({ h }: { h: HudView }) {
  const ref = useRef<HTMLCanvasElement>(null); useLayoutEffect(() => drawMini(ref.current!), [h]);
  const go = (e: PointerEvent<HTMLCanvasElement>) => { if (!e.buttons && e.type !== 'pointerdown') return; const { offsetX: x, offsetY: y } = e.nativeEvent, c = e.currentTarget; cam.x = x / c.clientWidth * C.W - C.W / 2; cam.z = y / c.clientHeight * C.H - C.H / 2; };
  return <canvas ref={ref} id="mini" width="120" height="176" aria-label="Peta kecil" onPointerDown={go} onPointerMove={go} />;
}
function Side({ h }: { h: HudView }) {
  const muted = useStore(ui, s => s.muted);
  return <div id="side"><Mini h={h} /><button id="pause" aria-label="Jeda" onClick={pause}>II</button><button id="snd" aria-label="Suara" aria-pressed={!muted} style={{ opacity: muted ? .5 : 1 }} onClick={mute}>♪</button></div>;
}
function Acts({ h }: { h: HudView }) {
  return <div id="acts">
    {h.gren !== null && <button id="gr" className={h.aim ? 'on' : ''} disabled={h.gren > 0} onClick={aimGren}>{h.gren > 0 ? 'Granat ' + Math.ceil(h.gren) : 'Granat'}</button>}
    {h.sel > 0 && <button id="re" onClick={retreat}>Mundur</button>}
    {h.units > h.sel ? <button id="al" onClick={pickAll}>Pilih semua</button> : h.sel > 0 && <button id="no" onClick={unpick}>Batal pilih</button>}
  </div>;
}
const buyNote = (b: HudView['buy'][number]) => b.n ? 'Datang' + (b.n > 1 ? ' ×' + b.n : '…') : b.why === 'Pasukan penuh' ? 'Penuh' : 'Harga ' + U[b.k].cost;
function Dock({ h }: { h: HudView }) {
  const ref = useRef<HTMLDivElement>(null);
  // Tinggi dok menentukan tinggi kanvas 3D lewat --dk
  useEffect(() => { const s = document.body.style, d = ref.current!, o = new ResizeObserver(() => s.setProperty('--dk', d.offsetHeight + 'px')); o.observe(d); return () => { o.disconnect(); s.removeProperty('--dk'); }; }, []);
  // Tombol yang diklik tidak mengambil fokus: tombol mati yang masih fokus menelan pintasan keyboard di sebagian browser
  return <div id="dock" ref={ref} onMouseDown={e => e.preventDefault()}>
    <Acts h={h} />
    <div id="cards">
      {h.cards.map(c => <button key={c.id} data-u={c.id} aria-pressed={c.on} aria-label={U[c.k].n} onClick={() => pick(c.id)}><Icon k={c.k} /><span className="tb"><i style={{ width: pct(c.hp), background: hpColor(c.hp) }} /></span></button>)}
      {Array.from({ length: Math.max(0, C.popMax - h.units) }, (_, i) => <div key={i} className="none" />)}
    </div>
    <div><div id="res"><span>Pasokan <b>{h.sup}</b></span><span style={{ color: 'var(--mute)' }}>+{h.inc.toFixed(1)} per detik</span></div></div>
    <div id="buy">{h.buy.map(b => <button key={b.k} data-k={b.k} className={b.pulse ? 'pulse' : ''} disabled={!!b.why} onClick={() => buy(b.k)}><Icon k={b.k} /><span>{U[b.k].n}</span><small>{buyNote(b)}</small>{b.prog !== null && <i style={{ width: pct(b.prog) }} />}</button>)}</div>
  </div>;
}
function Hud() { const h = useStore(ui, s => s.hud); return h && <div id="hud"><Score h={h} /><Say /><Side h={h} /><Dock h={h} /></div>; }

export { Hud };
