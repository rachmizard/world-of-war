import * as T from 'three';
import { V, cam3, field, ren, scene, sun } from './core.ts';
import { app } from './state.ts';
import type { Tier } from './state.ts';
import { NOISE, QS, SST, UU, WY, glslFloat, mats, partM, skyM, stampRun } from './materials.ts';
import {
  aimView,
  cullGround,
  eachWaterPatchInView,
  fogT,
  grassI,
  groundM,
  waterM,
  waterPatches,
} from './world.ts';

// --- post-processing ---
const HF =
  ren.extensions.get('EXT_color_buffer_float') || ren.extensions.get('EXT_color_buffer_half_float')
    ? T.HalfFloatType
    : T.UnsignedByteType;
const qS = new T.Scene();
const qC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
quad.frustumCulled = false;
qS.add(quad);
const fsm = (u: Record<string, T.IUniform>, f: string, x?: T.ShaderMaterialParameters) =>
  new T.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;\n${f}`,
    ...x,
  });
const pass = (m: T.Material, t: T.WebGLRenderTarget | null) => {
  quad.material = m;
  ren.setRenderTarget(t);
  ren.render(qS, qC);
};
const PU: Record<string, T.IUniform> = {
  tS: { value: null },
  tD: { value: null },
  tA: { value: null },
  tB: { value: null },
  tF: { value: null },
  tSmoke: { value: null },
  uSmokeOn: { value: 0 },
  tSh: { value: null },
  uSM: { value: new T.Matrix4() },
  uIVP: { value: new T.Matrix4() },
  uCam: { value: new T.Vector3() },
  uPx: { value: new T.Vector2() },
  uFow: { value: 0 },
  uAOn: { value: 1 },
  uProj: { value: 1 },
  uT: UU.uT,
  uSunC: UU.uSunC,
  uBl: { value: 1 },
  uFx: { value: 0 },
  uTurn: UU.uTurn,
};
const { width, depth, halfWidth, halfDepth } = field;
const WPOS =
  'uniform sampler2D tD;uniform mat4 uIVP;uniform vec3 uCam;vec3 wpos(vec2 u,float d){vec4 q=uIVP*vec4(vec3(u,d)*2.-1.,1.);return q.xyz/q.w;}\n';
const WITH_SMOKE =
  'uniform sampler2D tSmoke;uniform float uSmokeOn;vec3 withSmoke(vec3 c,vec2 u){if(uSmokeOn<.5)return c;vec4 k=texture2D(tSmoke,u);return c*(1.-k.a)+k.rgb;}\n';
// screen AO + volumetric fog with light shafts, half resolution
const aoMat = fsm(
  PU,
  `#include <packing>
${NOISE}${WPOS}uniform sampler2D tSh;uniform mat4 uSM;uniform float uT,uProj,uTurn;uniform vec2 uPx;
void main(){float d=texture2D(tD,vUv).r;vec3 P=wpos(vUv,d);float D=distance(P,uCam),j=ign(gl_FragCoord.xy),ao=1.;
  #if NA>0
  if(d<1.){vec3 N=normalize(cross(dFdx(P),dFdy(P)));float R=1.5,o=0.,sr=R*uProj/D;
    for(int i=0;i<NA;i++){float r=(float(i)+.6)/float(NA),t=float(i)*2.39996+j*6.2832;vec2 u=vUv+vec2(cos(t),sin(t))*r*sr*vec2(uPx.x/uPx.y,1.);vec3 v=wpos(u,texture2D(tD,u).r)-P;float q=dot(v,v);o+=max(0.,dot(v,N)-.05-D*.0012)/(q+.12)*step(q,R*R*1.8);}
    ao=clamp(1.-o*1.55/float(NA),0.,1.);}
  #endif
  vec3 dir=(P-uCam)/D;float t0=max((uCam.y-10.)/max(-dir.y,.05),0.),t1=min(D,230.),ds=max(t1-t0,0.)/float(NV),T=1.,sc=0.;
  for(int i=0;i<NV;i++){vec3 q=uCam+dir*(t0+(float(i)+j)*ds);float e=1.+sst(${glslFloat(halfWidth - 4)},${glslFloat(halfWidth + 20)},abs(q.x))*2.2+sst(${glslFloat(6 - halfDepth)},${glslFloat(-halfDepth - 26)},q.z*uTurn)*2.6;
    float dn=.0094*e*exp(-max(q.y,0.)*.24)*(.25+1.6*sst(.3,.8,vn(q.xz*.085+vec2(uT*.09,uT*.04))*.7+vn(q.xz*.24-uT*.06+q.y*.3)*.3));
    vec4 s=uSM*vec4(q,1.);float v=1.;if(all(greaterThan(s.xy,vec2(0.)))&&all(lessThan(s.xy,vec2(1.))))v=step(s.z-.002,unpackRGBAToDepth(texture2D(tSh,s.xy)));
    float a=1.-exp(-dn*ds);sc+=T*a*v;T*=1.-a;}
  gl_FragColor=vec4(ao,1.-T,sc,clamp(D/260.,0.,1.));}`,
);
const blMat = fsm(
  PU,
  'uniform sampler2D tA;uniform vec2 uPx;void main(){vec4 c=texture2D(tA,vUv);vec3 s=c.rgb;float w=1.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){if(x==0&&y==0)continue;vec4 q=texture2D(tA,vUv+vec2(x,y)/uPx);float k=step(abs(q.a-c.a),.012);s+=q.rgb*k;w+=k;}gl_FragColor=vec4(s/w,1.);}',
);
const brMat = fsm(
  PU,
  `${SST}${
    WITH_SMOKE
  }uniform sampler2D tS;uniform vec2 uPx;void main(){vec2 e=1./uPx;vec3 c=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 u=vUv+(vec2(i&1,i>>1)-.5)*e;vec3 q=min(withSmoke(texture2D(tS,u).rgb,u),vec3(24.));float k=1./(1.+max(q.r,max(q.g,q.b)));c+=q*k;w+=k;}c/=w;float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*sst(1.25,2.6,m),1.);}`,
);
const dnMat = fsm(
  PU,
  'uniform sampler2D tB;uniform vec2 uPx;void main(){vec2 e=1./uPx;vec3 c=texture2D(tB,vUv).rgb*.25;for(int i=0;i<4;i++)c+=texture2D(tB,vUv+(vec2(i&1,i>>1)*2.-1.)*e).rgb*.1875;gl_FragColor=vec4(c,1.);}',
);
const upMat = fsm(
  PU,
  'uniform sampler2D tB;uniform vec2 uPx;void main(){vec2 e=1./uPx;vec3 c=texture2D(tB,vUv).rgb*.2;for(int i=0;i<4;i++){c+=texture2D(tB,vUv+(vec2(i&1,i>>1)*2.-1.)*e).rgb*.1;vec2 k=i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.);c+=texture2D(tB,vUv+k*e*1.4).rgb*.1;}gl_FragColor=vec4(c,1.);}',
  { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor },
);
// final composite: AO, fog, fog of war, bloom, then ACES Filmic. Alpha carries luma for FXAA, but must be 1 on the canvas
const coMat = fsm(
  PU,
  `${NOISE}${WPOS}${WITH_SMOKE}uniform sampler2D tS,tA,tB,tF;uniform float uFow,uAOn,uT,uBl,uFx,uTurn;uniform vec3 uSunC;uniform vec2 uPx;
vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){vec3 c=withSmoke(texture2D(tS,vUv).rgb,vUv);float d=texture2D(tD,vUv).r;vec3 P=wpos(vUv,d);float l=dot(c,vec3(.3,.6,.1));
  vec3 fA=vec3(.54,.60,.66),fS=uSunC*vec3(.56,.56,.55);
  if(uAOn>.5){vec4 a=texture2D(tA,vUv);c*=mix(mix(a.r*a.r,1.,.12),1.,clamp(l*.55,0.,.8));c=c*(1.-a.g)+fA*a.g*.62+fS*a.b*.62;}
  else{float D=distance(P,uCam),f=(1.-exp(-D*.0035))*exp(-max(P.y,0.)*.12);f=clamp(f+sst(${glslFloat(halfWidth - 4)},${glslFloat(halfWidth + 30)},abs(P.x))*.22+sst(${glslFloat(6 - halfDepth)},${glslFloat(-halfDepth - 36)},P.z*uTurn)*.35,0.,.8);c=mix(c,fA*.5+fS*.35,f);}
  if(uFow>.5){vec2 u=vec2((P.x+${glslFloat(halfWidth)})/${glslFloat(width)},(${glslFloat(halfDepth)}-P.z)/${glslFloat(depth)});float w=texture2D(tF,clamp(u,.01,.99)).r;float g=dot(c,vec3(.3,.6,.1));c=mix(c,mix(vec3(g),c,.45)*vec3(.37,.43,.51),w*.85);}
  c+=texture2D(tB,vUv).rgb*.17*uBl;
  c=aces(c*1.28);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.09);c=mix(c,c*c*(3.-2.*c),.25);c*=mix(vec3(.93,.99,1.07),vec3(1.,1.,.98),sst(.05,.5,dot(c,vec3(.33))));
  vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(h21(gl_FragCoord.xy+fract(uT)*91.)-.5)*.022;gl_FragColor=vec4(c,uFx>.5?dot(c,vec3(.299,.587,.114)):1.);}`,
);
const fxMat = fsm(
  PU,
  `uniform sampler2D tS;uniform vec2 uPx;void main(){vec2 e=1./uPx;vec4 m=texture2D(tS,vUv);float a=texture2D(tS,vUv+vec2(-1,-1)*e).a,b=texture2D(tS,vUv+vec2(1,-1)*e).a,c=texture2D(tS,vUv+vec2(-1,1)*e).a,d=texture2D(tS,vUv+e).a,lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d)));
  if(hi-lo<max(.05,hi*.11)){gl_FragColor=vec4(m.rgb,1.);return;}
  vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078);g=clamp(g/(min(abs(g.x),abs(g.y))+r),-8.,8.)*e;
  vec3 A=.5*(texture2D(tS,vUv+g*(1./3.-.5)).rgb+texture2D(tS,vUv+g*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(tS,vUv-g*.5).rgb+texture2D(tS,vUv+g*.5).rgb);float l=dot(B,vec3(.299,.587,.114));gl_FragColor=vec4(l<lo||l>hi?A:B,1.);}`,
);

// s scene, b bloom levels, a/a2 AO and fog, r reflection, l image before FXAA
interface Targets {
  s: T.WebGLRenderTarget;
  b: T.WebGLRenderTarget[];
  a?: T.WebGLRenderTarget;
  a2?: T.WebGLRenderTarget;
  r?: T.WebGLRenderTarget;
  l?: T.WebGLRenderTarget;
  smoke?: T.WebGLRenderTarget;
}
let RT = {} as Targets;
let q = QS.mid;
let rw = 1;
let rh = 1;
let fno = 0;
let isReflectionFresh = false;
const DENSE_SCREEN_PIXEL_RATIO = 2;
function targets() {
  Object.values(RT)
    .flat()
    .forEach((t) => {
      t?.depthTexture?.dispose?.();
      t?.dispose?.();
    });
  const o = {
    type: HF,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    stencilBuffer: false,
  };
  const n = { ...o, depthBuffer: false };
  const h = (v: number) => Math.max(2, Math.round(v));
  const isMultisampled = q.msaa > 0 && ren.getPixelRatio() < DENSE_SCREEN_PIXEL_RATIO;
  isReflectionFresh = false;
  RT = { s: new T.WebGLRenderTarget(rw, rh, { ...o, samples: isMultisampled ? 4 : 0 }), b: [] };
  RT.s.depthTexture = new T.DepthTexture(rw, rh, T.UnsignedIntType);
  if (q.fog) {
    const p = { ...n, type: T.UnsignedByteType };
    RT.a = new T.WebGLRenderTarget(h(rw / 2), h(rh / 2), p);
    RT.a2 = new T.WebGLRenderTarget(h(rw / 2), h(rh / 2), p);
  }
  if (q.smoke < 1) RT.smoke = new T.WebGLRenderTarget(h(rw * q.smoke), h(rh * q.smoke), n);
  if (q.refl) RT.r = new T.WebGLRenderTarget(h(rw * q.refl), h(rh * q.refl), o);
  if (!isMultisampled) RT.l = new T.WebGLRenderTarget(rw, rh, { ...n, type: T.UnsignedByteType });
  for (let i = 0, a = rw / 2, b = rh / 2; i < q.bloom; i++, a /= 2, b /= 2)
    RT.b.push(new T.WebGLRenderTarget(h(a), h(b), n));
  UU.uRefl.value = RT.r ? RT.r.texture : null;
  UU.uRon.value = RT.r ? 1 : 0;
}
function resize(w: number, h: number) {
  rw = w;
  rh = h;
  targets();
}
function setQ(k: Tier) {
  app.tier = k;
  q = QS[k];
  for (const m of mats) {
    m.defines.SQ = q.sq;
    if (q.tri) m.defines.TRI = 1;
    else delete m.defines.TRI;
    m.needsUpdate = true;
  }
  if (q.fog) {
    aoMat.defines = { NA: q.ao, NV: q.fog };
    aoMat.needsUpdate = true;
  }
  sun.shadow.mapSize.set(q.sh, q.sh);
  if (sun.shadow.map) {
    sun.shadow.map.dispose();
    sun.shadow.map = null!;
  }
  if (grassI)
    (grassI.children as T.InstancedMesh[]).forEach((m) => {
      m.count = Math.round(m.userData.n * Math.min(1, q.grass / QS.high.grass));
    });
  if (rw > 1) targets();
}
// mirrored camera for the planar reflection
const rc = new T.PerspectiveCamera();
const rv = new T.Vector4();
const rq = new T.Vector4();
const rp = new T.Plane();
const BIAS = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
function mirror() {
  rc.position.set(cam3.position.x, 2 * WY - cam3.position.y, cam3.position.z);
  rc.up.set(0, -1, 0);
  rc.lookAt(cam3.userData.tx, 2 * WY - (cam3.userData.ty ?? 0), cam3.userData.tz);
  rc.updateMatrixWorld();
  rc.matrixWorldInverse.copy(rc.matrixWorld).invert();
  rc.projectionMatrix.copy(cam3.projectionMatrix);
  UU.uRM.value.copy(BIAS).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
  rp.setFromNormalAndCoplanarPoint(V.set(0, 1, 0), new T.Vector3(0, WY + 0.02, 0));
  rp.applyMatrix4(rc.matrixWorldInverse);
  rv.set(rp.normal.x, rp.normal.y, rp.normal.z, rp.constant);
  const p = rc.projectionMatrix.elements;
  rq.x = (Math.sign(rv.x) + p[8]) / p[0];
  rq.y = (Math.sign(rv.y) + p[9]) / p[5];
  rq.z = -1;
  rq.w = (1 + p[10]) / p[14];
  rv.multiplyScalar(2 / rv.dot(rq));
  p[2] = rv.x;
  p[6] = rv.y;
  p[10] = rv.z + 1;
  p[14] = rv.w;
  rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
}
const waterOnMirror = new T.Box2();
const pointOnMirror = new T.Vector2();
const corner = new T.Vector4();
const cropToWater = new T.Matrix4();
const WAVE_SHIFT_SHARE_OF_MIRROR = 0.04;
function measureWaterOnMirror() {
  waterOnMirror.makeEmpty();
  aimView();
  const include = (u: number, v: number) => waterOnMirror.expandByPoint(pointOnMirror.set(u, v));
  eachWaterPatchInView(({ min, max }) => {
    for (const x of [min.x, max.x])
      for (const z of [min.z, max.z]) {
        const { x: u, y: v, w } = corner.set(x, WY, z, 1).applyMatrix4(UU.uRM.value);
        const isBehindCamera = w < cam3.near;
        if (isBehindCamera) {
          include(0, 0);
          include(1, 1);
        } else include(u / w, v / w);
      }
  });
  if (waterOnMirror.isEmpty()) return;
  waterOnMirror.expandByScalar(WAVE_SHIFT_SHARE_OF_MIRROR);
  waterOnMirror.min.clampScalar(0, 1);
  waterOnMirror.max.clampScalar(0, 1);
}
function cropMirrorToWater(target: T.WebGLRenderTarget) {
  const left = Math.floor(waterOnMirror.min.x * target.width);
  const bottom = Math.floor(waterOnMirror.min.y * target.height);
  const right = Math.ceil(waterOnMirror.max.x * target.width);
  const top = Math.ceil(waterOnMirror.max.y * target.height);
  const croppedWidth = right - left;
  const croppedHeight = top - bottom;
  if (croppedWidth <= 0 || croppedHeight <= 0) return false;
  target.viewport.set(left, bottom, croppedWidth, croppedHeight);
  cropToWater
    .makeScale(target.width / croppedWidth, target.height / croppedHeight, 1)
    .setPosition(
      (target.width - right - left) / croppedWidth,
      (target.height - top - bottom) / croppedHeight,
      0,
    );
  rc.projectionMatrix.premultiply(cropToWater);
  rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
  return true;
}
const waterMask = (() => {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const patches = waterPatches.flatMap(({ min, max }) => [
    (min.x + max.x) / 2,
    (min.z + max.z) / 2,
    (max.x - min.x) / 2,
    (max.z - min.z) / 2,
  ]);
  geometry.setAttribute('patchArea', new T.InstancedBufferAttribute(new Float32Array(patches), 4));
  geometry.instanceCount = waterPatches.length;
  const mask = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { uRM: UU.uRM, uTurn: UU.uTurn, uCrop: { value: cropToWater } },
      side: T.DoubleSide,
      colorWrite: false,
      depthFunc: T.AlwaysDepth,
      vertexShader: `attribute vec4 patchArea;uniform mat4 uRM,uCrop;uniform float uTurn;
vec4 onMirror(vec2 p){return uRM*vec4(p.x*uTurn,${glslFloat(WY)},p.y*uTurn,1.);}
void main(){vec4 p=onMirror(patchArea.xy+position.xz*patchArea.zw),middle=onMirror(patchArea.xy);
  if(p.w>0.&&middle.w>0.)p.xy+=sign(p.xy*middle.w-middle.xy*p.w)*p.w*${glslFloat(WAVE_SHIFT_SHARE_OF_MIRROR)};
  gl_Position=uCrop*vec4(p.xy*2.-p.w,0.,p.w);gl_Position.z=gl_Position.w;}`,
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
    }),
  );
  mask.frustumCulled = false;
  return mask;
})();
function openMirrorWhereWaterIs() {
  const depthBuffer = ren.state.buffers.depth;
  ren.setClearColor(0, 0);
  depthBuffer.setClear(0);
  ren.clear();
  depthBuffer.setClear(1);
  ren.render(waterMask, rc);
}
function drawReflection(target: T.WebGLRenderTarget) {
  mirror();
  measureWaterOnMirror();
  if (waterOnMirror.isEmpty() || !cropMirrorToWater(target)) return false;
  const hidden = [waterM, grassI, groundM].map((o): [T.Object3D, boolean] => [o, o.visible]);
  hidden.forEach(([o]) => {
    o.visible = false;
  });
  ren.shadowMap.autoUpdate = false;
  ren.autoClear = false;
  ren.setRenderTarget(target);
  openMirrorWhereWaterIs();
  ren.render(scene, rc);
  ren.autoClear = true;
  ren.shadowMap.autoUpdate = true;
  hidden.forEach(([o, wasVisible]) => {
    o.visible = wasVisible;
  });
  return true;
}
function drawSmoke(target: T.WebGLRenderTarget) {
  UU.uSceneDepth.value = RT.s.depthTexture;
  UU.uSmokePixel.value.set(1 / target.width, 1 / target.height);
  UU.uTestsSceneDepth.value = true;
  ren.setRenderTarget(target);
  ren.setClearColor(0, 0);
  ren.render(partM, cam3);
  UU.uTestsSceneDepth.value = false;
  UU.uSceneDepth.value = null;
}
function draw(now: number) {
  if (rw < 2) return;
  fno++;
  UU.uT.value = (now / 1000) % 3600;
  stampRun();
  const isReflectionDue = !isReflectionFresh || fno % q.every === 0;
  if (RT.r && sun.shadow.map && isReflectionDue) isReflectionFresh = drawReflection(RT.r);
  skyM.visible = app.mode === 'menu';
  ren.setRenderTarget(RT.s);
  ren.setClearColor(0x8c969c, 1);
  partM.visible = !RT.smoke;
  cullGround();
  ren.render(scene, cam3);
  partM.visible = true;
  skyM.visible = true;
  if (RT.smoke) drawSmoke(RT.smoke);
  PU.tSmoke.value = RT.smoke?.texture ?? null;
  PU.uSmokeOn.value = RT.smoke ? 1 : 0;
  PU.tD.value = RT.s.depthTexture;
  PU.uIVP.value.copy(cam3.projectionMatrix).multiply(cam3.matrixWorldInverse).invert();
  PU.uCam.value.copy(cam3.position);
  PU.uAOn.value = q.fog ? 1 : 0;
  PU.uFow.value = app.mode === 'menu' ? 0 : 1;
  PU.uProj.value = 0.5 / Math.tan((cam3.fov * Math.PI) / 360);
  if (q.fog && sun.shadow.map) {
    PU.tSh.value = sun.shadow.map.texture;
    PU.uSM.value.copy(sun.shadow.matrix);
    PU.uPx.value.set(RT.a!.height, RT.a!.width);
    pass(aoMat, RT.a!);
    PU.uPx.value.set(RT.a!.width, RT.a!.height);
    PU.tA.value = RT.a!.texture;
    pass(blMat, RT.a2!);
  }
  const px = (t: T.WebGLRenderTarget) => PU.uPx.value.set(t.width, t.height);
  PU.tS.value = RT.s.texture;
  px(RT.b[0]);
  pass(brMat, RT.b[0]);
  for (let i = 1; i < RT.b.length; i++) {
    PU.tB.value = RT.b[i - 1].texture;
    px(RT.b[i - 1]);
    pass(dnMat, RT.b[i]);
  }
  ren.autoClear = false;
  for (let i = RT.b.length - 1; i > 0; i--) {
    PU.tB.value = RT.b[i].texture;
    px(RT.b[i]);
    pass(upMat, RT.b[i - 1]);
  }
  ren.autoClear = true;
  PU.tA.value = RT.a2 ? RT.a2.texture : null;
  PU.tB.value = RT.b[0].texture;
  PU.tF.value = fogT;
  PU.uFx.value = RT.l ? 1 : 0;
  pass(coMat, RT.l || null);
  if (RT.l) {
    PU.tS.value = RT.l.texture;
    px(RT.l);
    pass(fxMat, null);
  }
}

export { q, resize, setQ, draw };
