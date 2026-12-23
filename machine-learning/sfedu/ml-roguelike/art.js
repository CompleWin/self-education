const Art=(()=>{
  'use strict';
  const colors=['#2561cd','#863cbd','#05829d','#db4266','#c85e13','#179064','#cc303b','#5850be'];
  const drawings=[
    ['#184286','#368eff','#a3eaff','M2 12H3V9H5V7H8V6H12V5H17V6H20V8H22V13H21V16H19V18H16V19H11V20H6V19H4V17H2ZM5 13V16H7V17H11V16H15V15H18V13H19V9H17V8H13V9H9V10H7V11H6V13ZM10 11H12V10H14V11H15V14H13V15H11V14H10Z'],
    ['#662990','#ad54ed','#f7a7ff','M1 20V18H2V16H3V14H4V12H5V10H6V8H7V6H8V4H9V2H12V6H11V9H10V12H9V15H8V18H7V20ZM10 20V18H11V15H12V12H13V9H14V6H15V8H16V10H17V12H18V14H19V16H20V18H21V20Z'],
    ['#075582','#09b6d2','#9cf7ff','M0 14H3V11H4V8H5V5H6V3H9V6H10V10H11V13H12V10H13V7H14V5H17V8H18V11H19V14H22V17H17V15H16V12H15V14H14V17H13V20H10V18H9V14H8V11H7V13H6V16H5V17H0Z'],
    ['#97365c','#fa5a7b','#ffb8c2','M1 2H5V6H6V7H8V8H14V7H16V6H17V2H21V7H20V9H18V10H16V11H6V10H4V9H2V7H1ZM1 20V16H2V14H4V13H6V12H16V13H18V14H20V16H21V20H17V17H16V16H14V15H8V16H6V17H5V20Z'],
    ['#963c12','#ff9424','#ffe084','M1 20V16H3V14H5V12H7V14H8V13H9V12H10V11H11V10H12V9H13V8H14V7H10V6H12V5H14V4H16V3H18V2H21V5H20V7H19V9H18V11H17V13H16V9H15V10H14V11H13V12H12V13H11V14H10V15H9V16H11V18H9V20H7V21H3V20Z'],
    ['#095d55','#10be89','#8efebb'],
    ['#9b1d38','#ff464c','#ffaaa2','M1 8H2V6H3V4H5V3H7V2H15V3H17V4H19V6H20V8H21V15H20V17H19V19H17V20H15V21H7V20H5V19H3V17H2V15H1ZM4 9V14H5V16H7V18H15V16H17V14H18V9H17V7H15V5H7V7H5V9ZM7 9H9V8H13V9H15V14H13V15H9V14H7Z'],
    ['#473188','#7973fc','#c1ccff','M1 14H7V9H13V4H20V20H1Z']
  ];
  function sign(i){
    const [shade,fill,light,path]=drawings[i];
    if(i===5) return `<svg class="sign" aria-hidden="true" viewBox="-1 0 26 26" shape-rendering="crispEdges">
      <path d="M5 19L12 5L19 19Z" stroke="#14685b" stroke-width="2.4" fill="none"/>
      ${[[12,5],[5,19],[19,19]].map(([x,y])=>`<g transform="translate(${x} ${y})">
        <path fill="${shade}" d="M-5-2H-3V-4H3V-2H5V4H3V6H-3V4H-5Z"/>
        <path fill="${fill}" d="M-4-2H-2V-4H2V-2H4V2H2V4H-2V2H-4Z"/>
        <path fill="${light}" d="M-3-1H-2V-3H1V-1H-1V1H-3Z"/></g>`).join('')}</svg>`;
    return `<svg class="sign" aria-hidden="true" viewBox="-1 0 25 25" shape-rendering="crispEdges">
      <path d="${path}" fill="${shade}" stroke="${shade}" stroke-width="1.5" transform="translate(0 1)" fill-rule="evenodd"/>
      <path d="${path}" fill="${light}" fill-rule="evenodd" transform="translate(0 -1)"/>
      <path d="${path}" fill="${fill}" fill-rule="evenodd"/></svg>`;
  }
  function sprite(id,face=false){
    const cols=face?4:5;
    return `<i aria-hidden="true" class="${face?'face':'sprite'}" style="background-position:${id%cols*100/(cols-1)}% ${Math.floor(id/cols)*100/3}%"></i>`;
  }
  const glyphs={
    play:'M4 2V14L14 8Z', cross:'M3 3L13 13M3 13L13 3',back:'M7 2L1 8L7 14M2 8H15',
    trophy:'M5 2H11V8L8 10L5 8ZM5 3H2V6L5 8M11 3H14V6L11 8M8 10V14M4 14H12',
    gear:'M6 2H10V4L13 3L15 7L13 8L15 10L13 13L10 12V15H6V12L3 13L1 10L3 8L1 6L3 3L6 4ZM7 7H9V9H7Z',
    dice:'M2 2H14V14H2ZM5 4V6M8 7V9M11 10V12', sound:'M2 6H5L9 2V14L5 10H2ZM12 5L14 7V9L12 11',
    mute:'M1 6H4L8 2V14L4 10H1ZM10 6L15 11M15 6L10 11',menu:'M1 3H15M1 8H15M1 13H15',
    book:'M8 4L5 2H1V13H5L8 14L11 13H15V2H11L8 4V14',search:'M2 3H4V2H9V3H11V10H9V11H4V10H2ZM10 10L15 15',
    bin:'M2 4H14M6 2H10M4 5V14H12V5M8 6V12',check:'M1 8L6 13L15 3',
    crown:'M2 12L1 4L5 7L8 2L11 7L15 4L14 12ZM2 15H14',star:'M8 1L10 6H15L11 9L12 14L8 11L4 14L5 9L1 6H6Z',
    next:'M1 8H14M8 2L14 8L8 14',shuffle:'M3 6V2M3 6H7M3 6L7 2H11L14 5V8M13 10V14M13 10H9M13 10L9 14H5L2 11V8',
    log:'M3 1H13V15H3ZM5 5H11M5 8H11M5 11H9',sort:'M4 2V14M1 5L4 2L7 5M9 5H15M9 9H14M9 13H12',
    key:'M1 4H15V13H1ZM3 7H5M7 7H9M11 7H13M5 10H11'
  };
  function icon(id){
    return `<svg class="icon" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges"><path stroke="currentColor" stroke-width="1.8" fill="${id==='play'?'currentColor':'none'}" d="${glyphs[id]}"/></svg>`;
  }
  // Низкое разрешение холста сохраняет ступенчатые контуры волн на сукне.
  function felt(canvas){
    const ctx=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
    const pixels=ctx.createImageData(w,h);
    const {sin,cos,hypot,atan2}=Math;
    for(let i=0;i<w*h;i++){
      const x=(i%w-w*.55)/h,y=(Math.floor(i/w)-h*.45)/h;
      const r=hypot(x,y), a=atan2(y,x);
      const z=sin(14*r+3*a+1.6*sin(8*x-6*y))+0.55*sin(11*y-6*x+cos(a*3+9*r));
      const v=1.28-1.09*r+Math.round(z*4)*.03+(Math.random()-.5)*.11;
      pixels.data.set([11+10*v,20+47*v,50+65*v,255],i*4);
    }
    ctx.putImageData(pixels,0,0);
  }
  let ac;
  function sound(name,on,step=0){
    if(!on||!window.AudioContext) return;
    try{
      ac ||= new AudioContext();
      if(ac.state==='suspended') ac.resume();
      const seq={up:[444,665],down:[470,330],click:[330],deal:[285,380,455,530],stamp:[102,70],
        chip:[523*2**(step/7)],good:[392,523,659,784,1046],bad:[220,185,146,110],money:[988,1318],boss:[164,196,247,329]}[name];
      seq.forEach((f,i)=>{
        const osc=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime+i*(name==='deal'?.036:.073);
        osc.type=['chip','money','good'].includes(name)?'square':'triangle';
        osc.frequency.setValueAtTime(f,t);
        osc.frequency.exponentialRampToValueAtTime(f*(name==='stamp'?.3:1.02),t+.09);
        gain.gain.setValueAtTime(.0001,t);
        gain.gain.exponentialRampToValueAtTime(osc.type==='square'?.035:.14,t+.006);
        gain.gain.exponentialRampToValueAtTime(.0001,t+(['good','bad','boss'].includes(name)?.38:.12));
        osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+.4);
      });
    }catch{ /* Браузер может запретить воспроизведение. */ }
  }
  return {colors,sign,sprite,icon,felt,sound};
})();
