'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../game');
const A=require('../save');
const {cards}=require('../bank');
const {bets,simulate}=require('./balance');
const fixed=[39,40,41,3,27,47];
function combat(boss=-1,jokers=[],code='R6'){
  const r=G.create(code);
  if(boss>=0){r.blind=2;r.boss={id:boss,suit:6,tail:39}}
  r.jokers=jokers;
  G.begin(r);
  return r;
}
function hand(r,list=fixed){
  r.b.hand=list.slice();
  r.b.deck=G.ids.filter(id=>!list.includes(id));
  return r;
}
function play(r,sel,ok=true,hint=false){
  for(const n of sel)assert.ok(G.toggle(r,n));
  assert.ok(G.play(r));
  const {id,index}=r.turn,q=cards[id];
  if(hint) assert.ok(G.hint(r));
  if(ok){
    assert.ok(G.lock(r,q.fields.map(f=>f.key)));
    assert.ok(G.finish(r,q.correct[index]));
  }else assert.ok(G.finish(r,null));
  return r.turn;
}
test('Все комбинации, запрет лишних карт и перехода с 6 на 1',()=>{
  const r=hand(combat());
  for(const [sel,c,d] of [[[41],0,10],[[1,8],1,40],[[40,41],2,60],[[1,9,17],3,90],
    [[1,8,14],4,150],[[1,4,5],5,210],[[41,39,40],6,450]]){
    assert.deepEqual(G.types(r,sel),[c]);
    const p=G.preview(r,sel);
    assert.equal(+p.damage,d);assert.equal(p.c,c);
  }
  for(const sel of [[],[1,9],[6,8,15],[1,8,2],fixed]) assert.ok(G.preview(r,sel).error);
  assert.deepEqual(G.types(r,[6,1,2]),[5]);
  assert.ok(!G.discard(r));
  assert.ok(!G.play(r));
});
test('Раздача из задания. Один вопрос, два шага, награда один раз',()=>{
  for(const [val,reason,damage] of [['4','41-0','0'],['5','41-3','0'],['5','41-0','450']]){
    const r=hand(combat());
    r.blind=1;
    r.b.selected=[39,40,41];
    assert.ok(G.play(r));
    assert.equal(r.turn.id,41);
    assert.equal(r.b.turns,2);
    assert.ok(!G.play(r)&&!G.discard(r)&&!G.toggle(r,3));
    assert.ok(!G.lock(r,['?']));
    assert.ok(G.lock(r,[val]));
    assert.ok(!G.lock(r,['5']));
    assert.ok(G.finish(r,reason));
    assert.ok(!G.finish(r,reason));
    assert.equal(r.b.score,damage);
    assert.deepEqual(damage==='0'?r.errors:r.solved,[41]);
    G.advance(r);
    assert.equal(r.coins,damage==='0'?4:10);
    if(damage==='0'){
      assert.deepEqual(r.b.hand.slice(3),fixed.slice(3));
      assert.ok(!r.b.hand.some(n=>[39,40,41].includes(n)));
    }else assert.equal(r.phase,'shop');
  }
});
test('Равномерная жеребьёвка для 1, 2 и 3 карт на разных кодах',()=>{
  for(const count of [1,2,3]){
    const freq=Array(count).fill(0);
    for(let i=0;i<3000;i++){
      const r=hand(combat(-1,[],'freq'+i));
      r.b.selected=fixed.slice(0,count);
      G.play(r);freq[fixed.indexOf(r.turn.id)]++;
    }
    for(const n of freq) assert.ok(Math.abs(n-3000/count)<115);
  }
});
test('108 000, ошибочный ход и округление в самом конце',()=>{
  const r=hand(combat(-1,[1,4,5,7,11]));
  r.b.turns=1;
  r.tarot=[14,14];
  assert.ok(G.use(r,0)&&!G.use(r,0));
  const sel=[39,40,41];
  assert.equal(G.preview(r,sel).damage,'108000');
  const copy=structuredClone(r);
  assert.equal(play(r,sel).damage,'108000');
  assert.equal(play(copy,sel,false).damage,'0');
  assert.equal(copy.b.sun,false);
  const a=hand(combat(10,[10,7]));
  a.collected=[0];a.levels[41]=1;
  assert.equal(G.preview(a,[41]).damage,'22');
});
test('Обе цели босса независимы, приоритет победы на последнем ходу',()=>{
  const r=hand(combat(3,[0]));
  const b=r.b;
  assert.equal(play(r,[39,40,41]).outcome,'more');
  assert.equal(b.score,'450');
  G.advance(r);
  assert.equal(play(r,[3],true,true).outcome,'more');
  assert.equal(b.score,'455');assert.equal(b.passed.length,1);
  G.advance(r);assert.equal(play(r,[27],false).outcome,'loss');
  for(const [score,n,left,outcome] of [[450,1,0,'loss'],[450,1,2,'more'],[100,2,1,'more'],[140,2,0,'win'],[139,3,0,'loss']]){
    b.score=String(score);b.passed=[1,2,3].slice(0,n);b.turns=left;
    assert.equal(G.status(r),outcome);
  }
  const exact=hand(combat(3));
  exact.b.score='130';exact.b.passed=[1];exact.b.turns=1;
  assert.equal(play(exact,[41]).outcome,'win');
  assert.deepEqual(exact.excluded,[1,41]);
});
test('Обычный сброс, Колесо и общий предел за бой',()=>{
  const r=hand(combat(-1,[8,7]));
  assert.equal(r.b.left,3);
  assert.equal(G.preview(r,[41]).damage,'20');
  r.tarot=[15,15];
  r.b.selected=[39,41];G.discard(r);
  assert.equal(r.b.hand[1],40);
  assert.equal(G.preview(r,[40]).damage,'10');
  r.b.selected=r.b.hand.slice();assert.ok(G.use(r,0));
  assert.equal(r.b.left,1);
  r.b.selected=r.b.hand.slice();G.discard(r);
  r.b.selected=r.b.hand.slice();
  assert.ok(!G.use(r,0)&&!G.discard(r));
  assert.equal(r.b.turns,3);
  assert.equal(r.b.deck.length,28);
  assert.equal(new Set([...r.b.hand,...r.b.deck]).size,34);
});
test('Кафедра. Ровно четыре доступных номера, три хода и три сброса',()=>{
  for(let i=0;i<80;i++){
    const r=G.create('dept'+i);
    r.ante=8;r.blind=2;r.boss={id:0,suit:6};r.goals[2]='2200';r.excluded=[42,43,...G.ids.slice(0,12)];r.jokers=[8];
    G.begin(r);
    const asked=[];
    for(let j=0;j<3;j++){
      const b=r.b;
      const is=n=>G.special(r,n);
      assert.equal(b.hand.filter(is).length,2);
      assert.ok(G.preview(r,[b.hand.find(n=>!is(n))]).error);
      const old=b.hand.slice();
      b.selected=old.slice();
      if(j>0) assert.ok(!G.discard(r));
      b.selected=[...old.filter(is).slice(0,2-j),...old.filter(n=>!is(n))];
      const out=b.selected.slice();
      assert.ok(G.discard(r));
      assert.ok(b.hand.every(n=>!out.includes(n)&&!asked.includes(n)));
      assert.equal(b.hand.filter(is).length,2);
      const [x,y]=b.hand.filter(is);
      assert.deepEqual(G.preview(r,[x,y]).eligible,[x,y]);
      const other=b.hand.find(n=>!is(n));
      b.temp[other]=cards[x].rank;
      assert.deepEqual(G.preview(r,[other,x]).eligible,[x]);
      const t=play(r,j===0?[other,x]:[x,y],false);
      assert.ok(is(t.id)&&!asked.includes(t.id));asked.push(t.id);
      if(j<2) G.advance(r);
    }
    assert.equal(r.turn.outcome,'loss');
  }
});
test('Запреты босса приоритетны, включая ошибку, продажу и бонусы',()=>{
  const reviewer=hand(combat(1));
  play(reviewer,[39],false);G.advance(reviewer);
  assert.ok(G.preview(reviewer,[40]).error);
  assert.ok(bets(reviewer).length);
  const tail=combat(2);
  assert.ok(tail.b.hand.includes(39));
  assert.ok(G.preview(tail,[tail.b.hand[1]]).error);
  tail.b.selected=[39];assert.ok(!G.discard(tail));
  tail.b.selected=[];play(tail,[39],false);G.advance(tail);assert.ok(bets(tail).length);
  const dean=combat(3,[8]);
  dean.b.selected=dean.b.hand.slice();dean.tarot=[15];
  assert.ok(!G.use(dean,0)&&!G.discard(dean)&&!dean.b.left);
  assert.ok(G.preview(combat(4),[1]).error);
  for(const a of [[1,8],[1,8,14]])assert.ok(G.preview(combat(5),a).error);
  const quiet=hand(combat(6,[0]));
  quiet.tarot=[12,14];assert.ok(!G.use(quiet,0,41)&&!G.use(quiet,1));
  quiet.b.selected=[41];G.play(quiet);assert.ok(!G.hint(quiet));
  const audit=hand(combat(7,[1,8]));
  assert.equal(audit.b.left,2);assert.equal(G.preview(audit,[41]).damage,'30');
  assert.ok(!G.move(audit,'jokers',1,0));
  const round=hand(combat(8,[1]));round.levels[41]=3;
  assert.equal(G.preview(round,[41]).damage,'30');
  for(const id of [9,10]){
    const r=hand(combat(id));
    for(const n of [1,2,3]){
      r.b.turns=n;
      assert.equal(G.preview(r,[41]).damage,n===(id===10?3:1)?'5':'10');
    }
  }
  const pause=hand(combat(11,[8]));
  assert.equal(pause.b.left,1);pause.tarot=[15];pause.b.selected=[39];
  assert.ok(G.use(pause,0));pause.b.selected=[40];
  assert.ok(!G.discard(pause));assert.equal(G.preview(pause,[41]).damage,'5');
});
test('Продажи, очередность слотов, завоз, цены, заряд подсказки',()=>{
  const r=hand(combat(-1,[0]));
  r.errors=[41];
  r.b.selected=[41];G.play(r);G.lock(r,['4']);
  assert.ok(G.hint(r));assert.ok(!G.hint(r));
  assert.deepEqual(r.turn.draft,['4']);
  G.finish(r,cards[41].correct[r.turn.index]);assert.equal(r.b.score,'0');
  G.advance(r);
  r.b.hand=[1,2,3,4,5,6];
  play(r,[1,2,3]);G.advance(r);
  assert.equal(r.phase,'shop');assert.equal(r.cost,2);
  r.coins=100;
  const [a,b,c,d]=r.stock;
  assert.ok(a!==b&&c!==d&&a!==0&&b!==0);
  assert.ok(G.buy(r,0)&&!G.buy(r,0));assert.equal(r.stock[0],null);
  assert.ok(G.move(r,'jokers',0,1));assert.equal(r.jokers[1],0);
  const coins=r.coins;G.sell(r,'jokers',1);assert.equal(r.coins,coins+2);
  r.stock[0]=0;G.buy(r,0);assert.ok(r.usedHint);
  G.restock(r);assert.equal(r.cost,3);assert.ok(!r.stock.some(id=>r.jokers.includes(id)));
  G.buy(r,2);r.stock[3]=r.tarot[0];G.buy(r,3);
  assert.equal(r.tarot.length,2);assert.equal(r.tarot[0],r.tarot[1]);
  G.restock(r);assert.ok(!G.buy(r,2));
  r.jokers=[0,1,2,3,4];assert.ok(!G.buy(r,0));
  r.coins=0;assert.ok(!G.restock(r)&&!G.buy(r,1));
  assert.ok(r.errors.includes(41));
});
test('Маг, Луна, Звезда, Соло, Напарник и Копирка',()=>{
  const r=hand(combat(-1,[2,3,6]));
  for(let i=0;i<4;i++){r.tarot=[12];assert.equal(G.use(r,0,39),i<3)}
  assert.equal(G.preview(r,[39]).damage,'150');
  r.tarot=[13,16];assert.ok(G.use(r,0,1));assert.ok(!G.use(r,0,40,3));
  assert.ok(G.use(r,0,40,2));assert.equal(cards[40].rank,3);
  assert.deepEqual(G.types(r,[39,40]),[1,2]);
  assert.equal(G.preview(r,[39,40],1).damage,'945');
  r.tarot=[16];G.use(r,0,41,2);
  assert.deepEqual(G.types(r,[39,40,41]),[4,5]);
  r.b.selected=[40];G.discard(r);assert.equal(G.rank(r,40),3);
});
test('Отличник и Коллекционер растут только при самостоятельном ответе',()=>{
  const r=hand(combat(3,[0,9,10]));
  play(r,[39],true,true);G.advance(r);
  assert.deepEqual(r.collected,[]);assert.equal(G.preview(r,[40]).damage,'10');
  play(r,[40]);G.advance(r);
  assert.deepEqual(r.collected,[6]);assert.equal(G.preview(r,[41]).damage,'30');
  play(r,[41]);assert.deepEqual(r.collected,[6]);
});
test('Все боссы, в том числе Хвост, имеют допустимые ходы на разных кодах',()=>{
  for(let n=0;n<150;n++){
    assert.notEqual(G.create('start'+n).boss.id,2);
    for(let id=0;id<12;id++){
      const r=combat(id,[],'rule'+n);
      for(let j=0;j<3;j++){
        const best=bets(r)[0];assert.ok(best);
        play(r,best.sel,false);G.advance(r);
      }
      assert.equal(r.phase,'lost');
    }
  }
});
test('Журнал воспроизводит все фазы, сохраняет победу и продолжение',()=>{
  const data=simulate('ML0');
  const r=data.run;
  assert.equal(r.phase,'won');assert.equal(data.records.wins,1);
  assert.equal(new Set(r.excluded).size,16);
  assert.equal(new Set(r.cycle).size,8);
  assert.equal(r.log.reduce((s,x)=>s.add(x.ante+':'+x.blind),new Set()).size,24);
  const copy=A.fresh();
  A.newRun(copy,r.code);
  for(const action of data.actions){
    assert.ok(A.act(copy,...action));
    assert.deepEqual(A.validate(JSON.stringify(copy)),copy);
  }
  assert.deepEqual(data,copy);
  const coins=r.coins,gear=[...r.jokers];
  A.act(data,'advance');assert.equal(r.phase,'shop');
  A.act(data,'advance');assert.equal(r.ante,9);assert.equal(r.coins,coins);
  assert.deepEqual(r.jokers,gear);
  assert.equal(r.cycle.length,1);assert.deepEqual(r.excluded,[]);
  assert.deepEqual(r.goals,['1425','2175','3300']);
  A.act(data,'begin');
  while(r.phase==='hand'){
    A.act(data,'toggle',r.b.hand[0]);A.act(data,'play');A.act(data,'finish',null);A.act(data,'advance');
  }
  assert.equal(r.phase,'lost');assert.ok(r.won&&data.records.wins===1);
  const records=structuredClone(data.records);
  A.newRun(data,'ML0');
  assert.equal(data.records.wins,1);
  assert.deepEqual(data.records.errors,records.errors);
  assert.deepEqual(data.records.solved,records.solved);
  assert.equal(data.run.coins,4);
  assert.equal(data.run.jokers.length,0);
});
test('Целые пороги за пределом безопасного Number и код новой попытки',()=>{
  const r=combat(3);
  r.ante=90;r.phase='shop';r.goals=['99999999999999999999999','100000000000000000000000','300000000000000000000000'];
  G.advance(r);
  assert.equal(r.goals[0],'149999999999999999999999');
  assert.ok(A.codeOk('Сессия_123-1'));
  assert.ok(!A.codeOk('<script>'));
});
test('Защита исходника, отключённое хранилище, импорт и промежуточный ответ',()=>{
  let original='{не JSON', touched=[];
  const storage=A.open(()=>({getItem:key=>{touched.push(key);return original},setItem(){assert.fail('write')}}));
  assert.ok(storage.blocked);
  A.newRun(storage.data,'Ж');storage.save();
  assert.equal(storage.original,original);
  assert.deepEqual(touched,['ml-roguelike-v1']);
  const off=A.open(()=>{throw Error('disabled')});assert.ok(off.blocked);
  const d=A.fresh();A.newRun(d,'R6');A.act(d,'begin');
  A.act(d,'toggle',41);A.act(d,'play');d.run.turn.draft=['5/'];
  assert.deepEqual(A.validate(JSON.stringify(d)),d);
  const broken=structuredClone(d);
  broken.run.coins++;
  assert.throws(()=>A.validate(JSON.stringify(broken)));
  broken.run.coins--;broken.run.turn.order.reverse();
  assert.throws(()=>A.validate(JSON.stringify(broken)));
  assert.throws(()=>A.validate('{"version":1}'));
  assert.throws(()=>A.validate('null'));
  off.replace(JSON.stringify(d));assert.deepEqual(off.data,d);
  A.act(d,'lock',['5']);A.act(d,'finish',d.run.turn.order.find(x=>x.endsWith('0')||x.endsWith('4')));
  assert.deepEqual(A.validate(JSON.stringify(d)),d);
  A.practice(d,41);assert.deepEqual(A.validate(JSON.stringify(d)),d);
});
test('У разных кодов нет повторов боссов в цикле и зацикленных раздач',()=>{
  const bosses=new Set(),wins=new Set();
  for(let i=0;i<100;i++){
    const r=simulate('ML'+i,90).run;
    assert.equal(r.cycle.length,new Set(r.cycle).size);
    assert.equal(r.excluded.length,new Set(r.excluded).size);
    r.cycle.forEach(id=>bosses.add(id));
    if(r.phase==='won') wins.add(r.boss.id);
  }
  assert.equal(bosses.size,12);assert.ok(wins.size>=9);
});
