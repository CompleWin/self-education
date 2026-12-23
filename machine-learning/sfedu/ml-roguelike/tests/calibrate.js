// Независимые от магазина замеры из раздела "Ориентиры для баланса".
'use strict';
const assert=require('node:assert/strict');
const G=require('../game');
const {bets}=require('./balance');
const count=100000;
const counts=G.base.map(()=>0);
const r=G.create('hands');
G.begin(r);
for(let sample=0;sample<count;sample++){
  r.b.hand=G.shuffle(r,G.ids).slice(0,6);
  const has=new Set();
  for(const [i,x] of r.b.hand.entries()){
    for(let j=i+1;j<6;j++){
      const y=r.b.hand[j];
      for(const c of G.types(r,[x,y])) has.add(c);
      for(let k=j+1;k<6;k++){
        for(const c of G.types(r,[x,y,r.b.hand[k]]))has.add(c);
      }
    }
  }
  if(has.has(6)){has.add(3);has.add(5)}
  for(const c of has)counts[c]++;
}
const expected=[0,.978,.892,.64,.294,.155,.036];
for(let i=1;i<counts.length;i++){
  console.log(G.combos[i],counts[i], '/',count);
  assert.ok(Math.abs(counts[i]/count-expected[i])<.009);
}
const totals=[];
for(let sample=0;sample<10000;sample++){
  const game=G.create('battle'+sample);
  G.begin(game);
  game.goals[0]='1000000'; // Все три ставки даже при высоком уроне.
  for(let turn=0;turn<3;turn++){
    const {sel}=bets(game)[0];
    game.b.selected=sel;
    G.play(game);
    const t=game.turn,q=require('../bank').cards[t.id];
    G.lock(game,q.fields.map(f=>f.key));G.finish(game,q.correct[t.index]);
    G.advance(game);
  }
  totals.push(Number(game.b.score));
}
totals.sort((a,b)=>a-b);
const median=(totals[4999]+totals[5000])/2;
console.log('Медиана суммы за три хода',median);
assert.ok(Math.abs(median-360)<=20);
