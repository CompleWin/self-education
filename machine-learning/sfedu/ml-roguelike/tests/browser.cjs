// Изолированные профили Chromium. Для запуска нужен playwright-core и установленный Chrome.
'use strict';
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const http=require('node:http');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {simulate}=require('./balance');
const A=require('../save');
const {cards}=require('../bank');
const root=path.resolve(__dirname,'..');
const file=pathToFileURL(path.join(root,'index.html')).href;
const selector=cmd=>'[data-cmd="'+cmd+'"]';
const click=(p,cmd)=>p.locator(selector(cmd)).first().click();
const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('ml-roguelike-v1')));
const errors=[];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function seed(p,code){
  await click(p,'seed');
  await p.fill('#seed input',code);
  await p.keyboard.press('Enter');
}
async function reload(p){
  const before=await state(p);
  await p.reload();
  await click(p,'continue');
  assert.deepEqual(await state(p),before);
}
async function drag(p,source,target){
  const start=await p.locator(source).first().boundingBox(),end=await p.locator(target).first().boundingBox();
  await p.mouse.move(start.x+start.width/2,start.y+start.height/2);
  await p.mouse.down();
  await p.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:10});
  await p.mouse.up();
}
async function page(browser,url=file,size=[1366,768],before,touch=false){
  const context=await browser.newContext({viewport:{width:size[0],height:size[1]},acceptDownloads:true,hasTouch:touch,isMobile:touch});
  if(url===file) await context.setOffline(true);
  if(before) await context.addInitScript(before);
  const p=await context.newPage();
  p.setDefaultTimeout(4500);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',q=>errors.push(q.url()));
  await p.goto(url);
  return p;
}
async function fieldValues(p,q,values){
  for(const [i,f] of q.fields.entries()){
    const x=values[i];
    if(f.type==='number'||f.type==='maybe'){
      if(x==='none') await p.check('input[name=none'+i+']');
      else await p.fill('input[name=f'+i+']',x);
    }else{
      for(const id of Array.isArray(x)?x.length?x:['none']:[x])
        await p.check('input[name=f'+i+'][value="'+id+'"]');
    }
  }
}
async function offline(browser){
  const p=await page(browser,file,[1366,768],()=>{
    localStorage.setItem('ml-quest-v1','untouched');
    const Original=window.AudioContext;
    window.audioCalls=0;
    window.AudioContext=class extends Original{
      createOscillator(){window.audioCalls++;return super.createOscillator()}
    };
  });
  await click(p,'sound');
  await seed(p,'R6');await click(p,'begin');
  assert.equal(await p.evaluate(()=>window.audioCalls),1);
  await click(p,'sound');
  await delay(700);
  assert.ok(await p.evaluate(()=>window.audioCalls)>1);
  const first=(await state(p)).run.b.hand;
  await drag(p,'.ticket[data-slot="0"] .cardFace','.ticket[data-slot="2"]');
  assert.equal((await state(p)).run.b.hand[2],first[0]);
  await drag(p,'.ticket[data-id="39"] .cardFace','.bet');
  assert.deepEqual((await state(p)).run.b.selected,[39]);
  await click(p,'prompt:41');await p.keyboard.press('Escape');
  await p.keyboard.press('5');
  assert.deepEqual((await state(p)).run.b.selected,[39,41]);
  await p.keyboard.press('c');assert.equal(await p.locator('.made').count(),1);await p.keyboard.press('Escape');
  await click(p,'play');await click(p,'skip');
  assert.equal((await state(p)).run.turn.id,41);
  await p.fill('input[name=f0]','5/0');await click(p,'lock');
  assert.ok(await p.textContent('#syntax'));
  await p.fill('input[name=f0]','5,0');await reload(p);
  await click(p,'lock');await reload(p);
  assert.equal(await p.locator('.reason').count(),4);
  await click(p,'reason:41-0');await reload(p);
  const result=(await state(p)).run;
  assert.equal(result.phase,'review');assert.equal(result.coins,9);
  await click(p,'advance');
  await drag(p,'.offer','.jokers .slot');
  assert.equal((await state(p)).run.jokers.length,1);
  await reload(p);
  await click(p,'settings');
  const promise=p.waitForEvent('download');await click(p,'export');
  const download=await promise;
  const raw=fs.readFileSync(await download.path(),'utf8');
  assert.deepEqual(A.validate(raw),await state(p));
  await click(p,'close');await click(p,'advance');
  await click(p,'settings');
  const load=body=>p.setInputFiles('#import',{name:'ticket.json',mimeType:'application/json',buffer:Buffer.from(body)});
  const current=await state(p);
  await load('not json');await p.getByText('Файл не принят').waitFor();
  assert.deepEqual(await state(p),current);
  await click(p,'close');await click(p,'settings');await load(raw);
  await click(p,'replace');
  assert.deepEqual(await state(p),JSON.parse(raw));
  await click(p,'home');await click(p,'new');await click(p,'close');
  assert.deepEqual(await state(p),JSON.parse(raw));
  await seed(p,'R6');await click(p,'confirm:R6');await click(p,'begin');
  assert.deepEqual((await state(p)).run.b.hand,first);
  assert.equal(await p.evaluate(()=>localStorage.getItem('ml-quest-v1')),'untouched');
  await p.context().close();
  console.log('file:// offline, pointer, keys, audio, reload, export, import, repeat OK');
}
async function storage(browser){
  for(const init of [()=>localStorage.setItem('ml-roguelike-v1','{'),()=>Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}})]){
    const p=await page(browser,file,[390,844],init);
    await p.locator('#warning').waitFor();
    await click(p,'new');await click(p,'begin');
    await p.locator('.cardFace').first().click();
    assert.equal(await p.locator('.chosen').count(),1);
    if(await p.locator(selector('backup')).count()) assert.equal(await p.evaluate(()=>localStorage.getItem('ml-roguelike-v1')),'{');
    await p.context().close();
  }
  console.log('Corrupt and disabled storage OK');
}
async function mobile(browser){
  const p=await page(browser,file,[390,844]);
  await click(p,'settings');await click(p,'motion');await click(p,'close');
  await seed(p,'R6');await click(p,'begin');
  assert.equal(await p.locator('.ticket').count(),6);
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth&&new Set(Array.from(document.querySelectorAll('.ticket'),n=>n.offsetTop)).size===2));
  await click(p,'card:26');await click(p,'play');
  assert.equal(await p.locator('.katex-display').count(),1);
  for(let i=0;i<3;i++){
    if(i>0){await p.locator('.cardFace').first().click();await click(p,'play')}
    await click(p,'give');await click(p,'advance');
  }
  const loss=await state(p);
  assert.equal(loss.run.phase,'lost');assert.equal(loss.records.errors.length,3);
  await click(p,'solution:26');await click(p,'close');await click(p,'practice:26');
  await fieldValues(p,cards[26],['0']);await click(p,'lock');
  const t=(await state(p)).practice;
  await click(p,'reason:'+cards[26].correct[t.index]);await click(p,'practiceEnd');
  assert.equal((await state(p)).records.errors.length,2);
  const repaired=(await state(p)).run;
  assert.deepEqual(repaired,{...loss.run,errors:loss.run.errors.filter(n=>n!==26)});
  assert.equal(await p.locator('.report>.repetitions>div').count(),2);
  await click(p,'new');assert.equal((await state(p)).run.phase,'route');
  await p.context().close();
  console.log('Mobile loss, matrix, practice, restart OK');
}
async function touchAndDeck(browser){
  const p=await page(browser,file,[375,667],null,true);
  await click(p,'settings');await click(p,'motion');await click(p,'close');
  await seed(p,'R6');await click(p,'begin');
  const session=await p.context().newCDPSession(p);
  const el=await p.locator('.ticket[data-id="26"] .cardFace').boundingBox();
  const zone=await p.locator('.bet').boundingBox();
  const start=[el.x+el.width/2,el.y+el.height/2],end=[zone.x+zone.width/2,zone.y+zone.height/2];
  const touch=(type,k)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[
    {x:start[0]*(1-k)+end[0]*k,y:start[1]*(1-k)+end[1]*k}
  ]});
  await touch('touchStart',0);
  for(let n=1;n<=12;n++) await touch('touchMove',n/12);
  await touch('touchEnd',1);
  assert.deepEqual((await state(p)).run.b.selected,[26]);
  await p.locator('.cardFace[aria-pressed=true]').tap();
  await p.locator('.cardFace[aria-pressed=true]').waitFor({state:'detached'});
  await delay(350);
  assert.deepEqual((await state(p)).run.b.selected,[]);
  await p.locator('.cardFace').first().tap();
  await delay(350);
  assert.deepEqual((await state(p)).run.b.selected,[26]);
  await p.locator('.cardFace').first().tap();
  await delay(350);
  assert.deepEqual((await state(p)).run.b.selected,[]);
  const d=A.fresh();
  for(const q of Object.values(cards)){
    A.practice(d,q.id);
    await p.evaluate(json=>localStorage.setItem('ml-roguelike-v1',json),JSON.stringify(d));
    await p.reload();
    assert.equal(await p.locator('.katex-error').count(),0);
    assert.ok(await p.evaluate(()=>[document.body,...document.querySelectorAll('.paper,.sheetScroll,.option,.numeric')].every(el=>el.scrollWidth<=el.clientWidth+3)),q.id);
    await fieldValues(p,q,q.fields.map(f=>f.key));await click(p,'lock');
    await click(p,'reason:'+q.correct[d.practice.index]);
    assert.ok(A.validate(JSON.stringify(await state(p))).practice.ok);
    await click(p,'solution:'+q.id+':'+d.practice.index);
    assert.equal(await p.locator('.katex-error').count(),0);
  }
  await p.context().close();
  console.log('Touch drag and all 48 questions in the browser OK');
}
async function full(browser,url){
  const p=await page(browser,url);
  await click(p,'settings');await click(p,'motion');await click(p,'close');
  const model=simulate('ML0'),actual=A.fresh();
  A.newRun(actual,'ML0');
  await seed(p,'ML0');
  for(const action of model.actions){
    const [op,a,b,c]=action;
    switch(op){
      case 'lock': await fieldValues(p,cards[actual.run.turn.id],a);await click(p,'lock');break;
      case 'finish': await click(p,'reason:'+a);break;
      case 'toggle': await click(p,'card:'+a);break;
      case 'sell': await click(p,'item:'+a+':'+b);await click(p,action.join(':'));break;
      case 'use':{
        const id=actual.run.tarot[a];
        await click(p,'item:tarot:'+a);
        await click(p,'confirmUse:'+a+(id===13?':'+b:''));
        await click(p,action.join(':'));break;
      }
      default: await click(p,action.join(':'));
    }
    assert.ok(A.act(actual,...action));
    const d=await state(p);
    assert.deepEqual(d.run,actual.run);
    if(d.run.phase==='hand') assert.equal(await p.locator('.cardFace').count(),6);
    if(d.run.phase==='shop'&&d.run.blind===2) await reload(p);
  }
  assert.equal((await state(p)).run.phase,'won');
  await click(p,'advance');await click(p,'advance');await click(p,'begin');await reload(p);
  const d=await state(p);
  assert.equal(d.run.ante,9);assert.equal(d.records.wins,1);
  await p.context().close();
  console.log('Nested URL: all 24 fights, purchases, bosses, win, ante 9 OK');
}
async function main(){
  const server=http.createServer((req,res)=>{
    const prefix='/courses/ml-roguelike/';
    const rel=decodeURIComponent(req.url.slice(prefix.length));
    const dest=path.resolve(root,rel||'index.html');
    if(!req.url.startsWith(prefix)||!dest.startsWith(root+path.sep)||!fs.existsSync(dest)||!fs.statSync(dest).isFile()){
      res.writeHead(404).end();return;
    }
    const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf'};
    res.writeHead(200,{'Content-Type':mime[path.extname(dest)]||'application/octet-stream'});fs.createReadStream(dest).pipe(res);
  });
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port+'/courses/ml-roguelike/';
    await offline(browser);await storage(browser);await mobile(browser);await touchAndDeck(browser);await full(browser,url);
    assert.deepEqual(errors,[]);
    console.log('Console and resources OK');
  }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
