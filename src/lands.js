// One set of control points drives the painted road, pathfinding and wave indicators.
(function (root) {
  'use strict';
  const maps = [
    {
      name:'灯影渡', numeral:'壹', subtitle:'一河灯火入梦来', season:'枫夜', trait:'单路 · 回环', tier:1,
      story:'河灯逆水漂回渡口，灯里的声音在喊你的乳名。小狐狸提起最后一盏灯，等一条鱼从天上游来。',
      hint:'在弯道内侧建塔，前后两段路都能打到。', ending:'河灯掉转了方向，载着第一声晚安顺流而下。',
      color:'#ffc76d', gold:285, boss:'鼓面翁', bg:'ferry',
      lanes:[
        [[-42,218],[105,218],[178,222],[222,268],[231,390],[276,465],[407,481],[475,437],[513,310],[560,218],[661,184],[748,202],[793,268],[802,389],[834,481],[918,520],[1005,490],[1050,405],[1072,334],[1115,302],[1185,296]]
      ],
      sites:[[135,341],[302,198],[342,359],[457,552],[440,246],[591,405],[655,277],[740,527],[890,202],[922,382],[1077,544],[1125,209]]
    },
    {
      name:'荷眠泽', numeral:'贰', subtitle:'一枕莲香，半池星子', season:'荷风', trait:'双路 · 汇流', tier:2,
      story:'月亮掉进了莲花池，水面多出两条月光铺的路。每当荷叶翻身，便有一群纸鸢从倒影中飞出。',
      hint:'用霜铃守住汇合口，记得给纸鸢留些对空火力。', ending:'水底的月亮浮了上来。指尖沾着荷香，远处传来落雪声。',
      color:'#85eed3', gold:330, boss:'荷梦婆', bg:'lotus',
      lanes:[
        [[-42,185],[121,185],[188,190],[228,260],[281,297],[360,265],[425,229],[516,216],[565,255],[585,337],[635,380],[751,389],[813,352],[846,245],[920,194],[1020,219],[1051,293],[1021,375],[986,455],[1025,511],[1122,511],[1192,499]],
        [[-42,495],[144,495],[239,494],[310,452],[376,431],[438,429],[505,479],[566,466],[599,408],[635,380],[751,389],[813,352],[846,245],[920,194],[1020,219],[1051,293],[1021,375],[986,455],[1025,511],[1122,511],[1192,499]]
      ],
      sites:[[119,298],[311,194],[217,397],[382,348],[492,311],[398,551],[646,227],[687,495],[743,275],[854,440],[950,294],[920,557],[1129,346]]
    },
    {
      name:'雪烬天宫', numeral:'叁', subtitle:'天上落雪，人间灯明', season:'初雪', trait:'双路 · 交错', tier:3,
      story:'云端的宫门开着，门里却是小时候的院子。两条长街通向两盏家灯，守到天亮，它们会照你回家。',
      hint:'两条街共用灯芯。在交叉口集中火力，两侧各留一道防线。', ending:'天门开了。你听见有人说，醒一醒，粥快凉啦。枕边多出一枚金红的鱼鳞。',
      color:'#f1bfff', gold:385, boss:'食月兽', bg:'snow',
      lanes:[
        [[-41,219],[103,219],[191,267],[234,365],[282,446],[366,486],[456,474],[526,427],[623,353],[709,282],[784,219],[874,203],[960,249],[966,335],[936,416],[985,490],[1086,513],[1190,512]],
        [[-41,508],[112,508],[179,466],[234,365],[301,247],[383,200],[469,219],[534,289],[623,353],[703,424],[792,483],[885,483],[936,416],[966,335],[1007,239],[1083,197],[1190,197]]
      ],
      sites:[[95,345],[219,175],[224,551],[364,336],[482,351],[593,190],[620,522],[745,356],[857,292],[850,407],[973,161],[986,573],[1085,298],[1108,413]]
    }
  ];
  function sample(nodes) {
    const points=[], dist=[];
    let len=0;
    const pt=i=>nodes[Math.min(nodes.length-1,Math.max(0,i))];
    for(let i=0;i<nodes.length-1;i++){
      const a=pt(i-1),b=pt(i),d=pt(i+1),e=pt(i+2);
      const steps=Math.ceil(Math.hypot(d[0]-b[0],d[1]-b[1])/4);
      for(let j=0;j<steps;j++){
        const t=j/steps, m=1-t;
        const p=[0,1].map(k=>m*m*m*b[k]+3*m*m*t*(b[k]+(d[k]-a[k])*.15)+3*m*t*t*(d[k]-(e[k]-b[k])*.15)+t*t*t*d[k]);
        if(points.length){const q=points[points.length-1];len+=Math.hypot(q[0]-p[0],q[1]-p[1]);}
        points.push(p); dist.push(len);
      }
    }
    const last=nodes.at(-1),q=points.at(-1);
    len+=Math.hypot(q[0]-last[0],q[1]-last[1]);
    points.push(last);dist.push(len);
    return {points,dist,len};
  }
  function along(lane,d) {
    const {points,dist,len}=lane;
    d=Math.min(len,Math.max(0,d));
    let lo=0,hi=dist.length-1;
    while(hi>lo+1){const m=(lo+hi)>>1;if(dist[m]>d)hi=m;else lo=m;}
    const p=points[lo],q=points[hi],t=(d-dist[lo])/(dist[hi]-dist[lo]);
    return {x:p[0]+t*(q[0]-p[0]),y:p[1]+t*(q[1]-p[1]),dx:q[0]-p[0],dy:q[1]-p[1]};
  }
  for(const m of maps)m.paths=m.lanes.map(sample);
  const api={maps,along};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Lands=api;
})(globalThis);
