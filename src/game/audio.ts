import { cam, clamp, field, hyp } from './core.ts';
import { app } from './state.ts';
import { UU } from './materials.ts';

// --- sound: CC0 recordings from src/audio (sources in its README) ---
// They ship as files next to index.html and load after the first tap (docs/adr/0001). Until then, or without them, noise() stands in
// `rifle0-1.mp3` is take 1 of sound `rifle0`. play() picks a random take
const FILES = import.meta.glob<string>('../audio/*.mp3', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});
const LOOP: Record<string, number> = { tank: 7, waves: 20, fire: 8 }; // loop length in seconds. The files carry .15 s of padding on both sides, so MP3 encoder delay makes no gap
let seed = (Date.now() % 2147483646) + 1;
const Rn = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}; // not Math.random: the visual tests seed that, and sound must not shift the view's sequence
type Out = Record<'all' | 'sfx' | 'amb' | 'mus', GainNode>;
interface Loop {
  s: AudioBufferSourceNode;
  l: BiquadFilterNode;
  g: GainNode;
  p: StereoPannerNode;
}
let ac: AudioContext | null = null;
let nb: AudioBuffer;
let out: Out;
let voices = 0;
let heat = 0;
let mt = 0;
let farT = 6;
const takes: Record<string, AudioBuffer[]> = {};
const lastS: Record<string, number> = {};
const loops = new Map<string, Loop>();
const tanks = new Map<number, { x: number; z: number; mv: boolean; t: number; pitch: number }>();
interface Propeller {
  oscillators: OscillatorNode[];
  gain: GainNode;
  pan: StereoPannerNode;
}
interface Aircraft {
  x: number;
  z: number;
  secondsUnheard: number;
  propeller: Propeller | null;
}
const aircraft = new Map<number, Aircraft>();
const burning = { x: 0, z: 0, v: 0 };

// --- music: streamed by an <audio> element, because decoded tracks would take about 80 MB ---
const el = new Audio();
const songs: string[] = [];
let song = 0;
const next = () => {
  if (songs.length) {
    el.src = songs[++song % songs.length];
    if (musicOn()) void el.play().catch(() => {});
  }
};
const musicOn = () => !!songs.length && app.mus && !app.muted && !document.hidden;
el.addEventListener('ended', next);
el.addEventListener('error', () => {
  songs.splice(song % songs.length, 1);
  next();
}); // a missing track is dropped, not retried

// Browsers start audio only after a tap or click, so every such handler calls wake()
function wake() {
  if (app.muted) return;
  if (ac) {
    void ac.resume();
    if (musicOn() && el.paused) void el.play().catch(() => {});
    return;
  }
  try {
    const a = new AudioContext();
    ac = a;
    const gain = (to: AudioNode) => {
      const g = a.createGain();
      g.connect(to);
      return g;
    };
    const lim = a.createDynamicsCompressor();
    lim.threshold.value = -14;
    lim.ratio.value = 8;
    lim.attack.value = 0.002;
    lim.release.value = 0.2;
    lim.connect(a.destination);
    const all = gain(lim);
    out = { all, sfx: gain(all), amb: gain(all), mus: gain(all) };
    out.amb.gain.value = 0;
    out.mus.gain.value = 0;
    a.createMediaElementSource(el).connect(out.mus);
    nb = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Rn() * 2 - 1;
    if (window.location.protocol === 'file:') return; // browsers do not let a page opened from disk read other files
    for (const [f, u] of Object.entries(FILES)) {
      const k = f.slice(f.lastIndexOf('/') + 1, -4).split('-')[0];
      if (k === 'music') songs.push(u);
      else
        void fetch(u)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
          .then((b) => a.decodeAudioData(b))
          .then(
            (b) => {
              (takes[k] ??= []).push(b);
            },
            () => {},
          );
    }
    song = (Rn() * songs.length) | 0;
    next();
  } catch {
    ac = null;
  }
}

// What the camera hears from a spot on the map: quieter and duller with distance, panned by screen side
const hear = (x: number, z: number) => {
  const d = hyp(x - cam.x, z - cam.z);
  const { h } = cam;
  return {
    v: clamp(38 / h, 0.6, 1.4) / (1 + (d / 20) ** 2),
    f: Math.max(700, 17000 * Math.exp(-(d + h * 0.3) / 30)),
    p: clamp((x - cam.x) / (h * 0.8), -0.8, 0.8),
  };
};
function chain(b: AudioBuffer, to: AudioNode) {
  const s = ac!.createBufferSource();
  const l = ac!.createBiquadFilter();
  const g = ac!.createGain();
  const p = ac!.createStereoPanner();
  s.buffer = b;
  l.type = 'lowpass';
  s.connect(l).connect(g).connect(p).connect(to);
  return { s, l, g, p };
}
// Synthesized stand-in: volume, filter Hz, seconds, shortest gap. Sounds not listed stay silent
const SYN: Record<string, [number, number, number, number]> = {
  cannon: [0.5, 1400, 0.5, 0.05],
  mg: [0.16, 2600, 0.09, 0.085],
  rifle: [0.12, 3400, 0.12, 0.07],
  boom: [0.5, 900, 0.8, 0.08],
  parachute: [0.2, 1500, 0.45, 0.3],
  landing: [0.35, 420, 0.3, 0.3],
};
function noise(k: string, x: number, z: number) {
  const n = SYN[k.replace(/\d$/, '')];
  if (!n) return;
  const [vol, f, dur, gap] = n;
  const t = ac!.currentTime;
  const id = `syn${k}`;
  if (t - (lastS[id] ?? -9) < gap) return;
  lastS[id] = t;
  const { s, l, g, p } = chain(nb, out.sfx);
  const e = hear(x, z);
  s.playbackRate.value = 0.8 + Rn() * 0.4;
  p.pan.value = e.p;
  l.frequency.setValueAtTime(f, t);
  l.frequency.exponentialRampToValueAtTime(Math.max(60, f * 0.2), t + dur);
  g.gain.setValueAtTime(vol * clamp(1.15 - hyp(x - cam.x, z - cam.z) / 55, 0.08, 1), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.onended = () => p.disconnect();
  s.start(t, Rn() * 0.5, dur);
}
interface Opt {
  gap?: number;
  key?: string;
  rate?: number;
  late?: number;
} // gap: shortest time between two sounds with the same key
function play(
  k: string,
  x: number,
  z: number,
  vol: number,
  { gap = 0.05, key = k, rate = 0.95 + Rn() * 0.1, late = 0 }: Opt = {},
) {
  if (!ac || app.muted || !app.sfx || app.mode === 'menu') return;
  if (!takes[k]) {
    noise(k, x, z);
    return;
  }
  const t = ac.currentTime;
  if (t - (lastS[key] ?? -9) < gap) return;
  const e = hear(x, z);
  const v = vol * e.v;
  if (v < 0.006 || voices > 44) return;
  lastS[key] = t;
  const c = chain(takes[k][(Rn() * takes[k].length) | 0], out.sfx);
  c.s.playbackRate.value = rate;
  c.l.frequency.value = e.f;
  c.g.gain.value = v;
  c.p.pan.value = e.p;
  voices++;
  c.s.onended = () => {
    voices--;
    c.p.disconnect();
  };
  c.s.start(t + late);
}
const rifle = (s: number, x: number, z: number) => {
  heat = Math.min(1, heat + 0.05);
  for (let i = Rn() < 0.6 ? 2 : 1; i--;)
    play(`rifle${s}`, x, z, 0.5, { gap: 0, rate: 0.92 + Rn() * 0.14, late: Rn() * 0.3 });
};
// The sim reports a machine gun a few times a second. Two rounds per report give a real rate of fire, about 600 a minute
const burst = (s: number, x: number, z: number, key: string, every: number) => {
  heat = Math.min(1, heat + 0.05);
  for (const i of [0, 1])
    play(`mg${s}`, x, z, 0.42, {
      gap: 0,
      key,
      rate: (s ? 0.9 : 1) + Rn() * 0.04,
      late: (i * every) / 2 + Rn() * 0.008,
    });
};
const explode = (x: number, z: number, big: boolean) => {
  heat = Math.min(1, heat + 0.3);
  play('boom', x, z, big ? 0.8 : 0.45, { gap: 0.06, rate: (big ? 0.9 : 1.2) + Rn() * 0.15 });
};
const fallen = (x: number, z: number) => {
  play('die', x, z, 0.42, { gap: 0.35, rate: 0.9 + Rn() * 0.18 });
  play('fall', x, z, 0.35, { gap: 0.2, late: 0.45 });
};

// Called every frame by fx.ts for each visible tank and each fire. mix() turns them into loops
const engine = (id: number, x: number, z: number, mv: boolean, pitch = 1) => {
  tanks.set(id, { x, z, mv, t: 0, pitch });
};
const fly = (id: number, x: number, z: number) => {
  aircraft.set(id, { propeller: aircraft.get(id)?.propeller ?? null, x, z, secondsUnheard: 0 });
};
const PROPELLER_HERTZ = [71, 74.5, 142];
const PROPELLER_FILTER_HERTZ = 520;
const PROPELLER_VOLUME = 0.11;
const SECONDS_UNTIL_FADING = 0.3;
const FADE_SECONDS = 0.2;
const PAN_SECONDS = 0.1;
const SECONDS_UNTIL_SILENT = 2;
function startPropeller(context: AudioContext): Propeller {
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const pan = context.createStereoPanner();
  filter.type = 'lowpass';
  filter.frequency.value = PROPELLER_FILTER_HERTZ;
  gain.gain.value = 0;
  filter.connect(gain).connect(pan).connect(out.sfx);
  const oscillators = PROPELLER_HERTZ.map((hertz) => {
    const oscillator = context.createOscillator();
    oscillator.type = 'sawtooth';
    oscillator.frequency.value = hertz;
    oscillator.connect(filter);
    oscillator.start();
    return oscillator;
  });
  return { oscillators, gain, pan };
}
function stopPropeller({ oscillators, pan }: Propeller) {
  oscillators.forEach((oscillator) => oscillator.stop());
  pan.disconnect();
}
function mixAircraft(context: AudioContext, seconds: number) {
  for (const [id, plane] of aircraft) {
    plane.secondsUnheard += seconds;
    plane.propeller ??= startPropeller(context);
    const { gain, pan } = plane.propeller;
    const { v, p } = hear(plane.x, plane.z);
    const isGone = plane.secondsUnheard > SECONDS_UNTIL_FADING;
    gain.gain.setTargetAtTime(isGone ? 0 : PROPELLER_VOLUME * v, context.currentTime, FADE_SECONDS);
    pan.pan.setTargetAtTime(p, context.currentTime, PAN_SECONDS);
    if (plane.secondsUnheard < SECONDS_UNTIL_SILENT) continue;
    stopPropeller(plane.propeller);
    aircraft.delete(id);
  }
}
const burn = (x: number, z: number, k: number) => {
  const v = k * hear(x, z).v;
  if (v > burning.v) Object.assign(burning, { x, z, v });
};
function loop(id: string, k: string, to: AudioNode, vol: number, x: number, z: number, rate = 1) {
  let c = loops.get(id);
  if (!c) {
    if (vol <= 0 || !takes[k]) return;
    c = chain(takes[k][0], to);
    Object.assign(c.s, { loop: true, loopStart: 0.1, loopEnd: 0.1 + LOOP[k] });
    c.g.gain.value = 0;
    c.s.start(0, 0.1 + Rn() * LOOP[k] * 0.9);
    loops.set(id, c);
  }
  const t = ac!.currentTime;
  const e = hear(x, z);
  c.g.gain.setTargetAtTime(vol, t, 0.25);
  c.l.frequency.setTargetAtTime(e.f, t, 0.2);
  c.p.pan.setTargetAtTime(e.p, t, 0.2);
  c.s.playbackRate.setTargetAtTime(rate, t, 0.35);
}
// Levels, loops and music, 10 times a second
function mix(dt: number) {
  if (!ac) return;
  mt += dt;
  if (mt < 0.1) return;
  const d = mt;
  const t = ac.currentTime;
  const inMenu = app.mode === 'menu';
  const on = inMenu || app.mode === 'play';
  const set = (g: GainNode, v: number, s = 0.3) => g.gain.setTargetAtTime(v, t, s);
  mt = 0;
  heat *= Math.exp(-d / 2.5);
  if (app.muted) {
    if (ac.state === 'running') void ac.suspend();
    el.pause();
    return;
  }
  set(out.sfx, app.mode === 'pause' ? 0 : app.sfx, 0.08);
  set(out.amb, on ? app.amb : 0);
  let musicLevel = 0.16;
  if (inMenu) musicLevel = 0.3;
  else if (on) musicLevel = 0.34 - 0.16 * heat;
  set(out.mus, app.mus * musicLevel, 0.5);
  if (musicOn()) {
    if (el.paused && ac.state === 'running') void el.play().catch(() => {});
  } else if (!el.paused && out.mus.gain.value < 0.01) el.pause();
  if (!on) {
    for (const c of loops.values()) set(c.g, 0);
    for (const { propeller } of aircraft.values()) if (propeller) set(propeller.gain, 0);
    return;
  }
  for (const [id, k] of tanks) {
    k.t += d;
    const gone = k.t > 0.4;
    loop(
      `tank${id}`,
      'tank',
      out.sfx,
      gone ? 0 : (k.mv ? 0.1 : 0.045) * hear(k.x, k.z).v,
      k.x,
      k.z,
      (k.mv ? 1 : 0.72) * k.pitch,
    );
    if (k.t > 2) {
      const c = loops.get(`tank${id}`);
      c?.s.stop();
      c?.p.disconnect();
      loops.delete(`tank${id}`);
      tanks.delete(id);
    }
  }
  mixAircraft(ac, d);
  loop('fire', 'fire', out.amb, burning.v * 0.2, burning.x, burning.z);
  burning.v = 0;
  const metresTowardsSea = cam.z * UU.uTurn.value;
  const wavesFadeInFrom = field.halfDepth - 49;
  loop(
    'waves',
    'waves',
    out.amb,
    0.6 + 1.1 * clamp((metresTowardsSea - wavesFadeInFrom) / 40, 0, 1),
    cam.x,
    cam.z,
  );
  farT -= d;
  if (farT < 0 && takes.far && app.amb) {
    farT = 5 + Rn() * 10;
    const c = chain(takes.far[(Rn() * takes.far.length) | 0], out.amb);
    c.s.playbackRate.value = 0.8 + Rn() * 0.3;
    c.l.frequency.value = 900 + Rn() * 900;
    c.g.gain.value = 0.12 + Rn() * 0.16;
    c.p.pan.value = Rn() * 1.6 - 0.8;
    c.s.onended = () => c.p.disconnect();
    c.s.start();
  }
}
// Frames stop in a hidden tab, so mix() cannot fade the sound there
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) {
    void ac.suspend();
    el.pause();
  } else if (!app.muted) void ac.resume();
});
function tone(fs: number[], v = 0.08) {
  if (!ac || app.muted || !app.sfx) return;
  const volume = v * app.sfx;
  fs.forEach((f, i) => {
    const t = ac!.currentTime + i * 0.11;
    const o = ac!.createOscillator();
    const g = ac!.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g).connect(out.all);
    o.start(t);
    o.stop(t + 0.23);
  });
}

export { burn, burst, engine, explode, fallen, fly, mix, play, rifle, tone, wake };
