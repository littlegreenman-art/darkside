/* Bots that play v4 and report how runs go. Useful after any balance change.

     npm install --no-save playwright three@0.128.0
     node tools/playtest.js batch                      all bots, 8 runs each, no graphics
     node tools/playtest.js batch human,turret         just these
     node tools/playtest.js tut  | run                 one run, screenshots in playtest-shots/
     PAGE=path/to/build.html node tools/playtest.js …  test another build

   human     dodges, shoots, steps off at rest stops   (should do best)
   never_off same, but skips rest stops                (should do clearly worse)
   turret    aims well but never moves                 (should do badly)
   afk       does nothing
   Bots have limited turn speed, reaction delay and shaky aim, but they are not
   people: trust the comparison between bots, not the absolute numbers. */
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');const S0=process.cwd()+'/';
const three=fs.readFileSync(path.join(path.dirname(require.resolve('three/package.json')),'build/three.min.js'),'utf8');
const init=(seed)=>{let s=seed;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 let clock=0;performance.now=()=>clock;let q=[];window.requestAnimationFrame=f=>{q.push(f);return q.length};
 window.__step=ms=>{clock+=ms;const a=q;q=[];a.forEach(f=>f(clock))};
 let lk=null;Object.defineProperty(document,'pointerLockElement',{get:()=>lk});
 Element.prototype.requestPointerLock=function(){lk=this};document.exitPointerLock=()=>{lk=null};};
const drive=({bot,secs,every,stop})=>{
 const S=window.__S||(window.__S={t:0,log:[],hp:100,ev:[],next:every||1e9,real:renderer.render.bind(renderer),modeT:{belt:0,foot:0},banks:0,mode:'belt',beatDmg:{},max:0});
 renderer.render=()=>{};const dt=1/60;
 while(S.t<secs){
  for(const k of ['KeyA','KeyD','KeyW','KeyS','ShiftLeft'])keys[k]=false;
  const px=rig.position.x,pz=rig.position.z,py=rig.position.y;
  let vis=game.enemies.filter(e=>!e.dead&&!e.closing&&e.mesh.position.z<pz-.5&&pz-e.mesh.position.z<42);
  const pr=e=>(e.isEye?(e.kind==='red'?8:22)+ (e.ttl<1e9?e.ttl*4:0):(pz-e.mesh.position.z));
  if(bot.aim){vis.sort((a,b)=>pr(a)-pr(b));const e=S.tgt&&!S.tgt.dead&&vis.includes(S.tgt)?S.tgt:vis[0];
   if(e!==S.tgt){S.tgt=e;S.react=.2;S.ex=(Math.random()-.5)*.5;S.ey=(Math.random()-.5)*.4}S.react-=dt;
   if(e&&S.react<=0){if(Math.random()<dt*4){S.ex=(Math.random()-.5)*.7;S.ey=(Math.random()-.5)*.5}const d=Math.hypot(e.mesh.position.x-px,e.mesh.position.z-pz);
    const ty=Math.atan2(-(e.mesh.position.x+S.ex-px),-(e.mesh.position.z-pz)),tp=Math.atan2(e.mesh.position.y+.1+S.ey-py,d),m=3.6*dt;
    yaw+=Math.max(-m,Math.min(m,ty-yaw));pitch+=Math.max(-m,Math.min(m,tp-pitch));mouseDown=Math.abs(ty-yaw)<.07}else{mouseDown=false;if(!e){yaw*=.95;pitch*=.95}}}
  if(bot.move){
   if(game.mode==='belt'){let want=0,off=0;
    const b=game.barriers.filter(b=>!b.done&&b.mesh.position.z<pz).sort((a,b)=>b.mesh.position.z-a.mesh.position.z)[0];const bd=b?pz-b.mesh.position.z:99,sp=-game.vz;
    if(b&&bd<Math.max(8,sp*.9)){if(b.kind==='low'){if(bd<sp*.28)jump()}else if(b.kind==='full'){off=1}else want=-Math.sign(b.x)*(Math.abs(px-b.x)<b.w/2+.45?1:0)}
    else{const e=vis.find(e=>!e.isEye&&!e.def.ranged&&pz-e.mesh.position.z<7&&Math.abs(e.mesh.position.x-px)<1.6);if(e)want=px>=e.mesh.position.x?(px>1.6?-1:1):(px<-1.6?1:-1);}
    const sh=game.shrines[0];if(sh&&bot.shop&&!sh.taken&&pz-sh.z<14&&pz-sh.z>-2){off=sh.side}
    if(off){const s=off===1&&!sh?(px>=0?1:-1):off;want=s;S.want=1}
    if(want<0)keys.KeyA=true;if(want>0)keys.KeyD=true;
   }else{const gap=game.darkZ-pz;let g=null;const sh=game.shrines[0];
    if(sh&&!sh.taken&&bot.shop){const it=sh.items.map(i=>({x:i.o.position.x,z:sh.z+i.o.position.z})).filter(i=>i.z<pz+4).sort((a,b)=>b.z-a.z)[0];g=it}
    const pk=game.pickups.filter(p=>Math.abs(p.mesh.position.z-pz)<9&&Math.abs(p.mesh.position.x)>2.2&&Math.sign(p.mesh.position.x)===Math.sign(px))[0];if(!g&&pk)g=pk.mesh.position;
    const blocked=game.barriers.some(b=>b.kind==='full'&&b.mesh.position.z<pz+1&&pz-b.mesh.position.z<14);
    if(gap<14||!g)g=blocked?{x:px,z:pz-5}:(game.restT>2.1||gap<10?{x:0,z:pz-1}:{x:px,z:pz-5});
    if(blocked&&gap<14)g={x:px,z:pz-5};
    const dx=g.x-px,dz=g.z-pz;const f=-(dx*Math.sin(yaw))*1-dz*Math.cos(yaw),r=dx*Math.cos(yaw)-dz*Math.sin(yaw);
    if(f>.2)keys.KeyW=true;if(f<-.2)keys.KeyS=true;if(r>.2)keys.KeyD=true;if(r<-.2)keys.KeyA=true;keys.ShiftLeft=true;}
  }
  if(bot.od&&game.od>=100&&vis.length>=2)startOverdrive();
  __step(1000/60);S.t+=dt;S.modeT[game.mode]+=dt;
  if(game.mode!==S.mode){S.ev.push([+S.t.toFixed(1),game.mode,Math.round(game.score),(-game.vz).toFixed(0)]);S.mode=game.mode}
  if(game.tut&&game.tut.i!==S.step){S.step=game.tut.i;S.ev.push([+S.t.toFixed(1),'step'+S.step])}
  if(!game.tut&&S.step!==undefined){S.ev.push([+S.t.toFixed(1),'TUTORIAL DONE']);S.step=undefined;S.tutT=S.t;if(stop)return 'tutdone'}
  const dh=S.hp-game.health;if(dh>0){const k=dir.type||'-';S.beatDmg[k]=(S.beatDmg[k]||0)+dh}S.hp=game.health;
  S.max=Math.max(S.max,renderer.info.memory.geometries);
  if(Math.floor(S.t)>S.log.length)S.log.push([Math.round(depth()),+(-game.vz).toFixed(1),vis.length,game.kills,Math.round(game.health),game.mode[0],dir.type,game.reserve]);
  if(game.over)return 'dead';
  if(S.t>=S.next){S.next+=every;scene.updateMatrixWorld();S.real(scene,camera);return 'shot'}
 }return 'time'};
const bots={human:{aim:1,move:1,od:1,shop:1},never_off:{aim:1,move:1,od:1},turret:{aim:1,od:1},afk:{}};
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const one=async(file,bn,seed,secs,every,tut,tag)=>{const pg=await b.newPage({viewport:every?{width:1280,height:720}:{width:320,height:180}});const errs=[];pg.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n')[1]));pg.on('console',m=>m.type()==='error'&&!/ERR_/.test(m.text())&&errs.push(m.text()));
 await pg.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.request().url().includes('three.min')?r.fulfill({contentType:'text/javascript',body:three}):r.abort());
 await pg.addInitScript(init,seed);await pg.goto('file://'+file);await pg.evaluate(t=>startGame(t),tut);let r;
 while(1){r=await pg.evaluate(drive,{bot:bots[bn],secs,every});if(r==='shot'){const t=await pg.evaluate(()=>Math.round(__S.t*10));await pg.screenshot({path:`${S0}playtest-shots/${tag}-${String(t).padStart(4,'0')}.png`,animations:'disabled'});continue}break}
 const o=await pg.evaluate(()=>({t:__S.t,d:depth(),k:game.kills,acc:game.hits/(game.shots||1),score:game.score,lost:game.pot,chain:game.bestCombo,mt:__S.modeT,log:__S.log,ev:__S.ev,bd:__S.beatDmg,tutT:__S.tutT,geo:__S.max,relics:Object.values(game.perks).reduce((a,b)=>a+b,0)}));await pg.close();return {...o,r,errs}};
const file=path.resolve(process.env.PAGE||path.join(__dirname,'../prototypes/v4-beltline/index.html'));if(process.argv[2]!=='batch')fs.mkdirSync('playtest-shots',{recursive:true});const mode=process.argv[2];
if(mode==='tut'){const o=await one(file,'human',5,130,3,true,'tut');console.log(o.r,o.t.toFixed(0),'errs',o.errs.slice(0,4),JSON.stringify(o.ev))}
else if(mode==='run'){const o=await one(file,'human',9,120,4,false,'run');console.log(o.r,o.t.toFixed(0),'errs',o.errs.slice(0,4),JSON.stringify(o.ev))}
else for(const bn of (process.argv[3]||Object.keys(bots).join()).split(',')){const rs=await Promise.all([1,2,3,4,5,6,7,8].map(s=>one(file,bn,s*77,300,0,false,'x')));const med=f=>rs.map(f).sort((a,b)=>a-b)[4];
 const bd={};rs.forEach(r=>Object.entries(r.bd).forEach(([k,v])=>bd[k]=Math.round((bd[k]||0)+v/8)));
 console.log(bn,'surv',rs.map(r=>r.t|0).join(),'dist',med(r=>r.d)|0,'kills',med(r=>r.k),'acc',med(r=>r.acc).toFixed(2),'score',med(r=>r.score)|0,'lost',med(r=>r.lost)|0,'foot%',(100*med(r=>r.mt.foot/r.t))|0,'relics',med(r=>r.relics),'geo',med(r=>r.geo),'dmg/beat',JSON.stringify(bd),'errs',[...new Set(rs.flatMap(r=>r.errs))].slice(0,3))}
await b.close()})();
