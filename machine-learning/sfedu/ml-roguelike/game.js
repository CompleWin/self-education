const Game = ((bank,exam)=>{
  'use strict';
  const {cards,suits}=bank;
  const ids = Array.from({length:48},(_,i)=>i+1);
  const combos=['Одна карта','Пара','Дуэт','Стрит','Тройка','Флеш','Стрит-флеш'];
  const base=[1,2,3,3,5,7,15];
  const goals=[[50,90,140],[90,140,220],[140,220,320],[200,320,480],[300,460,700],[450,700,1050],[650,1000,1550],[950,1450,2200]];
  const bosses=[
    ['Кафедра','Поставь карту нужной масти. Спросят только эту масть.'],
    ['Рецензент','Нельзя повторить прошлую комбинацию.'],
    ['Хвост','Начни с отмеченной карты. Сбрасывать её нельзя.'],
    ['Декан','Сбросы запрещены.'],
    ['Устный экзамен','Одиночные карты запрещены.'],
    ['Плагиат','Пары и тройки одного ранга запрещены.'],
    ['Тишина','Таро и подсказки запрещены.'],
    ['Аудитор','Крайний справа джокер отключён.'],
    ['Округление','Каждый билет даёт только 10 фишек.'],
    ['Опоздание','На третьем ходу урон вдвое меньше.'],
    ['Комиссия','На первом ходу урон вдвое меньше.'],
    ['Перерыв','Один сброс. После него урон вдвое меньше.']
  ];
  const items=[
    ['Шпаргалка',5,'Покажи решение раз за анте. Половина урона, без зачёта.'],
    ['Староста',5,'+20 фишек к ставке.'],
    ['Соло',4,'+5 к множителю одиночной карты.'],
    ['Напарник',5,'×3 за пару или дуэт.'],
    ['Лестница',6,'×2 за стрит или стрит-флеш.'],
    ['Землячество',6,'×3 за две или три карты одной масти.'],
    ['Копирка',6,'×3 за пару или тройку одного ранга.'],
    ['Экстерн',7,'×2 до первого сброса в бою.'],
    ['Запасной билет',4,'+1 сброс в начале боя. Максимум три.'],
    ['Отличник',7,'×2 после самостоятельного ответа в этом бою.'],
    ['Коллекционер',8,'+0,5 к коэффициенту за каждую новую масть, решённую самостоятельно. Действует со следующего хода.'],
    ['Дедлайн',5,'×4 на третьем ходу.'],
    ['Маг',2,'+5 фишек одному билету до конца забега. До трёх раз на билет.'],
    ['Звезда',3,'+1 к множителю комбинации до конца забега.'],
    ['Солнце',3,'×3 к следующей ставке. Ошибка тоже тратит эффект.'],
    ['Колесо',2,'Замени выбранные билеты. Считается сбросом, сохраняет обычный заряд.'],
    ['Луна',3,'Смени ранг билета, пока он в руке.']
  ];
  const addUnique=(a,x)=>{if(!a.includes(x)) a.push(x)};
  const without=(a,x)=>a.filter(v=>v!==x);
  const suit=id=>cards[id].suit;
  function roll(r,n) {
    // Mulberry32. Состояние меняется только от действий в забеге.
    let z=r.rng=(r.rng+0x6D2B79F5)>>>0;
    z=Math.imul(z^z>>>15,z|1);
    z^=z+Math.imul(z^z>>>7,z|61);
    return Math.floor(((z^z>>>14)>>>0)/4294967296*n);
  }
  function shuffle(r,list) {
    const a=list.slice();
    for(let i=a.length-1;i>0;i--){
      const j=roll(r,i+1);
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function create(code) {
    let rng=2166136261;
    for(const c of code) rng=Math.imul(rng^c.charCodeAt(0),16777619)>>>0;
    const r={code,rng,ante:0,coins:4,jokers:[],tarot:[],collected:[],levels:Array(49).fill(0),
      boost:base.map(()=>0),seen:{},solved:[],errors:[],missed:[],log:[],best:'0',won:false};
    nextAnte(r);
    return r;
  }
  function nextAnte(r) {
    r.ante++;
    r.blind=0;
    r.usedHint=false;
    if(r.ante%8===1){r.excluded=[];r.cycle=[]}
    r.goals=goals[r.ante-1]?.map(String) || r.goals.map(x=>String((BigInt(x)*3n+1n)/2n));
    const pool=ids.filter(id=>!r.excluded.includes(id));
    const tails=r.errors.filter(id=>pool.includes(id));
    const choices=bosses.map((_,i)=>i).filter(i=>!r.cycle.includes(i)&&(i!==2||tails.length));
    const id=choices[roll(r,choices.length)];
    r.boss={id};
    r.cycle.push(id);
    if(id===0){
      const available=suits.map((_,i)=>i).filter(s=>pool.filter(n=>suit(n)===s).length>=4);
      r.boss.suit=available[roll(r,available.length)];
    }
    if(id===2) r.boss.tail=tails[roll(r,tails.length)];
    r.phase='route';
  }
  const boss=r=>r.blind===2?r.boss.id:-1;
  const active=r=>boss(r)===7?r.jokers.slice(0,-1):r.jokers;
  const target=r=>BigInt(r.goals[r.blind]);
  const rank=(r,id)=>r.b.temp[id]||cards[id].rank;
  const special=(r,n)=>boss(r)===0&&suit(n)===r.boss.suit;
  function begin(r) {
    if(r.phase!=='route') return false;
    const pool=shuffle(r,ids.filter(n=>r.blind!==2||!r.excluded.includes(n)));
    const b=r.b={hand:Array(6).fill(null),selected:[],temp:{},deck:pool.filter(n=>!special(r,n)),
      queue:pool.filter(n=>special(r,n)),score:'0',passed:[],turns:3,discards:0,
      left:boss(r)===3?0:boss(r)===11?1:active(r).includes(8)?3:2,last:null,prev:false,sun:false};
    if(boss(r)===2){
      b.hand[0]=r.boss.tail;
      b.deck=without(b.deck,r.boss.tail);
    }
    fill(r);
    return true;
  }
  function fill(r) {
    const b=r.b;
    let needed=2-b.hand.filter(n=>n&&special(r,n)).length;
    b.hand=b.hand.map(n=>n || (needed-->0&&boss(r)===0?b.queue.shift():b.deck.shift()));
    if(!b.hand.every(Boolean)) throw Error('Колода пуста');
    r.phase='hand';
    r.turn=null;
  }
  function remove(r,asked) {
    const b=r.b,back=[];
    b.hand=b.hand.map(n=>{
      if(!b.selected.includes(n)) return n;
      delete b.temp[n];
      if(n!==asked&&special(r,n)) back.push(n);
      return null;
    });
    b.selected=[];
    b.queue.push(...back);
    delete b.pick;
  }
  function toggle(r,id) {
    if(r.phase!=='hand'||!r.b.hand.includes(id)) return false;
    const b=r.b;
    b.selected=b.selected.includes(id)?without(b.selected,id):[...b.selected,id];
    delete b.pick;
    return true;
  }
  function discardError(r,wheel=false) {
    const b=r.b,sel=b.selected;
    if(!sel.length) return 'Выбери карты';
    if(boss(r)===3||b.discards>=(boss(r)===11?1:3)||(!wheel&&!b.left)) return 'Нет сбросов';
    if(wheel&&boss(r)===6) return 'Таро запрещены';
    if(boss(r)===2&&sel.includes(r.boss.tail)) return 'Билет № '+r.boss.tail+' закреплён';
    if(sel.filter(n=>special(r,n)).length>b.queue.length) return 'Можно заменить карт нужной масти: '+b.queue.length;
    return '';
  }
  function discard(r,wheel=false) {
    if(r.phase!=='hand'||discardError(r,wheel)) return false;
    r.b.discards++;
    r.b.left=Math.min(3-r.b.discards,r.b.left-(wheel?0:1));
    if(boss(r)===11) r.b.left=0;
    remove(r);
    fill(r);
    return true;
  }
  function types(r,sel=r.b.selected) {
    if(sel.length===1) return [0];
    if(sel.length!==2&&sel.length!==3) return [];
    const ranks=sel.map(n=>rank(r,n)).sort();
    const same=ranks[0]===ranks.at(-1), flush=sel.every(n=>suit(n)===suit(sel[0]));
    if(sel.length===2) return [same&&1,flush&&2].filter(Boolean);
    if(ranks[0]+1===ranks[1]&&ranks[1]+1===ranks[2]) return [flush?6:3];
    return [same&&4,flush&&5].filter(Boolean);
  }
  function allowed(r,c) {
    return !(boss(r)===1&&c===r.b.last||boss(r)===4&&c===0||boss(r)===5&&[1,4].includes(c));
  }
  function preview(r,sel=r.b.selected,pick=r.b.pick) {
    const b=r.b,rule=boss(r),choices=types(r,sel).filter(c=>allowed(r,c));
    const eligible=sel.filter(n=>rule!==0||special(r,n));
    const error=!sel.length?'Выбери 1–3 билета':!types(r,sel).length?'Сними лишнюю карту или сбрось':
      !eligible.length?'Нужна масть «'+suits[r.boss.suit][0]+'»':
      rule===2&&b.turns===3&&!sel.includes(r.boss.tail)?'Добавь № '+r.boss.tail:
      !choices.length?bosses[rule][1]:'';
    if(error) return {error,choices,eligible};
    const c=choices.includes(pick)?pick:choices[0];
    const steps=sel.map(id=>({name:'№ '+id,op:'+',value:10+(rule===8?0:5*r.levels[id])}));
    const js=active(r);
    if(js.includes(1)) steps.push({name:items[1][0],op:'+',value:20});
    const chips=steps.reduce((s,x)=>s+x.value,0);
    const mult=base[c]+r.boost[c]+(c===0&&js.includes(2)?5:0);
    steps.push({name:combos[c],op:'×',value:base[c]+r.boost[c]});
    if(c===0&&js.includes(2)) steps.push({name:items[2][0],op:'+×',value:5});
    const factors=[];
    const oneSuit=sel.length>=2&&sel.every(n=>suit(n)===suit(sel[0]));
    for(const j of js){
      const value=[0,0,0,[1,2].includes(c)&&3,[3,6].includes(c)&&2,oneSuit&&3,[1,4].includes(c)&&3,
        !b.discards&&2,0,b.prev&&2,1+r.collected.length/2,b.turns===1&&4][j];
      if(value) factors.push({name:items[j][0],op:'×',value});
    }
    if(b.sun) factors.push({name:items[14][0],op:'×',value:3});
    if(rule===9&&b.turns===1||rule===10&&b.turns===3||rule===11&&b.discards)
      factors.push({name:bosses[rule][0],op:'×',value:0.5});
    let num=BigInt(chips)*BigInt(mult),den=1n;
    for(const x of factors){num*=BigInt(2*x.value);den*=2n}
    const formula='('+steps.filter(s=>s.op==='+').map(x=>x.value).join(' + ')+') × ('+
      [base[c],r.boost[c],c===0&&js.includes(2)?5:0].filter(Boolean).join(' + ')+')'+factors.map(x=>' × '+x.value).join('');
    return {choices,eligible,c,chips,mult,steps:[...steps,...factors],formula,damage:String(num/den),factors};
  }
  function play(r) {
    if(r.phase!=='hand') return false;
    const bet=preview(r);
    if(bet.error) return false;
    const id=bet.eligible[roll(r,bet.eligible.length)];
    const index=r.seen[id]===undefined?roll(r,2):1-r.seen[id];
    r.seen[id]=index;
    r.turn={...exam.start(id,a=>shuffle(r,a),index),bet,played:r.b.selected.slice()};
    r.b.turns--;
    r.b.last=bet.c;
    r.b.sun=false;
    r.phase='result';
    return true;
  }
  function hint(r) {
    if(!['result','reason'].includes(r.phase)||r.usedHint||boss(r)===6||!active(r).includes(0)) return false;
    r.usedHint=r.turn.hint=true;
    return true;
  }
  function lock(r,values) {
    if(r.phase!=='result'||!exam.lock(r.turn,values)) return false;
    r.phase='reason';
    return true;
  }
  function status(r) {
    const points=BigInt(r.b.score)>=target(r),answers=r.blind!==2||r.b.passed.length>=2;
    return points&&answers?'win':r.b.turns===0?'loss':'more';
  }
  function finish(r,reason) {
    if(!['result','reason'].includes(r.phase)||!exam.grade(r.turn,reason)) return false;
    const t=r.turn,b=r.b;
    const damage=t.ok?BigInt(t.bet.damage)/(t.hint?2n:1n):0n;
    t.damage=String(damage);
    t.formula=t.bet.formula+(t.hint?' × 0.5':'')+(t.ok?'':' × 0')+' = '+damage;
    b.score=String(BigInt(b.score)+damage);
    if(damage>BigInt(r.best)) r.best=t.damage;
    b.prev=t.ok&&!t.hint;
    if(b.prev){
      addUnique(b.passed,t.id);
      addUnique(r.solved,t.id);
      r.errors=without(r.errors,t.id);
      if(active(r).includes(10)) addUnique(r.collected,suit(t.id));
    }else if(!t.ok){
      addUnique(r.errors,t.id);
      addUnique(r.missed,t.id);
    }
    remove(r,t.id);
    t.outcome=status(r);
    t.reward=0;
    if(t.outcome==='win'){
      t.reward=3+r.blind+b.turns;
      r.coins+=t.reward;
      if(r.blind===2){
        r.excluded.push(...b.passed.slice(0,2));
        if(r.ante===8) r.won=true;
      }
    }
    r.log.push({ante:r.ante,blind:r.blind,id:t.id,played:t.played,c:t.bet.c,ok:t.ok,hint:t.hint,formula:t.formula});
    r.phase='review';
    return true;
  }
  function stock(r) {
    const draw=(lo,hi)=>shuffle(r,items.map((_,i)=>i).filter(i=>i>=lo&&i<hi&&!r.jokers.includes(i))).slice(0,2);
    r.stock=[...draw(0,12),...draw(12,17)];
  }
  function shop(r) {
    r.phase='shop';
    r.cost=2;
    stock(r);
  }
  function advance(r) {
    if(r.phase==='review'){
      if(r.turn.outcome==='more') fill(r);
      else if(r.turn.outcome==='loss') r.phase='lost';
      else if(r.ante===8&&r.blind===2) r.phase='won';
      else shop(r);
    }else if(r.phase==='won') shop(r);
    else if(r.phase==='shop'){
      delete r.stock;
      delete r.cost;
      delete r.b;
      r.turn=null;
      if(r.blind===2) nextAnte(r);
      else {r.blind++;r.phase='route'}
    }else return false;
    return true;
  }
  function restock(r){
    if(r.phase!=='shop'||r.coins<r.cost) return false;
    r.coins-=r.cost++;
    stock(r);
    return true;
  }
  const rowFor=i=>i<12?'jokers':'tarot';
  function buy(r,i){
    if(r.phase!=='shop'||!Number.isInteger(i)||r.stock[i]==null) return false;
    const id=r.stock[i], row=r[rowFor(id)], price=items[id][1];
    if(row.length>=(id<12?5:2)||price>r.coins||r.jokers.includes(id)) return false;
    r.coins-=price;
    row.push(id);
    r.stock[i]=null;
    return true;
  }
  function sell(r,key,i) {
    if(r.phase!=='shop'||!['jokers','tarot'].includes(key)||!Number.isInteger(i)||r[key][i]==null) return false;
    const [item]=r[key].splice(i,1);
    if(item===10) r.collected=[];
    r.coins+=Math.floor(items[item][1]/2);
    return true;
  }
  function move(r,key,i,j){
    if(!(r.phase==='hand'&&['hand','tarot'].includes(key)||r.phase==='shop'&&['jokers','tarot'].includes(key))) return false;
    const a=key==='hand'?r.b.hand:r[key];
    if(![i,j].every(x=>Number.isInteger(x)&&x>=0&&x<a.length)||i===j) return false;
    a.splice(j,0,a.splice(i,1)[0]);
    return true;
  }
  function tarotError(r,i,n,v){
    const id=r.tarot[i];
    if(id==null||!['hand','shop'].includes(r.phase)) return 'Сейчас недоступно';
    if(r.phase==='shop'&&id>13) return 'Только за столом';
    if(r.phase==='hand'&&boss(r)===6) return 'Таро запрещены';
    if(id===12&&(!ids.includes(n)||r.levels[n]>=3)) return 'Выбери билет ниже уровня 3';
    if(id===13&&(!Number.isInteger(n)||!base[n])) return 'Выбери комбинацию';
    if(id===14&&r.b.sun) return 'Солнце уже действует';
    if(id===15) return discardError(r,true);
    if(id===16&&(!r.b.hand.includes(n)||![1,2,3,4,5,6].includes(v)||rank(r,n)===v)) return 'Выбери билет и другой ранг';
    return '';
  }
  function use(r,i,n,v) {
    if(!Number.isInteger(i)||tarotError(r,i,n,v)) return false;
    const [id]=r.tarot.splice(i,1);
    if(id===12) r.levels[n]++;
    if(id===13) r.boost[n]++;
    if(id===14) r.b.sun=true;
    if(id===15) discard(r,true);
    if(id===16){r.b.temp[n]=v;delete r.b.pick}
    return true;
  }
  return {ids,combos,base,goals,bosses,items,roll,shuffle,create,begin,boss,active,target,rank,special,
    toggle,discardError,discard,types,allowed,preview,play,hint,lock,status,finish,advance,restock,rowFor,buy,sell,move,tarotError,use};
})(typeof module!=='undefined'?require('./bank.js'):Bank,typeof module!=='undefined'?require('./exam.js'):Exam);
if(typeof module!=='undefined') module.exports=Game;
