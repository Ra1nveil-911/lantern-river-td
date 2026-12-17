const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Game,step}=require('../src/engine.js');
const {towers,heroes,trials}=require('../src/book.js');
const {maps,along}=require('../src/lands.js');

// [plot, tower, specialization], paid for only from actual wave rewards and starting gold.
const plans=[
 [[2,0,2],[6,1,2],[9,2,2],[0,0,3],[5,3,2],[7,4,2],[8,1,3],[3,0,3],[10,1,3],[4,0,2]],
 [[4,0,2],[10,1,2],[8,2,2],[9,3,3],[2,0,3],[6,4,2],[7,0,2],[3,1,3],[12,0,3],[0,1,2]],
 [[4,0,2],[7,1,2],[3,2,2],[5,3,3],[9,0,3],[6,1,3],[0,4,2],[8,0,2],[11,1,2],[1,1,3],[12,2,3]],
 [[3,0,2],[6,1,2],[9,1,3],[4,2,2],[5,3,3],[0,0,2],[11,1,3],[2,2,3],[10,0,3],[1,0,2],[7,4,3],[8,1,2]],
 [[5,0,2],[7,1,2],[6,2,2],[8,3,3],[2,1,3],[11,1,3],[3,0,3],[9,0,3],[4,1,3],[10,2,3],[12,0,2],[1,1,2]],
 [[6,0,2],[9,0,3],[4,0,2],[7,3,3],[2,0,3],[1,1,2],[0,2,3],[11,1,3],[3,1,3],[8,3,2],[5,2,2],[10,1,3]],
 [[3,0,2],[6,3,2],[2,1,2],[8,2,3],[9,0,3],[0,3,3],[11,1,2],[5,0,3],[13,1,3],[10,2,2],[7,0,2],[12,1,3],[4,0,3],[1,1,3]],
 [[7,0,2],[4,2,3],[6,3,3],[9,1,3],[11,3,3],[12,1,3],[3,0,3],[1,1,2],[8,1,2],[13,2,3],[0,2,3],[5,2,2],[10,0,3],[2,1,3]]
];
for(const [i,m] of maps.entries()){
 test(m.name+' — every tower can reach a road, sites are separate',()=>{
   for(const lane of m.paths){
     const end=along(lane,lane.len);
     assert.deepEqual([end.x,end.y],lane.points.at(-1));
     assert.ok(lane.len>1400);
   }
   const game=new Game(i);
   for(const p of game.plots){
     const point=game.nearest(p.x,p.y);
     assert.ok(point.offset<Math.min(...towers.map(t=>t.reach[0])));
     assert.ok(point.offset>=68);
     for(const q of game.plots)if(q!==p)assert.ok(Math.hypot(q.x-p.x,q.y-p.y)>93);
   }
 });
 for(const mode of [0,1,2])for(const [hero,h] of heroes.entries()){
   test(m.name+' — can defeat final boss on difficulty '+mode+' with '+h.name,()=>{
     const events=[];
     const g=new Game(i,mode,k=>{if(['win','loss','boss'].includes(k))events.push(k);},hero);
     const order=plans[i].flatMap(([site,type,branch])=>[
       ()=>g.build(site,type),()=>g.upgrade(site,1),()=>g.upgrade(site,branch)
     ]);
     for(let n=0;n<780/step&&!g.done;n++){
       if(g.dispatch){
         while(order.length&&order[0]())order.shift();
         assert.ok(g.start());
       }
       if(n%15===0){
         const front=g.units.filter(u=>u.hp>0).sort((a,b)=>(a.path.len-a.d)-(b.path.len-b.d));
         const boss=front.find(e=>e.spec.boss);
         if((front[0]?.d>470&&front.length>3)||boss?.d>270){g.unleash();g.mechanism();}
         if(boss?.d>350){g.cast(2,boss.x,boss.y);g.cast(1,boss.x,boss.y);g.cast(0,boss.x,boss.y);}
         else if(front[0]?.d>510&&front.length>=4){
           g.cast(0,front[2].x,front[2].y);
           if(front[0].d>830)g.cast(1,front[1].x,front[1].y);
         }
       }
       g.tick();
       assert.ok(g.gold>=0);
     }
     assert.equal(g.phase,'win');
     assert.equal(g.wave,g.waves.length);
     assert.ok(g.stars>0);
     for(let n=0;n<12;n++)g.tick();
     assert.deepEqual(events,['boss','win']);
   });
 }
}
test('an undefended gate eventually falls even with the fox',()=>{
 const g=new Game();
 assert.ok(g.start());
 for(let i=0;i<180/step&&!g.done;i++)g.tick();
 assert.equal(g.phase,'loss');
 assert.equal(g.stars,0);
 assert.equal(g.lives,0);
 assert.ok(!g.start()&&!g.build(0,0));
});
test('refunds, exclusive upgrades, no overspend or repeated sells',()=>{
 const g=new Game(2),start=g.gold;
 assert.ok(g.build(0,0)&&!g.build(0,1));
 assert.ok(!g.upgrade(0,2));
 assert.ok(g.upgrade(0,1)&&g.upgrade(0,3)&&!g.upgrade(0,2));
 assert.ok(!g.build(1,2));
 assert.ok(g.sell(0)&&!g.sell(0));
 assert.equal(g.gold,start);
 assert.ok(g.build(0,0)&&g.start()&&g.sell(0));
 assert.equal(g.gold,start-70+Math.floor(70*.73));
});
test('pause freezes movement, wallet, attacks, cooldowns and wave progression',()=>{
 const g=new Game();
 g.build(1,4);
 assert.ok(!g.cast(0,90,210));
 g.start();
 assert.ok(g.cast(0,124,215));
 assert.ok(!g.cast(0,124,215));
 for(let n=0;n<92;n++)g.tick();
 g.paused=true;
 const before=JSON.stringify(g);
 for(let n=0;n<1000;n++)g.tick();
 assert.ok(!g.sell(1)&&!g.build(2,1)&&!g.cast(2,170,215));
 assert.equal(JSON.stringify(g),before);
 g.paused=false;g.tick();
 assert.notEqual(JSON.stringify(g),before);
});
test('guard rally stays on a nearby road and cannot block a kite',()=>{
 const g=new Game();
 assert.ok(g.build(2,4));
 const p=g.plots[2],t=p.tower;
 assert.ok(!g.rally(2,1180,286));
 assert.ok(g.rally(2,350,477));
 const kite=g.spawn(3,0,t.rally.d),land=g.spawn(0,0,t.rally.d);
 for(let j=0;j<1.5/step&&!land.held;j++){
   g.guardStep(t);
   assert.equal(kite.held,false);
 }
 assert.equal(land.held,true);
 assert.equal(kite.hp,kite.max);
 assert.ok(land.hp<land.max);
});
test('a broken gourd splits once and its children pay the smaller bounty',()=>{
 const g=new Game(1);
 const u=g.spawn(5,1,300);
 g.hit(u,900);g.hit(u,900);
 const children=g.units.filter(e=>e.hp>0);
 assert.equal(children.length,2);
 for(const e of children){assert.equal(e.lane,1);g.hit(e,900);}
 assert.equal(g.stats.earned,u.spec.gold+4);
});
test('resume restores cooldowns, pending enemies, slow zones and guards without changing combat',()=>{
 const first=new Game(1);
 first.build(0,4);first.build(1,3);first.build(2,2);
 first.start();
 for(let i=0;i<93;i++)first.tick();
 first.cast(0,156,175);first.cast(2,878,246);
 first.paused=true;
 const data=JSON.stringify(first.snapshot());
 assert.ok(data.length<24000);
 const clone=Game.restore(JSON.parse(data));
 assert.ok(clone);
 first.paused=false;
 for(let i=0;i<1200;i++){first.tick();clone.tick();}
 assert.deepEqual(first.snapshot(),clone.snapshot());
 assert.equal(Game.restore({version:1,mode:1,level:0}),null);
 assert.equal(Game.restore({...clone.snapshot(),phase:'loss'}),null);
});

test('鸣沙城 — opposing complete orbits followed by a single inward journey',()=>{
 const [left,right]=maps[4].paths;
 assert.ok(left.points[0][0]<0&&right.points[0][0]>1280);
 assert.ok(Math.abs(left.len-right.len)<.01);
 const radius=([x,y])=>Math.hypot(x-640,y-355);
 for(const [lane,direction] of [[left,1],[right,-1]]){
   const ring=lane.points.slice(lane.points.findIndex(p=>radius(p)<=218.01));
   let angle=0,cut=0;
   for(let k=1;k<ring.length;k++){
     const [x,y]=ring[k-1],[a,b]=ring[k];
     if(radius(ring[k])<210){cut=k;break;}
     assert.ok(radius(ring[k])<225);
     angle+=Math.atan2((x-640)*(b-355)-(y-355)*(a-640),(x-640)*(a-640)+(y-355)*(b-355));
   }
   assert.ok(Math.abs(angle-direction*2*Math.PI)<.02);
   for(let j=cut;j<ring.length;j++)assert.ok(radius(ring[j])<radius(ring[j-1]));
   assert.deepEqual(ring.at(-1),[640,355]);
 }
});
test('沙漏 — rewinding stays on each original lane, strips wards, and respects rest and pause',()=>{
 const g=new Game(4);
 assert.ok(!g.mechanism()&&g.start()&&!g.mechanism());
 const a=g.spawn(11,0,1140),b=g.spawn(11,1,980),c=g.spawn(16,0,1140),d=g.spawn(0,1,14);
 assert.ok(a.ward>0&&b.ward>0&&c.ward>0);
 g.paused=true;assert.ok(!g.mechanism());g.paused=false;
 assert.ok(g.mechanism()&&!g.mechanism());
 assert.equal(d.d,0);
 assert.ok(c.d>a.d&&c.d<1140&&a.d<1140&&b.d<980);
 for(const u of [a,b,c,d]){
   const pos=along(u.path,u.d);
   assert.deepEqual([u.x,u.y,u.ward],[pos.x,pos.y,0]);
 }
 assert.equal(a.lane,0);assert.equal(b.lane,1);
 g.hit(c,1e6);
 for(let k=0;k<33/step;k++)g.tick();
 assert.ok(!g.done);
 assert.equal(g.hero.device,0);
});
test('heroes use distinct attacks, target priorities and active powers',()=>{
 function setup(id){
   const g=new Game(4,1,()=>{},id);
   assert.ok(!g.unleash()&&g.start()&&!g.unleash());
   const u=g.spawn(11,0,970),v=g.spawn(11,0,942),w=g.spawn(12,0,914);
   Object.assign(g.hero,{x:u.x,y:u.y});
   g.heroStep();
   return {g,u,v,w};
 }
 const fox=setup(0),panda=setup(1),rabbit=setup(2),dragon=setup(3);
 const damaged=u=>u.hp<u.max||u.ward<Math.round(u.max*.32);
 for(const [group,marks] of [[fox,[true,false,false]],[panda,[true,true,false]],
   [rabbit,[false,false,true]],[dragon,[true,true,true]]]){
   const {g,u,v,w}=group;
   assert.deepEqual([u,v,w].map(damaged),marks);
   g.paused=true;assert.ok(!g.unleash());g.paused=false;
   assert.ok(g.unleash()&&!g.unleash());
   assert.ok(g.hero.skill>0);
 }
 assert.ok(fox.u.hp<fox.u.max/2&&!damaged(fox.v));
 assert.ok(panda.u.d<970&&panda.u.frozen>0&&!panda.w.frozen);
 const moved=along(panda.u.path,panda.u.d);
 assert.deepEqual([panda.u.x,panda.u.y],[moved.x,moved.y]);
 assert.ok(rabbit.g.hero.rapid>0);rabbit.g.heroStep();
 assert.ok(damaged(rabbit.u)&&damaged(rabbit.v));
 assert.equal(dragon.u.ward+dragon.v.ward+dragon.w.ward,0);
});
test('each mechanism affects its own intended targets',()=>{
 for(const i of [0,1,2,3,5,6,7]){
   const g=new Game(i);g.start();
   const ground=g.spawn(11,0,500),air=g.spawn(12,0,480);
   assert.equal(g.mechanism(),i>2);
   if(i===3)assert.ok(ground.frozen&&air.frozen===0);
   if(i===5)assert.ok(!air.ward&&!ground.ward&&ground.weak&&air.weak);
   if(i===6)assert.ok(ground.burn>0&&air.burn===0);
   if(i===7)assert.ok(g.hero.boost>0);
 }
});
test('saves from the original three chapters resume with 小满 and valid timers',()=>{
 const g=new Game(2);g.start();g.tick();
 const old=JSON.parse(JSON.stringify(g.snapshot()));
 for(const key of ['kind','skill','boost','rapid','device','strikes'])delete old.hero[key];
 for(const u of old.units)for(const k of ['ward','burn','pulse'])delete u[k];
 const restored=Game.restore(old);
 assert.ok(restored);
 for(let n=0;n<250;n++){g.tick();restored.tick();}
 assert.deepEqual(restored.snapshot(),g.snapshot());
});
test('an active ultimate, mechanism, enemies and their buffs survive a round trip',()=>{
 const g=new Game(7,2,()=>{},2);g.start();g.build(0,0);
 g.spawn(14,1,275);g.spawn(12,2,161);
 assert.ok(g.unleash()&&g.mechanism());
 const copy=Game.restore(g.snapshot());
 for(let n=0;n<340;n++){g.tick();copy.tick();}
 assert.deepEqual(copy.snapshot(),g.snapshot());
});

for(const [i,trial] of trials.entries())test(maps[i].name+' — earn the '+trial.name+' seal in normal play',()=>{
 const g=new Game(i,1,()=>{},2);
 assert.equal(g.sealed,false);
 const build=plans[i].map(v=>v.slice());
 if(i===7)build[11]=[5,4,3];
 let actions=build.flatMap(([s,t,r])=>[()=>g.build(s,t),()=>g.upgrade(s,1),()=>g.upgrade(s,r)]);
 for(let f=0;f<30*780&&!g.done;f++){
   if(g.dispatch){
     while(actions.length&&actions[0]())actions.shift();
     g.start();
   }
   if(f%15===0){
     const units=g.units.filter(q=>q.hp>0).sort((a,b)=>(a.path.len-a.d)-(b.path.len-b.d)),front=units[0],boss=units.find(q=>q.spec.boss);
     if(!trials[i].met(g)){
       if((i===4&&units.filter(q=>q.d>0).length>=8)||(i===5&&units.filter(q=>q.ward>0).length>=3)||(i===6&&units.filter(q=>!q.spec.air).length>=9))g.mechanism();
     }
     if((front?.d>470&&units.length>3)||boss?.d>270){
       g.unleash();
       if(trials[i].met(g)||![4,5,6].includes(i))g.mechanism();
     }
     if(boss?.d>350){
       g.cast(2,boss.x,boss.y);
       if(i!==2)g.cast(1,boss.x,boss.y);
       g.cast(0,boss.x,boss.y);
     }else if(front?.d>510&&units.length>=4){
       g.cast(0,units[2].x,units[2].y);
       if(i!==2&&front.d>830)g.cast(1,units[1].x,units[1].y);
     }
   }
   g.tick();
 }
 assert.equal(g.phase,'win');
 assert.equal(g.sealed,true);
});
test('an unsuccessful run cannot earn a seal even after completing the objective',()=>{
 const g=new Game(4);
 g.start();
 for(let i=0;i<9;i++)g.spawn(11,i%2,450);
 g.mechanism();
 assert.ok(trials[4].met(g));
 const clone=Game.restore(g.snapshot());
 assert.ok(trials[4].met(clone));
 for(let i=0;i<200/step&&!clone.done;i++)clone.tick();
 assert.equal(clone.phase,'loss');
 assert.equal(clone.sealed,false);
});
