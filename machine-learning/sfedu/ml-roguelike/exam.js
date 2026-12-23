const Exam = ((bank)=>{
  'use strict';
  const {cards}=bank;
  // Десятичные числа сравниваем как дроби, включая обе границы допуска.
  function parse(value) {
    if(typeof value !== 'string'||value.length>100) return null;
    const s = value.trim().replaceAll('−','-').replace(',','.');
    const f = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(s);
    if(f) {
      const n = BigInt(f[1]), d = BigInt(f[2]);
      return !d ? null : d<0n ? [-n,-d] : [n,d];
    }
    const m = /^([+-]?)(\d+(?:\.\d*)?|\.\d+)(?:[eE]([+-]?\d+))?$/.exec(s);
    if(!m || !Number.isFinite(Number(s)) || Math.abs(Number(m[3]||0))>1000) return null;
    const places = (m[2].split('.')[1]||'').length-Number(m[3]||0);
    const n = BigInt(m[1]+m[2].replace('.',''));
    return places<0 ? [n*10n**BigInt(-places),1n] : [n,10n**BigInt(places)];
  }
  function matches(field, value) {
    if(field.type==='set') return Array.isArray(value) && value.length===field.key.length &&
      field.key.every(x=>value.includes(x));
    if(field.type==='maybe'&&(value==='none'||field.key==='none')) return value===field.key;
    if(field.type!=='number'&&field.type!=='maybe') return value===field.key;
    const pair = parse(value);
    if(!pair) return false;
    const [a,b]=pair, [c,d]=parse(field.key), [e,f]=parse(field.eps);
    const delta = (a*d-b*c)*f;
    return (delta<0n?-delta:delta)<=e*b*d;
  }
  function valid(f,v) {
    const has = x=>f.options.some(o=>o.id===x);
    if(f.type==='number'||f.type==='maybe') return !!parse(v)||f.type==='maybe'&&v==='none';
    if(f.type==='set') return Array.isArray(v)&&new Set(v).size===v.length&&v.every(has);
    return has(v);
  }
  function start(id,shuffle,index) {
    const q=cards[id];
    return {id,index,options:q.fields.map(f=>shuffle((f.options||[]).map(o=>o.id))),
      order:shuffle(q.sets[index].map(o=>o.id)),draft:q.fields.map(()=>''),locked:false,hint:false};
  }
  function lock(t,values) {
    const fs=cards[t.id].fields;
    if(t.locked||t.done||!Array.isArray(values)||values.length!==fs.length||!fs.every((f,i)=>valid(f,values[i]))) return false;
    t.draft=structuredClone(values);
    t.locked=true;
    return true;
  }
  function grade(t,reason) {
    if(t.done||reason!==null&&(!t.locked||!t.order.includes(reason))) return false;
    const q=cards[t.id];
    t.reason=reason;
    t.results=q.fields.map((f,i)=>t.locked&&matches(f,t.draft[i]));
    t.right=reason===q.correct[t.index];
    t.ok=t.right&&t.results.every(Boolean);
    t.done=true;
    return true;
  }
  return {parse,matches,valid,start,lock,grade};
})(typeof module!=='undefined'?require('./bank.js'):Bank);
if(typeof module!=='undefined') module.exports=Exam;
