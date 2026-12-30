import * as T from 'three';
import { TAU, clamp, field, hyp, lerp, ren, scene } from './core.ts';

// ===== GRAPHICS ENGINE =====
// Graphics tiers. sq shadows, ao/fog sample counts, refl reflection scale, bloom level count
const QS = {
  low: {
    n: 'Ringan',
    pr: 1,
    sh: 1024,
    sq: 0,
    tri: 0,
    msaa: 0,
    ao: 0,
    fog: 0,
    refl: 0,
    smoke: 1,
    every: 1,
    bloom: 3,
    grass: 1500,
  },
  mid: {
    n: 'Sedang',
    pr: 1.5,
    sh: 1536,
    sq: 1,
    tri: 0,
    msaa: 0,
    ao: 6,
    fog: 7,
    refl: 0.4,
    smoke: 0.5,
    every: 2,
    bloom: 4,
    grass: 5000,
  },
  high: {
    n: 'Tinggi',
    pr: 2,
    sh: 2048,
    sq: 2,
    tri: 1,
    msaa: 1,
    ao: 11,
    fog: 14,
    refl: 0.6,
    smoke: 0.5,
    every: 1,
    bloom: 5,
    grass: 15000,
  },
};
const WY = -0.45;
const { width, depth, halfWidth, halfDepth } = field;
const groundReach = { x: halfWidth + 25, z: halfDepth + 31 };
const sandEdge = field.sectors[0].north;
const glslFloat = (value: number) => value.toFixed(2);
const SEA_SHARE = `sst(${glslFloat(halfDepth - 8)},${glslFloat(halfDepth - 2)},p.y)`;
const SHINGLE_SHARE = `sst(${glslFloat(sandEdge - 3.6)},${glslFloat(sandEdge - 2.4)},alongShore)*sst(${glslFloat(sandEdge + 3)},${glslFloat(sandEdge + 0.6)},alongShore)`;
const WET_SAND_SHARE = `sst(${glslFloat(halfDepth - 23)},${glslFloat(halfDepth - 13)},p.y+(n2-.5)*9.)`;
const SUN = new T.Vector3(-0.62, 0.6, -0.4).normalize();
const SUNC = new T.Color(1, 0.9, 0.77);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// --- procedural noise in GLSL ---
const SST =
  'float sst(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n';
const NOISE = `${SST}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s/.9375;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const PEBBLES = `
vec3 pebbles(vec2 p){vec2 cell=floor(p),inside=fract(p);float nearest=9.,tone=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 o=vec2(i,j);float h=h21(cell+o);vec2 d=o+.5+.4*vec2(h*2.-1.,fract(h*37.)*2.-1.)-inside;float r=dot(d,d);if(r<nearest){nearest=r;tone=h;}}return mix(vec3(.21,.185,.15),vec3(.40,.36,.29),fract(tone*13.))*mix(1.05,.5,sst(.12,.42,nearest));}
`;
const CAUS = `
float caus(vec2 p,float t){float c=0.;mat2 r=mat2(.8,.6,-.6,.8);vec2 q=p;for(int i=0;i<3;i++){q=r*q*1.25+vec2(sin(t*.7+q.y*1.7),cos(t*.6+q.x*1.9))*.42;float a=1.-abs(sin(q.x+t*.35)*sin(q.y-t*.3));c+=pow(a,7.);}return c*.62;}
`;

// --- soft sun shadows: blurrier farther from the object (PCSS) ---
{
  let s = T.ShaderChunk.shadowmap_pars_fragment;
  const a = s.indexOf('float getShadow(');
  const b = s.indexOf('if ( frustumTest ) {', a);
  const c = s.indexOf('return mix( 1.0, shadow, shadowIntensity );', b);
  if (Math.min(a, b, c) < 0) throw new Error('Three.js changed its shadow shader');
  s = `${s.slice(0, a)}
#ifndef SQ
#define SQ 1
#endif
float sIgn(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float pcss(sampler2D m,vec3 c,float u){
  float a=sIgn(gl_FragCoord.xy)*6.2832,z=0.,n=0.;const int BL=SQ==2?10:SQ==1?6:4,PC=SQ==2?18:SQ==1?10:6;
  for(int i=0;i<BL;i++){float r=sqrt((float(i)+.5)/float(BL)),t=float(i)*2.39996+a;float d=unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(t),sin(t))*r*u*.8));if(d<c.z){z+=d;n+=1.;}}
  if(n<.5)return 1.;
  float w=clamp((c.z-z/n)*160.*.075,.05,.85)*u,s=0.;
  for(int i=0;i<PC;i++){float r=sqrt((float(i)+.5)/float(PC)),t=float(i)*2.39996+a+1.7;s+=step(c.z,unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(t),sin(t))*r*w)));}
  return s/float(PC);
}
${s.slice(
  a,
  b,
)}if ( frustumTest ) { shadow = pcss( shadowMap, shadowCoord.xyz, shadowRadius );\n}\n${s.slice(
    c,
  )}`;
  T.ShaderChunk.shadowmap_pars_fragment = s;
}

// --- procedural detail textures: normal (RG), roughness (B), cavity (A) ---
// layers: 0 grass, 1 soil, 2 sand, 3 stone, 4 metal, 5 cloth, 6 wood, 7 leaf, 8 water, 9 roof tile. LSC is the scale of each layer
const LSC = [0.42, 0.3, 0.22, 0.4, 0.55, 1.5, 0.7, 1.1, 0.12, 0.62];
const detail = (() => {
  const N = 256;
  const L = 10;
  const out = new Uint8Array(N * N * 4 * L);
  const H = new Float32Array(N * N);
  const Q = new Float32Array(N * N);
  const hs = (x: number, y: number, s: number) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const tn = (u: number, v: number, px: number, py: number, s: number) => {
    const x = u * px;
    const y = v * py;
    const i = Math.floor(x);
    const j = Math.floor(y);
    let f = x - i;
    let g = y - j;
    f = f * f * (3 - 2 * f);
    g = g * g * (3 - 2 * g);
    const a = i % px;
    const b = (i + 1) % px;
    const c = j % py;
    const d = (j + 1) % py;
    return lerp(lerp(hs(a, c, s), hs(b, c, s), f), lerp(hs(a, d, s), hs(b, d, s), f), g);
  };
  const fbm = (u: number, v: number, p: number, s: number, o = 4) => {
    let r = 0;
    let a = 0.5;
    let t = 0;
    for (let i = 0; i < o; i++) {
      const period = p * 2 ** i;
      r += a * tn(u, v, period, period, s + i);
      t += a;
      a *= 0.5;
    }
    return r / t;
  };
  const worley = (u: number, v: number, p: number, s: number) => {
    const x = u * p;
    const y = v * p;
    const i = Math.floor(x);
    const j = Math.floor(y);
    let a = 9;
    let b = 9;
    for (let dy = -1; dy < 2; dy++)
      for (let dx = -1; dx < 2; dx++) {
        const cx = i + dx;
        const cy = j + dy;
        const wx = (cx + p) % p;
        const wy = (cy + p) % p;
        const d = hyp(cx + hs(wx, wy, s) - x, cy + hs(wx, wy, s + 9) - y);
        if (d < a) {
          b = a;
          a = d;
        } else if (d < b) b = d;
      }
    return [a, b];
  };
  // each layer: [height 0..1, roughness 0..1]
  const F: ((u: number, v: number) => [number, number])[] = [
    (u, v) => {
      const h = fbm(u, v, 24, 1, 3) * 0.6 + tn(u, v, 90, 34, 5) * 0.4;
      return [h, 0.62 - h * 0.2];
    },
    (u, v) => {
      const w = worley(u, v, 26, 11);
      const p = smooth(0.34, 0.08, w[0]) * smooth(0.45, 0.75, tn(u, v, 11, 11, 3));
      const h = fbm(u, v, 7, 13, 6) * 0.94 + p * 0.06;
      return [h * 0.9 + tn(u, v, 120, 120, 17) * 0.1, 0.66 - p * 0.1];
    },
    (u, v) => {
      const k = fbm(u, v, 5, 21, 3);
      const h = 0.5 + 0.5 * Math.sin((v * 13 + k * 2.2) * TAU);
      return [h * 0.26 + fbm(u, v, 6, 26, 3) * 0.45 + fbm(u, v, 64, 24, 2) * 0.3, 0.62];
    },
    (u, v) => {
      const w = worley(u, v, 6, 31);
      const c = smooth(0.0, 0.07, w[1] - w[0]);
      const h = fbm(u, v, 8, 33, 5);
      return [h * 0.7 * (0.55 + 0.45 * c) + 0.22 * c, 0.45 + h * 0.3];
    },
    (u, v) => {
      const d = fbm(u, v, 4, 41, 2);
      const c = smooth(0.6, 0.68, fbm(u, v, 14, 43, 4));
      const sc = smooth(0.9, 0.97, tn(u, v, 7, 150, 47)) * smooth(0.5, 0.7, tn(u, v, 9, 9, 48));
      return [
        0.62 + d * 0.22 - c * 0.28 - sc * 0.16 + tn(u, v, 128, 128, 49) * 0.035,
        0.42 + c * 0.38 + d * 0.16 - sc * 0.25,
      ];
    },
    (u, v) => {
      const a = Math.sin(u * TAU * 42) * Math.sin(v * TAU * 42);
      const f = fbm(u, v, 4, 51, 3);
      return [0.45 + a * 0.16 + f * 0.55 - 0.2, 0.55 + a * 0.1];
    },
    (u, v) => {
      const f = tn(u + 0.04 * tn(u, v, 4, 4, 60), v, 46, 5, 61);
      const g = tn(u, v, 100, 9, 62);
      return [f * 0.6 + g * 0.4, 0.4 + f * 0.4];
    },
    (u, v) => {
      const a = Math.abs(((u * 4) % 1) - 0.5) * 2;
      const b = Math.abs(((v * 14 + a * 2.2) % 1) - 0.5) * 2;
      return [
        0.5 + smooth(0.8, 1, a) * 0.4 + smooth(0.72, 1, b) * 0.16 + fbm(u, v, 16, 71, 2) * 0.12,
        0.36 + b * 0.16,
      ];
    },
    (u, v) => {
      const h = fbm(u, v, 5, 81, 4);
      return [1 - Math.abs(h * 2 - 1), 0.5];
    },
    (u, v) => {
      const r = v * 8;
      const k = Math.floor(r);
      const x = u * 6 + (k % 2) * 0.5;
      const fx = x - Math.floor(x);
      const fy = r - k;
      const e = Math.min(smooth(0, 0.07, fx), smooth(1, 0.93, fx)) * smooth(0, 0.14, fy);
      return [
        e * (0.55 + 0.3 * (1 - fy)) + fbm(u, v, 24, 91, 3) * 0.2,
        0.5 + hs(Math.floor(x) % 6, k, 92) * 0.25,
      ];
    },
  ];
  const ST = [2.6, 3.2, 1.5, 3.4, 2.2, 1.5, 2.6, 1.6, 2.6, 3.4];
  for (let l = 0; l < L; l++) {
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const [h, r] = F[l](x / N, y / N);
        H[x + y * N] = h;
        Q[x + y * N] = r;
      }
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const g = (a: number, b: number) => H[((a + N) % N) + ((b + N) % N) * N];
        const dx = (g(x - 1, y) - g(x + 1, y)) * ST[l] * 2;
        const dy = (g(x, y - 1) - g(x, y + 1)) * ST[l] * 2;
        const q = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const o = (x + y * N + l * N * N) * 4;
        out[o] = (dx * q * 0.5 + 0.5) * 255;
        out[o + 1] = (dy * q * 0.5 + 0.5) * 255;
        out[o + 2] = clamp(Q[x + y * N], 0, 1) * 255;
        out[o + 3] = clamp(H[x + y * N], 0, 1) * 255;
      }
  }
  const t = new T.DataArrayTexture(out, N, N, L);
  t.format = T.RGBAFormat;
  t.type = T.UnsignedByteType;
  t.wrapS = T.RepeatWrapping;
  t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
})();

// shared uniforms
const UU: Record<string, T.IUniform> = {
  uT: { value: 0 },
  uDet: { value: detail },
  uSc: { value: LSC },
  uFl: { value: [new T.Vector4(), new T.Vector4()] },
  uSunC: { value: SUNC.clone().multiplyScalar(3.1) },
  uMask: { value: null },
  uStamp: { value: null },
  uRefl: { value: null },
  uRM: { value: new T.Matrix4() },
  uRon: { value: 0 },
  uTurn: { value: 1 },
  uSceneDepth: { value: null },
  uSmokePixel: { value: new T.Vector2() },
  uTestsSceneDepth: { value: false },
};
type StdMat = T.MeshStandardMaterial & { defines: Record<string, unknown> }; // the typings leave out defines
const mats: StdMat[] = []; // materials that change with the graphics tier
const FRAG0 = `
precision highp sampler2DArray;
uniform sampler2DArray uDet;uniform float uT,uSc[10];uniform vec4 uFl[2];uniform vec3 uSunC;varying vec3 vWP;
${NOISE}${CAUS}`;
// extra light after the BRDF: translucency (SSS), Fresnel rim, explosion flash
const LIT = `
{ vec3 V=geometryViewDir,Ls=directLight.direction,sunL=directLight.color*RECIPROCAL_PI;vec3 sc=mix(uSunC,sunL,.8);
  #ifdef SSS
  float bk=pow(saturate(dot(V,-normalize(Ls+normal*.4))),2.5)*1.5+saturate(dot(-normal,Ls))*.6+.10;
  reflectedLight.directDiffuse+=sc*bk*SSS*(diffuseColor.rgb*vec3(1.25,1.15,.55)+diffuseColor.rgb*diffuseColor.rgb);
  #endif
  float fr=pow(1.-saturate(dot(normal,V)),3.2);
  reflectedLight.directSpecular+=(sc*(.35+.65*saturate(dot(Ls,-V)+.6))+vec3(.25,.4,.6))*fr*RIM;
  vec3 nW=inverseTransformDirection(normal,viewMatrix);
  for(int i=0;i<2;i++){vec3 d=uFl[i].xyz-vWP;float a=uFl[i].w/(1.+dot(d,d)*.22);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.52,.18)*a*(.25+.75*saturate(dot(nW,normalize(d))));}
}`;
// general material: texture layer, roughness, metalness and SSS come from each model vertex
interface UberOpt {
  two?: number;
  env?: number;
  rim?: number;
  wind?: number;
  sss?: number;
  mud?: number;
  rust?: number;
}
function uber(o: UberOpt = {}) {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side: o.two ? T.DoubleSide : T.FrontSide,
    envMap: scene.environment,
    envMapIntensity: o.env ?? 0.85,
  }) as StdMat;
  if (o.two) m.shadowSide = T.DoubleSide;
  Object.assign(m.defines, { RIM: (o.rim ?? 0.1).toFixed(3) });
  if (o.wind) m.defines.WIND = 1;
  if (o.sss !== 0) m.defines.SSS = 'vM.w';
  if (o.mud) m.defines.MUD = 1;
  m.defines.RUST = (o.rust ?? 0.7).toFixed(2);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, UU);
    s.vertexShader = `attribute vec4 aM;attribute vec2 aN;varying vec4 vM;varying vec2 vE;varying vec3 vOP,vON,vWP;varying mat3 vNM;uniform float uT;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vM=aM;vE=aN;vON=objectNormal;mat3 iM=mat3(1.);vec3 ip=vec3(0.);float is=1.;
      #ifdef USE_INSTANCING
      iM=mat3(instanceMatrix);ip=instanceMatrix[3].xyz;is=length(iM[0]);
      #endif
      vOP=position*is;
      #ifdef WIND
      vec3 wp=iM*position+ip;float g=sin(uT*1.2+ip.x*.21+ip.z*.17)*.55+sin(uT*3.1+wp.x*.9+wp.z*.8)*.22+.3;
      transformed+=transpose(iM)*vec3(g,-abs(g)*.18,g*.4)*aN.y/(is*is);
      #endif
      vNM=normalMatrix*iM/is;vWP=(modelMatrix*vec4(iM*transformed+ip,1.)).xyz;`,
    )}`;
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${
          FRAG0
        }varying vec4 vM;varying vec2 vE;varying vec3 vOP,vON;varying mat3 vNM;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec4 dt;vec3 dn;float rgh,mtl=vM.z;{
        float L=floor(vM.x+.5);vec3 bw=pow(abs(normalize(vON)),vec3(5.));bw/=dot(bw,vec3(1.));vec3 q=vOP*uSc[int(L)];
        #ifdef TRI
        vec4 a=texture(uDet,vec3(q.zy,L)),b=texture(uDet,vec3(q.xz,L)),c=texture(uDet,vec3(q.xy,L));
        dt=a*bw.x+b*bw.y+c*bw.z;dn=vec3(0.,a.g*2.-1.,a.r*2.-1.)*bw.x+vec3(b.r*2.-1.,0.,b.g*2.-1.)*bw.y+vec3(c.rg*2.-1.,0.)*bw.z;
        #else
        if(bw.y>=bw.x&&bw.y>=bw.z){dt=texture(uDet,vec3(q.xz,L));dn=vec3(dt.r*2.-1.,0.,dt.g*2.-1.);}else if(bw.x>bw.z){dt=texture(uDet,vec3(q.zy,L));dn=vec3(0.,dt.g*2.-1.,dt.r*2.-1.);}else{dt=texture(uDet,vec3(q.xy,L));dn=vec3(dt.rg*2.-1.,0.);}
        #endif
        float g=vn(vWP.xz*.8+vWP.y*1.3)*.6+vn(vWP.xz*3.1-vWP.y*2.)*.4;
        diffuseColor.rgb*=mix(.55,1.18,dt.a)*(.8+.4*g);rgh=clamp(vM.y+(dt.b-.5)*.7+(g-.5)*.12,.06,1.);
        if(L==4.){float ch=sst(.62,.8,dt.b);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.07,.04)*(.6+g),ch*RUST);mtl*=1.-ch*.7;}
        #ifdef MUD
        float md=sst(1.05,.05,vOP.y+(g-.5)*1.1);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.1,.055)*(.7+.6*g),md*.72);rgh=mix(rgh,.92,md*.7);mtl*=1.-md*.8;
        #endif
      }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mtl;')
      .replace(
        '#include <normal_fragment_maps>',
        'normal=normalize(vNM*(normalize(vON)+dn*.85))*faceDirection;',
      )
      .replace(
        '#include <aomap_fragment>',
        `${LIT}
      { float oc=vE.x*mix(.5,1.,dt.a);reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc*oc; }
      #ifndef WIND
      totalEmissiveRadiance+=vColor*vE.y;
      #endif`,
      );
  };
  m.customProgramCacheKey = () => `uber${JSON.stringify(o)}`;
  mats.push(m);
  return m;
}
// ground: grass, soil and sand mixed by noise, then wetness and caustics near water
function groundMat() {
  const m = new T.MeshStandardMaterial({
    roughness: 1,
    metalness: 0,
    envMap: scene.environment,
    envMapIntensity: 0.75,
  }) as StdMat;
  m.defines.RIM = '.02';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, UU);
    s.vertexShader = `attribute vec4 land;varying vec4 vLand;varying vec3 vWP;varying mat3 vNM;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvWP=position;vNM=normalMatrix;vLand=land;',
    )}`;
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${
          FRAG0
        }${PEBBLES}varying vec4 vLand;varying mat3 vNM;uniform sampler2D uMask,uStamp;uniform float uTurn;`,
      )
      .replace(
        '#include <color_fragment>',
        `
      // p is the place in the scenery, which is turned around for Germany. Stamps stay in the world
      vec2 sp=vWP.xz,p=sp*uTurn;vec4 mk=texture2D(uMask,vec2((p.x+${glslFloat(groundReach.x)})/${glslFloat(2 * groundReach.x)},(${glslFloat(groundReach.z)}-p.y)/${glslFloat(2 * groundReach.z)}));vec4 st=vec4(0.);if(abs(sp.x)<${glslFloat(halfWidth)}&&abs(sp.y)<${glslFloat(halfDepth)})st=texture2D(uStamp,vec2((sp.x+${glslFloat(halfWidth)})/${glslFloat(width)},(${glslFloat(halfDepth)}-sp.y)/${glslFloat(depth)}));
      vec4 dg=texture(uDet,vec3(p*.42,0.)),dd=texture(uDet,vec3(p*.3,vLand.y>.5?3.:1.)),ds=texture(uDet,vec3(p*.2,2.)),d2=texture(uDet,vec3(p*.071+.3,1.));
      float n1=fb(p*.085),n2=fb(p*.37+9.),wd=vWP.y-(${WY.toFixed(2)});
      float sd=sst(${glslFloat(sandEdge - 2)},${glslFloat(sandEdge + 2)},p.y+(n2-.5)*4.+(ds.a-.5)*2.);
      float rd=sst(.34,.62,mk.r*(.72+.5*n2)+(dd.a-dg.a)*.24+sst(.66,.8,n1)*.35);
      vec3 gr=mix(vec3(.052,.088,.024),vec3(.125,.165,.048),n1);gr=mix(gr,vec3(.20,.19,.085),sst(.52,.8,n2)*.6);gr*=mix(.45,1.35,dg.a);
      vec3 di=mix(vec3(.150,.092,.045),vec3(.330,.225,.125),d2.a*.5+n2*.5)*mix(.5,1.3,dd.a);
      float turf=sst(.3,.7,vLand.x+(n2-.5)*.5),paved=sst(.4,.6,vLand.y),wheat=sst(.3,.6,vLand.z+(n2-.5)*.3),furrows=sst(.3,.6,vLand.w+(n2-.5)*.3);
      gr=mix(gr,mix(vec3(.105,.112,.040),vec3(.265,.215,.095),n1*.55+n2*.45)*mix(.55,1.3,dg.a),turf);
      gr=mix(gr,vec3(.46,.315,.095)*(.82+.18*sin(p.x*4.2))*mix(.7,1.2,dg.a),wheat);
      gr=mix(gr,vec3(.175,.108,.060)*(.68+.32*sin(p.x*5.2))*mix(.6,1.25,dg.a),furrows);
      di=mix(di,vec3(.43,.335,.205)*mix(.55,1.25,dd.a),turf*.8);
      di=mix(di,vec3(.235,.225,.21)*mix(.35,1.35,dd.a)*(.8+.4*n2),paved);
      vec3 sn=mix(vec3(.40,.33,.23),vec3(.54,.46,.33),n2)*mix(.75,1.12,ds.a);
      diffuseColor.rgb=mix(mix(gr,di,rd),sn,sd);vec4 dt=mix(mix(dg,dd,rd),ds,sd);
      float cr=sst(.15,.7,mk.g+(dd.a-.5)*.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.056,.032)*mix(.6,1.5,dd.a),cr*.85);dt=mix(dt,dd,cr);
      float alongShore=p.y+(n2-.5)*2.4,shingle=${SHINGLE_SHARE};if(shingle>0.)diffuseColor.rgb=mix(diffuseColor.rgb,pebbles(p*7.)*mix(.8,1.15,ds.a),shingle*(1.-cr));
      float tr=st.g;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.048,.032,.018),tr*.82);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.015,.012)*(.6+dd.a),clamp(st.r*(.55+.7*n2),0.,1.)*.92);
      float rgh=clamp(.86+(dt.b-.5)*.5,.3,1.),wet=sst(.34,.02,wd+(dt.a-.5)*.14);
      float wetSand=sd*${WET_SAND_SHARE}*(1.-wet);diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.44,.48),wetSand);rgh=mix(rgh,mix(.55,.36,sst(.45,.7,n2)),wetSand);
      diffuseColor.rgb*=mix(1.,.40,wet);rgh=mix(rgh,.16,wet*wet);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=0.;')
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n{vec3 wn=inverseTransformDirection(normal,viewMatrix);vec2 dn=(dt.rg*2.-1.)*mix(1.05,.35,wet)*(1.-sd*.45)*(1.-wetSand*.6)+(d2.rg*2.-1.)*.5*(1.-wet);dn.x+=st.g*sin(p.y*16.)*.25;dn*=uTurn;normal=normalize(vNM*normalize(wn+vec3(dn.x,0.,dn.y)));}',
      )
      .replace(
        '#include <aomap_fragment>',
        `${LIT}
      { float oc=(1.-mk.b)*mix(.5,1.,dt.a);reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc;reflectedLight.directDiffuse*=mix(1.,oc,.35);
        if(wd<0.){float c=caus(p*1.35,uT)*exp(wd*.75)*sst(0.,-.10,wd);reflectedLight.directDiffuse+=directLight.color*RECIPROCAL_PI*mix(diffuseColor.rgb,vec3(.30,.42,.36),.5)*c*mix(.25,1.05,${SEA_SHARE});} }`,
      );
  };
  m.customProgramCacheKey = () => 'ground';
  mats.push(m);
  return m;
}

// --- sky: used for reflections and ambient light ---
const SKYF = `
vec3 sky(vec3 d,float t){float h=max(d.y,0.);vec3 c=mix(vec3(.84,.87,.90),vec3(.34,.50,.73),pow(sst(0.,.75,h),.55));vec3 s=vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)});float k=max(dot(d,s),0.);
  c+=vec3(1.,.84,.62)*(pow(k,6.)*.3+pow(k,60.)*1.1);vec2 q=d.xz/(h+.18)*1.4+t*.012;float n=sst(.46,.78,fb(q));c=mix(c,mix(vec3(.64,.68,.73),vec3(1.34,1.28,1.18),pow(k,2.)*.7+.3),n*.85*sst(.02,.2,h));return d.y<0.?mix(c,vec3(.14,.16,.11),sst(0.,-.15,d.y)):c;}
`;
const skyM = new T.Mesh(
  new T.SphereGeometry(330, 24, 16),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { uT: UU.uT },
    vertexShader:
      'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform float uT;${NOISE}${SKYF}void main(){gl_FragColor=vec4(sky(normalize(vD),uT),1.);gl_FragColor=linearToOutputTexel(gl_FragColor);}`,
  }),
);
skyM.frustumCulled = false;
{
  const e = new T.Scene();
  e.add(skyM);
  const g = new T.PMREMGenerator(ren);
  scene.environment = g.fromScene(e, 0, 0.1, 900).texture;
  g.dispose();
}

// --- water: Fresnel, planar reflection, depth absorption, foam ---
const waterMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
  uniforms: UU,
  vertexShader:
    'attribute float dep;varying float vD;varying vec3 vWP;varying vec4 vR;uniform mat4 uRM;void main(){vD=dep;vWP=position;vR=uRM*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader: `precision highp sampler2DArray;uniform sampler2DArray uDet;uniform sampler2D uRefl;uniform float uT,uRon,uTurn;uniform vec3 uSunC;varying float vD;varying vec3 vWP;varying vec4 vR;${NOISE}${SKYF}
  void main(){ if(vD<=0.)discard;vec2 p=vWP.xz*uTurn;float sea=${SEA_SHARE};
    vec2 a=texture(uDet,vec3(p*.10+vec2(uT*.018,-uT*.03),8.)).rg*2.-1.,b=texture(uDet,vec3(p*.27+vec2(-uT*.035,-uT*.022),8.)).rg*2.-1.,c=texture(uDet,vec3(p*.8+uT*.05,8.)).rg*2.-1.;
    vec2 w=(a*.55+b*.5+c*.25)*mix(.16,.62,sea);vec3 N=normalize(vec3(w.x*uTurn,1.,w.y*uTurn)),V=normalize(cameraPosition-vWP),R=reflect(-V,N);R.y=abs(R.y);
    float F=.10+.90*pow(1.-max(dot(N,V),0.),4.);F=mix(max(F,.34),F*.72,sea);
    vec3 rf=sky(R,uT);if(uRon>.5){vec4 r=texture2D(uRefl,clamp(vR.xy/vR.w+w*.045,.002,.998));rf=mix(rf,r.rgb,r.a);}
    vec3 S=vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)});float sp=pow(max(dot(normalize(S+V),N),0.),520.)*5.;
    float ab=1.-exp(-vD*mix(1.5,1.35,sea));vec3 body=mix(vec3(.050,.040,.022),mix(vec3(.055,.16,.165),vec3(.012,.062,.088),sst(.3,3.,vD)),sea);
    float wv=sin(p.y*1.15-uT*.9+fb(p*.16)*7.)*.5+.5,fn=fb(p*2.3+uT*.12),fo=sea*(sst(.20,.0,vD+(fn-.5)*.22-wv*.07)*sst(.34,.56,fn+wv*.2)*.9+sst(.95,1.,wv)*sst(1.5,.35,vD)*sst(.5,.66,fn)*.75);
    float al=clamp(ab+F,0.,1.);vec3 col=body*ab*(1.-F)*1.6+rf*F+uSunC*sp*.7;
    fo=clamp(fo,0.,.92);col=mix(col,vec3(1.15,1.08,.98),fo);al=mix(al,1.,fo);float ed=sst(0.,.035,vD);gl_FragColor=vec4(col*ed,al*ed); }`,
});

// --- particles: smoke is lit, fire and flashes emit (HDR) ---
const PN = 460;
const pGeo = new T.InstancedBufferGeometry();
pGeo.setAttribute(
  'position',
  new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
);
pGeo.setIndex([0, 1, 2, 0, 2, 3]);
const pA = ['iP', 'iC', 'iR'].map((n) => {
  const a = new T.InstancedBufferAttribute(new Float32Array(PN * 4), 4);
  a.setUsage(T.DynamicDrawUsage);
  pGeo.setAttribute(n, a);
  return a;
});
const partM = new T.Mesh(
  pGeo,
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: UU,
    vertexShader: `attribute vec4 iP,iC,iR;varying vec4 vC;varying vec3 vR;varying vec2 vQ;varying vec3 vL;void main(){vC=iC;vR=iR.xyz;float c=cos(iR.x),s=sin(iR.x);vQ=position.xy;vec4 m=viewMatrix*vec4(iP.xyz,1.);m.xy+=mat2(c,s,-s,c)*position.xy*iP.w;vec3 l=(viewMatrix*vec4(${SUN.toArray()
      .map((v) => v.toFixed(4))
      .join()},0.)).xyz;vL=vec3(mat2(c,-s,s,c)*l.xy,l.z);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `precision highp sampler2DArray;uniform sampler2DArray uDet;uniform vec3 uSunC;varying vec4 vC;varying vec3 vR;varying vec2 vQ;varying vec3 vL;uniform sampler2D uSceneDepth;uniform vec2 uSmokePixel;uniform bool uTestsSceneDepth;
  ${SST}void main(){float r=length(vQ);if(r>1.)discard;if(uTestsSceneDepth&&texture2D(uSceneDepth,gl_FragCoord.xy*uSmokePixel).r<gl_FragCoord.z)discard;float n=texture(uDet,vec3(vQ*.17+vR.zz*vec2(.37,.71),8.)).a;
    if(vR.y<.5){float a=clamp(sst(1.,.35,r+(n-.72)*.95)*vC.a*1.25,0.,1.);vec3 N=normalize(vec3(vQ+(n-.5)*.5,sqrt(max(1.-r*r,.02))));float l=max(dot(N,vL)*.65+.35,0.);gl_FragColor=vec4(vC.rgb*(vec3(.42,.46,.52)+uSunC*l*.62)*(.65+.5*n)*a,a);}
    else if(vR.y<1.5){float a=sst(.95,.1,r+n*.75-.3)*vC.a;vec3 c=mix(vC.rgb,vC.rgb*vec3(1.4,1.3,.9)+vec3(.45,.26,.05),sst(.6,.0,r));gl_FragColor=vec4(c*a*3.4,a*.35);}
    else{float a=pow(1.-r,2.2)*vC.a;gl_FragColor=vec4(vC.rgb*a*6.,0.);} }`,
  }),
);
partM.frustumCulled = false;
partM.renderOrder = 5;

// --- dynamic stamps on the ground: blast scorch (R) and tank tracks (G) ---
const STAMP_PIXELS_PER_METRE = 12;
const stampRT = new T.WebGLRenderTarget(
  width * STAMP_PIXELS_PER_METRE,
  depth * STAMP_PIXELS_PER_METRE,
  {
    depthBuffer: false,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  },
);
const stampS = new T.Scene();
const stampC = new T.OrthographicCamera(-halfWidth, halfWidth, halfDepth, -halfDepth, -1, 1);
const stampQ: number[][] = [];
UU.uStamp.value = stampRT.texture;
const stampM = Array.from({ length: 10 }, () => {
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendEquation: T.MaxEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      uniforms: { k: { value: 0 }, s: { value: 0 } },
      vertexShader:
        'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float k,s;${NOISE}void main(){float a;if(k<.5){float r=length(v),t=atan(v.y,v.x);a=sst(1.,.42,r+(fb(vec2(cos(t),sin(t))*2.6+s+r)-.45)*.9);gl_FragColor=vec4(a,0.,0.,a);}else{a=sst(1.,.7,abs(v.x))*sst(1.,.6,abs(v.y))*(.62+.38*step(.5,fract(v.y*1.5+s)));gl_FragColor=vec4(0.,a,0.,a);}}`,
    }),
  );
  m.visible = false;
  m.frustumCulled = false;
  stampS.add(m);
  return m;
});
const stamp = (k: number, x: number, z: number, w: number, h: number, a = 0) => {
  if (stampQ.length < 200) stampQ.push([k, x, z, w, h, a]);
};
let stampClear = true;
const clearStamps = () => {
  stampClear = true;
};
function stampRun() {
  if (stampClear) {
    ren.setRenderTarget(stampRT);
    ren.setClearColor(0, 0);
    ren.clear();
    stampClear = false;
  }
  if (!stampQ.length) return;
  ren.autoClear = false;
  stampM.forEach((m) => {
    const q = stampQ.shift();
    m.visible = !!q;
    if (!q) return;
    const [k, x, z, w, h, a] = q;
    m.position.set(x, -z, 0);
    m.scale.set(w, h, 1);
    m.rotation.z = a;
    m.material.uniforms.k.value = k;
    m.material.uniforms.s.value = k ? 0 : x * 3;
  });
  ren.setRenderTarget(stampRT);
  ren.render(stampS, stampC);
  ren.autoClear = true;
}

export {
  smooth,
  groundReach,
  sandEdge,
  glslFloat,
  WY,
  UU,
  groundMat,
  waterMat,
  uber,
  QS,
  NOISE,
  SST,
  mats,
  stampRun,
  skyM,
  partM,
  PN,
  stamp,
  pA,
  pGeo,
  SUN,
  stampQ,
  clearStamps,
};
