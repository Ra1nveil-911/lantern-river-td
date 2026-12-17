(function (root) {
  'use strict';
  const {maps,along}=Lands,{towers,skills}=Book;
  const {cos,sin,PI,min,max,abs}=Math,TAU=PI*2;
  const imageNames=['towers','spirits','guide',...maps.map(m=>m.bg)];
  const art={};
  function load(name){
    if(!art[name]||art[name].complete&&!art[name].naturalWidth){
      const im=new Image();im.src='assets/'+name+'.webp';art[name]=im;
    }
    const im=art[name];
    return im.decode?im.decode():new Promise((ok,no)=>{
      if(im.complete&&im.naturalWidth)ok();else{im.onload=ok;im.onerror=no;}
    });
  }
  const vertical=()=>matchMedia('(orientation: portrait)').matches;
  function stageMap(i){return maps[i].bg+(vertical()?'-v':'');}
  function prepare(i){
    return Promise.all([...imageNames.slice(0,3),'guardians','fiends',stageMap(i)].map(load));
  }
  function ellipse(c,x,y,rx,ry,color,stroke,w=1){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);
    if(color){c.fillStyle=color;c.fill();}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke();}
  }
  function shine(c,x,y,r,color){
    c.beginPath();c.moveTo(x-r,y);
    c.lineTo(x-1,y-1);c.lineTo(x,y-r*1.3);c.lineTo(x+1,y-1);
    c.lineTo(x+r,y);c.lineTo(x+1,y+1);c.lineTo(x,y+r*1.3);c.lineTo(x-1,y+1);
    c.closePath();c.fillStyle=color;c.fill();
  }
  const glows={};
  function glow(c,x,y,r,color){
    let tile=glows[color];
    if(!tile){
      tile=document.createElement('canvas');tile.width=tile.height=96;
      const q=tile.getContext('2d'),g=q.createRadialGradient(48,48,0,48,48,48);
      g.addColorStop(0,color+'f0');g.addColorStop(.28,color+'75');g.addColorStop(1,color+'00');
      q.fillStyle=g;q.fillRect(0,0,96,96);
      glows[color]=tile;
    }
    c.drawImage(tile,x-r,y-r,r*2,r*2);
  }
  function text(c,label,x,y,size,color,font='system-ui'){
    c.save();
    c.textAlign='center';c.textBaseline='middle';c.font='bold '+size+'px '+font;
    c.lineWidth=max(3,size*.19);c.lineJoin='round';
    c.strokeStyle='#141426d8';c.strokeText(label,x,y);
    c.fillStyle=color;c.fillText(label,x,y);c.restore();
  }
  function atlas(c,type,f,x,y,s=1,dir=-1){
    c.save();c.translate(x,y);c.scale(-dir*s,s);
    const sheet=type>=30?art.guardians:type>=10&&type<20?art.fiends:art.spirits;
    const row=type>=30?type-30:type===25?10:type>=10?type-10:type;
    c.drawImage(sheet,f*192,row*192,192,192,-48,-79,96,96);
    c.restore();
  }
  function ring(c,x,y,r,col,fill=true,t=0){
    c.save();if(fill)ellipse(c,x,y,r,r,col+'24',col+'bb',1.8);
    c.lineDashOffset=-t*22;c.setLineDash([10,8]);ellipse(c,x,y,r-4,r-4,null,col,2);c.restore();
  }
  function dust(c,t,w,h,kind='home',reduced=false){
    if(reduced)return;
    c.save();
    const snow=kind==='snow',lotus=kind==='lotus',start=kind==='home';
    const count=start?61:snow?84:30;
    for(let i=0;i<count;i++){
      const f=i*1.713,scale=.8+sin(i)*.48,ry=(i*.724+t*(snow?.061:lotus||start?-.029:.043)*scale)%1;
      const y=(ry<0?1+ry:ry)*h,x=(i*.358%1)*w+sin(t*.56+f)*w*.019;
      c.globalAlpha=(.49+.35*sin(t*1.21+f))*min(1,y/42,(h-y)/32);
      if(snow){
        ellipse(c,x,y,scale*2.7,scale*2.7,'#fffeff');
        if(i%8===0)shine(c,x,y,4,'#fffaee');
      }else if(i%5===1&&!start||start&&i%8===3){
        c.save();c.translate(x,y);c.rotate(f+t*.82);
        ellipse(c,0,0,6*scale,2.7*scale,lotus?'#ffb4c8':'#fa6331');c.restore();
      }else{
        const col=lotus?'#b1ffea':'#ffc763';
        glow(c,x,y,11*scale,col);shine(c,x,y,scale*2.8,'#fff7bd');
      }
    }
    c.restore();
  }
  function entrance(c,x,y,t){
    c.save();c.translate(x,y);
    const b=sin(t*3.41)*3;
    c.translate(0,b);
    glow(c,0,0,42,'#f9542f');
    c.fillStyle='#9d2023';c.strokeStyle='#ffd570';c.lineWidth=2.4;
    c.beginPath();c.moveTo(-17,-22);c.lineTo(8,-22);c.lineTo(27,0);
    c.lineTo(8,22);c.lineTo(-17,22);c.closePath();c.fill();c.stroke();
    c.strokeStyle='#fff3c6';c.lineWidth=4;
    for(const a of [-8,3]){
      c.beginPath();c.moveTo(a,-8);c.lineTo(7+a,0);c.lineTo(a,8);c.stroke();
    }
    c.restore();
  }
  function gate(c,x,y,t){
    c.save();c.translate(x,y);
    ellipse(c,0,13,51,19,'#05122555');
    for(let i=0;i<3;i++){
      c.fillStyle=['#15202d','#393449','#b27235'][i];
      c.fillRect(-44+4*i,7-i*7,88-8*i,9);
      c.fillStyle='#ffd680';c.fillRect(-42+4*i,7-i*7,84-8*i,2);
    }
    for(const s of [-1,1]){
      c.fillStyle='#331b2b';c.fillRect(29*s-7,-72,14,65);
      c.fillStyle='#c53c23';c.fillRect(29*s-4,-72,8,65);
      c.fillStyle='#f7a852';c.fillRect(29*s-3,-72,2,65);
      c.fillRect(29*s-8,-17,16,6);
      c.fillRect(29*s-8,-59,16,4);
    }
    c.fillStyle='#621f24';c.fillRect(-41,-74,82,12);
    c.fillStyle='#1b3745';c.strokeStyle='#ffd47d';c.lineWidth=2.8;
    c.beginPath();c.moveTo(-54,-85);c.quadraticCurveTo(-21,-73,0,-101);
    c.quadraticCurveTo(21,-73,54,-85);c.quadraticCurveTo(50,-61,0,-66);
    c.quadraticCurveTo(-50,-61,-54,-85);c.fill();c.stroke();
    c.fillStyle='#edb556';c.fillRect(-1,-65,3,18);
    const a=sin(t*3)*2.3;
    glow(c,0,-33,56+a,'#ff851e');
    ellipse(c,0,-34+a,19,21,'#f65b26','#ffd575',2.5);
    glow(c,0,-33+a,20,'#ffbe36');shine(c,0,-34+a,11,'#fffaaf');
    c.fillStyle='#ffd158';c.fillRect(-8,-56+a,16,4);
    c.fillRect(-8,-15+a,16,4);
    c.restore();
  }
  function plinth(c,x,y,t,chosen,hover,canBuild){
    const fill=chosen?'#1a6264':hover?'#224859':'#243340';
    c.save();c.translate(x,y);
    ellipse(c,0,5,41,20,'#0713277f');
    ellipse(c,0,1,38,19,'#51302b','#38202c',2.3);
    ellipse(c,0,-4,37,19,'#906440','#efbb65',2.1);
    ellipse(c,0,-5,30,14,'#332732','#f5ca77',1.1);
    for(let j=0;j<7;j++)ellipse(c,32*cos(j*PI/6),17*sin(j*PI/6)-3,2,2,'#ffde8b');
    c.translate(0,-13+(chosen?0:sin(t*2+x)*1.4));
    if(chosen||hover)glow(c,0,0,42,'#ffe79b');
    ellipse(c,0,0,22.3,22.3,fill,chosen?'#8df6e0':'#ffd270',2.6);
    ellipse(c,0,0,17.5,17.5,null,'#d9af675d',1.3);
    c.fillStyle=canBuild?'#ffe398':'#ccbfa7';
    c.fillRect(-11,-3,22,6);c.fillRect(-3,-11,6,22);
    c.restore();
  }
  function preview(c,map,t,stationary){
    for(const [i,lane] of map.paths.entries()){
      const n=lane.len;
      for(let j=0;j<3;j++){
        let d=((stationary?.22:t*.118)+j/3+i*.026)%1*n;
        if(d<97||d>n-78)continue;
        if(i===1&&map===maps[1]&&d>n*.49)continue;
        const p=along(lane,d);
        c.save();c.translate(p.x,p.y);
        c.rotate(Math.atan2(p.dy,p.dx));c.scale(-1,1);
        glow(c,0,0,32,'#ffefae');
        c.drawImage(art.guide,-33,-20,70,40);
        c.restore();
      }
    }
  }
  function bar(c,x,y,f,w,h,color){
    c.fillStyle='#10102a';c.fillRect(x-w/2-1.5,y-1.5,w+3,h+3);
    c.fillStyle=color;c.fillRect(x-w/2,y,w*max(0,f),h);
  }
  function portrait(p){
    return p&&{...p,x:720-p.y,y:p.x};
  }
  // Keep simulation coordinates invariant so turning a phone never restarts the wave.
  function upright(g){
    const plots=g.plots.map(row=>{
      const p=portrait(row),t=row.tower;
      if(t?.rally)p.tower={...t,guards:t.guards.map(portrait),rally:portrait(t.rally)};
      return p;
    });
    return {plots,hero:{...portrait(g.hero),to:portrait(g.hero.to)},units:g.units.map(u=>{
      const q=portrait(u),f=along(u.path,u.d);
      if(Math.abs(f.dy)>.23)q.dir=f.dy>0?-1:1;
      return q;
    }),gold:g.gold};
  }
  class Painter{
    constructor(canvas){
      this.canvas=canvas;
      this.c=canvas.getContext('2d');
      this.effects=[];
      this.volley=new Map();
      this.time=0;
      this.flash=0;
    }
    resize(){
      this.vertical=vertical();
      this.w=this.vertical?720:1280;
      this.h=this.vertical?1280:720;
      const ratio=min(2,max(.68,this.canvas.clientWidth*(devicePixelRatio||1)/this.w));
      this.canvas.width=Math.round(this.w*ratio);
      this.canvas.height=Math.round(this.h*ratio);
      this.c.setTransform(this.canvas.width/this.w,0,0,this.canvas.height/this.h,0,0);
      this.c.lineCap='round';this.c.lineJoin='round';
    }
    event(e,d){
      const add=(dur,attrs)=>this.effects.push({...attrs,kind:e,born:this.time,dur});
      if(e==='shot'){
        const {x,y,target:u,who}=d;
        const lift=d.extra?20:who===5?24:45;
        const dur=[.16,.19,.29,.22,.16,.21][who];
        if(!d.extra&&who!==5)this.volley.set(x,this.time);
        add(dur,{hero:d.hero,x,y:y+lift,from:lift,who,ex:u.x,ey:u.y,lift:u.spec.air?44:21,extra:d.extra});
      }else if(e==='sweep'||e==='art'||e==='bolt'){
        add(e==='bolt'?.44:.63,{x:d.x,y:d.y,r:d.r||57,color:e==='bolt'?'#8bf7ff':Book.heroes[d.kind].color});
      }else if(e==='rewind'){
        add(.52,{...d,x:0,y:0});
      }else if(e==='device'){
        add(.9,{x:640,y:360,color:d.color,r:790});
      }else if(e==='kill'){
        add(d.boss?1.18:.76,{x:d.x,y:d.y,type:d.type,dir:d.dir,k:d.scale,
          air:d.air,color:'#ffd173',money:d.money,big:d.boss});
      }else if(e==='leak'){
        add(.96,{x:d.x,y:d.y,color:'#ff5240',loss:d.spec.loss});
        this.flash=.45;
      }else if(['heal','roar','build','upgrade','melee','impact','move','sell','poof','ice','rally','comet'].includes(e)){
        const colors={heal:'#70ffc3',roar:'#e774ff',build:'#ffd772',upgrade:'#ffe090',melee:'#fff4ca',
          impact:'#ffb442',move:'#ffd572',sell:'#fbb85b',poof:'#f4efe1',ice:'#70eeff',rally:'#fffab9',comet:'#ff9a36'};
        add(e==='ice'?1.1:e==='melee'?.21:e==='impact'?.45:.65,
          {x:d.x,y:d.y,r:d.r||({roar:172,heal:123,melee:22,poof:30}[e]||53),color:colors[e],money:d.money});
      }
    }
    range(c,g,ui){
      const p=g.plots[ui.chosen],t=p?.tower;
      if(p){
        const s=towers[t?t.type:ui.inspect??0];
        const r=ui.preview??t?.range??s.reach[0];
        ring(c,p.x,p.y,r,s.color,true,this.time);
        if(t?.rally){
          const point=t.rally;
          c.save();c.strokeStyle='#fff1a7';c.lineWidth=3;c.setLineDash([4,6]);
          c.beginPath();c.moveTo(p.x,p.y);c.lineTo(point.x,point.y);c.stroke();c.restore();
          ring(c,point.x,point.y,48,'#ffdf77',true,this.time);
        }
      }
      if(ui.skill!==null){
        const spec=ui.skill===2?{radius:Book.heroes[g.hero.kind].range,color:Book.heroes[g.hero.kind].color}:skills[ui.skill];
        if(ui.skill===2)ring(c,g.hero.x,g.hero.y,spec.radius,spec.color,true,this.time);
        if(ui.pointer){
          const {x,y}=ui.pointer;
          ring(c,x,y,spec.radius,spec.color,true,this.time);
          ellipse(c,x,y,13,13,null,spec.color,2.4);shine(c,x,y,9,'#ffffff');
        }
      }
    }
    structures(c,g,ui,t){
      for(const p of g.plots){
        const a=p.tower,x=p.x,y=p.y,selected=ui.chosen===p.id;
        if(!a){plinth(c,x,y,t,selected,ui.hover===p.id,g.gold>=70);continue;}
        const color=towers[a.type].color;
        if(selected||ui.hover===p.id){
          ellipse(c,x,y+1,49,24,color+'44',color,3.6);
          glow(c,x,y-47,76,color);
        }
        const age=t-this.volley.get(this.vertical?y:x);
        const burst=age>=0&&age<.23&&!ui.reduced?sin(PI*age/.23):0;
        const w=.97+.045*burst,h=.97-.048*burst;
        c.drawImage(art.towers,256*a.type,272*a.rank,256,272,x-64*w,y-118*h,128*w,136*h);
        if(burst){
          c.save();c.globalAlpha=burst*.84;glow(c,x,y-53,34,color);shine(c,x,y-54,10,color);c.restore();
        }
        if(a.sleep>0){text(c,'z Z',x,y-71+sin(t*5)*3,24,'#ffe4a3');}
        else {
          const h=[60,72,78,78][a.rank];
          shine(c,x+12*sin(t+p.id),y-h+3*sin(t*2),2.8+sin(t*3+p.id)*1.9,'#fffcd9');
        }
        const n=min(3,a.rank+1);
        for(let j=0;j<n;j++){
          const u=x+12*(j-(n-1)/2);
          ellipse(c,u,y+5,5.2,5.2,'#33273a','#261824',1);
          shine(c,u,y+5,4.7,'#ffe18b');
        }
      }
    }
    creatures(c,g,t){
      const list=[];
      const h=g.hero;
      for(const p of g.plots){
        if(!p.tower?.guards.length)continue;
        for(const u of p.tower.guards)if(u.respawn<=0)list.push({u,type:25,y:u.y,k:.91});
      }
      for(const u of g.units){
        list.push({u,type:u.type,y:u.y+(u.spec.air?130:0),k:u.spec.scale*(u.small?.78:1)});
      }
      list.push({u:h,type:30+h.kind,y:h.y+10,k:[1.28,1.28,1.18,1.28][h.kind]});
      list.sort((a,b)=>a.y-b.y);
      for(const a of list){
        const {u,type,k}=a,x=u.x,base=u.y;
        let y=base;
        const bob=sin(t*4+x*.2);
        ellipse(c,x,y+1,16*k,6*k,'#100f2591');
        if(type>=30){
          y-=4+bob*1.4;
          ellipse(c,x,base,23,9,null,'#fff59c',2);
          if(h.rapid>0||h.boost>0)glow(c,x,y-28,74,Book.heroes[h.kind].color);
          if(h.kind===0)glow(c,x+27*u.dir,y-27,19,'#ffb126');
          if(u.to)ellipse(c,u.to.x,u.to.y,20+sin(t*8)*4,9,null,'#fff3aa',2);
        }
        if(u.spec?.air)y-=25+4*bob;
        if(u.frozen>0)ellipse(c,x,y-15*k,25*k,26*k,'#a5f5ff77','#69eeff',2.5);
        if(u.haste>0||u.angry)glow(c,x,y-14,32*k,'#ef6736');
        const f=u.frozen>0?0:Math.floor(t*(type===1?11:7)+(u.id||0)*.5)%4;
        atlas(c,type,f,x,y,k,u.dir||1);
        if(type===25){
          if(u.life<u.max)bar(c,x,y-43,u.life/u.max,34,4,'#ffd078');
        }else if(type<20){
          if(u.ward>0){
            ellipse(c,x,y-20*k,29*k,28*k,'#90dcff37','#95ecff',2.14);
            shine(c,x+18*k,y-39*k,7,'#f3ffff');
          }
          if(u.burn>0)glow(c,x,y-22,36,'#ff5214');
          if(u.weak>0)shine(c,x-13,y-37*k,6,'#bd92ff');
          if(u.flash>0)glow(c,x,y-20*k,16*k,'#fff9c8');
          if(u.chill>0||u.frozen>0){
            ellipse(c,x,y,17*k,5*k,'#43dcff55','#8ffaff',1.75);
            for(let j=-1;j<=1;j++)shine(c,x+j*13,y-9+sin(t*6+j)*5,5,'#cdffff');
          }
          if(u.hp<u.max||u.spec.boss){
            const ratio=u.hp/u.max;
            bar(c,x,y-53*k,ratio,34*k,4.1*k,ratio>.52?'#97f070':ratio>.25?'#ffcf51':'#fc6051');
          }
        }
      }
    }
    effectsStep(c,t,ui){
      for(const a of this.effects){
        const p=(t-a.born)/a.dur;
        if(p<0||p>=1)continue;
        c.save();
        c.globalAlpha=min(1,(1-p)*3);
        const {kind,who}=a;
        const x=this.vertical?720-a.y:a.x,y=(this.vertical?a.x:a.y)-(a.from||0);
        const ex=this.vertical?720-a.ey:a.ex,ey=(this.vertical?a.ex:a.ey)-(a.lift||0);
        if(kind==='rewind'){
          if(!ui.reduced){
            c.strokeStyle='#ffea8e';c.lineWidth=2.5;
            c.beginPath();
            for(let k=0;k<=9;k++){
              const f=p+(1-p)*k/9;
              const q=along(a.path,a.from+(a.to-a.from)*f);
              const ax=this.vertical?720-q.y:q.x,ay=(this.vertical?q.x:q.y)-(a.air?44:20);
              c.lineTo(ax,ay);
              if(k===0){glow(c,ax,ay,19,'#ffc73f');c.beginPath();c.moveTo(ax,ay);}
            }
            c.stroke();
          }
        }else if(kind==='shot'){
          const u=min(1,p*1.35),color=who===5?Book.heroes[a.hero??0].color:towers[who].color;
          const shotY=f=>y+(ey-y)*f-(who===2?59:20)*4*f*(1-f);
          const px=x+(ex-x)*u,py=shotY(u);
          c.strokeStyle=color;c.lineWidth=who===2?5:2.75;c.beginPath();
          if(who===1||a.hero===3){
            c.moveTo(x,y);
            for(let i=1;i<5;i++)c.lineTo(x+(ex-x)*i/5+sin(t*43+i*9)*5,y+(ey-y)*i/5+cos(t*39+i*8)*6);
            c.lineTo(ex,ey);
          }else{
            const s=ui.reduced?.12:.32;
            for(let j=0;j<=6;j++){
              const f=max(0,u-(1-j/6)*s);
              c.lineTo(x+(ex-x)*f,shotY(f));
            }
          }
          c.stroke();c.lineWidth=1;c.strokeStyle='#fff9df';c.stroke();
          glow(c,px,py,16,color);shine(c,px,py,who===2?10:6,'#fffbe0');
          if(who===0||(who===5&&a.hero!==3)){
            const angle=Math.atan2(shotY(u)-shotY(u-.08),(ex-x)*.08);
            c.save();c.translate(px,py);c.rotate(angle);
            c.fillStyle=color;c.strokeStyle='#fffbdf';c.lineWidth=1.3;
            c.beginPath();c.moveTo(10,0);c.lineTo(-6,-5);c.lineTo(-3,0);c.lineTo(-6,5);c.closePath();c.fill();c.stroke();
            c.restore();
          }
          if(who===2||who===3){
            if(p>.54){
              const f=(p-.54)/.46;
              ellipse(c,ex,ey+12,60*f,37*f,color+'4a',color,3);
              glow(c,ex,ey,41*f,color);
              if(!ui.reduced)for(let j=0;j<9;j++){
                const a=j*TAU/9;
                shine(c,ex+60*f*cos(a),ey+42*f*sin(a),6*(1-f),'#fff2b3');
              }
            }
          }
        }else if(kind==='kill'||kind==='leak'){
          const isKill=kind==='kill',base=y-(isKill?(a.air?25:0):52);
          if(isKill&&p<.42&&!ui.reduced){
            const damp=max(0,(p-.14)/.28);
            c.save();c.globalAlpha*=1-damp;
            atlas(c,a.type,1,x,base-7*damp,a.k*(1-.3*damp),a.dir);
            if(damp>0)glow(c,x,base-21*a.k,34*a.k,'#ffce71');
            c.restore();
          }
          if(p>.16||!isKill){
            const s=(p-.16)/.84,r=(12+27*s)*(a.big?1.65:1);
            if(!ui.reduced)for(let i=0;i<7;i++)shine(c,x+r*cos(i*.895),base-20+r*sin(i*.895)-18*s,5.4*(1-s),a.color);
            text(c,isKill?'+'+a.money:'−'+a.loss,x,base-35-s*39,a.big||!isKill?25:17,a.color);
          }
        }else{
          if(kind==='bolt'){
            c.beginPath();c.moveTo(x,y-15);c.lineWidth=4;c.strokeStyle='#b8ffff';
            for(let j=1;j<=9;j++)c.lineTo(x+sin(j*42+p)*19,y-28*j);c.stroke();glow(c,x,y-18,44,'#32dbff');
          }
          if(kind==='sweep'){
            c.strokeStyle='#e4ffc0';c.lineWidth=8*(1-p);
            c.beginPath();c.ellipse(x,y-9,a.r*.88,a.r*.61,0,p*TAU,p*TAU+PI*1.4);c.stroke();
          }
          const r=a.r*(.21+.82*(1-(1-p)**2));
          let h=kind==='impact'||kind==='comet'||kind==='ice';
          ellipse(c,x,y,r,r*(h?1:.67),a.color+'25',a.color,2.8);
          if(kind==='impact'||kind==='melee')glow(c,x,y-9,r,a.color);
          if(kind==='comet'){
            for(let j=-2;j<=2;j++){
              let dx=x+j*37,dy=y-298*(1-min(1,p*1.84))+cos(j*2.6)*62;
              c.strokeStyle='#ffb341';c.lineWidth=5.5;c.beginPath();c.moveTo(dx,dy);
              c.lineTo(dx+55,dy-109);c.stroke();
              glow(c,dx,dy,38,'#ff8512');shine(c,dx,dy,14,'#fff7bd');
            }
          }
          if(kind==='sell')text(c,'+'+a.money,x,y-61-27*p,24,'#ffe392');
          if(!ui.reduced)for(let i=0;i<12;i++){
            const l=i*PI/6+p*.37;
            shine(c,x+r*cos(l),y+r*sin(l)*(h?1:.67),4+3*sin(PI*p),a.color);
          }
        }
        c.restore();
      }
      this.effects=this.effects.filter(a=>t-a.born<a.dur);
    }
    paint(g,ui){
      const c=this.c,t=g.t;
      this.time=t;
      c.clearRect(0,0,this.w,this.h);
      const vertical=this.vertical;
      if(vertical){c.save();c.translate(720,0);c.rotate(PI/2);}
      const seen=new Set();
      for(const path of g.map.paths){
        const end=path.points.at(-1);
        if(!seen.has(end[1])){
          if(vertical){c.save();c.translate(...end);c.rotate(-PI/2);gate(c,0,0,t);c.restore();}
          else gate(c,end[0],end[1],t);
        }
        seen.add(end[1]);
        const right=path.points[0][0]>1280;
        if(right){c.save();c.translate(1280,0);c.scale(-1,1);}
        // The portrait controls sit above the far end of the southern approach.
        entrance(c,right&&vertical?106:28,path.points[0][1],ui.reduced?0:t);
        if(right)c.restore();
      }
      if(g.phase==='ready')preview(c,g.map,t,ui.reduced);
      for(const z of g.zones)if(z.kind==='ember'){
        ellipse(c,z.x,z.y,z.r,z.r,'#ff671d52','#ffbd62',2);
        for(let i=0;i<12;i++){
          glow(c,z.x+sin(i*3.44)*59,z.y+cos(i*2.93)*51+sin(t*10+i)*7,18,'#ff8125');
        }
      }
      if(vertical)c.restore();
      const view=vertical?upright(g):g;
      this.range(c,view,vertical?{...ui,pointer:portrait(ui.pointer)}:ui);
      this.structures(c,view,ui,t);
      this.creatures(c,view,t);
      this.effectsStep(c,t,ui);
      dust(c,t,this.w,this.h,g.map.bg,ui.reduced);
      if(this.flash&&!ui.reduced){
        const q=c.createRadialGradient(this.w/2,this.h/2,275,this.w/2,this.h/2,740);
        q.addColorStop(0,'#fd252300');q.addColorStop(1,'rgba(230,34,5,'+this.flash+')');
        c.fillStyle=q;c.fillRect(0,0,this.w,this.h);
        this.flash=max(0,this.flash-.025);
      }
    }
  }
  // Trace the very same sampled lane the enemy follows. A single selected lane
  // keeps the shared arcs on 鸣沙城 readable even at phone width.
  function route(canvas,map,n,t,reduced){
    const c=canvas.getContext('2d'),lane=map.paths[n];
    c.clearRect(0,0,1280,720);
    c.fillStyle='#06142544';c.fillRect(0,0,1280,720);
    for(const [x,y] of map.sites){
      ellipse(c,x,y,19,19,'#0f273a','#ffd779',3);
      c.fillStyle='#ffd779';c.fillRect(x-10,y-3,20,6);c.fillRect(x-3,y-10,6,20);
    }
    c.lineCap='round';c.lineJoin='round';
    c.beginPath();
    for(const p of lane.points)c.lineTo(p[0],p[1]);
    c.lineWidth=18;c.strokeStyle='#172638bc';c.stroke();
    c.lineWidth=8;c.strokeStyle=['#ffe180','#85f8ed','#ffa5dc'][n];c.stroke();
    const phase=reduced?.3:Math.max(0,t*.19)%1;
    const color=c.strokeStyle;
    for(let i=0;i<10;i++){
      const d=(i/10+phase)%1*lane.len;
      if(d<100||lane.len-d<56)continue;
      const p=along(lane,d);
      c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(p.dy,p.dx));
      c.beginPath();c.moveTo(20,0);c.lineTo(-11,-16);c.lineTo(-6,0);c.lineTo(-11,16);c.closePath();
      c.strokeStyle='#132032';c.lineWidth=6;c.stroke();c.fillStyle=color;c.fill();
      c.restore();
    }
    const [x,y]=lane.points.at(-1);
    gate(c,x,y,t);
    c.save();
    if(lane.points[0][0]>1280){c.translate(1280,0);c.scale(-1,1);}
    c.translate(52,lane.points[0][1]);c.scale(1.55,1.55);entrance(c,0,0,t);c.restore();
    if(!reduced){
      const u=along(lane,phase*lane.len);
      glow(c,u.x,u.y,60,'#fffaba');shine(c,u.x,u.y,27,'#fffbde');
    }
  }
  root.Paint={Painter,prepare,dust,vertical,stageMap,route};
})(globalThis);
