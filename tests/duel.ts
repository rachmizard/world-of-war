import { Sim, type Kind, type Match, type Side, type Unit } from '../src/sim.ts';
function duel(name:string,setup:(G:Match)=>void,N=40){let w=0,t=0,h=0;for(let s=1;s<=N;s++){const G=Sim.newGame(s*31,'normal',1);G.units=[];setup(G);G.sd.forEach(d=>d.sup=0);while(G.t<90&&G.units.some(u=>u.s===0)&&G.units.some(u=>u.s===1))Sim.step(G);const a=G.units.filter(u=>u.s===0),b=G.units.filter(u=>u.s===1);if(a.length&&!b.length)w++;t+=G.t;h+=a.reduce((p,u)=>p+u.hp,0)}console.log(name.padEnd(44),'biru menang',(100*w/N).toFixed(0)+'%','waktu',(t/N).toFixed(0)+'s','sisa hp',(h/N).toFixed(0))}
const put=(G:Match,s:Side,k:Kind,x:number,z:number,f?:Partial<Unit>)=>{Sim.spawn(G,s,k);const u=G.units.at(-1)!;Object.assign(u,{x,z,px:x,pz:z,...f});return u};
const slot=(x:number,z:number)=>Sim.SLOT.reduce((a,b)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(a.x-x,a.z-z)?b:a);
const cov=(G:Match,s:Side,k:Kind,x:number,z:number,f?:Partial<Unit>)=>{const q=slot(x,z);return put(G,s,k,q.x,q.z,{cov:q.id,a:Math.atan2(-q.nx,-q.nz),...f})};
duel('infanteri cover vs infanteri terbuka',G=>{cov(G,0,'inf',0,5);put(G,1,'inf',0,-9)});
duel('1 infanteri maju lurus ke MG',G=>{const m=cov(G,1,'mg',0,-5,{set:1});const u=put(G,0,'inf',0,22);Sim.attack(G,u,m.id)});
duel('2 infanteri maju lurus ke MG',G=>{const m=cov(G,1,'mg',0,-5,{set:1});for(const x of[-3,3])Sim.attack(G,put(G,0,'inf',x,22),m.id)});
duel('1 infanteri dari samping MG',G=>{const m=cov(G,1,'mg',0,-5,{set:1});Sim.attack(G,put(G,0,'inf',22,-7),m.id)});
duel('1 infanteri dari belakang MG',G=>{const m=cov(G,1,'mg',0,-5,{set:1});Sim.attack(G,put(G,0,'inf',3,-22),m.id)});
duel('tank vs MG',G=>{const m=cov(G,1,'mg',0,-5,{set:1});Sim.attack(G,put(G,0,'tank',0,22),m.id)});
duel('tank vs 1 infanteri',G=>{cov(G,1,'inf',0,-5);put(G,0,'tank',0,12)});
duel('3 infanteri menyerbu tank',G=>{const t=put(G,1,'tank',0,-9);for(const x of[-9,0,9])Sim.attack(G,put(G,0,'inf',x,12),t.id)});
duel('2 infanteri kepung tank',G=>{const t=put(G,1,'tank',0,-9);Sim.attack(G,put(G,0,'inf',0,12),t.id);Sim.attack(G,put(G,0,'inf',4,-24),t.id)});
duel('1 pancing depan di cover + 1 dari samping',G=>{const m=cov(G,1,'mg',0,-5,{set:1});cov(G,0,'inf',0,5);Sim.attack(G,put(G,0,'inf',-20,-12),m.id)});
duel('2 infanteri kepung tank (serempak)',G=>{const t=put(G,1,'tank',0,-9);Sim.attack(G,put(G,0,'inf',0,8),t.id);Sim.attack(G,put(G,0,'inf',0,-26),t.id)});
