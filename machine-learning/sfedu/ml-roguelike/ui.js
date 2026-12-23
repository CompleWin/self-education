(()=>{
  'use strict';
  const G=Game, E=Exam, {cards,suits}=Bank, {sign,sprite,icon,colors}=Art;
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const stage=$('#stage'),dialog=$('#dialog');
  const storage=Archive.open(()=>window.localStorage);
  let data=storage.data,r=data.run,home=true,modal=null,fx=null,toastID,drag,importText;
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const fmt=x=>String(x).length>12?String(x).slice(0,3)+'… ×10^'+(String(x).length-3):BigInt(x).toLocaleString('ru');
  const btn=(cmd,body,cls='',attrs='')=>`<button type="button" class="btn ${cls}" data-cmd="${cmd}" ${attrs}>${body}</button>`;
  const label=text=>`aria-label="${esc(text)}" title="${esc(text)}"`;
  const square=(cmd,pic,tip,cls='')=>btn(cmd,icon(pic),'square '+cls,label(tip));
  const dis=blocked=>blocked?' disabled':'';
  const money=n=>`<span class="coins" aria-label="${n} монет">${sprite(17)}${n}</span>`;
  const face=id=>sprite(id,true);
  const title=i=>['Малый блайнд','Большой блайнд',G.bosses[r.boss.id][0]][i];
  const portrait=i=>i===2?r.boss.id:i+12;
  const bossSymbols=['Σ','?','Х','Д','!','=','…','Ø','≈','Ⅲ','Ⅰ','Ⅱ'];
  const seal=i=>`<span class="seal ${i===2?'red':''}" aria-hidden="true">${i===2?bossSymbols[r.boss.id]:i===1?'B':'A'}</span>`;
  const turn=()=>data.practice||r.turn;
  const sound=(name,i)=>Art.sound(name,data.settings.sound,i);
  const kicker=text=>`<div class="kicker">${text}</div>`;
  const soundBtn=()=>square('sound',data.settings.sound?'sound':'mute',data.settings.sound?'Выключить звук':'Включить звук');
  function math(root){
    renderMathInElement(root,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],
      throwOnError:false,strict:'ignore',trust:false});
  }
  function save(){
    storage.save();
    const warning=$('#warning');
    warning.hidden=!storage.blocked;
    if(storage.blocked) warning.innerHTML='Нет автосохранения '+btn('export','Скачать игру','tiny')+
      (storage.original!=null?btn('backup','Скачать исходник','tiny'):'');
  }
  function toast(msg){
    $('#toast').textContent=msg;
    clearTimeout(toastID);
    toastID=setTimeout(()=>$('#toast').textContent='',2900);
  }
  function prompt(id){
    const c=cards[id];
    return `<article class="paper">${c.prompt.split('\n').map(line=>'<p class="'+(line.startsWith('•')?'bullet':'')+'">'+
      esc(line).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')+'</p>').join('')}
      <small>Тренировочные вопросы · с. ${c.pages.join('–')}</small></article>`;
  }
  function front(){
    const resumable=r&&!['lost','won'].includes(r.phase);
    return `<section class="hall" aria-label="Главное меню">
      <div class="glow"></div><div class="dust">${Array.from({length:34},(_,i)=>`<i style="left:${i*37%100}%;top:${(i*53)%99}%;animation-delay:-${i*.49}s"></i>`).join('')}</div>
      <div class="board">
        <h1 aria-label="Последний билет"><span>ПОСЛЕДНИЙ</span><strong>БИЛЕТ</strong></h1>
        <div class="menuRows">
          <div class="primary">${r?btn('continue',icon('play')+(resumable?'Продолжить':'Итоги'),'mint'):''}
          ${btn('new',(r?'':icon('play'))+'Новый забег',r?'blue':'mint')}</div>
          <div class="secondary">${btn('records',icon('trophy')+'Рекорды','violet')}
          ${square('seed','dice','Играть по коду','orange')}${btn('settings',icon('gear')+'Настройки','blue')}</div>
        </div>
      </div>
      <div class="hallTop">${soundBtn()}</div>
    </section>`;
  }
  function rule(){
    const b=r.boss;
    const param=b.id===0?sign(b.suit)+suits[b.suit][0]:b.id===2?'№ '+b.tail:b.id===7&&r.jokers.length?'× '+G.items[r.jokers.at(-1)][0]:'';
    return `<div class="rule">${param?'<b>'+param+'</b> ':''}${G.bosses[b.id][1]}</div>`;
  }
  function top(header,meta=''){
    return `<header class="top">${square('home','back','В меню')}<h2>${header}</h2>${meta}<div class="grow"></div>${money(r.coins)}${square('settings','gear','Настройки')}</header>`;
  }
  function route(){
    return `<section class="scene">${top('Анте '+r.ante+(r.ante<=8?' / 8':''),btn('seedinfo',esc(r.code),'tiny code'))}
      <div class="lineup">${r.goals.map((goal,i)=>`<article class="pass frame ${i===r.blind?'live':i<r.blind?'past':''} ${i===2?'boss':''}">
      ${kicker(['I','II','БОСС'][i])}
      <div class="portrait">${face(portrait(i))}${seal(i)}</div>
      <h3>${title(i)}</h3><div class="goal">${fmt(goal)}</div>
      ${i===2?'<div class="need">2 ответа без подсказки</div>'+rule():'<div class="pay">Награда '+money(3+i)+'</div>'}
      <footer>${i===r.blind?btn('begin',icon('play')+'Войти','mint'):i<r.blind?'<span class="stamp">Сдано</span>':i===2?money(5):icon('next')}</footer>
      </article>`).join('')}</div>
      <div class="row">${btn('help',icon('book')+'Комбинации') }${btn('how','Как играть','blue')}</div></section>`;
  }
  function counter(n){
    return `<div class="digits" aria-label="${n} очков">${String(n).padStart(4,'0').split('').map(v=>'<span>'+v+'</span>').join('')}</div>`;
  }
  function hud(){
    const b=r.b, boss=r.blind===2;
    const points=fx?.type==='count'?fx.total:b.score;
    const left=G.target(r)-BigInt(points);
    const showBoss=boss&&!(left<=0n&&b.passed.length===1);
    return `<aside class="hud frame">
      <div class="hudHead">${square('pause','menu','Меню забега')}<b>Анте ${r.ante}${r.ante<=8?' / 8':''}</b>${soundBtn()}</div>
      <div class="examiner">
        <div class="portrait">${face(portrait(r.blind))}${seal(r.blind)}</div>
        <div><h3>${title(r.blind)}</h3><div class="target">Цель <b>${fmt(G.target(r))}</b></div></div>
      </div>
      <div class="countBox"><small>Очки</small>${counter(String(points).length>8?fmt(points).replaceAll(/\s/g,''):points)}
      <div class="meter"><div style="width:${left<=0?100:Number(BigInt(points)*100n/G.target(r))}%"></div></div>
      <small>${left>0?'Осталось '+fmt(left):'Цель достигнута'}</small></div>
      ${boss?`<div class="bossGoal"><b>Зачёты ${b.passed.length} / 2</b>${showBoss?rule():'Нужен ещё один ответ без подсказки'}</div>`:''}
      <div class="meters"><div>Ходы<b>${b.turns}</b></div><div>Сбросы<b>${b.left}</b></div></div>
      <div class="wallet">${money(r.coins)}${square('log','log','Журнал хода')}${square('how','key','Управление и правила')}</div>
      ${btn('help',icon('book')+'Комбинации','comboBtn violet')}
    </aside>`;
  }
  function relic(id,extra=''){
    return `<span class="relic ${id>=12?'arcane':''} ${extra}">${sprite(id)}</span>`;
  }
  const dragAttr=(key,i)=>`data-drag="${key}" data-pos="${i}"`;
  function rack(key){
    const j=key==='jokers',n=j?5:2,a=r[key],muted=j&&G.boss(r)===7&&r.phase!=='shop';
    return `<section class="rack ${key}" data-zone="${key}">
      <div class="slots">${Array.from({length:n},(_,i)=>a[i]==null?'<div class="slot"></div>':
        `<button type="button" class="slot filled" data-cmd="item:${key}:${i}" ${dragAttr(key,i)} ${label(G.items[a[i]][0]+' · '+G.items[a[i]][2])}>${relic(a[i],muted&&i===a.length-1?'off':'')}
        ${a[i]===10?'<em>×'+(1+r.collected.length/2)+'</em>':a[i]===0&&r.usedHint?'<em>0</em>':''}</button>`).join('')}</div>
      <small>${j?'Джокеры':'Таро'} ${a.length}/${n}</small></section>`;
  }
  function inventory(shop=false){
    return `<div class="inventory">${rack('jokers')}${rack('tarot')}${shop?'':`<button class="deck" type="button" data-cmd="deck" ${label('Остаток колоды')}>${sprite(18)}<small>${r.b.deck.length+r.b.queue.length} карт</small></button>`}</div>`;
  }
  function ticket(id,i,p){
    const q=cards[id],s=q.suit,b=r.b,n=G.rank(r,id),temp=n!==q.rank;
    const on=b.selected.includes(id),flag=G.special(r,id)||G.boss(r)===2&&r.boss.tail===id;
    const chance=on&&!p.error?p.eligible.includes(id)?['','100%','50%','⅓'][p.eligible.length]:'0%':'';
    const intro=q.prompt.replace(/\$[^$]+\$/g,'…').replaceAll('*','').trim().slice(0,34).replace(/…$/, '')+'…';
    return `<div class="ticket ${on?'chosen':''} ${flag?'flag':''}" style="--ink:${colors[s]};--i:${i}" data-id="${id}" data-slot="${i}">
      ${chance?'<span class="chance">'+chance+'</span>':''}
      <button class="cardFace" type="button" data-cmd="card:${id}" aria-pressed="${on}" ${dragAttr('hand',i)}
       aria-label="Билет № ${id}, ${suits[s][0]}, ранг ${n}${chance?', шанс '+chance:''}${flag?', особый билет':''}">
        <span class="ticketTop"><b>${n}</b>${temp?'<s>'+q.rank+'</s>':''}<small>№ ${id}</small></span>
        ${sign(s)}${r.levels[id]?'<em>+'+5*r.levels[id]+'</em>':''}
        <span class="intro">${esc(intro)}</span>
      </button>
      <button type="button" class="read" data-cmd="prompt:${id}" aria-label="Условие № ${id}">${icon('search')}Условие</button>
    </div>`;
  }
  function smallCard(n){
    const s=cards[n].suit;
    return `<span class="mini" style="color:${colors[s]}">${G.rank(r,n)}${sign(s)}</span>`;
  }
  function formula(p){
    return `<div class="formula"><b>${p.chips}</b> × <b>${p.mult}</b>${p.factors.map(x=>`<small title="${x.name}">×${x.value}</small>`).join('')} <span>= ${fmt(p.damage)}</span></div>`;
  }
  function table(){
    const b=r.b,p=G.preview(r),err=G.discardError(r),extra=G.boss(r)===0?'Можно сбросить карт нужной масти: '+Math.min(2,b.queue.length):'';
    const picks=p.choices.length>1?p.choices.map(c=>btn('pick:'+c,G.combos[c],'tiny '+(c===p.c?'mint':''))).join(''):G.combos[p.c];
    return `<section class="felt">
      ${inventory()}
      <div class="bet" data-zone="bet">
        ${p.error?`<div class="ghosts">${[0,1,2].map(i=>'<div>'+(b.selected[i]?smallCard(b.selected[i]):'+')+'</div>').join('')}</div>`:
         `<div class="played">${b.selected.map(n=>`<button type="button" data-cmd="card:${n}" data-drag="bet" data-pos="${n}" aria-label="Снять № ${n}">${smallCard(n)}</button>`).join('')}</div>`}
        <div class="betName" aria-live="polite">${p.error?b.selected.length?'':p.error:picks}${b.sun?' ☀':''}</div>
        ${p.error?'':formula(p)}
      </div>
      <div class="hand" data-zone="hand">${b.hand.map((n,i)=>ticket(n,i,p)).join('')}</div>
      <div class="hintline">${b.selected.length&&p.error?p.error:extra}${b.selected.length&&err?' '+err:''}</div>
      <div class="actions">
        ${square('sort:rank','sort','По рангу') }
        ${btn('play',icon('play')+'Сыграть','blue',dis(p.error))}
        ${btn('discard',icon('bin')+'Сбросить','red','data-zone="discard"'+dis(err))}
        ${square('sort:suit','shuffle','По масти')}
      </div>
    </section>`;
  }
  function shop(){
    return `<section class="scene shop">${top('Магазин',btn('help','Комбинации','tiny'))}
      ${inventory(true)}
      <div class="showcase frame">
        <div class="goods">${r.stock.map((id,i)=>id==null?'<div class="sold">Продано</div>':
          `<article class="offer ${id>=12?'tarot':''}" ${dragAttr('stock',i)}>
            ${kicker(id>=12?'Таро':'Джокер')}${relic(id)}
            <h4>${G.items[id][0]}</h4><p>${G.items[id][2]}</p>
            ${btn('buy:'+i,'Купить '+money(G.items[id][1]),'mint',dis(r.coins<G.items[id][1]))}
          </article>`).join('')}</div>
        <div class="row">${btn('restock',icon('shuffle')+'Завоз '+money(r.cost),'violet',dis(r.coins<r.cost))}
        ${btn('advance','Дальше'+icon('next'),'orange')}</div>
      </div>
    </section>`;
  }
  function field(f,i,t){
    const val=t.draft[i],name='f'+i;
    const input=`<input type="text" name="${name}" maxlength="100" spellcheck="false" autocomplete="off" value="${esc(val==='none'?'':val)}" placeholder="Число или дробь" aria-label="${esc(f.label)}">`;
    const numeric=f.type==='number'||f.type==='maybe';
    let body;
    if(numeric){
      body=`<div class="numeric">${input}${f.type==='maybe'?`<label class="option"><input type="checkbox" name="none${i}" ${val==='none'?'checked':''}>Не существует</label>`:''}
      <small>${Number(f.eps)?'Допуск ±'+f.eps.replace('.',','):f.key.includes('/')||f.type==='maybe'?'Точно':'Целое число'}</small></div>`;
    }else{
      const multi=f.type==='set';
      const opts=t.options[i].map(id=>f.options.find(o=>o.id===id));
      if(multi) opts.push({id:'none',text:'Ни один'});
      body=`<div class="options">${opts.map(({id,text})=>{
        const on=multi?Array.isArray(val)&&(id==='none'?!val.length:val.includes(id)):val===id;
        return `<label class="option"><input type="${multi?'checkbox':'radio'}" name="${name}" value="${id}" ${on?'checked':''}> <span>${esc(text)}</span></label>`;
      }).join('')}</div>`;
    }
    return `<fieldset><legend>${esc(f.label)}${f.type==='set'?' · выбери все':''}</legend>${body}</fieldset>`;
  }
  function display(f,val){
    if(val==='none') return 'Не существует';
    if(f.type==='number'||f.type==='maybe') return esc(val);
    if(f.type==='set') return f.options.filter(o=>val.includes(o.id)).map(o=>esc(o.text)).join(', ')||'Ни один';
    return esc(f.options.find(o=>o.id===val)?.text||'');
  }
  function answer(id,values){
    const fs=cards[id].fields;
    return fs.map((f,i)=>display(f,values?values[i]:f.key)).join(' · ');
  }
  function solution(id,index=0,all=false){
    const q=cards[id],args=q.sets[index];
    return `<div class="solution"><h3>№ ${id} · ${answer(id)}</h3><p>${esc(q.solution)}</p>
      <p class="correct">${esc(args[0].text)}</p>
      ${all?`<details><summary>Где ошибки в других доводах</summary>${args.slice(1).map(a=>`<p>${esc(a.text)}<br><b>${esc(a.why)}</b></p>`).join('')}</details>`:''}
      <small>Проверка · ${esc(q.source)}</small></div>`;
  }
  function sheet(){
    const t=turn(),q=cards[t.id],rehearsal=!!data.practice;
    const hint=!rehearsal&&G.active(r).includes(0)&&G.boss(r)!==6&&!r.usedHint;
    const steps=t.locked?'2 / 2 · Довод':'1 / 2 · Результат';
    const reason=q.sets[t.index].find(o=>o.id===t.reason);
    if(t.done){
      const parts=t.results.map((ok,i)=>`<div class="${ok?'correct':'wrong'}">${icon(ok?'check':'cross')} ${display(q.fields[i],t.draft[i])}</div>`).join('');
      return `<section class="review">
        <div class="verdict"><span class="stamp ${!t.ok?'failed':''}">${t.ok?t.hint?'С подсказкой':'Зачтено':'Не сдано'}</span>
        ${rehearsal?'':`<strong>+${fmt(t.damage)}</strong>`}</div>
        <article class="answerPanel frame"><h3>Билет № ${t.id}</h3>
        ${t.locked?parts:'<p>Ответ не зафиксирован</p>'}
        ${reason?`<p class="${t.right?'correct':'wrong'}">${icon(t.right?'check':'cross')} ${esc(reason.text)}</p>`:'<p>Без довода</p>'}
        ${!t.ok?`<h4 class="correct">Верно · ${answer(t.id)}</h4><p>${esc(q.sets[t.index][0].text)}</p>`:''}
        ${reason?.why?'<p>'+esc(reason.why)+'</p>':''}<p>${esc(q.brief)}</p>
        ${rehearsal?'':`<div class="formulaLine">${esc(t.formula)}</div>${t.reward?'<div class="reward">Награда '+money(t.reward)+'</div>':''}`}
        </article>
        <div class="row">${btn('solution:'+t.id+':'+t.index,'Разбор','violet')}
        ${btn(rehearsal?'practiceEnd':'advance',(rehearsal?'Назад':t.outcome==='win'?r.blind===2&&r.ante===8?'Итоги':'Магазин':t.outcome==='loss'?'Итоги':'Дальше')+icon('next'),'mint')}</div>
      </section>`;
    }
    const reasonList=t.order.map((id,i)=>`<button type="button" class="reason" data-cmd="reason:${id}"><b>${i+1}</b><span>${esc(q.sets[t.index].find(o=>o.id===id).text)}</span></button>`).join('');
    return `<section class="work">
      <div class="questionBar">${sign(q.suit)}<b>№ ${q.id}</b> ${steps}<div class="grow"></div>
        ${hint?btn('hint',sprite(0)+'Подсказка','tiny violet'):''}${t.hint?btn('solution:'+t.id+':'+t.index,'Подсказка · ×½','tiny violet'):''}
      </div>
      <div class="sheetScroll">${t.locked?`<details><summary>Условие · № ${q.id}</summary>${prompt(t.id)}</details>
      <p>Твой ответ · <b>${answer(t.id,t.draft)}</b></p><div class="reasons">${reasonList}</div>`:
        prompt(t.id)+`<form id="answers">${q.fields.map((f,i)=>field(f,i,t)).join('')}<button type="submit" hidden></button></form>`}
      </div>
      <div class="bottom">${btn('give','Не знаю','red')}<span id="syntax" role="alert"></span>${!t.locked?btn('lock','Зафиксировать','mint'):''}</div>
    </section>`;
  }
  function animation(){
    const t=r.turn;
    if(fx.type==='reveal') return `<div class="animation reveal">
      <div class="dealer">${face(14)}</div>
      <div class="flipper">${smallCard(t.id)}<b>№ ${t.id}</b></div>${btn('skip','Пропустить')}</div>`;
    return `<div class="animation count"><div class="played">${t.played.map(smallCard).join('')}</div>
      <div id="spark"></div><div id="trigger" class="betName"></div>
      <div id="payout"></div>${btn('skip','Пропустить')}</div>`;
  }
  function reviewList(list){
    return list.length?`<div class="repetitions">${list.map(n=>`<div>${sign(cards[n].suit)}<b>№ ${n}</b><span class="grow"></span>
      ${btn('solution:'+n,'Разбор','tiny')}${btn('practice:'+n,'Повторить','tiny blue')}</div>`).join('')}</div>`:'<p>Ошибок нет</p>';
  }
  function coverage(list){
    return `<div class="coverage">${suits.map((s,i)=>`<div>${sign(i)}<span>${s[0]}</span><div>${s.slice(2).map(n=>`<b class="${list.includes(n)?'earned':''}">${n}</b>`).join('')}</div></div>`).join('')}</div>`;
  }
  function end(){
    const won=r.phase==='won',b=r.b;
    return `<section class="scene end">${top(won?'Сессия сдана':'Забег окончен',btn('seedinfo',esc(r.code),'tiny'))}
      <div class="frame report"><div class="portrait">${face(won?15:portrait(r.blind))}${seal(r.blind)}</div>
      <h3>Анте ${r.ante} · ${title(r.blind)}</h3>
      <p class="${BigInt(b.score)>=G.target(r)?'correct':'wrong'}">Очки ${fmt(b.score)} / ${fmt(G.target(r))}</p>
      ${r.blind===2?`<p class="${b.passed.length>=2?'correct':'wrong'}">Без подсказки ${b.passed.length} / 2</p>`:''}
      ${r.won&&!won?'<p>Победа на анте 8 сохранена</p>':''}
      <p>Лучший ход · ${fmt(r.best)} &nbsp; Решено · ${r.solved.length} / 48</p>
      <details><summary>По мастям и номерам</summary>${coverage(r.solved)}</details>
      <h4>Ошибки · осталось ${r.errors.length}</h4>${reviewList(r.errors)}
      ${r.missed.length>r.errors.length?'<details><summary>Уже исправлены</summary>'+reviewList(r.missed.filter(n=>!r.errors.includes(n)))+'</details>':''}</div>
      <div class="row">${btn('new','Новый забег','blue')}${btn('repeat','Тот же код')}${won?btn('advance','Играть дальше','mint'):''}</div></section>`;
  }
  function render(deal=false){
    const focused=document.activeElement;
    const focus=focused?.dataset.cmd;
    const p=r?.phase;
    const atHome=home&&!data.practice;
    document.body.classList.toggle('home',atHome);
    document.body.classList.toggle('reduced',!data.settings.motion);
    document.documentElement.style.setProperty('--speed',data.settings.speed);
    stage.innerHTML=atHome?front():data.practice?
      `<section class="scene practice"><header class="top">${square('practiceEnd','back','Назад')}<h2>Повторение</h2></header>${sheet()}</section>`:
      p==='route'?route():p==='shop'?shop():['lost','won'].includes(p)?end():
        `<section class="game ${p==='hand'?'':'solving'} ${deal?'deal':''}">${hud()}${fx?animation():p==='hand'?table():sheet()}</section>`;
    if(data.practice||['result','reason','review'].includes(p)&&!home) math(stage);
    if(focus&&!dialog.open)
      $$('main [data-cmd]').find(el=>el.dataset.cmd===focus&&el.classList.contains('cardFace')===focused.classList.contains('cardFace'))?.focus({preventScroll:true});
  }
  function popup(heading,body,wide=false){
    modal={heading,body,wide};
    dialog.className=wide?'wide':'';
    dialog.innerHTML=`<header><h2 id="modalHeading">${heading}</h2>${square('close','cross','Закрыть')}</header><div class="content">${body}</div>`;
    math(dialog);
    if(!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
  }
  function close(){
    dialog.close();
    modal=null;
    importText=null;
  }
  function settings(){
    const s=data.settings;
    popup('Настройки',`<div class="settings">
      ${btn('sound',icon(s.sound?'sound':'mute')+'Звук · '+(s.sound?'вкл':'выкл'))}
      ${btn('motion','Анимации · '+(s.motion?'вкл':'выкл'))}
      ${btn('speed','Скорость · ×'+s.speed)}
      <div class="row">${btn('export','Скачать JSON','blue')}${btn('import','Загрузить','violet')}</div>
      ${storage.blocked?'<p>Автосохранение недоступно. Игра хранится в этой вкладке.</p>':''}</div>`);
  }
  function help(deck=false){
    const live=r?.phase==='hand';
    const types=live?G.types(r):[];
    const examples=[[1],[1,8],[1,4],[1,9,17],[1,8,14],[1,3,5],[1,2,3]];
    const desc=['Любая','Один ранг','Одна масть','Три ранга подряд','Один ранг','Одна масть','Подряд одной масти'];
    const table=`<div class="legend">${suits.map((s,i)=>`<div>${sign(i)}<div><b>${s[0]}</b><small>${s[1]}</small></div>
      ${s.slice(2).map((id,j)=>`<span class="${deck&&!r.b.deck.includes(id)&&!r.b.queue.includes(id)?'out':''}"><small>${j+1}</small>№${id}</span>`).join('')}</div>`).join('')}</div>`;
    popup(deck?'В колоде':'Комбинации',`${deck?'':`<div class="combos">${G.combos.map((name,i)=>`<div class="${types.includes(i)?'made':''}">
      <div>${examples[i].map(n=>`<span class="mini" style="color:${colors[cards[n].suit]}">${cards[n].rank}${sign(cards[n].suit)}</span>`).join('')}</div>
      <span>${types.includes(i)?icon('check'):''}${name}<small>${desc[i]}</small></span><b>×${G.base[i]+(r?.boost[i]||0)}</b>
      ${live&&!G.allowed(r,i)?'<i>Запрет</i>':''}</div>`).join('')}</div>
      <p>10 фишек за билет, +5 за уровень. 6 и 1 не соседствуют. Бонусы джокеров видны на столе.</p><h3>Масти и ранги</h3>`}${table}`,true);
  }
  function how(){
    popup('Как играть',`<div class="tips">
      <p>${sprite(18)}<span>Выбери 1–3 билета. Тяни их вверх или нажимай. Двигай вбок, чтобы изменить порядок. Кнопка «Условие» открывает вопрос до ставки.</span></p>
      <p>${face(14)}<span>Преподаватель выберет один билет из ставки. Зафиксируй результат и выбери довод. Ошибка на любом шаге обнулит урон.</span></p>
      <p>${sprite(19)}<span>Набери цель за три хода. На боссе нужны ещё два разных ответа без подсказки. В каждом анте три боя. Сдай восемь анте.</span></p>
      <p>${sprite(17)}<span>Сбрасывай до шести билетов за раз. Береги ходы ради монет. В магазине перетаскивай покупки в слоты, нажимай на вещи для продажи или применения.</span></p></div>
      <p><b>1–6</b> · выбрать билет. <b>Enter</b> · сыграть. <b>D</b> · сброс. <b>C</b> · комбинации. <b>Esc</b> · назад. <b>Tab</b> · фокус. <b>Alt + ← / →</b> · передвинуть карту в фокусе.</p>`);
  }
  function item(key,i,n){
    const id=r[key][i],j=key==='jokers',shop=r.phase==='shop';
    const [name,price,desc]=G.items[id];
    let control='';
    if(!j&&(shop?id<=13:G.boss(r)!==6)){
      if(id===12||id===16){
        const list=id===12?G.ids:r.b.hand;
        const num=list.includes(n)?n:0;
        control=`<div class="targets">${list.map(k=>btn('item:tarot:'+i+':'+k,'№'+k,'tiny '+(k===num?'blue':r.b.hand.includes(k)?'teal':''),dis(id===12&&r.levels[k]>=3))).join('')}</div>`;
        if(num&&id===16) control+=`<p>№ ${num} · ранг ${G.rank(r,num)} →</p><div class="row">${[1,2,3,4,5,6].map(k=>btn('confirmUse:'+i+':'+num+':'+k,k,'tiny blue',dis(k===G.rank(r,num)))).join('')}</div>`;
        if(num&&id===12) control+=btn('confirmUse:'+i+':'+num,'№ '+num+' · '+(10+5*r.levels[num])+' → '+(15+5*r.levels[num]),'mint');
      }else if(id===13){
        control=`<div class="settings">${G.combos.map((name,k)=>btn('confirmUse:'+i+':'+k,name+' ×'+(G.base[k]+r.boost[k])+' → ×'+(G.base[k]+r.boost[k]+1),'tiny')).join('')}</div>`;
      }else{
        const error=G.tarotError(r,i);
        control=error?'<p>'+error+'</p>':btn('confirmUse:'+i,id===15?'Заменить № '+r.b.selected.join(', '):'Следующая ставка ×3','mint');
      }
    }else if(!j) control='<p>'+(shop?'Только во время выбора ставки':'Таро запрещены')+'</p>';
    else if(!shop&&G.boss(r)===7&&i===r.jokers.length-1) control='<p>Аудитор отключил этот слот</p>';
    if(id===0&&r.usedHint) control+='<p>Заряд вернётся в новом анте</p>';
    if(id===10) control+='<p>Сейчас ×'+(1+r.collected.length/2)+' '+r.collected.map(sign).join('')+'</p>';
    popup(name,`<div class="itemPop">${relic(id)}<p>${desc}</p>${control}
      ${shop?`<div class="row">${btn('sell:'+key+':'+i,'Продать '+money(Math.floor(price/2)),'red')}</div>`:''}</div>`,id===12);
  }
  function confirmation(i,n,v){
    const id=r.tarot[i];
    const message=[`№ ${n} · ${10+5*r.levels[n]} → ${15+5*r.levels[n]} фишек`,
      `${G.combos[n]} · ×${G.base[n]+r.boost[n]+1}`,'Следующая ставка ×3',
      'Заменить № '+r.b.selected.join(', '),`№ ${n} · ранг ${G.rank(r,n)} → ${v}`][id-12];
    popup(G.items[id][0],`<p>${message}</p><div class="row">${btn('close','Отмена')}${btn('use:'+i+':'+n+':'+v,'Применить','mint')}</div>`);
  }
  function readForm(){
    const form=$('#answers');
    if(!form) return;
    const t=turn(),fd=new FormData(form);
    t.draft=cards[t.id].fields.map((f,i)=>{
      const v=fd.getAll('f'+i);
      if(f.type==='maybe'&&fd.has('none'+i)) return 'none';
      if(f.type!=='set') return v[0]||'';
      return !v.length?'':v.includes('none')?[]:v;
    });
    save();
  }
  function download(str,name){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([str],{type:'application/json'}));
    a.download=name+'.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  function start(code,confirmed=false){
    if(!Archive.codeOk(code)) return popup('Код раздачи','<p>Введи до 32 букв, цифр, знаков _ или дефисов.</p>'+btn('seed','Назад'));
    if(r&&!['lost','won'].includes(r.phase)&&!confirmed){
      popup('Заменить забег?',`<p>Текущая партия будет потеряна. Рекорды и ошибки останутся.</p><div class="row">${btn('close','Отмена')}${btn('confirm:'+esc(code),'Заменить','red')}</div>`);
      return;
    }
    close();home=false;fx=null;
    Archive.newRun(data,code);
    r=data.run;
    save();render();sound('boss');
  }
  function commit(method,...args){
    const ok=Archive.act(data,method,...args);
    if(ok) save();
    return ok;
  }
  function runFX(type){
    const t=r.turn;
    if(!data.settings.motion){sound(type==='reveal'?'deal':t.ok?'good':'bad');return render()}
    const state=fx={type,total:type==='count'?String(BigInt(r.b.score)-BigInt(t.damage)):null};
    render();
    function later(fn,ms){setTimeout(()=>{if(fx===state) fn()},ms/data.settings.speed)}
    if(type==='reveal'){
      sound('deal');later(()=>sound('stamp'),390);later(stopFX,900);return;
    }
    const steps=t.ok?[...t.bet.steps]:[];
    if(t.hint&&t.ok) steps.push({name:'Шпаргалка',op:'×',value:0.5});
    let i=0,total=0n,den=1n;
    const stageCards=$$('.count .mini');
    function tick(){
      const step=steps[i++];
      const spark=$('#spark');
      stageCards.forEach((card,j)=>card.classList.toggle('scoring',step?.op==='+'&&j===i-1));
      const box=$('#trigger'),value=$('#payout');
      if(!step){
        state.total=r.b.score;
        box.textContent=t.ok?t.hint?'С подсказкой':'Зачтено':'Не сдано';
        value.textContent='+'+fmt(t.damage);
        value.classList.add(t.ok?'correct':'wrong');
        const old=BigInt(r.b.score)-BigInt(t.damage);
        const start=performance.now();
        function roll(now){
          if(fx!==state) return;
          const frame=Math.min(100,Math.max(0,Math.floor((now-start)*data.settings.speed/4)));
          const current=String(old+BigInt(t.damage)*BigInt(frame)/100n);
          $('.digits').outerHTML=counter(current.length>8?fmt(current):current);
          if(frame<100) requestAnimationFrame(roll);
        }
        requestAnimationFrame(roll);
        spark.innerHTML=sprite(19);
        spark.classList.add('slam');
        if(t.ok){
          spark.insertAdjacentHTML('beforeend',Array.from({length:26},(_,j)=>{
            const a=j*2.4,radius=4+j%6;
            return `<i class="particle" style="--dx:${Math.cos(a)*radius}em;--dy:${Math.sin(a)*radius}em;--h:${j%3===0?166:45}"></i>`;
          }).join(''));
        }
        sound('stamp');later(()=>sound(t.ok?'good':'bad'),105);
        later(stopFX,805);
        return;
      }
      if(step.op==='+') total+=BigInt(step.value);
      else if(step.op==='+×') total+=BigInt(step.value*t.bet.chips);
      else{ total*=BigInt(step.value*2); den*=2n }
      const item=G.items.findIndex(x=>x[0]===step.name);
      spark.innerHTML=item>=0?relic(item):step.op==='+'?'<i class="chip"></i>':icon('star');
      spark.animate([{transform:'scale(.6) rotate(-18deg)'},{transform:'scale(1.13) rotate(4deg)'},{transform:'none'}],{duration:225/data.settings.speed});
      box.textContent=step.name+' '+step.op+String(step.value).replace('.',',');
      value.textContent=fmt(total/den);
      value.animate([{transform:'scale(1.38) rotate(-4deg)'},{transform:'none'}],{duration:225/data.settings.speed});
      sound('chip',i);later(tick,265);
    }
    tick();
  }
  function stopFX(){
    if(!fx) return;
    fx=null;render();
  }
  function finish(reason){
    if(data.practice){
      if(!E.grade(data.practice,reason)) return;
      Archive.record(data,data.practice);
      if(data.practice.ok&&r?.errors.includes(data.practice.id)) commit('correct',data.practice.id);
      save();render();sound(data.practice.ok?'good':'bad');
    }else if(commit('finish',reason)) runFX('count');
  }
  function refreshCards(changed,deal=false){
    const rects=new Map($$('.ticket').map(el=>[+el.dataset.id,el.getBoundingClientRect()]));
    render(deal);
    if(!data.settings.motion||deal) return;
    for(const el of $$('.ticket')){
      const prev=rects.get(+el.dataset.id);
      if(!prev) continue;
      const next=el.getBoundingClientRect();
      if(prev.x===next.x&&prev.y===next.y&&!changed) continue;
      el.animate([{translate:`${prev.x-next.x}px ${prev.y-next.y}px`},{translate:'0px 0px'}],
        {duration:255/data.settings.speed,easing:'cubic-bezier(.15,1.45,.42,1)'});
    }
  }
  function cmd(raw){
    const [op,a,b,c]=raw.split(':'),i=Number(a),j=Number(b),k=Number(c);
    if(fx&&op!=='skip') stopFX();
    if(op==='skip') return stopFX();
    if(op==='close') return close();
    if(op==='new') return start(crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(7,'0'));
    if(op==='confirm') return start(a,true);
    if(op==='repeat') return start(r.code);
    if(op==='continue'){home=false;render();return}
    if(op==='home'){close();home=true;render();return}
    if(op==='records'){
      const p=data.records;
      return popup('Рекорды',`<p>Победы ${p.wins} / ${p.attempts} · Анте ${p.ante}</p><p>Лучший ход · ${fmt(p.best)}</p>
      <details><summary>Решено ${p.solved.length} / 48</summary>${coverage(p.solved)}</details><h3>Повторить</h3>${reviewList(p.errors)}`);
    }
    if(op==='practice'){
      close();Archive.practice(data,i);save();render();return;
    }
    if(op==='practiceEnd'){data.practice=null;save();render();if(home)cmd('records');return}
    if(op==='seed') return popup('Код раздачи',`<form id="seed"><input aria-label="Код раздачи" placeholder="Например, СЕССИЯ" maxlength="32" autofocus required><button class="btn mint">Играть</button></form>`);
    if(op==='seedinfo') return popup('Код раздачи','<h3>'+esc(r.code)+'</h3><p>Одинаковые действия при том же коде дадут ту же партию.</p>'+btn('repeat','Повторить','blue'));
    if(op==='pause') return popup('Анте '+r.ante+' · '+esc(r.code),`<div class="settings">${btn('close','Вернуться','mint')}${btn('settings','Настройки')}${btn('log','Журнал хода')}${btn('home','В меню','blue')}</div>`);
    if(op==='settings') return settings();
    if(['sound','speed','motion'].includes(op)){
      const s=data.settings;
      s[op]=op==='speed'?s.speed===4?1:s.speed*2:!s[op];
      save();render();
      if(modal) settings();
      sound('click');return;
    }
    if(op==='export') return download(JSON.stringify(data),'ticket');
    if(op==='backup') return download(storage.original,'original');
    if(op==='import') return $('#import').click();
    if(op==='replace'&&importText){
      storage.replace(importText);data=storage.data;r=data.run;close();home=!r;save();render();return;
    }
    if(op==='how') return how();
    if(op==='help'||op==='deck') return help(op==='deck');
    if(op==='log') return popup('Журнал хода',r.log.slice().reverse().map(t=>`<p>Анте ${t.ante} · Бой ${t.blind+1} · № ${t.id} · ${G.combos[t.c]}<br><b>${esc(t.formula)}</b></p>`).join('')||'Пока нет сыгранных билетов.');
    if(op==='prompt') return popup('Билет № '+i,prompt(i),true);
    if(op==='solution') return popup('Разбор',prompt(i)+solution(i,j||0,true),true);
    if(op==='item') return item(a,j,k);
    if(op==='confirmUse') return confirmation(i,j||0,k||0);
    if(op==='hint'&&commit('hint')){
      render();
      return popup('Подсказка · ×½',solution(r.turn.id,r.turn.index),true);
    }
    if(op==='lock'){
      readForm();
      const t=turn();
      if(data.practice?E.lock(t,t.draft):commit('lock',t.draft)){save();render();sound('stamp')}
      else{
        const n=cards[t.id].fields.findIndex((f,i)=>!E.valid(f,t.draft[i]));
        $('#syntax').textContent=['number','maybe'].includes(cards[t.id].fields[n].type)?'Проверь запись числа':'Заполни все поля';
        $$('fieldset')[n]?.querySelector('input').focus();
      }
      return;
    }
    if(op==='reason') return finish(a);
    if(op==='give') return finish(null);
    if(op==='card'&&commit('toggle',i)){
      sound(r.b.selected.includes(i)?'up':'down');
      return refreshCards(true);
    }
    if(op==='pick'&&commit('pick',i)) return render();
    if(op==='sort'){
      const by=n=>a==='rank'?G.rank(r,n)*10+cards[n].suit:cards[n].suit*10+G.rank(r,n);
      const hand=r.b.hand;
      hand.slice().sort((x,y)=>by(x)-by(y)).forEach((n,x)=>{if(hand[x]!==n) commit('move','hand',hand.indexOf(n),x)});
      sound('deal');return refreshCards(false);
    }
    if(op==='play'&&commit('play')) return runFX('reveal');
    if(op==='buy'){
      const id=r.stock[i];
      if(id==null) return;
      if(r[G.rowFor(id)].length===(id<12?5:2))
        return popup('Нет места','<p>Выбери вещь в верхнем ряду и продай её за половину цены.</p>'+btn('close','К вещам','mint'));
      if(!commit('buy',i)) return toast('Не хватает монет');
      sound('money');return render();
    }
    if(op==='sell'&&commit('sell',a,j)){close();sound('money');return render()}
    if(op==='use'&&commit('use',i,j,k)){close();sound('good');return render()}
    if(['begin','discard','advance','restock'].includes(op)&&commit(op)){
      sound(r.phase==='won'?'good':r.phase==='lost'?'bad':'deal');
      render(r.phase==='hand');
    }
  }
  $('#import').addEventListener('change',async event=>{
    const f=event.target.files[0];event.target.value='';
    if(!f) return;
    try{
      const json=await f.text();
      const loaded=Archive.validate(json);
      importText=json;
      popup('Заменить сохранение?',`<p>Будут заменены партия, рекорды и история. ${loaded.run?'Код '+esc(loaded.run.code)+', анте '+loaded.run.ante:'В файле нет активной партии.'}</p>
        <div class="row">${btn('close','Отмена')}${btn('replace','Заменить','red')}</div>`);
    }catch{popup('Файл не принят','<p>Не удалось проверить сохранение. Текущая игра не изменилась.</p>')}
  });
  document.addEventListener('submit',event=>{
    event.preventDefault();
    if(event.target.id==='seed') start($('#seed input').value.trim());
    else if(event.target.id==='answers') cmd('lock');
  });
  document.addEventListener('input',event=>{
    const el=event.target;
    if(!el.closest('#answers')) return;
    if(el.type==='checkbox'&&el.name.startsWith('f')){
      for(const check of $$('input[name="'+el.name+'"]')){
        if(el!==check&&(el.value==='none'||check.value==='none')) check.checked=false;
      }
    }
    const group=el.closest('fieldset');
    if(el.name.startsWith('none')&&el.checked) group.querySelector('input[type=text]').value='';
    if(el.type==='text'&&group.querySelector('input[type=checkbox]')) group.querySelector('input[type=checkbox]').checked=false;
    $('#syntax').textContent='';
    readForm();
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  document.addEventListener('click',event=>{
    if(event.target===dialog&&event.clientX!==0){
      const rect=dialog.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) return close();
    }
    const el=event.target.closest('[data-cmd]');
    if(!el||el.disabled||drag?.moving) return;
    if(!el.matches('.cardFace')) sound('click');
    cmd(el.dataset.cmd);
  });
  document.addEventListener('keydown',event=>{
    if(event.repeat||event.ctrlKey||event.metaKey||dialog.open||event.target.matches('input,textarea')) return;
    const k=event.code;
    const el=event.target.closest('[data-drag]');
    if(el&&event.altKey&&['ArrowLeft','ArrowRight'].includes(k)){
      event.preventDefault();
      const i=+el.dataset.pos,j=i+(k==='ArrowLeft'?-1:1),key=el.dataset.drag;
      if(commit('move',key,i,j)){
        refreshCards(false);$('main [data-drag="'+key+'"][data-pos="'+j+'"]')?.focus();sound('up');
      }
      return;
    }
    if(event.altKey) return;
    if(fx){if(['Space','Escape','Enter'].includes(k)){event.preventDefault();stopFX()}return}
    if(home||data.practice) return;
    if(k==='Escape') return cmd(r.phase==='hand'?'pause':'home');
    if(k==='KeyC'&&r.b) return help();
    if(r.phase!=='hand') return;
    if(/^Digit[1-6]$/.test(k)) return cmd('card:'+r.b.hand[+k[5]-1]);
    if(k==='KeyD') return cmd('discard');
    if(k==='Enter'&&!event.target.closest('button')){event.preventDefault();cmd('play')}
  });
  stage.addEventListener('pointermove',e=>{
    if(drag||!data.settings.motion||e.pointerType!=='mouse') return;
    const card=e.target.closest('.ticket,.offer,.slot.filled');
    if(!card) return;
    const rect=card.getBoundingClientRect();
    const x=(e.clientX-rect.left)/rect.width-.5, y=(e.clientY-rect.top)/rect.height-.5;
    card.style.setProperty('--tilt-x',(-y*12)+'deg');
    card.style.setProperty('--tilt-y',(x*14)+'deg');
    card.style.setProperty('--shine',((x+.5)*100)+'%');
  });
  // Захват указателя одинаково работает с пальцем и мышью.
  stage.addEventListener('pointerdown',e=>{
    const el=e.target.closest('[data-drag]');
    if(!el||e.button!==0||!e.isPrimary||e.target.closest('.offer button')||fx) return;
    const {drag:key,pos}=el.dataset;
    if(key==='jokers'&&r.phase!=='shop') return;
    const obj=key==='hand'?el.closest('.ticket'):el;
    drag={key,i:+pos,el,obj,x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  document.addEventListener('pointermove',e=>{
    const d=drag;
    if(!d||e.pointerId!==d.id) return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.moving&&Math.hypot(dx,dy)<7) return;
    if(!d.moving){
      d.moving=true;d.el.setPointerCapture(e.pointerId);
      d.clone=d.obj.cloneNode(true);
      const rect=d.obj.getBoundingClientRect();
      Object.assign(d.clone.style,{position:'fixed',width:rect.width+'px',height:rect.height+'px',left:rect.left+'px',top:rect.top+'px'});
      d.clone.classList.add('floating');
      d.clone.setAttribute('aria-hidden','true');
      document.body.append(d.clone);d.obj.classList.add('held');sound('up');
    }
    d.clone.style.transform=`translate(${dx}px,${dy}px) rotate(${Math.max(-10,Math.min(10,dx/13))}deg) scale(1.05)`;
    $('.over')?.classList.remove('over');
    const target=document.elementFromPoint(e.clientX,e.clientY);
    const zone=target?.closest('[data-zone]');
    d.zone=zone?.dataset.zone;
    const cell=target?.closest('[data-slot],.slot');
    d.to=cell?.dataset.slot??cell?.dataset.pos;
    (cell||zone)?.classList.add('over');
  });
  // После перемещения браузер иногда не создаёт click для следующего касания.
  // Обрабатываем отпускание сразу и не дублируем его совместимым событием мыши.
  let touchActivated=false;
  document.addEventListener('pointerdown',()=>{touchActivated=false},true);
  document.addEventListener('click',e=>{
    if(touchActivated&&e.detail>0){
      e.preventDefault();
      e.stopImmediatePropagation();
      touchActivated=false;
    }
  },true);
  function drop(e){
    const d=drag;
    if(!d||d.id!==e.pointerId) return;
    drag=null;
    if(!d.moving){
      if(e.type==='pointerup'&&e.pointerType==='touch'&&d.el.dataset.cmd){
        touchActivated=true;
        d.el.click();
      }
      return;
    }
    d.clone.remove();d.obj.classList.remove('held');
    $('.over')?.classList.remove('over');
    if(e.type==='pointercancel') return;
    // Подавляем только синтетический щелчок, который следует за отпусканием.
    const suppress=evt=>{evt.stopImmediatePropagation();evt.preventDefault()};
    document.addEventListener('click',suppress,{once:true,capture:true});
    setTimeout(()=>document.removeEventListener('click',suppress,true),0);
    const {key,i,zone,to}=d;
    if(zone===key&&commit('move',key,i,+to)){refreshCards(false);sound('deal');return}
    if(key==='hand'){
      const n=r.b.hand[i],sel=r.b.selected.includes(n);
      if(zone==='bet'&&!sel||sel&&!zone&&e.clientY>d.y+35) cmd('card:'+n);
      if(zone==='discard'){
        if(!sel) cmd('card:'+n);
        if(G.discardError(r)) toast(G.discardError(r));else cmd('discard');
      }
    }
    if(key==='bet'&&zone==='hand') cmd('card:'+i);
    if(key==='stock'){
      if(zone===G.rowFor(r.stock[i])) cmd('buy:'+i);
      else toast('Перетащи покупку в свой ряд');
    }
    if(key==='tarot'&&['hand','bet'].includes(zone)) item(key,i,r.b.hand[+to]);
    if(['jokers','tarot'].includes(key)&&r.phase==='shop'&&e.target&&e.clientY>d.y+70) item(key,i);
  }
  document.addEventListener('pointerup',drop);
  document.addEventListener('pointercancel',drop);
  Art.felt($('#sky'));
  if(!data.records.attempts&&matchMedia('(prefers-reduced-motion: reduce)').matches) data.settings.motion=false;
  if(data.practice) home=!r||r.phase!=='lost'&&r.phase!=='won';
  if(storage.blocked) save();
  render();
})();
