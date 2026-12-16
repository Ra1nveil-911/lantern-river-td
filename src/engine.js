(function (root) {
  'use strict';
  const node=typeof module!=='undefined' && module.exports;
  const {towers,enemies,skills,difficulties,script}=node?require('./book.js'):root.Book;
  const {maps,along}=node?require('./lands.js'):root.Lands;
  const sq=(x,y)=>x*x+y*y;
  const d2=(a,b)=>sq(a.x-b.x,a.y-b.y);
  const close=(a,b,r)=>d2(a,b)<=r*r;
  const step=1/30;
  const max=Math.max,min=Math.min;
  const clamp=(n,a,b)=>max(a,min(b,n));

  class Game {
    constructor(level=0,mode=1,emit=()=>{}){
      this.level=level;
      this.mode=mode;
      this.map=maps[level];
      this.waves=script[level];
      this.diff=difficulties[mode];
      this.emit=emit;
      this.phase='ready';
      this.paused=false;
      this.lives=20;
      this.gold=this.map.gold+this.diff.gold;
      this.plots=this.map.sites.map(([x,y],id)=>({x,y,id,tower:null}));
      this.units=[];
      this.pending=[];
      this.zones=[];
      this.timers=[0,0];
      this.hero={x:[375,613,625][level],y:[474,384,349][level],cd:0,dir:1,rank:1};
      this.wave=0;
      this.wait=0;
      this.t=0;
      this.count=0;
      this.stats={kills:0,earned:0,cast:0,early:0,built:0};
      this.stars=0;
    }
    snapshot(){
      // Paths and enemy descriptions are shared static data. Store references by id.
      const {level,mode,lives,gold,hero,timers,wave,phase,wait,t,count,stats,pending,zones}=this;
      const units=this.units.map(({spec,path,...u})=>u);
      const buildings=this.plots.map(p=>{
        const a=p.tower;
        return a&&{...a,guards:a.guards.map(({lock,...g})=>({...g,lock:lock?.hp>0?lock.id:null}))};
      });
      return {version:1,level,mode,lives,gold,hero,timers,wave,phase,wait,t,count,stats,
        pending,zones,units,buildings};
    }
    static restore(save,emit){
      try{
        if(!save||save.version!==1||!Number.isInteger(save.level)||!Number.isInteger(save.mode)
            ||!maps[save.level]||!difficulties[save.mode])return null;
        const data=JSON.parse(JSON.stringify(save));
        const g=new Game(data.level,data.mode,emit);
        const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
        if(!['active','rest','ready'].includes(data.phase)
            ||!Number.isInteger(data.wave)||data.wave<0||data.wave>g.waves.length
            ||(data.wave===0)!==(data.phase==='ready')
            ||!(data.lives>0&&data.lives<=20)||!Number.isFinite(data.gold)||data.gold<0
            ||!Number.isFinite(data.t)||!Number.isFinite(data.wait)||!validPoint(data.hero)
            ||!Array.isArray(data.timers)||data.timers.length!==2||!data.stats
            ||!Array.isArray(data.buildings)||g.plots.length!==data.buildings.length
            ||!Array.isArray(data.units)||!Array.isArray(data.zones)||!Array.isArray(data.pending))return null;
        for(const u of data.units){
          if(!validPoint(u)||!enemies[u.type]||!g.map.paths[u.lane]||!Number.isFinite(u.d))return null;
          u.spec=enemies[u.type];
          u.path=g.map.paths[u.lane];
        }
        for(const p of data.pending)if(!enemies[p.type]||!g.map.paths[p.lane]||!Number.isFinite(p.at))return null;
        for(const p of g.plots){
          const tower=data.buildings[p.id];
          if(!tower)continue;
          if(!towers[tower.type]?.reach[tower.rank]||!Array.isArray(tower.guards)
              ||(tower.type===4&&!validPoint(tower.rally)))return null;
          for(const unit of tower.guards){
            unit.lock=data.units.find(e=>e.id===unit.lock)||null;
          }
          p.tower=tower;
        }
        for(const k of ['lives','gold','hero','timers','wave','phase','wait','t','count','stats',
          'pending','zones','units'])g[k]=data[k];
        return g;
      }catch{return null;}
    }
    get done(){return this.phase==='win'||this.phase==='loss';}
    get dispatch(){return !this.paused&&(this.phase==='ready'||this.phase==='rest');}
    get bonus(){return this.phase==='rest'?Math.ceil(this.wait*1.8):0;}
    forecast(w=this.wave){
      const groups=this.waves[w]||[],byType={};
      for(const [kind,count] of groups)byType[kind]=(byType[kind]||0)+count;
      return Object.entries(byType).map(([id,n])=>({id:+id,n}));
    }
    start(){
      if(!this.dispatch||this.wave>=this.waves.length)return false;
      const bonus=this.bonus;
      this.gold+=bonus;
      this.stats.early+=bonus;
      this.phase='active';
      this.wait=0;
      this.wave++;
      const groups=this.waves[this.wave-1];
      this.pending=[];
      for(const [type,n,gap,lane=0,at=0] of groups){
        for(let i=0;i<n;i++)this.pending.push({type,lane,at:this.t+at+i*gap});
      }
      this.pending.sort((a,b)=>b.at-a.at);
      this.hero.rank=1+Math.floor((this.wave-1)/3);
      this.emit('wave',{n:this.wave,bonus,last:this.wave===this.waves.length});
      return true;
    }
    nearest(x,y,plot=null){
      let best=Infinity,point=null;
      for(let i=0;i<this.map.paths.length;i++){
        const path=this.map.paths[i];
        for(let j=0;j<path.points.length;j++){
          const [px,py]=path.points[j];
          if(px<46||px>1164)continue;
          if(plot&&sq(px-plot.x,py-plot.y)>plot.tower.range**2)continue;
          const dd=sq(x-px,y-py);
          if(dd<best){best=dd;point={x:px,y:py,lane:i,d:path.dist[j],offset:Math.sqrt(dd)};}
        }
      }
      return point;
    }
    build(index,type){
      const plot=this.plots[index],spec=towers[type];
      if(!plot||!spec||this.done||this.paused||plot.tower||this.gold<spec.price[0])return false;
      this.gold-=spec.price[0];
      plot.tower={type,rank:0,paid:spec.price[0],range:spec.reach[0],cd:0,
        shots:0,target:0,chain:0,sleep:0,guards:[],builtWave:this.wave};
      if(type===4){
        plot.tower.rally=this.nearest(plot.x,plot.y,plot);
        this.muster(plot);
      }
      this.stats.built++;
      this.emit('build',{...plot});
      return true;
    }
    upgrade(index,rank){
      const plot=this.plots[index],t=plot?.tower;
      if(!t||this.done||this.paused||!((t.rank===0&&rank===1)||(t.rank===1&&(rank===2||rank===3))))return false;
      const spec=towers[t.type],price=spec.price[rank];
      if(price>this.gold)return false;
      t.paid+=price;
      t.rank=rank;
      t.range=spec.reach[rank];
      t.cd=0;
      this.gold-=price;
      if(t.type===4)this.muster(plot);
      this.emit('upgrade',{...plot});
      return true;
    }
    refund(index){
      const t=this.plots[index]?.tower;
      return t?Math.floor(t.paid*(this.wave===0?1:.73)):0;
    }
    sell(index){
      const plot=this.plots[index],t=plot?.tower;
      if(!t||this.done||this.paused)return false;
      const money=this.refund(index);
      this.gold+=money;
      plot.tower=null;
      this.emit('sell',{...plot,money});
      return true;
    }
    muster(plot){
      const t=plot.tower,count=t.rank===2?3:2;
      t.guards=[];
      for(let i=0;i<count;i++){
        const life=[122,219,235,416][t.rank];
        t.guards.push({x:t.rally.x+14*(i-1),y:t.rally.y,life,max:life,cd:0,respawn:0,dir:1,lock:null});
      }
    }
    rally(index,x,y){
      const plot=this.plots[index],t=plot?.tower;
      if(this.done||this.paused||t?.type!==4)return false;
      const point=this.nearest(x,y,plot);
      if(!point||point.offset>58)return false;
      t.rally=point;
      for(const g of t.guards)g.lock=null;
      this.emit('rally',point);
      return true;
    }
    cast(type,x,y){
      const skill=skills[type];
      if(!skill||this.paused||this.done||x<0||x>1280||y<0||y>720)return false;
      if(type===2){
        const point=this.nearest(x,y);
        if(!point||point.offset>109)return false;
        this.hero.to=point;
        this.emit('move',point);
        return true;
      }
      if(this.timers[type]>0||!this.wave)return false;
      this.timers[type]=skill.cd;
      this.stats.cast++;
      const center={x,y,r:skill.radius};
      if(type===1){
        for(const u of this.units)if(u.hp>0&&close(u,center,skill.radius)){
          u.frozen=max(u.frozen,u.spec.boss?1.8:u.type===6?2.4:4.5);
          this.hit(u,44+this.wave*3,'pure');
        }
      }else this.zones.push({...center,kind:'comet',at:this.t+.29,left:3});
      this.emit(type?'ice':'comet',center);
      return true;
    }
    spawn(type,lane,d=0,small=false){
      const spec=enemies[type],path=this.map.paths[lane];
      d=clamp(d,0,path.len-2);
      const {x,y,dx}=along(path,d);
      const scale=spec.boss?1:(1+(this.wave-1)*.135+this.level*.21);
      const hp=Math.round(spec.hp*scale*this.diff.hp*(small?.57:1));
      const u={id:++this.count,spec,type,lane,path,d,x,y,dir:dx<0?-1:1,hp,max:hp,
        speed:spec.speed*this.diff.pace,small,shield:spec.armor,scorch:0,weak:0,
        ability:type===4?2.7:5.8,haste:0,slow:0,chill:0,frozen:0,held:false,flash:0,angry:false};
      this.units.push(u);
      if(spec.boss)this.emit('boss',u);
      return u;
    }
    hit(u,n,kind='pure',pierce=0){
      if(u.hp<=0)return;
      let block=kind==='magic'?u.spec.resist:kind==='arrow'?u.shield*(1-pierce):0;
      const dmg=max(1,Math.round(n*(1-block)*(u.weak>0?1.32:1)));
      u.hp-=dmg;
      u.flash=.085;
      if(u.hp<=0){
        const money=u.small?2:u.spec.gold;
        this.gold+=money;
        this.stats.earned+=money;
        this.stats.kills++;
        this.emit('kill',{x:u.x,y:u.y,type:u.type,boss:u.spec.boss,money,
          air:u.spec.air,dir:u.dir,scale:u.spec.scale*(u.small?.78:1)});
        if(u.type===5){
          this.spawn(0,u.lane,u.d-14,true);
          this.spawn(0,u.lane,u.d+5,true);
        }
      }
    }
    target(origin,range,filter,preferAir=false,except=null){
      let pick=null,priority=Infinity;
      for(const u of this.units){
        if(u.hp<=0||u.x<-12||!close(origin,u,range)||(filter&&!filter(u))||except?.includes(u))continue;
        const score=u.path.len-u.d-(preferAir&&u.spec.air?4000:0);
        if(score<priority){pick=u;priority=score;}
      }
      return pick;
    }
    move(obj,dst,rate){
      const dx=dst.x-obj.x,dy=dst.y-obj.y,len=Math.hypot(dx,dy);
      if(Math.abs(dx)>1)obj.dir=Math.sign(dx);
      if(len<=rate){obj.x=dst.x;obj.y=dst.y;return true;}
      obj.x+=dx*rate/len;
      obj.y+=dy*rate/len;
      return false;
    }
    foxStep(){
      const h=this.hero;
      if(h.to&&this.move(h,h.to,258*step))h.to=null;
      h.cd-=step;
      if(h.cd>0)return;
      const u=this.target(h,skills[2].radius);
      if(!u)return;
      h.dir=u.x<h.x?-1:1;
      h.cd=.87;
      this.hit(u,20+h.rank*8,'magic');
      this.emit('shot',{x:h.x,y:h.y-21,who:5,target:u});
    }
    guardStep(t){
      const p=t.rally,group=t.guards,s=towers[4],r=t.rank;
      for(const [i,g] of group.entries()){
        if(g.respawn>0){
          g.respawn-=step;
          if(g.respawn<=0){g.life=g.max;g.x=p.x;g.y=p.y;}
          continue;
        }
        g.cd-=step;
        let u=g.lock;
        if(!u||u.hp<=0||u.held||!close(p,u,73)){
          u=this.target(p,49,e=>!e.spec.air&&!e.held);
          g.lock=u;
        }
        if(!u){
          this.move(g,{x:p.x+8*(i-.5),y:p.y+21*(i-(group.length-1)/2)},step*107);
          g.life=min(g.max,g.life+step*11);
          continue;
        }
        const dst={x:u.x+u.dir*18,y:u.y+6};
        this.move(g,dst,step*165);
        if(!close(g,u,34))continue;
        g.dir=-u.dir;
        u.held=true;
        if(g.cd<=0){
          this.hit(u,s.power[r],'arrow',.35);
          g.cd=s.time[r];
          if(r===3)for(const other of this.units){
            if(other!==u&&!other.spec.air&&close(u,other,55))this.hit(other,28,'arrow',.5);
          }
          this.emit('melee',u);
        }
        if(u.hp>0&&u.frozen<=0)g.life-=step*(u.spec.boss?118:u.type===6?48:19+this.level*3);
        if(g.life<=0){
          g.lock=null;
          g.respawn=[9,7,5,7][r];
          this.emit('poof',g);
        }
      }
    }
    towerStep(plot){
      const t=plot.tower;
      if(!t)return;
      if(t.sleep>0){t.sleep-=step;return;}
      if(t.type===4){this.guardStep(t);return;}
      t.cd-=step;
      if(t.cd>0)return;
      const s=towers[t.type],r=t.rank;
      const u=this.target(plot,t.range,t.type===2?e=>!e.spec.air:null,t.type===0);
      if(!u)return;
      t.shots++;
      t.cd=s.time[r];
      const n=s.power[r];
      const shot=(dest,from=null)=>this.emit('shot',{
        x:from?from.x:plot.x,y:from?from.y-21:plot.y-45,who:t.type,target:dest,extra:!!from
      });
      shot(u);
      if(t.type===0){
        this.hit(u,n,'arrow',r===3?.5:0);
        if(r===2){
          const used=[u];
          for(let i=0;i<2;i++){
            const b=this.target(plot,t.range,null,true,used);
            if(!b)break;
            this.hit(b,n,'arrow');shot(b);used.push(b);
          }
        }
      }else if(t.type===1){
        t.chain=t.target===u.id?min(5,t.chain+1):0;
        t.target=u.id;
        this.hit(u,n*(r===3?1+.105*t.chain:1),'magic');
        if(r===2){
          const used=[u];
          for(let i=0;i<2;i++){
            const a=used.at(-1),b=this.target(a,104,null,false,used);
            if(!b)break;
            shot(b,a);
            this.hit(b,n*[.72,.49][i],'magic');used.push(b);
          }
        }
      }else if(t.type===2){
        const radius=[66,77,87,86][r];
        // Snapshot the blast, so an emerging twin is not hit by the same drumbeat twice.
        const x=u.x,y=u.y;
        for(const e of this.units.slice()){
          if(e.hp<=0||e.spec.air||!close(e,{x,y},radius))continue;
          if(r===3){
            e.shield=max(0,e.shield-.16);
            if(!e.spec.boss&&e.d>60)e.d-=23;
          }
          this.hit(e,n,'arrow',.15);
        }
        if(r===2)this.zones.push({kind:'ember',x,y,r:79,at:this.t+.5,left:6});
      }else{
        const freeze=r===2&&t.shots%3===0;
        for(const e of this.units.slice()){
          if(e.hp<=0||!close(u,e,r>1?88:65))continue;
          e.slow=[.35,.45,.52,.46][r]*(e.spec.boss||e.type===6?.45:1);
          e.chill=1.84;
          if(r===3)e.weak=2.1;
          if(freeze)e.frozen=max(e.frozen,e.spec.boss?.34:1.2);
          this.hit(e,n,'magic');
        }
      }
    }
    magicStep(){
      for(const z of this.zones){
        if(z.at>this.t)continue;
        const fire=z.kind==='ember';
        for(const u of this.units.slice()){
          if(close(z,u,z.r)&&(!fire||!u.spec.air))this.hit(u,fire?21:72+this.wave*6,fire?'magic':'pure');
        }
        z.at+=fire?.5:.34;
        z.left--;
        if(!fire)this.emit('impact',z);
      }
      this.zones=this.zones.filter(z=>z.left>0);
    }
    special(u){
      if(u.type===4){
        for(const v of this.units)if(v!==u&&v.hp>0&&close(u,v,119)){
          v.hp=min(v.max,v.hp+min(v.max*.13,85));
        }
        u.ability=3.6;
        this.emit('heal',u);
      }else if(u.type===7){
        for(const v of this.units)if(v!==u&&close(u,v,238))v.haste=3.8;
        u.ability=6.8;
        this.emit('roar',u);
      }else if(u.type===8){
        if(u.d<u.path.len-230){
          this.spawn(3,u.lane,u.d-43,true);
          this.spawn(3,u.lane,u.d-98,true);
          this.emit('roar',u);
        }
        u.ability=7.9;
      }else if(u.type===9){
        for(const p of this.plots)if(p.tower&&close(p,u,184))p.tower.sleep=u.angry?1.84:1.22;
        u.ability=8;
        this.emit('roar',u);
      }
    }
    enemyStep(u){
      if(u.hp<=0)return;
      u.flash=max(0,u.flash-step);
      u.chill-=step;
      u.haste-=step;
      u.weak-=step;
      if(u.frozen>0){u.frozen-=step;return;}
      if(u.type===9&&u.hp<=u.max/2&&!u.angry){u.angry=true;u.ability=0;this.emit('angry',u);}
      if(u.type===4||u.spec.boss){
        u.ability-=step;
        if(u.ability<=0)this.special(u);
      }
      if(u.held&&!u.spec.boss)return;
      const pace=(u.chill>0?1-u.slow:1)*(u.haste>0?1.55:1)*(u.angry?1.46:1)*(u.held?.52:1);
      u.d+=step*pace*u.speed;
      const p=along(u.path,u.d);
      u.x=p.x;u.y=p.y;
      if(Math.abs(p.dx)>.29)u.dir=p.dx<0?-1:1;
      if(u.d>=u.path.len){
        u.hp=0;
        this.lives=max(0,this.lives-u.spec.loss);
        this.emit('leak',u);
      }
    }
    finish(won){
      this.phase=won?'win':'loss';
      this.stars=won?(this.lives>=18?3:this.lives>=11?2:1):0;
      this.emit(this.phase,{stars:this.stars});
    }
    tick(){
      if(this.done||this.paused)return;
      this.t+=step;
      if(this.phase==='ready'){
        this.foxStep();
        for(const p of this.plots)if(p.tower?.type===4)this.guardStep(p.tower);
        return;
      }
      for(let i=0;i<2;i++)this.timers[i]=max(0,this.timers[i]-step);
      if(this.phase==='rest'){
        this.wait-=step;
        if(this.wait<=0)this.start();
      }
      while(this.pending.length&&this.pending.at(-1).at<=this.t+1e-6){
        const q=this.pending.pop();
        this.spawn(q.type,q.lane);
      }
      for(const u of this.units)u.held=false;
      this.magicStep();
      this.foxStep();
      for(const p of this.plots)this.towerStep(p);
      for(const u of this.units)this.enemyStep(u);
      this.units=this.units.filter(u=>u.hp>0);
      if(this.lives<=0)this.finish(false);
      else if(this.phase==='active'&&!this.units.length&&!this.pending.length){
        if(this.wave===this.waves.length){this.finish(true);return;}
        this.phase='rest';
        this.wait=9;
        const income=37+this.level*3;
        this.gold+=income;
        this.emit('rest',{income});
      }
    }
  }
  const api={Game,step};
  if(node)module.exports=api;
  else root.Lantern=api;
})(globalThis);
