const Archive = ((G,E,B)=>{
  'use strict';
  const key='ml-roguelike-v1';
  const fresh=()=>({version:1,settings:{sound:true,motion:true,speed:1},
    records:{best:'0',wins:0,attempts:0,ante:0,errors:[],solved:[],visits:{}},run:null,actions:[],practice:null});
  const methods={
    begin:G.begin, toggle:G.toggle, discard:r=>G.discard(r), play:G.play, hint:G.hint, lock:G.lock, finish:G.finish,
    advance:G.advance, buy:G.buy, sell:G.sell, restock:G.restock, move:G.move, use:G.use,
    correct(r,id){
      if(!r.errors.includes(id)) return false;
      r.errors=r.errors.filter(x=>x!==id);
      return true;
    },
    pick(r,c){
      if(r.phase!=='hand'||!G.types(r).includes(c)||!G.allowed(r,c)) return false;
      r.b.pick=c;
      return true;
    }
  };
  function record(data,t){
    const p=data.records;
    p.visits[t.id]=(p.visits[t.id]||0)+1;
    if(t.ok&&!t.hint){
      p.errors=p.errors.filter(x=>x!==t.id);
      if(!p.solved.includes(t.id)) p.solved.push(t.id);
    }else if(!t.ok&&!p.errors.includes(t.id)) p.errors.push(t.id);
  }
  function newRun(data,code){
    data.run=G.create(code);
    data.practice=null;
    data.actions=[];
    data.records.attempts++;
    data.records.ante=Math.max(data.records.ante,1);
  }
  function act(data,method,...args) {
    const r=data.run, p=data.records;
    if(!r||!Object.hasOwn(methods,method)||!methods[method](r,...args)) return false;
    data.actions.push([method,...args]);
    p.ante=Math.max(p.ante,r.ante);
    if(method==='finish'){
      record(data,r.turn);
      if(BigInt(r.best)>BigInt(p.best)) p.best=r.best;
      if(r.ante===8&&r.blind===2&&r.turn.outcome==='win') p.wins++;
    }
    return true;
  }
  function practice(data,id) {
    const rng={rng:Math.floor(Math.random()*4294967296)};
    data.practice=E.start(id,a=>G.shuffle(rng,a),(data.records.visits[id]||0)%2);
  }
  function check(condition){
    if(!condition) throw Error('Сохранение повреждено или создано в другой версии.');
  }
  const nat=n=>Number.isSafeInteger(n)&&n>=0;
  const codeOk=s=>typeof s==='string'&&/^[a-zа-яё0-9_-]{1,32}$/iu.test(s);
  function draftOK(t) {
    const fields=B.cards[t.id].fields;
    return Array.isArray(t.draft)&&fields.length===t.draft.length&&fields.every((f,i)=>{
      const v=t.draft[i];
      return v===''||(['maybe','number'].includes(f.type)&&typeof v==='string'&&v.length<=100)||E.valid(f,v);
    });
  }
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function validate(raw) {
    const d=JSON.parse(raw);
    check(d&&d.version===1&&Array.isArray(d.actions));
    const s=d.settings,p=d.records;
    check(typeof s.sound==='boolean'&&typeof s.motion==='boolean'&&[1,2,4].includes(s.speed));
    check(nat(p.wins)&&nat(p.attempts)&&nat(p.ante)&&p.wins<=p.attempts&&typeof p.best==='string'&&/^\d+$/.test(p.best));
    for(const a of [p.errors,p.solved]) check(Array.isArray(a)&&a.every(x=>G.ids.includes(x))&&new Set(a).size===a.length);
    check(p.visits&&Object.entries(p.visits).every(([k,n])=>G.ids.includes(+k)&&nat(n)));
    if(d.run!==null){
      check(codeOk(d.run.code));
      const r=G.create(d.run.code);
      for(const action of d.actions){
        check(Array.isArray(action)&&action.length<=4);
        const [method,...args]=action;
        check(typeof method==='string'&&Object.hasOwn(methods,method)&&methods[method](r,...args));
      }
      // До фиксации хранится даже недописанная дробь. Она не влияет на жеребьёвку.
      if(r.turn&&!r.turn.locked){
        r.turn.draft=d.run.turn.draft;
        check(draftOK(r.turn));
      }
      check(same(r,d.run));
    }else check(!d.actions.length);
    if(d.practice!==null){
      const t=d.practice;
      check(G.ids.includes(t.id)&&[0,1].includes(t.index)&&draftOK(t));
      const orders=[...t.options,t.order];
      const clone=E.start(t.id,list=>{
        const order=orders.shift();
        check(Array.isArray(order)&&same(order.slice().sort(),list.slice().sort()));
        return order;
      },t.index);
      clone.draft=t.draft;
      if(t.locked) check(E.lock(clone,t.draft));
      if(t.done) check(E.grade(clone,t.reason));
      check(same(t,clone));
    }
    return d;
  }
  function open(getStore) {
    let store,raw,blocked=false,data=fresh();
    try{
      store=getStore();
      raw=store.getItem(key);
      if(raw!==null) data=validate(raw);
    }catch{blocked=true}
    return {
      get data(){return data},
      get blocked(){return blocked},
      get original(){return raw},
      save(){
        if(!blocked) try{store.setItem(key,JSON.stringify(data))}catch{blocked=true}
      },
      replace(json){
        data=validate(json);
        this.save();
      }
    };
  }
  return {key,fresh,act,newRun,record,practice,codeOk,validate,open};
})(typeof module!=='undefined'?require('./game.js'):Game,typeof module!=='undefined'?require('./exam.js'):Exam,typeof module!=='undefined'?require('./bank.js'):Bank);
if(typeof module!=='undefined') module.exports=Archive;
