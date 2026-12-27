import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import type { Diff } from '../sim.ts';
import { C } from '../game/core.ts';
import { ui } from '../game/state.ts';
import type { End, Tier } from '../game/state.ts';
import { QS } from '../game/materials.ts';
import { begin, demo, play, setDiff, setGfx } from '../game/menu.ts';
import { Icon } from './Icon.tsx';

const mmss = (t: number) => (t / 60 | 0) + ':' + String(t % 60 | 0).padStart(2, '0');

function Difficulty() {
  const diff = useStore(ui, s => s.diff);
  return <div id="dif">{(Object.keys(C.diff) as Diff[]).map(k => <button key={k} aria-pressed={k === diff} onClick={() => setDiff(k)}>{C.diff[k].n}</button>)}</div>;
}
function Graphics() {
  const gset = useStore(ui, s => s.gset), tier = useStore(ui, s => s.tier), fps = useStore(ui, s => s.fps);
  return <div id="gq"><span id="gl0">{'Grafis' + (gset === 'auto' ? ': ' + QS[tier].n : '') + (fps ? `, ${fps} fps` : '')}</span>
    <div id="gb">{(['auto', ...Object.keys(QS)] as ('auto' | Tier)[]).map(k => <button key={k} aria-pressed={k === gset} onClick={() => setGfx(k)}>{k === 'auto' ? 'Otomatis' : QS[k].n}</button>)}</div>
  </div>;
}
interface Page { title: string; sub?: string; body: ReactNode; diff?: boolean; go: [string, () => void]; alt: [string, () => void] }
const MAIN: Page = {
  title: 'World of War', sub: 'Pantai Tarakan, 1945', diff: true, go: ['Mulai dengan panduan', () => begin(true)], alt: ['Langsung main tanpa panduan', () => begin(false)],
  body: <div id="tri"><p><Icon k="mg" /><span>Senapan mesin membuat infanteri tiarap.</span></p><p><Icon k="inf" /><span>Infanteri merebut titik dan memutar dari samping.</span></p><p><Icon k="tank" /><span>Tank menerobos senapan mesin, tapi lemah di belakang.</span></p></div>,
};
const PAUSE: Page = {
  title: 'Jeda', go: ['Lanjut', play], alt: ['Keluar dari match', demo],
  body: <p>Ketuk regu, lalu ketuk tujuan. Ketuk musuh untuk menyerang. Geser untuk menggerakkan kamera, cubit untuk zoom.</p>,
};
const over = (e: End): Page => ({
  title: e.win ? 'Menang' : 'Kalah', sub: `${C.diff[e.diff].n}, ${mmss(e.t)} menit`, diff: true, go: ['Main lagi', () => begin(false)], alt: ['Ulangi dengan panduan', () => begin(true)],
  body: <div className="fig"><div><b>{e.kill}</b>musuh dikalahkan</div><div><b>{e.lost}</b>regu hilang</div><div><b>{e.cap}</b>titik direbut</div></div>,
});
const Shell = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) => <div id="menu"><header><h1 id="mt">{title}</h1><p id="ms">{sub}</p></header><div id="box">{children}</div></div>;
function Menu() {
  const mode = useStore(ui, s => s.mode), end = useStore(ui, s => s.end), lost = useStore(ui, s => s.lost);
  if (lost) return <Shell title="Grafis berhenti" sub="Grafis diturunkan ke Ringan"><button className="go" id="b1" onClick={() => location.reload()}>Muat ulang</button></Shell>;
  const p = mode === 'over' && end ? over(end) : mode === 'pause' ? PAUSE : MAIN;
  return <Shell title={p.title} sub={p.sub}><div id="mb">{p.body}</div>{p.diff && <Difficulty />}<Graphics /><button className="go" id="b1" onClick={p.go[1]}>{p.go[0]}</button><button id="b2" onClick={p.alt[1]}>{p.alt[0]}</button></Shell>;
}

export { Menu };
