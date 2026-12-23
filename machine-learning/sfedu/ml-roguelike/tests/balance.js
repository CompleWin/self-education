'use strict';
const assert=require('node:assert/strict');
const G=require('../game');
const {cards}=require('../bank');
const A=require('../save');

function bets(r) {
  const found=[];
  function append(sel,from){
    if(sel.length){
      const p=G.preview(r,sel);
      if(!p.error) found.push({sel,damage:BigInt(p.damage),c:p.c,eligible:p.eligible});
    }
    if(sel.length<3)
      for(let i=from;i<6;i++) append([...sel,r.b.hand[i]],i+1);
  }
  append([],0);
  return found.sort((a,b)=>a.damage>b.damage?-1:a.damage<b.damage?1:0);
}
function shopping(r,act){
  const priority=[10,7,5,11,1,3,9,4,6,2];
  for(const id of priority){
    const i=r.stock.indexOf(id);
    if(i<0)continue;
    if(r.jokers.length===5){
      const last=r.jokers.reduce((a,b)=>priority.indexOf(a)>priority.indexOf(b)?a:b);
      if(priority.indexOf(id)>=priority.indexOf(last)||r.coins+Math.floor(G.items[last][1]/2)<G.items[id][1]) continue;
      act('sell','jokers',r.jokers.indexOf(last));
    }
    if(r.coins>=G.items[id][1]) act('buy',i);
  }
  if(r.jokers.length>=3&&r.coins>=3&&r.tarot.length<2){
    if(r.stock.includes(13)){
      act('buy',r.stock.indexOf(13));
      act('use',r.tarot.indexOf(13),2,0);
    }else if(r.stock.includes(14)) act('buy',r.stock.indexOf(14));
  }
}
function simulate(code,accuracy=100,strategy='build'){
  const data=A.fresh();
  A.newRun(data,code);
  const r=data.run, luck={rng:r.rng^157};
  const known=new Set(G.shuffle({rng:r.rng^714},G.ids).slice(0,Math.round(48*accuracy/100)));
  const selective=strategy==='selective';
  const safe=bet=>bet.eligible.every(n=>known.has(n));
  const choose=()=>{
    const options=bets(r);
    return selective?options.find(safe)||options[0]:options[0];
  };
  const act=(...args)=>assert.ok(A.act(data,...args),code+' '+args);
  while(r.phase!=='lost'&&r.phase!=='won'){
    if(r.phase==='shop'){
      if(!['basic','discard'].includes(strategy)) shopping(r,act);
      act('advance');
    }
    if(r.phase==='route') act('begin');
    const b=r.b;
    let best=choose();
    const left=G.target(r)-BigInt(b.score);
    // Держим лучшую комбинацию и меняем лишнее, если не хватает среднего урона.
    while(strategy!=='basic'&&b.left>0&&(best.damage*BigInt(b.turns)<left||selective&&!safe(best))){
      const spare=b.hand.filter(n=>!best.sel.includes(n)&&!G.special(r,n)&&n!==r.boss.tail);
      if(!spare.length)break;
      for(const id of spare) act('toggle',id);
      act('discard');
      best=choose();
    }
    if(best.damage<left&&r.tarot.includes(14)&&G.boss(r)!==6) act('use',r.tarot.indexOf(14),0,0);
    for(const id of best.sel) act('toggle',id);
    act('play');
    const t=r.turn,q=cards[t.id];
    if((selective||strategy==='blind')?known.has(t.id):G.roll(luck,100)<accuracy){
      act('lock',q.fields.map(f=>f.key));act('finish',q.correct[t.index]);
    }else act('finish',null);
    act('advance');
  }
  return data;
}
function sample(count){
  for(const [strategy,accuracy] of [['basic',100],['discard',100],['build',100],['build',90],['build',75],['build',60],['blind',75],['selective',75],['selective',50]]){
    const loss=[],causes=[0,0,0];
    for(let i=0;i<count;i++){
      const r=simulate('ML'+i,accuracy,strategy).run;
      if(r.phase==='lost'){
        loss.push(r.ante);
        const points=BigInt(r.b.score)<G.target(r),answers=r.blind===2&&r.b.passed.length<2;
        causes[points?(answers?2:0):1]++;
      }
    }
    loss.sort((a,b)=>a-b);
    console.log(strategy,accuracy,'%', 'wins',count-loss.length,'/',count,'median',loss[Math.floor(loss.length/2)]||'-','points/answers/both',causes);
  }
}
if(require.main===module)sample(Number(process.argv[2]||1000));
module.exports={simulate,bets};
