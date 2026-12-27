import { Sim } from '../sim.ts';
import type { Kind } from '../sim.ts';
import { $, C, KS, SC, TAU, U, app, cam } from './core.ts';
import { tone } from './audio.ts';
import { vis } from './fx.ts';
import { ground, vh, vw } from './camera.ts';
import { STEP, mine } from './steps.ts';

// --- HUD ---
let hk = ''; const ic = (k: Kind) => `<svg class="i" aria-hidden="true"><use href="#${k}"/></svg>`;
function hud(force?: boolean) {
  if (!app.G || app.mode === 'menu') return; const sd = app.G.sd[0], a = mine(), s = a.filter(u => app.sel.has(u.id)), inf = s.filter(u => u.k === 'inf'), gr = inf.filter(u => u.gcd <= 0), q = sd.q[0];
  [0, 1].forEach(i => { $('tk' + i).textContent = String(Math.ceil(app.G.tick[i])); $('tb' + i).style.width = app.G.tick[i] / C.tickets * 100 + '%'; });
  const pk = app.G.pt.map(p => p.own).join(); if ($('pts').dataset.k !== pk) { $('pts').dataset.k = pk; $('pts').innerHTML = C.points.map((p, i) => `<i style="background:${app.G.pt[i].own < 0 ? '#6d7560' : SC[app.G.pt[i].own]}">${p.n}</i>`).join(''); }
  $('res').innerHTML = `<span>Pasokan <b>${Math.floor(sd.sup)}</b></span><span style="color:var(--mute)">+${(C.income + app.G.pt.filter(p => !p.own).length * C.perPoint).toFixed(1)} per detik</span>`;
  const key = a.map(u => u.id + (app.sel.has(u.id) ? 's' : '') + (u.st === 'retreat' ? 'r' : '')).join() + app.aim + gr.length + inf.length + KS.map(k => Sim.can(app.G, 0, k)).join() + (q ? q.k : '') + sd.q.length + app.step;
  if (force || key !== hk) { hk = key;
    $('cards').innerHTML = a.slice(0, 6).map(u => `<button data-u="${u.id}" aria-pressed="${app.sel.has(u.id)}" aria-label="${U[u.k].n}">${ic(u.k)}<span class="tb"><i></i></span></button>`).join('') + '<div class="none"></div>'.repeat(Math.max(0, C.popMax - a.length));
    $('buy').innerHTML = KS.map(k => { const why = Sim.can(app.G, 0, k), n = sd.q.filter(z => z.k === k).length; return `<button data-k="${k}" class="${STEP[app.step]?.el === k && !why ? 'pulse' : ''}" ${why ? 'disabled' : ''}>${ic(k)}<span>${U[k].n}</span><small>${n ? 'Datang' + (n > 1 ? ' ×' + n : '…') : why === 'Pasukan penuh' ? 'Penuh' : 'Harga ' + U[k].cost}</small>${q && q.k === k ? '<i></i>' : ''}</button>`; }).join('');
    $('acts').innerHTML = s.length ? (inf.length ? `<button id="gr" class="${app.aim ? 'on' : ''}" ${gr.length ? '' : 'disabled'}>Granat</button>` : '') + '<button id="re">Mundur</button>' + (a.length > s.length ? '<button id="al">Pilih semua</button>' : '<button id="no">Batal pilih</button>') : a.length ? '<button id="al">Pilih semua</button>' : '';
  }
  a.slice(0, 6).forEach((u, i) => { const b = $('cards').children[i].querySelector<HTMLElement>('.tb i'), h = u.hp / U[u.k].hp; if (b) { b.style.width = h * 100 + '%'; b.style.background = h > .6 ? '#8fe05a' : h > .35 ? '#ffcf3a' : '#ff5b3a'; } });
  if (q) { const b = $('buy').querySelector('i'); if (b) b.style.width = 100 * (1 - q.t / U[q.k].build) + '%'; } if (inf.length && !gr.length && $('gr')) $('gr').textContent = 'Granat ' + Math.ceil(Math.min(...inf.map(u => u.gcd)));
  const m = $<HTMLCanvasElement>('mini').getContext('2d')!, X = (x: number) => (x + 30) * 2, Z = (z: number) => (z + 44) * 2; m.fillStyle = '#566a35'; m.fillRect(0, 0, 120, 176); m.fillStyle = '#d2ba80'; m.fillRect(0, 158, 120, 18); m.fillStyle = '#3c4629'; C.obst.forEach(o => m.fillRect(X(o.x - o.w), Z(o.z - o.d), o.w * 4, o.d * 4)); C.points.forEach((p, i) => { m.fillStyle = app.G.pt[i].own < 0 ? '#e8e5d6' : SC[app.G.pt[i].own]; m.globalAlpha = .45; m.beginPath(); m.arc(X(p.x), Z(p.z), 12, 0, TAU); m.fill(); m.globalAlpha = 1; }); for (const u of app.G.units) if (vis(u)) { m.fillStyle = '#141a0e'; m.beginPath(); m.arc(X(u.x), Z(u.z), u.k === 'tank' ? 7 : 5.5, 0, TAU); m.fill(); m.fillStyle = app.sel.has(u.id) ? '#ffcf3a' : u.s ? '#ff7a5c' : '#8fcaff'; m.beginPath(); m.arc(X(u.x), Z(u.z), u.k === 'tank' ? 5.5 : 4, 0, TAU); m.fill(); }
  const c = [[0, 0], [vw, 0], [vw, vh], [0, vh]].map(([x, y]) => ground(x, y)); if (c.every(Boolean)) { m.strokeStyle = '#fff'; m.lineWidth = 2; m.beginPath(); c.forEach(p => m.lineTo(X(p!.x), Z(p!.z))); m.closePath(); m.stroke(); }
}
$('cards').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-u]'); if (!b) return; const id = +b.dataset.u!, u = Sim.get(app.G, id); if (!u) return; if (app.sel.size === 1 && app.sel.has(id)) { cam.x = u.x; cam.z = u.z; } app.sel = new Set([id]); app.aim = false; tone([880], .03); hud(true); };
$('buy').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-k]'); if (b && Sim.buy(app.G, 0, b.dataset.k as Kind)) { tone([440, 554], .05); hud(true); } };
$('acts').onclick = e => { const k = (e.target as HTMLElement).id, a = mine().filter(u => app.sel.has(u.id)); if (k === 'gr') app.aim = !app.aim; if (k === 're') { a.forEach(u => Sim.retreat(app.G, u)); app.aim = false; tone([330, 262], .05); } if (k === 'al') app.sel = new Set(mine().map(u => u.id)); if (k === 'no') { app.sel.clear(); app.aim = false; } hud(true); };

export { hud };
