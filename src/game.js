(function(){
  'use strict';
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const {maps}=Lands,{towers,enemies,skills,difficulties,heroes,devices,trials}=Book,{Game,step}=Lantern;
  const key='lantern-river.records.v1',prefKey='lantern-river.settings.v1';
  function read(k,fallback){
    try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}
  }
  const safeMode=n=>Number.isInteger(n)&&n>=0&&n<3;
  const prefs={audio:true,music:true,effects:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,...read(prefKey,{})};
  const record=read(key,{});
  let mode=safeMode(record.mode)?record.mode:1,level=Number.isInteger(record.level)&&maps[record.level]?record.level:0;
  let chosenHero=Number.isInteger(record.hero)&&heroes[record.hero]?record.hero:0;
  const heroPic=n=>'<span class="portrait" style="--hero-x:'+(n*100/3)+'%"></span>';
  let screen='home',game=null,painter=null,modal='',parent='',speed=1,loading=false;
  let previous=performance.now(),acc=0,notifyTimer,bannerTimer,deadAt=0;
  let ui={},bookTab=0,lastPanel='',lastHud='',lastDispatch='',focusBack=null;
  let stage=$('#stage'),dialog=$('#dialog'),homeCanvas=$('#fireflies'),homePen=homeCanvas.getContext('2d');
  const stars=n=>'<span class="stars" aria-label="'+n+' 星">'+[1,2,3].map(i=>icon('star').replace('<svg','<svg class="'+(i<=n?'lit':'empty')+'"')).join('')+'</span>';
  const score=(i,j)=>Math.max(0,Math.min(Number(record['s'+j+i])||0,3));
  function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}}
  function button(action,label,cls='secondary',n=''){
    return '<button class="'+cls+'" data-do="'+action+'" data-n="'+n+'">'+label+'</button>';
  }
  function coin(n){return '<span class="price">'+icon('coin')+n+'</span>';}
  function charIcon(n){
    if(n>=10)return '<span class="face fiend" style="--col:0%;--row:'+((n-10)*100/9)+'%"></span>';
    return '<span class="face" style="--col:0%;--row:'+(n*100/11)+'%"></span>';
  }
  function towerIcon(n,r=0){
    return '<span class="tower-art" style="--col:'+(n*25)+'%;--row:'+(r*100/3)+'%"></span>';
  }
  function notify(msg){
    const el=$('#toast');el.hidden=false;el.textContent=msg;
    clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>el.hidden=true,1850);
  }
  function announce(label){
    const el=$('#announce');el.textContent=label;el.hidden=false;
    clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>el.hidden=true,1700);
  }
  const slot=(i,j)=>'lantern-river.run.1.'+i+'.'+j;
  let savedAt=-1,noSave=false;
  function checkpoint(){
    if(!game||game.done)return;
    if(!game.wave&&!game.plots.some(p=>p.tower)){
      discard(game.level,game.mode);
      return;
    }
    const data=game.snapshot();
    data.stamp=Date.now();
    if(!store(slot(game.level,game.mode),data)&&!noSave){
      noSave=true;notify('浏览器存储不可用，暂时无法续玩');
    }
    savedAt=game.t;
  }
  function discard(i,j){
    try{localStorage.removeItem(slot(i,j));}catch{}
  }
  function lastRun(){
    let recent=null;
    for(let i=0;i<maps.length;i++)for(let j=0;j<difficulties.length;j++){
      const data=read(slot(i,j),null);
      if(data&&(!recent||data.stamp>recent.stamp)&&Game.restore(data))recent=data;
    }
    return recent;
  }
  function settingsChanged(){
    stage.classList.toggle('reduced',!!prefs.reduced);
    ui.reduced=prefs.reduced;
    $('#controls [data-do="audio"]').innerHTML=icon(prefs.audio?'sound':'mute');
    Chime.set(prefs);
    store(prefKey,prefs);
  }
  function show(id){
    screen=id;stage.dataset.scene=id;
    for(const el of all('.scene'))el.hidden=el.id!==id;
    $('#controls').hidden=id==='battle';
    $('#announce').hidden=true;$('#toast').hidden=true;
    modal='';parent='';$('#overlay').hidden=true;
    if(id!=='battle'){game=null;painter=null;Chime.scene(0);}
    if(id==='home'){
      const recent=lastRun(),btn=$('#continue');
      btn.hidden=!recent;
      if(recent){
        const m=maps[recent.level];
        btn.innerHTML=icon('moon')+'续梦 · '+m.name+'　'+(recent.wave?'第 '+recent.wave+' 波':'备战');
      }
    }
    if(id==='atlas')drawAtlas();
    resize();
  }
  function trialNote(g=null,index=level){
    const trial=trials[index],earned=!!record['seal'+index];
    const clear=g?.sealed,met=g&&trial.met(g);
    const state=clear?'获得梦印':g?.done?'挑战':met?'守住即可获印':'梦印挑战';
    return '<div class="trial'+((g?met:earned)?' earned':'')+'"><i>'+trial.seal+'</i><div><strong>'+
      (!g&&earned?'已收藏':state)+' · '+trial.name+'</strong><p>'+trial.about+'</p></div></div>';
  }
  function drawAtlas(){
    $('#chapters').innerHTML=maps.map((m,i)=>
      '<button aria-label="第 '+(i+1)+' 关 '+m.name+'" class="landmark" data-do="chapter" data-n="'+i+'" style="left:'+m.pin[0]/12.8+'%;top:'+m.pin[1]/7.68+'%"><span class="pin">'+(i+1)+(record['seal'+i]?'<i class="stamp" aria-hidden="true">'+trials[i].seal+'</i>':'')+'</span><span class="place-name">'+m.name+'</span><span class="pin-stars">'+stars(score(i,mode))+'</span></button>').join('');
    $('#heroes').innerHTML=heroes.map((h,i)=>'<button class="companion" title="'+h.animal+' · '+h.role+'" data-do="hero" data-n="'+i+'">'+heroPic(i)+'<span>'+h.name+'</span></button>').join('');
    $('#modes').innerHTML=difficulties.map((d,i)=>'<button data-do="mode" title="'+d.about+'" data-n="'+i+'" aria-pressed="'+(mode===i)+'">'+d.name+'</button>').join('');
    $('#stars-total').innerHTML=icon('star')+maps.reduce((v,m,i)=>v+score(i,mode),0)+' / '+(maps.length*3)+icon('right');
    updateJourney();
  }
  function updateJourney(){
    const m=maps[level],hero=heroes[chosenHero],device=devices[level];
    all('.landmark').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===level)));
    all('.companion').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===chosenHero)));
    $('#place').innerHTML='<div class="location-heading"><span>第 '+(level+1)+' 关</span><h3>'+m.name+'</h3>'+stars(score(level,mode))+'<button class="scout" data-do="scout">'+icon('trail')+'探路</button></div>'+
      '<div class="chapter-stats">'+m.trait+'　'+Book.script[level].length+' 波　首领 · '+m.boss+'</div>'+
      '<p class="location-hint">'+(device?'<strong>'+device.name+'</strong> '+device.about:m.hint)+'</p>';
    $('#hero-note').innerHTML='<span style="color:'+hero.color+'">'+hero.animal+' · '+hero.role+'</span><p><strong>'+hero.art+'</strong> '+hero.ability+'</p>';
  }
  function scoutingChart(){
    const m=maps[level],lanes=m.paths,boss=enemies.findIndex(s=>s.name===m.boss);
    const order=lanes.map((lane,id)=>({id,y:lane.points[0][1]})).sort((a,b)=>a.y-b.y);
    const names=level===4?['西门 · 顺时针','东门 · 逆时针']:[[],['渡口'],['上路','下路'],['上路','中路','下路']][lanes.length];
    const tracks=order.map(({id},i)=>'<button data-do="lane" data-n="'+id+'">'+names[i]+'</button>').join('');
    return '<div class="scout-body"><div class="route-map"><canvas width="1280" height="720" aria-label="'+m.trait+'"></canvas></div>'+
      '<div class="recon"><div class="tracks">'+tracks+'</div><p>'+m.hint+'</p>'+
      '<div class="boss-intro">'+charIcon(boss)+'<div><strong>首领 · '+m.boss+'</strong><p>'+enemies[boss].about+'</p></div></div>'+
      '<p class="scout-cost">'+coin(m.gold+difficulties[mode].gold)+' 起始灯钱　'+Book.script[level].length+' 波　'+m.sites.length+' 处塔位</p>'+
      trialNote()+button('play','进入梦境'+icon('right'),'primary')+'</div></div>';
  }
  let scoutLane=0,scoutStart=0;
  function revealLane(n){
    scoutLane=n;scoutStart=performance.now();
    const el=$('.route-map');
    el.style.backgroundImage='url(assets/'+maps[level].bg+'.webp)';
    all('[data-do=lane]').forEach(b=>b.setAttribute('aria-pressed',String(n===Number(b.dataset.n))));
    Paint.route(el.querySelector('canvas'),maps[level],n,0,prefs.reduced);
  }
  function renderSkills(){
    const h=heroes[game.hero.kind],dev=devices[level];
    const menu=[...skills.slice(0,2),{name:h.name,color:h.color,about:'调动'+h.name+'到指定道路'},
      {name:h.art,color:h.color,about:h.ability},...(dev?[dev]:[])];
    $('#spells').innerHTML=menu.map((s,i)=>'<button class="spell" style="--spell:'+s.color+'" data-do="'+(i===3?'art':i===4?'device':'skill')+'" data-n="'+i+'" aria-label="'+s.name+'" title="'+s.about+'"><span class="orb">'+(i===2?heroPic(game.hero.kind):icon(i===3?h.icon:i===4?dev.icon:i?'ice':'fire'))+'<b></b></span><span class="tag">'+s.name+'</span><kbd>'+['Q','W','E','R','T'][i]+'</kbd></button>').join('');
  }
  function blankSelection(){
    ui.chosen=null;ui.skill=null;ui.rally=null;ui.preview=null;ui.inspect=null;ui.pointer=null;
    $('#panel').hidden=true;
    $('#battle').classList.remove('picking','selecting');
    lastPanel='';
  }
  async function play(saved=null){
    if(loading)return;
    loading=true;
    const enter=$('#atlas [data-do=play]');
    enter.disabled=true;
    enter.innerHTML='点灯中…';
    let n=setTimeout(()=>notify('正把灯火送往'+maps[level].name+'…'),700);
    try{
      await Paint.prepare(level);
    }catch{
      notify('有一幅画未能载入，请重试');
      return;
    }finally{
      clearTimeout(n);loading=false;enter.disabled=false;enter.innerHTML='进入梦境'+icon('right');
    }
    if(saved)chosenHero=saved.hero?.kind??0;
    record.hero=chosenHero;
    record.level=level;record.mode=mode;
    store(key,record);
    speed=1;acc=0;previous=performance.now();deadAt=0;
    lastHud='';lastDispatch='';lastPanel='';
    ui={hover:null,chosen:null,skill:null,rally:null,inspect:null,pointer:null,reduced:prefs.reduced};
    game=(saved&&Game.restore(saved,onEvent))||new Game(level,mode,onEvent,chosenHero);
    if(!saved)discard(level,mode);
    savedAt=game.t;
    painter=new Paint.Painter($('#game'));

    $('#sites').innerHTML=game.plots.map(p=>'<button class="site" data-do="site" data-n="'+p.id+'" aria-label="建造点 '+(p.id+1)+'" style="left:'+p.x/12.8+'%;top:'+(p.y-12)/7.2+'%"></button>').join('');
    renderSkills();
    $('#level').innerHTML='<span>'+game.map.name+'</span><small>'+difficulties[mode].name+'</small>';
    $('#speed').textContent='1×';
    $('#boss').hidden=true;
    blankSelection();show('battle');Chime.scene(level+1);
    for(const p of game.plots){
      if(p.tower){
        const el=$('#sites [data-n="'+p.id+'"]');
        el.classList.add('built');
        el.setAttribute('aria-label',towers[p.tower.type].title[p.tower.rank]+' '+(p.id+1));
      }
    }
    painter.paint(game,ui);hud();
    if(saved&&game.wave)openModal('pause');
  }
  function resize(){
    if(screen==='home'){
      const k=Math.min(1.5,devicePixelRatio||1);
      homeCanvas.width=innerWidth*k;homeCanvas.height=innerHeight*k;
      homePen.setTransform(k,0,0,k,0,0);
    }else if(screen==='battle'&&painter){
      painter.resize();
      const v=painter.vertical;
      $('#field').style.backgroundImage='url(assets/'+Paint.stageMap(level)+'.webp)';
      for(const el of all('.site')){
        const p=game.plots[el.dataset.n];
        el.style.left=(v?(720-p.y)/7.2:p.x/12.8)+'%';
        el.style.top=(v?(p.x-12)/12.8:(p.y-12)/7.2)+'%';
      }
      ui.pointer=null;
      painter.paint(game,ui);
    }
  }
  function onEvent(kind,data){
    if(!painter)return;
    painter.event(kind,data);
    if(kind==='rewind')return;
    if(kind==='shot'||kind==='melee')Chime.play('hit');
    else if(!['poof','rally','angry','heal'].includes(kind))Chime.play(kind);
    if(kind==='rest')announce('此波守住了　灯钱 +'+data.income);
    if(kind==='wave')announce((data.last?'终波来袭':'第 '+data.n+' 波')+(data.bonus?'　提前迎敌 +'+data.bonus:''));
    if(kind==='boss')announce(data.spec.name+' 现身');
    if(kind==='angry')announce(data.spec.name+' 进入狂暴');
    if(kind==='art')announce(heroes[game.hero.kind].name+' · '+heroes[game.hero.kind].art);
    if(kind==='device'){
      const trial=trials[level];
      announce(data.name+([4,5,6].includes(level)&&trial.met(game)?' · '+trial.name+'达成，守住即可获印':' · 机关启动'));
    }
    if(kind==='win'||kind==='loss'){
      blankSelection();
      deadAt=performance.now();
      discard(game.level,game.mode);
      if(kind==='win'){
        if(game.sealed)record['seal'+level]=true;
        record['s'+mode+level]=Math.max(game.stars,score(level,mode));
        if(!store(key,record))notify('浏览器无法保存星级，本次记录仍然有效');
      }
    }
    if(['build','sell','upgrade'].includes(kind)){
      const hit=$('#sites [data-n="'+data.id+'"]'),t=data.tower;
      hit.classList.toggle('built',!!t);
      hit.setAttribute('aria-label',t?towers[t.type].title[t.rank]+' '+(data.id+1):'建造点 '+(data.id+1));
    }
  }
  function hud(){
    const g=game,phase=g.phase;
    const key=[g.lives,g.gold,g.wave,phase,ui.skill,ui.chosen,ui.rally,Math.ceil(g.timers[0]),Math.ceil(g.timers[1]),Math.ceil(g.hero.skill),Math.ceil(g.hero.device),Math.ceil(g.hero.rapid),Math.ceil(g.hero.boost)].join(',');
    if(lastHud!==key){
      lastHud=key;
      $('#life').textContent=g.lives;$('#gold').textContent=g.gold;
      $('#wave').textContent=g.wave+'/'+g.waves.length;
      all('.spell').forEach((el,i)=>{
        const timer=[g.timers[0],g.timers[1],0,g.hero.skill,g.hero.device][i];
        const pending=i!==2&&(!g.wave||timer>0);
        el.classList.toggle('buffed',!!(i===3&&g.hero.rapid>0||i===4&&g.hero.boost>0));
        el.classList.toggle('cooling',!!pending);
        el.classList.toggle('aimed',ui.skill===i);
        el.setAttribute('aria-pressed',String(ui.skill===i));
        el.querySelector('b').textContent=timer>0?Math.ceil(timer):'';
      });
      const m=$('#message');
      if(ui.skill!==null||ui.rally!==null){
        const action=ui.rally!==null?'选择范围内的驻守点':ui.skill===2?'点道路，调动'+heroes[g.hero.kind].name:'点战场，释放'+skills[ui.skill].name;
        m.innerHTML='<span>'+action+'</span>'+button('cancel','取消','cancel');
      }else if(phase==='ready')m.innerHTML=g.plots.some(p=>p.tower)?g.map.hint:'点 <strong>＋</strong> 建塔，再迎敌';
      else if(phase==='rest')m.innerHTML='提前迎敌可多得灯钱';
      else m.innerHTML='';
      if(ui.chosen!==null)panel();
    }
    const dispatch=$('#dispatch'),k=phase+Math.ceil(g.wait)+'_'+g.bonus;
    if(lastDispatch!==k){
      lastDispatch=k;
      if(g.dispatch){
        const label=phase==='ready'?'开始迎敌':'迎敌 '+Math.ceil(g.wait)+'秒';
        const existing=dispatch.querySelector('[data-do="wave"]');
        if(!existing){
          dispatch.innerHTML=button('wave',icon('play')+'<span>'+label+'</span>'+(g.bonus?coin('+'+g.bonus):''),'primary start-wave');
        }else{
          existing.querySelector('span').textContent=label;
          const price=existing.querySelector('.price');
          if(price)price.lastChild.textContent='+'+g.bonus;
        }
      }else if(phase==='active'){
        dispatch.innerHTML=button('forecast',icon('flag')+'<span id="remaining"></span>','countdown glass');
      }else dispatch.replaceChildren();
    }
    if(phase==='active'){
      const left=g.units.length+g.pending.length;
      const rem=$('#remaining');
      if(rem?.dataset.count!==String(left)){rem.dataset.count=left;rem.textContent='余 '+left+' 只';}
    }
    const b=g.units.find(u=>u.spec.boss);
    $('#boss').hidden=!b;
    $('#level').hidden=!!b;
    if(b){
      $('#boss strong').textContent=b.spec.name;
      $('#boss i').style.width=Math.max(0,b.hp*100/b.max)+'%';
      $('#boss small').textContent=Math.ceil(b.hp);
    }
  }
  function panel(){
    if(ui.chosen===null||ui.rally!==null)return;
    const el=$('#panel'),p=game.plots[ui.chosen],t=p.tower;
    const afford=price=>game.gold<price?' poor':'';
    const part=[p.id,t?.type,t?.rank,game.wave===0,...(t?towers[t.type].price:towers.map(v=>v.price[0])).map(afford)].join();
    if(part===lastPanel&&!el.hidden)return;
    lastPanel=part;
    const close='<button class="panel-x" data-do="cancel" aria-label="关闭">'+icon('close')+'</button>';
    if(!t){
      el.innerHTML='<div class="choices">'+towers.map((s,i)=>'<button class="pick'+afford(s.price[0])+'" data-do="build" data-n="'+i+'" title="'+s.about+'">'+towerIcon(i)+'<span><strong>'+s.name+'</strong><small>'+s.role+'</small></span>'+coin(s.price[0])+'</button>').join('')+'</div>'+close;
    }else{
      const s=towers[t.type],r=t.rank;
      const upgrade=n=>'<button class="improve'+afford(s.price[n])+'" data-do="upgrade" data-n="'+n+'">'+towerIcon(t.type,n)+'<span><strong>'+icon('upgrade')+(n===1?'升到二级':s.title[n])+'</strong><small>'+s.note[n]+'</small></span>'+coin(s.price[n])+'</button>';
      el.innerHTML='<div class="choices detail">'+
        '<div class="info">'+towerIcon(t.type,r)+'<span><strong>'+s.title[r]+' · '+['一阶','二阶','满阶','满阶'][r]+'</strong><small>'+s.kind+' '+s.power[r]+'　'+s.time[r]+'秒 / 次　范围 '+t.range+'</small></span></div>'+
        (r===0?upgrade(1):r===1?upgrade(2)+upgrade(3):'<div class="master">'+s.note[r]+'</div>')+
        '<div class="trade">'+(t.type===4?button('rally',icon('aim')+'驻守','rally'):'')+
        button('sell','出售 '+coin(game.refund(p.id)),'sell')+'</div></div>'+close;
    }
    el.hidden=false;
    el.classList.toggle('upper',p.x>698);
    $('#battle').classList.add('selecting');
  }
  function choose(index){
    const active=ui.chosen===index;
    blankSelection();
    if(!active){ui.chosen=index;panel();}
    hud();
  }
  function selectSkill(type){
    if(type<2&&(!game.wave||game.timers[type]>0)){
      notify(!game.wave?'迎敌后可用'+skills[type].name:'再等 '+Math.ceil(game.timers[type])+' 秒');return;
    }
    const same=type===ui.skill;blankSelection();
    if(!same){
      ui.skill=type;$('#battle').classList.add('picking');
    }
    hud();
  }
  function fieldPoint(e){
    const b=$('#field').getBoundingClientRect();
    const a=(e.clientX-b.left)/b.width,f=(e.clientY-b.top)/b.height;
    return painter.vertical?{x:f*1280,y:(1-a)*720}:{x:a*1280,y:f*720};
  }
  function targetPoint(e){
    if(!game||game.paused||game.done)return;
    const {x,y}=fieldPoint(e);
    if(ui.rally!==null){
      if(!game.rally(ui.rally,x,y)){notify('请点金圈内的道路');return;}
    }else if(ui.skill!==null){
      if(!game.cast(ui.skill,x,y)){notify('请点道路附近');return;}
    }else if(Math.hypot(x-game.hero.x+(painter.vertical?27:0),y-game.hero.y+(painter.vertical?0:27))<32&&ui.chosen===null){
      selectSkill(2);return;
    }
    blankSelection();hud();checkpoint();
  }
  function openModal(type,from=''){
    if(!modal)focusBack=document.activeElement;
    modal=type;parent=from;
    if(game){game.paused=true;checkpoint();}
    $('#overlay').hidden=false;dialog.className=type;
    let title='',body='';
    const row=(...items)=>'<div class="row">'+items.join('')+'</div>';
    if(type==='settings'){
      title='灯下小憩';
      body='<div class="settings-list">'+[['audio','游戏声音'],['music','背景乐'],['effects','战斗音效'],['reduced','减少动态效果']].map(([k,v])=>'<button class="switch" data-do="option" data-key="'+k+'" role="switch" aria-checked="'+!!prefs[k]+'"><span>'+v+'</span><i></i></button>').join('')+'</div>';
    }else if(type==='help'){
      title='玩法说明';
      const items=[
        ['建塔','点路旁的加号，用灯钱建塔。开战前卖塔全额返还。再点塔可以升级，三阶选择一种专长。'],
        ['守灯','敌人沿锦鲤引出的路前进。挡住它们，别让灯芯熄灭。首领一旦抵达，整关失败。'],
        ['施法','点星落、霜月或英雄头像，再点目标。英雄会自动攻击。第四个按钮放绝技，第五个启动关卡机关。'],
        ['摘星','每关留下 18 点灯芯得三星，11 点得两星。提前迎敌能多得灯钱。点波次旗查看来敌和本关的梦印挑战。']
      ];
      body='<div class="rules">'+items.map(([h,b],i)=>'<p><strong>'+h+'</strong>'+b+'</p>').join('')+'</div>'+
        '<p class="keytip">空格 暂停　F 加速　N 迎敌　Q / W 法术　E 调动　R 绝技　T 机关　Esc 返回</p>';
    }else if(type==='book'){
      title='梦中图鉴';
      const sections=['灯塔','夜魇','灵术','英雄'];
      body='<div class="tabs">'+sections.map((s,i)=>button('tab',s,bookTab===i?'active':'',i)).join('')+'</div>';
      const list=[towers,enemies,[...skills.slice(0,2),...devices.filter(Boolean)],heroes][bookTab];
      body+='<div class="index-list">'+list.map((s,i)=>{
        const img=bookTab===0?towerIcon(i,1):bookTab===1?charIcon(i):bookTab===3?heroPic(i):'<span class="sigil">'+icon(s.icon||(i===0?'fire':'ice'))+'</span>';
        const tag=bookTab===0?s.role:bookTab===1?s.boss?'首领':s.air?'飞行':'地面':bookTab===3?s.animal:s.cd+' 秒';
        return '<article>'+img+'<div><h3>'+s.name+'<small>'+tag+'</small></h3><p>'+s.about+(bookTab===3?' '+s.art+'（'+s.skillCd+' 秒）'+s.ability:'')+'</p></div></article>';
      }).join('')+'</div>';
    }else if(type==='collection'){
      const count=trials.filter((_,i)=>record['seal'+i]).length;
      title='梦印册';
      body='<p class="center">已收集 '+count+' / 8 枚　·　'+difficulties[mode].name+'星级</p>'+
        '<div class="seal-list">'+maps.map((m,i)=>'<button data-do="visit" data-n="'+i+'"><span class="seal-head">'+m.name+stars(score(i,mode))+'</span>'+
          trialNote(null,i)+'</button>').join('')+'</div>'+
        '<p class="center">'+(count===8?'八方灯火已齐，今夜好梦。':'任意难度下完成挑战并通关即可获印。点选梦印前往该关。')+'</p>';
    }else if(type==='scout'){
      title=maps[level].name+' · 探路';
      body=scoutingChart();
    }else if(type==='pause'){
      title='暂停守夜';
      body='<p class="center">'+game.map.name+'　'+difficulties[mode].name+'　'+game.wave+' / '+game.waves.length+' 波</p>'+
        '<div class="pause-menu">'+button('resume',icon('play')+'继续守灯','primary')+
        row(button('again',icon('retry')+'重试'),button('leave',icon('back')+'选关'))+
        row(button('settings',icon('gear')+'设置'),button('help',icon('help')+'玩法'))+
        row(button('full',icon('full')+'全屏'),button('book',icon('book')+'图鉴'))+'</div>';
    }else if(type==='saved'){
      const save=read(slot(level,mode),{});
      title='此梦未完';
      body='<p class="center">'+maps[level].name+'　'+difficulties[mode].name+'　'+(save.wave?'第 '+save.wave+' 波':'备战')+'</p>'+
        '<p class="center">存档英雄为'+(heroes[save.hero?.kind]||heroes[0]).name+'。重新开始会替换这一局的进度。</p>'+row(button('fresh','重新开始'),button('load','继续守灯','primary'));
    }else if(type==='confirm'){
      title=from==='again'?'重新守灯？':'离开这场梦？';
      body='<p class="center">本局进度会清空，已获得的星级会保留。</p>'+row(button('pause','取消'),button(from==='again'?'retry':'atlas','确定','primary'));
    }else if(type==='forecast'){
      const n=game.phase==='active'?game.wave-1:game.wave;
      title=game.map.name;
      body='<p class="story">'+game.map.story+'</p>';
      for(let j=n;j<Math.min(game.waves.length,n+2);j++){
        body+='<h3 class="subhead">第 '+(j+1)+' 波'+(j===game.waves.length-1?' · 首领来袭':'')+'</h3>'+
        '<div class="upcoming">'+game.forecast(j).map(({id,n})=>'<div>'+charIcon(id)+'<span>'+enemies[id].name+' ×'+n+'</span></div>').join('')+'</div>';
      }
      body+='<p class="center">'+game.map.hint+'</p>'+trialNote(game)+row(button('book',icon('book')+'查看图鉴'));
    }else if(type==='win'||type==='loss'){
      const won=type==='win';
      title=won?(level===maps.length-1?'天光入梦':'守灯成功'):'灯火暂熄';
      body=(won?stars(game.stars):'')+
        '<p class="story">'+(won?game.map.ending:game.map.hint)+'</p>'+
        '<div class="result-stats"><div><b>'+game.stats.kills+'</b>击退夜魇</div><div><b>'+game.lives+'</b>剩余灯芯</div><div><b>'+game.stats.earned+'</b>收获灯钱</div></div>'+
        '<p class="center">'+game.map.name+'　'+difficulties[mode].name+'　'+game.wave+' / '+game.waves.length+' 波</p>'+
        (won?trialNote(game):'')+row(button('atlas',icon('back')+'选关'),button('retry',icon('retry')+'重试',won&&level<maps.length-1?'secondary':'primary'),won&&level<maps.length-1?button('next','下一关'+icon('right'),'primary'):'');
    }
    dialog.innerHTML=(['win','loss'].includes(type)?'':'<button class="round close-dialog" data-do="close" aria-label="返回">'+icon('close')+'</button>')+'<h2>'+title+'</h2>'+body;
    if(type==='scout')revealLane(Number($('[data-do=lane]').dataset.n));
    dialog.scrollTop=0;dialog.focus({preventScroll:true});
  }
  function closeModal(){
    if(!modal||['win','loss'].includes(modal))return;
    if(modal==='confirm'||parent==='pause'){openModal('pause');return;}
    if(parent==='forecast'){openModal('forecast');return;}
    $('#overlay').hidden=true;modal='';parent='';
    if(game)game.paused=false;
    previous=performance.now();
    if(focusBack?.isConnected)focusBack.focus({preventScroll:true});
  }
  async function full(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(stage.requestFullscreen)await stage.requestFullscreen();
      else if(stage.webkitRequestFullscreen)stage.webkitRequestFullscreen();
      else notify('此浏览器暂不支持全屏');
    }catch{notify('此浏览器暂不支持全屏');}
  }
  function action(name,n,el){
    if(loading)return;
    if(game?.done&&!modal)return;
    Chime.unlock();
    if(!['build','upgrade','wave','sell','site'].includes(name))Chime.play('tap');
    switch(name){
      case 'home':show('home');return;
      case 'journey':case 'atlas':
        if(game&&modal==='confirm')discard(game.level,game.mode);
        show('atlas');return;
      case 'chapter':level=n;updateJourney();return;
      case 'hero':chosenHero=n;updateJourney();return;
      case 'collection':openModal('collection');return;
      case 'visit':closeModal();level=n;updateJourney();return;
      case 'scout':openModal('scout');return;
      case 'lane':revealLane(n);return;
      case 'guide':bookTab=3;openModal('book');return;
      case 'mode':mode=n;drawAtlas();return;
      case 'continue':{
        const data=lastRun();
        if(!data){show('home');return;}
        level=data.level;mode=data.mode;play(data);return;
      }
      case 'play':{
        if(Game.restore(read(slot(level,mode),null)))openModal('saved');
        else play();
        return;
      }
      case 'load':play(read(slot(level,mode),null));return;
      case 'fresh':case 'retry':play();return;
      case 'next':
        level=Math.min(maps.length-1,game.level+1);
        if(Game.restore(read(slot(level,mode),null))){show('atlas');openModal('saved');}
        else play();
        return;
      case 'close':case 'resume':closeModal();return;
      case 'pause':case 'forecast':openModal(name);return;
      case 'settings':case 'book':case 'help':openModal(name,modal);return;
      case 'again':case 'leave':openModal('confirm',name);return;
      case 'tab':bookTab=n;openModal('book',parent);return;
      case 'audio':prefs.audio=!prefs.audio;settingsChanged();Chime.unlock();return;
      case 'option':{
        const k=el.dataset.key;
        prefs[k]=!prefs[k];
        settingsChanged();Chime.unlock();
        el.setAttribute('aria-checked',String(prefs[k]));
        return;
      }
      case 'full':full();return;
      case 'speed':
        speed=speed===1?2:speed===2?3:1;
        $('#speed').textContent=speed+'×';return;
      case 'wave':blankSelection();game.start();break;
      case 'site':choose(n);return;
      case 'skill':selectSkill(n);return;
      case 'art':case 'device':{
        blankSelection();
        const cast=name==='art',timer=cast?game.hero.skill:game.hero.device;
        if(!(cast?game.unleash():game.mechanism())){
          notify(!game.wave?'迎敌后可使用':timer>0?'再等 '+Math.ceil(timer)+' 秒':cast&&game.hero.kind===1?'青团身边还没有地面敌人':'等待敌人进入战场');
        }
        break;
      }
      case 'rally':
        ui.rally=ui.chosen;
        $('#panel').hidden=true;
        $('#battle').classList.remove('selecting');
        $('#battle').classList.add('picking');break;
      case 'cancel':blankSelection();break;
      case 'build':case 'upgrade':{
        const ok=name==='build'?game.build(ui.chosen,n):game.upgrade(ui.chosen,n);
        if(ok)blankSelection();
        else notify('灯钱还不够');
        break;
      }
      case 'sell':game.sell(ui.chosen);blankSelection();break;
    }
    if(game){hud();checkpoint();}
  }
  stage.addEventListener('click',e=>{
    const el=e.target.closest('button');
    if(modal&&!dialog.contains(e.target)){
      if(e.target.id==='overlay')closeModal();return;
    }
    if(el&&!el.disabled){
      if(el.classList.contains('site')&&(ui.rally!==null||ui.skill!==null)){targetPoint(e);return;}
      action(el.dataset.do,Number(el.dataset.n),el);
    }else if(e.target.closest('#field'))targetPoint(e);
    else if(e.target.id==='battle')action('cancel');
  });
  stage.addEventListener('contextmenu',e=>{
    e.preventDefault();
    if(game&&!modal){blankSelection();hud();}
  });
  $('#field').addEventListener('pointermove',e=>{
    if(!game||modal||e.pointerType==='touch')return;
    ui.pointer=fieldPoint(e);
    const el=e.target.closest('.site');
    ui.hover=el?Number(el.dataset.n):null;
  });
  $('#field').addEventListener('pointerleave',()=>{ui.pointer=null;ui.hover=null;});
  $('#panel').addEventListener('pointerover',e=>{
    const b=e.target.closest('button');
    if(!b||!game||ui.chosen===null)return;
    const n=+b.dataset.n;
    if(b.dataset.do==='build'){ui.inspect=n;ui.preview=towers[n].reach[0];}
    if(b.dataset.do==='upgrade')ui.preview=towers[game.plots[ui.chosen].tower.type].reach[n];
  });
  $('#panel').addEventListener('pointerout',()=>{ui.preview=null;ui.inspect=null;});
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||loading)return;
    if(e.key==='Tab'&&modal){
      const buttons=[...dialog.querySelectorAll('button:enabled')];
      if(!buttons.length)return;
      const k=buttons.indexOf(document.activeElement);
      if(k<0||(!e.shiftKey&&k===buttons.length-1)||(e.shiftKey&&k===0)){
        e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();
      }
      return;
    }
    if(e.key==='Escape'){
      e.preventDefault();
      if(modal)closeModal();
      else if(game){
        if(ui.chosen!==null||ui.skill!==null)action('cancel');
        else if(!game.done)action('pause');
      }else if(screen==='atlas')action('home');
      return;
    }
    if(e.code==='Space'&&modal==='pause'){e.preventDefault();closeModal();return;}
    if(!game||modal||game.done)return;
    const code=e.code;
    if(code==='Space'){e.preventDefault();action('pause');}
    else if(code==='KeyF')action('speed');
    else if(code==='KeyR')action('art');
    else if(code==='KeyT'&&devices[level])action('device');
    else if(code==='KeyN'&&game.dispatch)action('wave');
    else if(['KeyQ','KeyW','KeyE'].includes(code))action('skill',['KeyQ','KeyW','KeyE'].indexOf(code));
    else if(/^Digit[1-5]$/.test(code)&&ui.chosen!==null&&ui.rally===null){
      const idx=Number(e.key)-1,t=game.plots[ui.chosen].tower;
      if(!t)action('build',idx);
      else if(t.rank===0&&idx===0)action('upgrade',1);
      else if(t.rank===1&&idx<2)action('upgrade',idx+2);
    }
  });
  window.addEventListener('resize',resize);
  document.addEventListener('fullscreenchange',()=>{
    $('#controls [data-do="full"]').innerHTML=icon(document.fullscreenElement?'exit':'full');resize();
  });
  window.addEventListener('pagehide',checkpoint);
  document.addEventListener('visibilitychange',()=>{
    Chime.apply();previous=performance.now();
    if(document.hidden&&game&&!game.done&&!modal){
      if(game.wave)openModal('pause');else checkpoint();
    }
  });
  function frame(now){
    const dt=Math.min(.19,Math.max(0,(now-previous)*.001));
    previous=now;
    if(modal==='scout'&&!document.hidden&&!prefs.reduced){
      Paint.route($('.route-map canvas'),maps[level],scoutLane,(now-scoutStart)/1000,false);
    }
    if(!document.hidden&&!modal){
      if(game){
        if(!game.done){
          acc+=dt*speed;
          let iterations=0;
          while(acc>=step&&iterations++<18&&!game.done){game.tick();acc-=step;}
          if(iterations){
            painter.paint(game,ui);hud();
            if(game.wave&&game.t-savedAt>=4)checkpoint();
          }
        }else if(now-deadAt>560)openModal(game.phase);
      }else if(screen==='home'){
        homePen.clearRect(0,0,innerWidth,innerHeight);
        Paint.dust(homePen,now*.001,innerWidth,innerHeight,'home',prefs.reduced);
      }
    }
    requestAnimationFrame(frame);
  }
  settingsChanged();
  const chapterLink=location.hash.match(/^#map-([1-8])$/);
  if(chapterLink)level=Number(chapterLink[1])-1;
  show(chapterLink?'atlas':'home');
  requestAnimationFrame(frame);
})();
