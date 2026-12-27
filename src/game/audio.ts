import { cam, clamp, hyp } from './core.ts';
import { app } from './state.ts';

// --- sound ---
let ac: AudioContext | null = null, nb: AudioBuffer | null = null; const lastS: Record<string, number> = {};
const wake = () => { if (ac || app.muted) { ac?.resume?.(); return; } try { ac = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch { ac = null; } };
function noise(k: string, x: number, z: number, vol: number, f: number, dur: number, gap = .05) { if (!ac || app.muted || app.mode === 'menu') return; const t = ac.currentTime; if (t - (lastS[k] || -1) < gap) return; lastS[k] = t; const d = hyp(x - cam.x, z - cam.z), v = vol * clamp(1.15 - d / 55, .08, 1), s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.playbackRate.value = .8 + Math.random() * .4; l.type = 'lowpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(Math.max(60, f * .2), t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(l).connect(g).connect(ac.destination); s.start(t, Math.random() * .5, dur); }
function tone(fs: number[], v = .08) { if (!ac || app.muted) return; fs.forEach((f, i) => { const t = ac!.currentTime + i * .11, o = ac!.createOscillator(), g = ac!.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g).connect(ac!.destination); o.start(t); o.stop(t + .23); }); }

export { noise, tone, wake };
