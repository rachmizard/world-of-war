const $ = i => document.getElementById(i), C = CFG, U = C.U, T = window.THREE, SC = ['#4aa8ff', '#ff5b3a'], KS = ['inf', 'mg', 'tank'];
const store = { get(k) { try { return JSON.parse(localStorage.getItem('wow.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('wow.' + k, JSON.stringify(v)); } catch {} } };
const hyp = Math.hypot, TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = Sim.clamp, wrap = Sim.wrap;
let seedR = 7; const rr = () => { const v = Math.sin(seedR++ * 127.1) * 43758.5453; return v - Math.floor(v); };
let G = null, mode = 'menu', sel = new Set(), aim = false, diff = store.get('diff') || 'mudah', step = -1, tips = new Set(), acc = 0, last = 0, shake = 0, muted = !!store.get('mute');

if (!T) { $('b1').textContent = 'Three.js gagal dimuat. Cek koneksi lalu muat ulang.'; throw new Error('three'); }
let ren; try { ren = new T.WebGLRenderer({ canvas: $('gl'), antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) { $('b1').textContent = 'Browser ini tidak mendukung WebGL.'; throw e; }
const scene = new T.Scene(), cam3 = new T.PerspectiveCamera(50, 1, 4, 430), cam = { x: 0, z: 20, h: 44 }; ren.autoClear = true; ren.outputEncoding = T.LinearEncoding; ren.toneMapping = T.NoToneMapping;
if (!ren.capabilities.isWebGL2) { $('b1').textContent = 'Grafis ini butuh WebGL 2. Coba browser lain.'; throw new Error('webgl2'); }
const sun = new T.DirectionalLight(new T.Color(1, .8, .56), 3.1); sun.castShadow = true; scene.add(sun, sun.target); sun.shadow.bias = -.0004; Object.assign(sun.shadow.camera, { near: 10, far: 170 }); ren.shadowMap.enabled = true; ren.shadowMap.type = T.BasicShadowMap;
const AUTO = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700 ? 'mid' : 'high';
