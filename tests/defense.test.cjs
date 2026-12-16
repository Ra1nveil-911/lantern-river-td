const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Game,step}=require('../src/engine.js');
const {towers}=require('../src/book.js');
const {maps,along}=require('../src/lands.js');

const plans=[
 [[2,0,2],[6,1,2],[9,2,2],[0,0,3],[5,3,2],[7,4,2],[8,1,3],[3,0,3],[10,1,3],[4,0,2]],
 [[4,0,2],[10,1,2],[8,2,2],[9,3,3],[2,0,3],[6,4,2],[7,0,2],[3,1,3],[12,0,3],[0,1,2]],
 [[4,0,2],[7,1,2],[3,2,2],[5,3,3],[9,0,3],[6,1,3],[0,4,2],[8,0,2],[11,1,2],[1,1,3],[12,2,3]]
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
 for(const mode of [0,1,2]){
   test(m.name+' — can defeat final boss on difficulty '+mode+' with player actions',()=>{
     const events=[];
     const g=new Game(i,mode,k=>{if(['win','loss','boss'].includes(k))events.push(k);});
     const order=plans[i].flatMap(([site,type,branch])=>[
       ()=>g.build(site,type),()=>g.upgrade(site,1),()=>g.upgrade(site,branch)
     ]);
     for(let n=0;n<720/step&&!g.done;n++){
       if(g.dispatch){
         while(order.length&&order[0]())order.shift();
         assert.ok(g.start());
       }
       if(n%15===0){
         const front=g.units.slice().sort((a,b)=>b.d-a.d);
         const boss=front.find(e=>e.spec.boss);
         if(boss?.d>350){g.cast(2,boss.x,boss.y);g.cast(1,boss.x,boss.y);g.cast(0,boss.x,boss.y);}
         else if(front[0]?.d>550&&front.length>=4)g.cast(0,front[2].x,front[2].y);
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
