// ===== MESIN GRAFIS =====
// Tingkat grafis. sq bayangan, ao/fog jumlah sampel, refl skala pantulan, bloom jumlah tingkat
const QS = {
  low:  { n: 'Ringan', pr: 1,    sh: 1024, sq: 0, tri: 0, msaa: 0, ao: 0,  fog: 0,  refl: 0,   every: 1, bloom: 3, grass: 1500 },
  mid:  { n: 'Sedang', pr: 1.5,  sh: 1536, sq: 1, tri: 0, msaa: 0, ao: 6,  fog: 7,  refl: .4,  every: 2, bloom: 4, grass: 5000 },
  high: { n: 'Tinggi', pr: 2,    sh: 2048, sq: 2, tri: 1, msaa: 1, ao: 11, fog: 14, refl: .6,  every: 1, bloom: 5, grass: 15000 },
};
const WY = -.45, SUN = new T.Vector3(-.62, .6, -.4).normalize(), SUNC = new T.Color(1, .8, .56);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// --- noise prosedural di GLSL ---
const SST = 'float sst(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n';
const NOISE = SST + `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s/.9375;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const CAUS = `
float caus(vec2 p,float t){float c=0.;mat2 r=mat2(.8,.6,-.6,.8);vec2 q=p;for(int i=0;i<3;i++){q=r*q*1.25+vec2(sin(t*.7+q.y*1.7),cos(t*.6+q.x*1.9))*.42;float a=1.-abs(sin(q.x+t*.35)*sin(q.y-t*.3));c+=pow(a,7.);}return c*.62;}
`;

// --- bayangan matahari lembut: makin jauh dari benda, makin kabur (PCSS) ---
{
  let s = T.ShaderChunk.shadowmap_pars_fragment; const a = s.indexOf('float getShadow('), b = s.indexOf('if ( frustumTest ) {', a), c = s.indexOf('return shadow;', b);
  s = s.slice(0, a) + `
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
` + s.slice(a, b) + 'if ( frustumTest ) { shadow = pcss( shadowMap, shadowCoord.xyz, shadowRadius );\n}\n' + s.slice(c);
  T.ShaderChunk.shadowmap_pars_fragment = s;
}

// --- tekstur detail prosedural: normal (RG), kekasaran (B), rongga (A) ---
const LAY = { rumput: 0, tanah: 1, pasir: 2, batu: 3, logam: 4, kain: 5, kayu: 6, daun: 7, air: 8, genteng: 9 }, LSC = [.42, .3, .22, .4, .55, 1.5, .7, 1.1, .12, .62];
const detail = (() => {
  const N = 256, L = 10, out = new Uint8Array(N * N * 4 * L), H = new Float32Array(N * N), Q = new Float32Array(N * N);
  const hs = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const tn = (u, v, px, py, s) => { const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = i % px, b = (i + 1) % px, c = j % py, d = (j + 1) % py; return lerp(lerp(hs(a, c, s), hs(b, c, s), f), lerp(hs(a, d, s), hs(b, d, s), f), g); };
  const fbm = (u, v, p, s, o = 4) => { let r = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { r += a * tn(u, v, p, p, s + i); t += a; a *= .5; p *= 2; } return r / t; };
  const worley = (u, v, p, s) => { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const cx = i + dx, cy = j + dy, wx = (cx + p) % p, wy = (cy + p) % p, d = hyp(cx + hs(wx, wy, s) - x, cy + hs(wx, wy, s + 9) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b]; };
  // tiap lapisan: [tinggi 0..1, kekasaran 0..1]
  const F = [
    (u, v) => { const h = fbm(u, v, 24, 1, 3) * .6 + tn(u, v, 90, 34, 5) * .4; return [h, .62 - h * .2]; },
    (u, v) => { const w = worley(u, v, 26, 11), p = smooth(.34, .08, w[0]) * smooth(.45, .75, tn(u, v, 11, 11, 3)); const h = fbm(u, v, 7, 13, 6) * .94 + p * .06; return [h * .9 + tn(u, v, 120, 120, 17) * .1, .66 - p * .1]; },
    (u, v) => { const k = fbm(u, v, 5, 21, 3), h = .5 + .5 * Math.sin((v * 13 + k * 2.2) * TAU); return [h * .26 + fbm(u, v, 6, 26, 3) * .45 + fbm(u, v, 64, 24, 2) * .3, .62]; },
    (u, v) => { const w = worley(u, v, 6, 31), c = smooth(.0, .07, w[1] - w[0]), h = fbm(u, v, 8, 33, 5); return [h * .7 * (.55 + .45 * c) + .22 * c, .45 + h * .3]; },
    (u, v) => { const d = fbm(u, v, 4, 41, 2), c = smooth(.60, .68, fbm(u, v, 14, 43, 4)), sc = smooth(.90, .97, tn(u, v, 7, 150, 47)) * smooth(.5, .7, tn(u, v, 9, 9, 48)); return [.62 + d * .22 - c * .28 - sc * .16 + tn(u, v, 128, 128, 49) * .035, .42 + c * .38 + d * .16 - sc * .25]; },
    (u, v) => { const a = Math.sin(u * TAU * 42) * Math.sin(v * TAU * 42), f = fbm(u, v, 4, 51, 3); return [.45 + a * .16 + f * .55 - .2, .55 + a * .1]; },
    (u, v) => { const f = tn(u + .04 * tn(u, v, 4, 4, 60), v, 46, 5, 61), g = tn(u, v, 100, 9, 62); return [f * .6 + g * .4, .4 + f * .4]; },
    (u, v) => { const a = Math.abs((u * 4 % 1) - .5) * 2, b = Math.abs(((v * 14 + a * 2.2) % 1) - .5) * 2; return [.5 + smooth(.8, 1, a) * .4 + smooth(.72, 1, b) * .16 + fbm(u, v, 16, 71, 2) * .12, .36 + b * .16]; },
    (u, v) => { const h = fbm(u, v, 5, 81, 4); return [1 - Math.abs(h * 2 - 1), .5]; },
    (u, v) => { const r = v * 8, k = Math.floor(r), x = u * 6 + (k % 2) * .5, fx = x - Math.floor(x), fy = r - k, e = Math.min(smooth(0, .07, fx), smooth(1, .93, fx)) * smooth(0, .14, fy); return [e * (.55 + .3 * (1 - fy)) + fbm(u, v, 24, 91, 3) * .2, .5 + hs(Math.floor(x) % 6, k, 92) * .25]; },
  ], ST = [2.6, 3.2, 1.5, 3.4, 2.2, 1.5, 2.6, 1.6, 2.6, 3.4];
  for (let l = 0; l < L; l++) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [h, r] = F[l](x / N, y / N); H[x + y * N] = h; Q[x + y * N] = r; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = (a, b) => H[((a + N) % N) + ((b + N) % N) * N], dx = (g(x - 1, y) - g(x + 1, y)) * ST[l] * 2, dy = (g(x, y - 1) - g(x, y + 1)) * ST[l] * 2, q = 1 / Math.sqrt(dx * dx + dy * dy + 1), o = (x + y * N + l * N * N) * 4; out[o] = (dx * q * .5 + .5) * 255; out[o + 1] = (dy * q * .5 + .5) * 255; out[o + 2] = clamp(Q[x + y * N], 0, 1) * 255; out[o + 3] = clamp(H[x + y * N], 0, 1) * 255; }
  }
  const t = new T.DataTexture2DArray(out, N, N, L); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();

// uniform bersama
const UU = { uT: { value: 0 }, uDet: { value: detail }, uSc: { value: LSC }, uFl: { value: [new T.Vector4(), new T.Vector4()] }, uSunC: { value: SUNC.clone().multiplyScalar(3.1) }, uMask: { value: null }, uStamp: { value: null }, uRefl: { value: null }, uRM: { value: new T.Matrix4() }, uRon: { value: 0 } };
const mats = []; // material yang ikut berubah saat tingkat grafis berubah
const FRAG0 = `
precision highp sampler2DArray;
uniform sampler2DArray uDet;uniform float uT,uSc[10];uniform vec4 uFl[2];uniform vec3 uSunC;varying vec3 vWP;
${NOISE}${CAUS}`;
// cahaya tambahan setelah BRDF: tembus cahaya (SSS), rim Fresnel, kilat ledakan
const LIT = `
{ vec3 V=geometry.viewDir,Ls=directLight.direction;vec3 sc=mix(uSunC,directLight.color,.8);
  #ifdef SSS
  float bk=pow(saturate(dot(V,-normalize(Ls+normal*.4))),2.5)*1.5+saturate(dot(-normal,Ls))*.6+.10;
  reflectedLight.directDiffuse+=sc*bk*SSS*(diffuseColor.rgb*vec3(1.25,1.15,.55)+diffuseColor.rgb*diffuseColor.rgb);
  #endif
  float fr=pow(1.-saturate(dot(normal,V)),3.2);
  reflectedLight.directSpecular+=(sc*(.35+.65*saturate(dot(Ls,-V)+.6))+vec3(.25,.4,.6))*fr*RIM;
  vec3 nW=inverseTransformDirection(normal,viewMatrix);
  for(int i=0;i<2;i++){vec3 d=uFl[i].xyz-vWP;float a=uFl[i].w/(1.+dot(d,d)*.22);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.52,.18)*a*(.25+.75*saturate(dot(nW,normalize(d))));}
}`;
// material serbaguna: lapisan tekstur, kekasaran, logam, dan SSS datang dari tiap titik model
function uber(o = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: o.two ? T.DoubleSide : T.FrontSide, envMapIntensity: o.env ?? .85 }); if (o.two) m.shadowSide = T.DoubleSide;
  Object.assign(m.defines, { RIM: (o.rim ?? .1).toFixed(3) }); if (o.wind) m.defines.WIND = 1; if (o.sss !== 0) m.defines.SSS = 'vM.w'; if (o.mud) m.defines.MUD = 1; m.defines.RUST = (o.rust ?? .7).toFixed(2);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, UU);
    s.vertexShader = 'attribute vec4 aM;attribute vec2 aN;varying vec4 vM;varying vec2 vE;varying vec3 vOP,vON,vWP;varying mat3 vNM;uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vM=aM;vE=aN;vON=objectNormal;mat3 im=mat3(1.);vec3 ip=vec3(0.);float is=1.;
      #ifdef USE_INSTANCING
      im=mat3(instanceMatrix);ip=instanceMatrix[3].xyz;is=length(im[0]);
      #endif
      vOP=position*is;
      #ifdef WIND
      vec3 wp=im*position+ip;float g=sin(uT*1.2+ip.x*.21+ip.z*.17)*.55+sin(uT*3.1+wp.x*.9+wp.z*.8)*.22+.3;
      transformed+=transpose(im)*vec3(g,-abs(g)*.18,g*.4)*aN.y/(is*is);
      #endif
      vNM=normalMatrix*im/is;vWP=(modelMatrix*vec4(im*transformed+ip,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG0 + 'varying vec4 vM;varying vec2 vE;varying vec3 vOP,vON;varying mat3 vNM;')
      .replace('#include <color_fragment>', `#include <color_fragment>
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
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mtl;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(vNM*(normalize(vON)+dn*.85))*faceDirection;')
      .replace('#include <aomap_fragment>', LIT + `
      { float oc=vE.x*mix(.5,1.,dt.a);reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc*oc; }
      #ifndef WIND
      totalEmissiveRadiance+=vColor*vE.y;
      #endif`);
  };
  m.customProgramCacheKey = () => 'uber' + JSON.stringify(o); mats.push(m); return m;
}
// tanah: rumput, tanah, pasir dicampur dengan noise, lalu basah dan caustics di dekat air
function groundMat() {
  const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: .75 }); m.defines.RIM = '.02';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, UU);
    s.vertexShader = 'varying vec3 vWP;varying mat3 vNM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=position;vNM=normalMatrix;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG0 + 'varying mat3 vNM;uniform sampler2D uMask,uStamp;')
      .replace('#include <color_fragment>', `
      vec2 p=vWP.xz;vec4 mk=texture2D(uMask,vec2((p.x+55.)/110.,(75.-p.y)/150.));vec4 st=vec4(0.);if(abs(p.x)<30.&&abs(p.y)<44.)st=texture2D(uStamp,vec2((p.x+30.)/60.,(44.-p.y)/88.));
      vec4 dg=texture(uDet,vec3(p*.42,0.)),dd=texture(uDet,vec3(p*.3,1.)),ds=texture(uDet,vec3(p*.2,2.)),d2=texture(uDet,vec3(p*.071+.3,1.));
      float n1=fb(p*.085),n2=fb(p*.37+9.),wd=vWP.y-(${WY.toFixed(2)});
      float sd=sst(27.,35.,p.y+(n2-.5)*9.+(ds.a-.5)*2.);
      float rd=sst(.34,.62,mk.r*(.72+.5*n2)+(dd.a-dg.a)*.24+sst(.66,.8,n1)*.35);
      vec3 gr=mix(vec3(.062,.088,.020),vec3(.150,.165,.042),n1);gr=mix(gr,vec3(.25,.205,.085),sst(.52,.8,n2)*.65);gr*=mix(.45,1.35,dg.a);
      vec3 di=mix(vec3(.150,.092,.045),vec3(.330,.225,.125),d2.a*.5+n2*.5)*mix(.5,1.3,dd.a);
      vec3 sn=mix(vec3(.46,.345,.205),vec3(.62,.49,.31),n2)*mix(.75,1.12,ds.a);
      diffuseColor.rgb=mix(mix(gr,di,rd),sn,sd);vec4 dt=mix(mix(dg,dd,rd),ds,sd);
      float cr=sst(.15,.7,mk.g+(dd.a-.5)*.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.056,.032)*mix(.6,1.5,dd.a),cr*.85);dt=mix(dt,dd,cr);
      float tr=st.g;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.048,.032,.018),tr*.82);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.015,.012)*(.6+dd.a),clamp(st.r*(.55+.7*n2),0.,1.)*.92);
      float rgh=clamp(.86+(dt.b-.5)*.5,.3,1.),wet=sst(.34,.02,wd+(dt.a-.5)*.14);
      diffuseColor.rgb*=mix(1.,.40,wet);rgh=mix(rgh,.16,wet*wet);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=0.;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n{vec3 wn=inverseTransformDirection(normal,viewMatrix);vec2 dn=(dt.rg*2.-1.)*mix(1.05,.35,wet)*(1.-sd*.45)+(d2.rg*2.-1.)*.5*(1.-wet);dn.x+=st.g*sin(p.y*16.)*.25;normal=normalize(vNM*normalize(wn+vec3(dn.x,0.,dn.y)));}')
      .replace('#include <aomap_fragment>', LIT + `
      { float oc=(1.-mk.b)*mix(.5,1.,dt.a);reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc;reflectedLight.directDiffuse*=mix(1.,oc,.35);
        if(wd<0.){float c=caus(p*1.35,uT)*exp(wd*.75)*sst(0.,-.10,wd);reflectedLight.directDiffuse+=directLight.color*mix(diffuseColor.rgb,vec3(.30,.42,.36),.5)*c*mix(.25,1.05,sst(36.,42.,p.y));} }`);
  };
  m.customProgramCacheKey = () => 'ground'; mats.push(m); return m;
}

// --- langit: dipakai untuk pantulan dan cahaya sekitar ---
const SKYF = `
vec3 sky(vec3 d,float t){float h=max(d.y,0.);vec3 c=mix(vec3(1.05,.74,.46),vec3(.30,.47,.74),pow(sst(0.,.75,h),.55));vec3 s=vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)});float k=max(dot(d,s),0.);
  c+=vec3(1.,.62,.3)*(pow(k,6.)*.45+pow(k,60.)*1.2);vec2 q=d.xz/(h+.18)*1.4+t*.012;float n=sst(.46,.78,fb(q));c=mix(c,mix(vec3(.62,.60,.62),vec3(1.5,1.2,.92),pow(k,2.)*.7+.3),n*.8*sst(.02,.2,h));return d.y<0.?mix(c,vec3(.16,.15,.09),sst(0.,-.15,d.y)):c;}
`;
const skyM = new T.Mesh(new T.SphereGeometry(330, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uT: UU.uT }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vD;uniform float uT;${NOISE}${SKYF}void main(){gl_FragColor=vec4(sky(normalize(vD),uT),1.);gl_FragColor=linearToOutputTexel(gl_FragColor);}` }));
skyM.frustumCulled = false; { const e = new T.Scene(); e.add(skyM); const g = new T.PMREMGenerator(ren); scene.environment = g.fromScene(e, 0, .1, 900).texture; g.dispose(); scene.add(skyM); }

// --- air: Fresnel, pantulan planar, serapan kedalaman, buih ---
const waterMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: UU,
  vertexShader: 'attribute float dep;varying float vD;varying vec3 vWP;varying vec4 vR;uniform mat4 uRM;void main(){vD=dep;vWP=position;vR=uRM*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader: `precision highp sampler2DArray;uniform sampler2DArray uDet;uniform sampler2D uRefl;uniform float uT,uRon;uniform vec3 uSunC;varying float vD;varying vec3 vWP;varying vec4 vR;${NOISE}${SKYF}
  void main(){ if(vD<=0.)discard;vec2 p=vWP.xz;float sea=sst(36.,42.,p.y);
    vec2 a=texture(uDet,vec3(p*.10+vec2(uT*.018,-uT*.03),8.)).rg*2.-1.,b=texture(uDet,vec3(p*.27+vec2(-uT*.035,-uT*.022),8.)).rg*2.-1.,c=texture(uDet,vec3(p*.8+uT*.05,8.)).rg*2.-1.;
    vec2 w=(a*.55+b*.5+c*.25)*mix(.16,.62,sea);vec3 N=normalize(vec3(w.x,1.,w.y)),V=normalize(cameraPosition-vWP),R=reflect(-V,N);R.y=abs(R.y);
    float F=.10+.90*pow(1.-max(dot(N,V),0.),4.);F=mix(max(F,.34),F*.72,sea);
    vec3 rf=sky(R,uT);if(uRon>.5){vec4 r=texture2D(uRefl,clamp(vR.xy/vR.w+w*.045,.002,.998));rf=mix(rf,r.rgb,r.a);}
    vec3 S=vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)});float sp=pow(max(dot(normalize(S+V),N),0.),520.)*5.;
    float ab=1.-exp(-vD*mix(1.5,1.35,sea));vec3 body=mix(vec3(.050,.040,.022),mix(vec3(.035,.255,.235),vec3(.006,.075,.115),sst(.3,3.,vD)),sea);
    float wv=sin(p.y*1.15-uT*.9+fb(p*.16)*7.)*.5+.5,fn=fb(p*2.3+uT*.12),fo=sea*(sst(.20,.0,vD+(fn-.5)*.22-wv*.07)*sst(.34,.56,fn+wv*.2)*.9+sst(.95,1.,wv)*sst(1.5,.35,vD)*sst(.5,.66,fn)*.75);
    float al=clamp(ab+F,0.,1.);vec3 col=body*ab*(1.-F)*1.6+rf*F+uSunC*sp*.7;
    fo=clamp(fo,0.,.92);col=mix(col,vec3(1.15,1.08,.98),fo);al=mix(al,1.,fo);float ed=sst(0.,.035,vD);gl_FragColor=vec4(col*ed,al*ed); }` });

// --- partikel: asap diberi cahaya, api dan kilat memancar (HDR) ---
const PN = 460, pGeo = new T.InstancedBufferGeometry(); pGeo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); pGeo.setIndex([0, 1, 2, 0, 2, 3]);
const pA = ['iP', 'iC', 'iR'].map(n => { const a = new T.InstancedBufferAttribute(new Float32Array(PN * 4), 4); a.setUsage(T.DynamicDrawUsage); pGeo.setAttribute(n, a); return a; });
const partM = new T.Mesh(pGeo, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: UU,
  vertexShader: 'attribute vec4 iP,iC,iR;varying vec4 vC;varying vec3 vR;varying vec2 vQ;varying vec3 vL;void main(){vC=iC;vR=iR.xyz;float c=cos(iR.x),s=sin(iR.x);vQ=position.xy;vec4 m=viewMatrix*vec4(iP.xyz,1.);m.xy+=mat2(c,s,-s,c)*position.xy*iP.w;vec3 l=(viewMatrix*vec4(' + SUN.toArray().map(v => v.toFixed(4)).join() + ',0.)).xyz;vL=vec3(mat2(c,-s,s,c)*l.xy,l.z);gl_Position=projectionMatrix*m;}',
  fragmentShader: `precision highp sampler2DArray;uniform sampler2DArray uDet;uniform vec3 uSunC;varying vec4 vC;varying vec3 vR;varying vec2 vQ;varying vec3 vL;
  ${SST}void main(){float r=length(vQ);if(r>1.)discard;float n=texture(uDet,vec3(vQ*.17+vR.zz*vec2(.37,.71),8.)).a;
    if(vR.y<.5){float a=clamp(sst(1.,.35,r+(n-.72)*.95)*vC.a*1.25,0.,1.);vec3 N=normalize(vec3(vQ+(n-.5)*.5,sqrt(max(1.-r*r,.02))));float l=max(dot(N,vL)*.65+.35,0.);gl_FragColor=vec4(vC.rgb*(vec3(.42,.46,.52)+uSunC*l*.62)*(.65+.5*n)*a,a);}
    else if(vR.y<1.5){float a=sst(.95,.1,r+n*.75-.3)*vC.a;vec3 c=mix(vC.rgb,vC.rgb*vec3(1.4,1.3,.9)+vec3(.45,.26,.05),sst(.6,.0,r));gl_FragColor=vec4(c*a*3.4,a*.35);}
    else{float a=pow(1.-r,2.2)*vC.a;gl_FragColor=vec4(vC.rgb*a*6.,0.);} }` }));
partM.frustumCulled = false; partM.renderOrder = 5; scene.add(partM);

// --- cap dinamis di tanah: gosong ledakan (R) dan jejak tank (G) ---
const stampRT = new T.WebGLRenderTarget(720, 1056, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }), stampS = new T.Scene(), stampC = new T.OrthographicCamera(-30, 30, 44, -44, -1, 1), stampQ = []; UU.uStamp.value = stampRT.texture;
const stampM = Array.from({ length: 10 }, () => { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { k: { value: 0 }, s: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float k,s;${NOISE}void main(){float a;if(k<.5){float r=length(v),t=atan(v.y,v.x);a=sst(1.,.42,r+(fb(vec2(cos(t),sin(t))*2.6+s+r)-.45)*.9);gl_FragColor=vec4(a,0.,0.,a);}else{a=sst(1.,.7,abs(v.x))*sst(1.,.6,abs(v.y))*(.62+.38*step(.5,fract(v.y*1.5+s)));gl_FragColor=vec4(0.,a,0.,a);}}` })); m.visible = false; m.frustumCulled = false; stampS.add(m); return m; });
const stamp = (k, x, z, w, h, a = 0) => { if (stampQ.length < 200) stampQ.push([k, x, z, w, h, a]); };
let stampClear = true;
function stampRun() { if (stampClear) { ren.setRenderTarget(stampRT); ren.setClearColor(0, 0); ren.clear(); stampClear = false; } if (!stampQ.length) return; ren.autoClear = false; stampM.forEach(m => { const q = stampQ.shift(); m.visible = !!q; if (!q) return; m.position.set(q[1], -q[2], 0); m.scale.set(q[3], q[4], 1); m.rotation.z = q[5]; m.material.uniforms.k.value = q[0]; m.material.uniforms.s.value = q[0] ? 0 : q[1] * 3; }); ren.setRenderTarget(stampRT); ren.render(stampS, stampC); ren.autoClear = true; }

// --- pasca-render ---
const HF = ren.extensions.get('EXT_color_buffer_float') || ren.extensions.get('EXT_color_buffer_half_float') ? T.HalfFloatType : T.UnsignedByteType;
const qS = new T.Scene(), qC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qS.add(quad);
const fsm = (u, f, x) => new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;\n' + f, ...x });
const pass = (m, t) => { quad.material = m; ren.setRenderTarget(t); ren.render(qS, qC); };
const PU = { tS: { value: null }, tD: { value: null }, tA: { value: null }, tB: { value: null }, tF: { value: null }, tSh: { value: null }, uSM: { value: new T.Matrix4() }, uIVP: { value: new T.Matrix4() }, uCam: { value: new T.Vector3() }, uPx: { value: new T.Vector2() }, uFow: { value: 0 }, uAOn: { value: 1 }, uProj: { value: 1 }, uT: UU.uT, uSunC: UU.uSunC, uBl: { value: 1 } };
const WPOS = 'uniform sampler2D tD;uniform mat4 uIVP;uniform vec3 uCam;vec3 wpos(vec2 u,float d){vec4 q=uIVP*vec4(vec3(u,d)*2.-1.,1.);return q.xyz/q.w;}\n';
// AO layar + kabut volumetrik dengan berkas cahaya, setengah resolusi
const aoMat = fsm(PU, `#include <packing>
${NOISE}${WPOS}uniform sampler2D tSh;uniform mat4 uSM;uniform float uT,uProj;uniform vec2 uPx;
void main(){float d=texture2D(tD,vUv).r;vec3 P=wpos(vUv,d);float D=distance(P,uCam),j=ign(gl_FragCoord.xy),ao=1.;
  #if NA>0
  if(d<1.){vec3 N=normalize(cross(dFdx(P),dFdy(P)));float R=1.5,o=0.,sr=R*uProj/D;
    for(int i=0;i<NA;i++){float r=(float(i)+.6)/float(NA),t=float(i)*2.39996+j*6.2832;vec2 u=vUv+vec2(cos(t),sin(t))*r*sr*vec2(uPx.x/uPx.y,1.);vec3 v=wpos(u,texture2D(tD,u).r)-P;float q=dot(v,v);o+=max(0.,dot(v,N)-.05-D*.0012)/(q+.12)*step(q,R*R*1.8);}
    ao=clamp(1.-o*1.55/float(NA),0.,1.);}
  #endif
  vec3 dir=(P-uCam)/D;float t0=max((uCam.y-10.)/max(-dir.y,.05),0.),t1=min(D,230.),ds=max(t1-t0,0.)/float(NV),T=1.,sc=0.;
  for(int i=0;i<NV;i++){vec3 q=uCam+dir*(t0+(float(i)+j)*ds);float e=1.+sst(26.,50.,abs(q.x))*2.2+sst(-38.,-70.,q.z)*2.6;
    float dn=.0078*e*exp(-max(q.y,0.)*.24)*(.25+1.6*sst(.3,.8,vn(q.xz*.085+vec2(uT*.09,uT*.04))*.7+vn(q.xz*.24-uT*.06+q.y*.3)*.3));
    vec4 s=uSM*vec4(q,1.);float v=1.;if(all(greaterThan(s.xy,vec2(0.)))&&all(lessThan(s.xy,vec2(1.))))v=step(s.z-.002,unpackRGBAToDepth(texture2D(tSh,s.xy)));
    float a=1.-exp(-dn*ds);sc+=T*a*v;T*=1.-a;}
  gl_FragColor=vec4(ao,1.-T,sc,clamp(D/260.,0.,1.));}`);
const blMat = fsm(PU, 'uniform sampler2D tA;uniform vec2 uPx;void main(){vec4 c=texture2D(tA,vUv);vec3 s=c.rgb;float w=1.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){if(x==0&&y==0)continue;vec4 q=texture2D(tA,vUv+vec2(x,y)/uPx);float k=step(abs(q.a-c.a),.012);s+=q.rgb*k;w+=k;}gl_FragColor=vec4(s/w,1.);}');
const brMat = fsm(PU, SST + 'uniform sampler2D tS;uniform vec2 uPx;void main(){vec2 e=1./uPx;vec3 c=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec3 q=min(texture2D(tS,vUv+(vec2(i&1,i>>1)-.5)*e).rgb,vec3(24.));float k=1./(1.+max(q.r,max(q.g,q.b)));c+=q*k;w+=k;}c/=w;float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*sst(1.25,2.6,m),1.);}');
const dnMat = fsm(PU, 'uniform sampler2D tB;uniform vec2 uPx;void main(){vec2 e=1./uPx;vec3 c=texture2D(tB,vUv).rgb*.25;for(int i=0;i<4;i++)c+=texture2D(tB,vUv+(vec2(i&1,i>>1)*2.-1.)*e).rgb*.1875;gl_FragColor=vec4(c,1.);}');
const upMat = fsm(PU, 'uniform sampler2D tB;uniform vec2 uPx;void main(){vec2 e=1./uPx;vec3 c=texture2D(tB,vUv).rgb*.2;for(int i=0;i<4;i++){c+=texture2D(tB,vUv+(vec2(i&1,i>>1)*2.-1.)*e).rgb*.1;vec2 k=i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.);c+=texture2D(tB,vUv+k*e*1.4).rgb*.1;}gl_FragColor=vec4(c,1.);}', { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
// gabungan akhir: AO, kabut, fog of war, bloom, lalu ACES Filmic
const coMat = fsm(PU, `${NOISE}${WPOS}uniform sampler2D tS,tA,tB,tF;uniform float uFow,uAOn,uT,uBl;uniform vec3 uSunC;uniform vec2 uPx;
vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){vec3 c=texture2D(tS,vUv).rgb;float d=texture2D(tD,vUv).r;vec3 P=wpos(vUv,d);float l=dot(c,vec3(.3,.6,.1));
  vec3 fA=vec3(.42,.50,.56),fS=uSunC*vec3(.62,.56,.46);
  if(uAOn>.5){vec4 a=texture2D(tA,vUv);c*=mix(mix(a.r*a.r,1.,.12),1.,clamp(l*.55,0.,.8));c=c*(1.-a.g)+fA*a.g*.62+fS*a.b*.62;}
  else{float D=distance(P,uCam),f=(1.-exp(-D*.0028))*exp(-max(P.y,0.)*.12);f=clamp(f+sst(26.,60.,abs(P.x))*.22+sst(-38.,-80.,P.z)*.35,0.,.8);c=mix(c,fA*.5+fS*.35,f);}
  if(uFow>.5){vec2 u=vec2((P.x+30.)/60.,(44.-P.z)/88.);float w=texture2D(tF,clamp(u,.01,.99)).r;float g=dot(c,vec3(.3,.6,.1));c=mix(c,mix(vec3(g),c,.45)*vec3(.37,.43,.51),w*.85);}
  c+=texture2D(tB,vUv).rgb*.17*uBl;
  c=aces(c*1.28);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.09);c=mix(c,c*c*(3.-2.*c),.25);c*=mix(vec3(.93,.99,1.07),vec3(1.03,1.,.95),sst(.05,.5,dot(c,vec3(.33))));
  vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(h21(gl_FragCoord.xy+fract(uT)*91.)-.5)*.022;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`);
const fxMat = fsm(PU, `uniform sampler2D tS;uniform vec2 uPx;void main(){vec2 e=1./uPx;vec4 m=texture2D(tS,vUv);float a=texture2D(tS,vUv+vec2(-1,-1)*e).a,b=texture2D(tS,vUv+vec2(1,-1)*e).a,c=texture2D(tS,vUv+vec2(-1,1)*e).a,d=texture2D(tS,vUv+e).a,lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d)));
  if(hi-lo<max(.05,hi*.11)){gl_FragColor=vec4(m.rgb,1.);return;}
  vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078);g=clamp(g/(min(abs(g.x),abs(g.y))+r),-8.,8.)*e;
  vec3 A=.5*(texture2D(tS,vUv+g*(1./3.-.5)).rgb+texture2D(tS,vUv+g*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(tS,vUv-g*.5).rgb+texture2D(tS,vUv+g*.5).rgb);float l=dot(B,vec3(.299,.587,.114));gl_FragColor=vec4(l<lo||l>hi?A:B,1.);}`);

let RT = {}, qn = 'mid', q = QS.mid, rw = 1, rh = 1, fno = 0;
function targets() {
  Object.values(RT).flat().forEach(t => { t?.depthTexture?.dispose?.(); t?.dispose?.(); }); const o = { type: HF, minFilter: T.LinearFilter, magFilter: T.LinearFilter, stencilBuffer: false }, n = { ...o, depthBuffer: false }, h = v => Math.max(2, Math.round(v));
  RT = { s: new (q.msaa ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget)(rw, rh, o), b: [] }; RT.s.depthTexture = new T.DepthTexture(rw, rh, T.UnsignedIntType);
  if (q.fog) { const p = { ...n, type: T.UnsignedByteType }; RT.a = new T.WebGLRenderTarget(h(rw / 2), h(rh / 2), p); RT.a2 = new T.WebGLRenderTarget(h(rw / 2), h(rh / 2), p); }
  if (q.refl) RT.r = new T.WebGLRenderTarget(h(rw * q.refl), h(rh * q.refl), o); if (!q.msaa) RT.l = new T.WebGLRenderTarget(rw, rh, { ...n, type: T.UnsignedByteType });
  for (let i = 0, a = rw / 2, b = rh / 2; i < q.bloom; i++, a /= 2, b /= 2) RT.b.push(new T.WebGLRenderTarget(h(a), h(b), n)); UU.uRefl.value = RT.r ? RT.r.texture : null; UU.uRon.value = RT.r ? 1 : 0;
}
function setQ(k) {
  qn = k; q = QS[k]; for (const m of mats) { m.defines.SQ = q.sq; if (q.tri) m.defines.TRI = 1; else delete m.defines.TRI; m.needsUpdate = true; }
  if (q.fog) { aoMat.defines = { NA: q.ao, NV: q.fog }; aoMat.needsUpdate = true; } sun.shadow.mapSize.set(q.sh, q.sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } if (grassI) grassI.children.forEach(m => m.count = Math.round(m.userData.n * Math.min(1, q.grass / QS.high.grass))); if (rw > 1) targets();
}
// kamera cermin untuk pantulan planar
const rc = new T.PerspectiveCamera(), rv = new T.Vector4(), rq = new T.Vector4(), rp = new T.Plane(), BIAS = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
function mirror() {
  rc.position.set(cam3.position.x, 2 * WY - cam3.position.y, cam3.position.z); rc.up.set(0, -1, 0); rc.lookAt(cam3.userData.tx, 2 * WY, cam3.userData.tz); rc.updateMatrixWorld(); rc.matrixWorldInverse.copy(rc.matrixWorld).invert(); rc.projectionMatrix.copy(cam3.projectionMatrix); UU.uRM.value.copy(BIAS).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
  rp.setFromNormalAndCoplanarPoint(V.set(0, 1, 0), new T.Vector3(0, WY + .02, 0)); rp.applyMatrix4(rc.matrixWorldInverse); rv.set(rp.normal.x, rp.normal.y, rp.normal.z, rp.constant); const p = rc.projectionMatrix.elements; rq.x = (Math.sign(rv.x) + p[8]) / p[0]; rq.y = (Math.sign(rv.y) + p[9]) / p[5]; rq.z = -1; rq.w = (1 + p[10]) / p[14]; rv.multiplyScalar(2 / rv.dot(rq)); p[2] = rv.x; p[6] = rv.y; p[10] = rv.z + 1; p[14] = rv.w; rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
}
function draw(now) {
  if (rw < 2) return; fno++; UU.uT.value = now / 1000 % 3600; stampRun();
  if (RT.r && fno % q.every === 0 && sun.shadow.map) { mirror(); const h = [waterM, grassI, groundM].map(o => [o, o.visible]); h.forEach(([o]) => o.visible = false); ren.shadowMap.autoUpdate = false; ren.setRenderTarget(RT.r); ren.setClearColor(0, 0); ren.clear(); ren.render(scene, rc); ren.shadowMap.autoUpdate = true; h.forEach(([o, v]) => o.visible = v); }
  skyM.visible = false; ren.setRenderTarget(RT.s); ren.setClearColor(0x8a8a78, 1); ren.render(scene, cam3); skyM.visible = true;
  PU.tD.value = RT.s.depthTexture; PU.uIVP.value.copy(cam3.projectionMatrix).multiply(cam3.matrixWorldInverse).invert(); PU.uCam.value.copy(cam3.position); PU.uAOn.value = q.fog ? 1 : 0; PU.uFow.value = mode === 'menu' ? 0 : 1; PU.uProj.value = .5 / Math.tan(cam3.fov * Math.PI / 360);
  if (q.fog && sun.shadow.map) { PU.tSh.value = sun.shadow.map.texture; PU.uSM.value.copy(sun.shadow.matrix); PU.uPx.value.set(RT.a.height, RT.a.width); pass(aoMat, RT.a); PU.uPx.value.set(RT.a.width, RT.a.height); PU.tA.value = RT.a.texture; pass(blMat, RT.a2); }
  const px = t => PU.uPx.value.set(t.width, t.height); PU.tS.value = RT.s.texture; px(RT.b[0]); pass(brMat, RT.b[0]);
  for (let i = 1; i < RT.b.length; i++) { PU.tB.value = RT.b[i - 1].texture; px(RT.b[i - 1]); pass(dnMat, RT.b[i]); } ren.autoClear = false; for (let i = RT.b.length - 1; i > 0; i--) { PU.tB.value = RT.b[i].texture; px(RT.b[i]); pass(upMat, RT.b[i - 1]); } ren.autoClear = true;
  PU.tA.value = RT.a2 ? RT.a2.texture : null; PU.tB.value = RT.b[0].texture; PU.tF.value = fogT; pass(coMat, RT.l || null); if (RT.l) { PU.tS.value = RT.l.texture; px(RT.l); pass(fxMat, null); }
}

