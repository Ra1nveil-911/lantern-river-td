(function(root){
  'use strict';
  // An original five-note melody, plucked over a quiet sustained bass.
  const score=[
    [0,7,12,14,16,0,14,12,9,7,5,0,7,0,5,2],
    [0,5,9,12,14,0,12,9,7,5,2,0,5,0,2,0],
    [7,12,14,16,19,16,14,0,12,9,7,5,7,9,5,0],
    [12,14,9,0,7,5,2,0,5,2,0,0,2,0,0,0]
  ];
  let ctx,master,music,effects,beat=0,next=0,mode=0,enabled=true,musicOn=true,effectsOn=true;
  const limits={};
  function unlock(){
    if(!enabled)return;
    try{
      if(!ctx){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)return;
        ctx=new Audio();
        master=ctx.createGain();master.connect(ctx.destination);master.gain.value=.62;
        music=ctx.createGain();music.connect(master);
        effects=ctx.createGain();effects.connect(master);
        next=ctx.currentTime+.1;
        setInterval(schedule,110);
        apply();
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    }catch{}
  }
  function apply(){
    if(!ctx)return;
    music.gain.setTargetAtTime(musicOn?1:0,ctx.currentTime,.025);
    effects.gain.setTargetAtTime(effectsOn?1:0,ctx.currentTime,.025);
    master.gain.setTargetAtTime(enabled&&!document.hidden?.62:0,ctx.currentTime,.022);
  }
  function note(hz,end,life,volume,type='sine',delay=0,bus=effects,rise=.012){
    if(!ctx||!enabled)return;
    const osc=ctx.createOscillator(),gain=ctx.createGain(),a=ctx.currentTime+delay;
    osc.type=type;
    osc.frequency.setValueAtTime(hz,a);
    osc.frequency.exponentialRampToValueAtTime(end,a+life);
    gain.gain.setValueAtTime(.0001,a);
    gain.gain.exponentialRampToValueAtTime(volume,a+rise);
    gain.gain.exponentialRampToValueAtTime(.0001,a+life);
    osc.connect(gain);gain.connect(bus);osc.start(a);osc.stop(a+life+.05);
  }
  function pluck(freq,vol,delay,bus){
    note(freq,freq*.998,1.25,vol,'sine',delay,bus);
    note(freq*2.007,freq*2,.81,vol*.38,'sine',delay,bus);
    note(freq*3.01,freq*3,.39,vol*.13,'sine',delay,bus);
  }
  function schedule(){
    if(!ctx||ctx.state!=='running'||!enabled||!musicOn||document.hidden)return;
    if(next<ctx.currentTime)next=ctx.currentTime+.03;
    while(next<ctx.currentTime+.34){
      const bar=Math.floor(beat/16)%4,t=beat%16,delay=next-ctx.currentTime;
      const p=score[(bar+mode)%4][t];
      const pitch=n=>220*Math.pow(2,(n+[0,2,5,-3,7,-5,3,-2,5][mode])/12);
      if(p||t===0){
        const f=pitch(p);
        pluck(f,.049,delay,music);
        if(t%3===1)pluck(f,.012,delay+.29,music);
      }
      if(t%8===0){
        const bass=pitch([0,5,-3,-5][bar])/2;
        note(bass,bass,3.42,.072,'sine',delay,music,.23);
        note(bass*1.5,bass*1.5,2.92,.032,'sine',delay+.4,music,.27);
      }
      if(mode&&t%4===0)note(115,48,.32,.085,'sine',delay,music);
      next+=mode?.37:.445;beat++;
    }
  }
  function play(key){
    if(!enabled||!effectsOn||!ctx||document.hidden)return;
    const t=ctx.currentTime;
    if(limits[key]&&t<limits[key])return;
    limits[key]=t+(key==='hit'?.14:key==='kill'?.2:.068);
    if(key==='device'||key==='art') [392,588,784,1176].forEach((p,i)=>pluck(p,.102,i*.078,effects));
    else if(key==='hit')note(415,147,.13,.05,'triangle');
    else if(key==='kill')note(880,1480,.18,.041);
    else if(key==='wave'||key==='boss'||key==='roar'){
      note(147,51,.78,.39);note(184,61,.69,.21,'sine',.18);
      if(key==='wave')pluck(659,.095,.09,effects);
    }else if(key==='leak'||key==='loss'){
      [392,330,220,164].forEach((p,i)=>pluck(p,.14,i*.15,effects));
    }else if(key==='comet'||key==='impact'){
      note(210,31,.62,.31,'triangle');note(64,38,.45,.2);
    }else{
      const seq=({ice:[990,1318,1760],win:[330,440,554,659,880,1108],move:[554,659],
        sell:[784,622],build:[392,588,784],upgrade:[392,494,588,784],rest:[440,659]})[key]||[675];
      seq.forEach((p,i)=>pluck(p,key==='tap'?.06:.11,i*(key==='win'?.132:.069),effects));
    }
  }
  function set(prefs){
    enabled=prefs.audio;musicOn=prefs.music;effectsOn=prefs.effects;apply();
  }
  root.Chime={unlock,play,set,apply,scene:i=>{mode=i;beat=0;}};
})(globalThis);
