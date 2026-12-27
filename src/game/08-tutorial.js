// --- panduan dan tip ---
const mine = k => G.units.filter(u => !u.s && (!k || u.k === k)), nearP = (u, i, r = 7) => Sim.D(u, C.points[i]) < r, toP = (u, i) => nearP(u, i) || u.path.length && hyp(u.path.at(-1)[0] - C.points[i].x, u.path.at(-1)[1] - C.points[i].z) < 7;
const STEP = [
  { t: 'Ketuk regu infanterimu.', at: () => mine('inf')[0], ok: () => mine('inf').some(u => sel.has(u.id)) },
  { t: 'Sekarang ketuk titik A. Geser layar kalau belum terlihat.', at: () => C.points[0], ok: () => mine('inf').some(u => toP(u, 0)) },
  { t: 'Regu otomatis berlindung di karung pasir. Tunggu bendera A jadi biru.', ok: () => G.pt[0].own === 0 },
  { t: 'Kamu butuh penahan. Beli Senapan mesin di bawah.', el: 'mg', ok: () => mine('mg').length || G.sd[0].q.some(q => q.k === 'mg') },
  { t: 'Senapan mesin datang di markas. Pilih, lalu kirim ke titik B.', at: () => mine('mg').some(u => sel.has(u.id)) ? C.points[1] : mine('mg')[0], ok: () => mine('mg').some(u => toP(u, 1)) },
  { t: 'Kipas biru adalah arah tembaknya. Ia butuh 2,5 detik untuk siap.', ok: () => mine('mg').some(u => u.set >= 1 && nearP(u, 1)) },
  { t: 'Musuh bergerak! Kuasai 2 dari 3 titik sampai poin merah habis.', time: 9, go: 1 },
];
let stepT = 0; function guide() {
  if (step < 0) return; const s = STEP[step]; if (!s) { step = -1; G.hold = 0; $('guide').hidden = true; hud(true); return; } if (s.go) G.hold = 0;
  if (s.time ? G.t - stepT > s.time : s.ok()) { step++; stepT = G.t; if (STEP[step]?.go) G.hold = 0; tone([659, 880], .05); showGuide(); }
}
function showGuide() { const s = STEP[step], e = $('guide'); e.hidden = !s; if (!s) return; e.innerHTML = `<div></div>${G.hold ? '<button id="skip">Lewati panduan</button>' : ''}`; e.firstChild.textContent = s.t; if ($('skip')) $('skip').onclick = () => { step = -1; G.hold = 0; e.hidden = true; hud(true); }; hud(true); }
let tipEnd = 0; function tip(k, t) { if (tips.has(k) || step >= 0 || G.t < tipEnd) return; tips.add(k); tipEnd = G.t + 9; const e = $('guide'); e.hidden = false; e.innerHTML = '<div></div>'; e.firstChild.textContent = t; tone([659], .05); }
function tipsRun() {
  if (step >= 0) return; if (tipEnd && G.t > tipEnd && !$('guide').hidden) $('guide').hidden = true;
  const a = mine(), foe = G.units.filter(u => u.s && u.vis);
  if (a.some(u => u.sup >= C.prone && foe.some(e => e.k === 'mg'))) tip('mg', 'Regumu tiarap kena senapan mesin. Kirim regu lain memutar, di luar kipas merah.');
  if (a.some(u => u.k !== 'tank' && u.hp < U[u.k].hp * .45 && u.st !== 'retreat')) tip('back', 'Regu hampir habis. Pilih, lalu tekan Mundur. Mereka pulih di markas.');
  if (foe.some(u => u.k === 'tank')) tip('tank', 'Tank musuh! Dekati dengan infanteri dari belakang. Mereka melempar granat antitank.');
  if (foe.some(u => u.cov >= 0 && a.some(m => m.k === 'inf' && Sim.D(m, u) < 20))) tip('gren', 'Musuh berlindung. Pilih infanteri, tekan Granat, lalu ketuk musuh.');
  if (G.sd[0].sup >= U.tank.cost && !mine('tank').length) tip('buyt', 'Pasokanmu cukup untuk Tank.');
}

