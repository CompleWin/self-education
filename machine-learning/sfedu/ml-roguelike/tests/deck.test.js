'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {cards,suits}=require('../bank');
const E=require('../exam');
const katex=require('../vendor/katex/katex.min.js');

test('48 номеров, уникальные пары, страницы и формулы',()=>{
  assert.equal(Object.keys(cards).length,48);
  assert.equal(new Set(Object.values(cards).map(c=>c.suit+':'+c.rank)).size,48);
  assert.deepEqual(Object.values(cards).filter(c=>c.pages.length===2).map(c=>c.id),[6,17,23,29,34,43,47]);
  for(let n=1;n<=48;n++){
    const c=cards[n];
    assert.equal(suits[c.suit][c.rank+1],n);
    assert.ok(c.prompt.length>90&&c.solution&&c.brief&&c.source);
    assert.equal(c.sets.length,2);
    assert.equal(new Set(c.sets.flat().map(x=>x.text)).size,8);
    for(const text of [c.prompt,c.solution,...c.fields.flatMap(f=>f.options?.map(o=>o.text)||[])]){
      const rest=text.replace(/(\${1,2})(.+?)\1/g,(_,sep,tex)=>{
        katex.renderToString(tex,{throwOnError:true,strict:'error'});
        return '';
      });
      assert.ok(!rest.includes('$'),'Парность разделителей № '+n);
    }
  }
  assert.ok(cards[18].prompt.includes('4{,}065'));
  assert.ok(cards[23].prompt.includes('6&2&0&0'));
  assert.ok(cards[45].prompt.includes('}_{m^2-t}'));
});
test('Синтаксис чисел, границы допуска и точность целых',()=>{
  for(const s of ['1/2','−2/-4','5e-1',' +0,50 ','0.5','.5','1 / 2'])
    assert.ok(E.matches({type:'number',key:'1/2',eps:'0'},s),s);
  for(const s of ['', ' ', '1/0','3/−0','1.2.3','2 руб','Infinity','NaN','0xf','1e400','2e','5.1/2','1/3/2','1+2','1e-100000','2,1.3'])
    assert.equal(E.parse(s),null,s);
  assert.ok(!E.matches(cards[41].fields[0],'5.000000000000000000001'));
  for(const c of Object.values(cards)){
    for(const f of c.fields.filter(f=>Number(f.eps))){
      const [a,b]=E.parse(f.key),[e,d]=E.parse(f.eps);
      for(const sign of [-1n,1n]){
        const end=(a*d+sign*e*b)*10n;
        assert.ok(E.matches(f,end+'/'+(b*d*10n)));
        assert.ok(!E.matches(f,(end+sign)+'/'+(b*d*10n)));
      }
    }
  }
});
for(const q of Object.values(cards)){
  test('№ '+q.id+' · результат, неверный результат, все доводы',()=>{
    for(const index of [0,1]){
      const reasons=q.sets[index];
      assert.equal(reasons.length,4);
      assert.equal(reasons.filter(o=>!o.why).length,1);
      const values=q.fields.map(f=>f.type==='set'?f.key.slice().reverse():f.key);
      const start=()=>E.start(q.id,a=>a.reverse(),index);
      const t=start();
      assert.ok(!E.grade(t,q.correct[index]));
      assert.ok(!E.lock(t,[]));
      assert.ok(E.lock(t,values));
      assert.ok(!E.lock(t,values));
      assert.ok(E.grade(t,q.correct[index]));
      assert.ok(t.ok);
      assert.ok(!E.grade(t,null));
      for(const opt of reasons.filter(o=>o.why)){
        const bad=start();
        E.lock(bad,values);E.grade(bad,opt.id);
        assert.equal(bad.ok,false);
        assert.equal(bad.right,false);
      }
      for(const [i,f] of q.fields.entries()){
        const wrong=values.slice();
        wrong[i]=f.type==='set'?[]:f.type==='one'?f.options.find(o=>o.id!==f.key).id:'-999999';
        const bad=start();
        assert.ok(E.lock(bad,wrong));
        E.grade(bad,q.correct[index]);
        assert.equal(bad.ok,false);
        assert.deepEqual(bad.order,t.order);
      }
    }
  });
}
test('Численные ключи по независимым вычислениям',()=>{
  const check=(n,x,i=0)=>assert.ok(E.matches(cards[n].fields[i],String(x)),'№ '+n+': '+x);
  check(1,.5);
  const bound=s=>2*Math.exp(-4096/2*(Math.log(.8/.2)/16)**2/(2-2*s));
  check(3,bound(0)/bound(.75));
  const pairs=k=>k*(k-1)/2;
  check(4,1-(pairs(103000)-pairs(100000))*2*Math.exp(-.005*4096));
  check(6,1);
  check(6,Array.from({length:8},(_,v)=>[1,2,4].map(bit=>v&bit?Math.sqrt(5):Math.sqrt(2)))
    .filter(x=>Math.max(...x)<=1.5*Math.min(...x)).length/8,1);
  let d=1;
  while(2*Math.hypot(6/Math.sqrt(d))>.25-2*4/Math.sqrt(d)) d++;
  check(8,d);
  check(12,[10,5,1].reduce((s,c,i)=>s+c*(1/3)**(i+3)*(2/3)**(2-i),0));
  const x=new Float64Array(4096);
  x[136]=98;x[2048]=14;
  function mse(x){
    const step=Math.max(...x.map(Math.abs))/7;
    return x.reduce((s,v)=>s+(v-step*Math.round(v/step))**2,0)/x.length;
  }
  const direct=mse(x);
  for(let len=1;len<x.length;len*=2)
    for(let i=0;i<x.length;i+=len*2)
      for(let j=i;j<i+len;j++){
        const a=x[j], b=x[j+len];
        x[j]=a+b;x[j+len]=a-b;
      }
  check(13,mse(x.map(z=>z/64))-direct);
  const overlap=(g,t)=>(t*t-g)/(t*(t+g));
  let lo=1,hi=4;
  for(let i=0;i<50;i++){
    const mid=(lo+hi)/2;
    if(overlap(4/mid,4)<overlap(.25,1))lo=mid;else hi=mid;
  }
  check(17,hi);
  check(19,1-Math.log(16/256)/Math.log(4));
  const H=[[6,2,0,0],[2,2,0,0],[0,0,2,0],[0,0,0,6]];
  const M=H.flat().reduce((s,x)=>s+x*x,0)/4;
  const dot=(u,v)=>u.reduce((s,x,i)=>s+x*v[i],0);
  const probes=Array.from({length:16},(_,n)=>{
    const v=H.map((_,i)=>n&(1<<i)?.5:-.5), w=H.map(row=>dot(v,row));
    return {a:dot(v,w)**2,b:dot(w,w)};
  });
  let diff=0;
  for(const x of probes) for(const y of probes) diff+=((x.a+y.a)/2-M)**2-(x.b-M)**2;
  check(23,diff/256);
  check(28,16*(1/16)**2);
  check(32,2);check(32,(-4+1-1)/2,1);
  check(33,3-1);
  check(34,(1+2*8)/(1+2**2));
  check(35,1.5);
  function pred(m){
    const k=m+1,det=(k+1)**2-k**2;
    return (2*(k+1-2*k)+(-k+2*(k+1)))/det;
  }
  let m=1;
  while(pred(m)*pred(0)>=0)m++;
  check(40,m);
  let k=1;
  while(1+2**2+4**2/k+4>=3**2+4)k++;
  check(41,k);
  check(43,1+2**2);check(44,1/100);check(47,4**.5/4);
});
