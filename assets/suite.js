/* EventLens Lab — shared engine. MIT licence.
   Event store, DVS pixel model, renderers, small charting, navigation and helpers. */
window.EL = (() => {
const C = window.ELcore; if(!C) throw new Error('el-core.js must load before suite.js');
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

/* ---------- catalogue ---------- */
const MODULES = [
 {id:'eventlens',file:'eventlens.html',title:'EventLens',short:'EventLens',level:'All levels',min:20,
  blurb:'Turn your own phone video into event-camera data, tune the sensor and export it.',concept:'The whole pipeline'},
 {id:'pixel',file:'pixel.html',title:'Pixel Lab',short:'Pixel',level:'Intro',min:15,
  blurb:'One event pixel up close: log brightness, contrast thresholds and the refractory period.',concept:'How one pixel decides'},
 {id:'live',file:'live.html',title:'Live Camera',short:'Live',level:'Intro',min:10,
  blurb:'Your webcam or phone camera as an event camera, in real time.',concept:'Change, not frames'},
 {id:'race',file:'race.html',title:'Frame vs Event',short:'Frame vs Event',level:'Intro',min:15,
  blurb:'Motion blur, the wagon-wheel effect and latency, side by side.',concept:'Temporal resolution'},
 {id:'hdr',file:'hdr.html',title:'HDR Room',short:'HDR',level:'Intermediate',min:15,
  blurb:'A dark lab with a sunlit window: why log pixels see both.',concept:'Dynamic range'},
 {id:'noise',file:'noise.html',title:'Noise & Filters',short:'Noise',level:'Intermediate',min:20,
  blurb:'Shot noise, hot pixels and leak events, and the filters that remove them.',concept:'Real sensors are noisy'},
 {id:'repr',file:'repr.html',title:'Representations',short:'Representations',level:'Advanced',min:20,
  blurb:'Event frames, time surfaces and voxel grids: what a neural network actually sees.',concept:'Events to tensors'},
 {id:'motion',file:'motion.html',title:'Motion from Events',short:'Motion',level:'Advanced',min:25,
  blurb:'Find the speed of a moving scene by making a blurry event image sharp.',concept:'Contrast maximisation'},
 {id:'flicker',file:'flicker.html',title:'Flicker & Light Link',short:'Flicker',level:'Intermediate',min:20,
  blurb:'Measure LED frequencies and send a message with light.',concept:'Optical communication'}
];
const TEACH = [
 {id:'worksheets',file:'worksheets.html',title:'Worksheets'},
 {id:'guide',file:'guide.html',title:'Instructor guide'},
 {id:'quiz',file:'quiz.html',title:'Quiz'}
];
const REPO = 'https://github.com/AIBCRG/eventlens';
const VERSION = C.VERSION;
const LOGO = `<svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true"><rect x="1" y="1" width="32" height="32" rx="8" fill="none" stroke="currentColor" stroke-width="2"/><g fill="#1f6feb"><rect x="8" y="9" width="4" height="4"/><rect x="14" y="15" width="4" height="4"/><rect x="20" y="9" width="4" height="4"/></g><g fill="#e5484d"><rect x="8" y="21" width="4" height="4"/><rect x="20" y="21" width="4" height="4"/></g></svg>`;

function header(active){
 const h=document.createElement('header');h.className='top';
 const links=[{file:'index.html',short:'Home',id:'home'},...MODULES,{file:'guide.html',short:'Teach',id:'teach'}];
 h.innerHTML=`<a class="brand" href="index.html">${LOGO}<span>EventLens Lab</span></a><nav aria-label="Modules">${links.map(m=>`<a href="${m.file}"${m.id===active||(active&&TEACH.some(t=>t.id===active)&&m.id==='teach')?' aria-current="page"':''}>${m.short}</a>`).join('')}</nav>`;
 document.body.prepend(h);
 const cur=h.querySelector('[aria-current]');if(cur)cur.scrollIntoView({block:'nearest',inline:'center'});
}
function footer(){
 const f=document.createElement('footer');f.className='foot wrap';
 f.innerHTML=`<span>EventLens Lab · open-source teaching suite for event cameras</span><span>Runs entirely in your browser. Nothing is uploaded.</span><span>Simulated sensors are teaching models, not calibrated devices.</span><span>v${VERSION}</span><a href="${REPO}">Source on GitHub</a>`;
 document.body.append(f);
}

/* ---------- small utils ---------- */
let toastT=0;
function toast(m,ms=2600){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.append(t)}t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),ms)}
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const fmtN=n=>{const a=Math.abs(n);return a>=1e9?(n/1e9).toFixed(2)+' G':a>=1e6?(n/1e6).toFixed(2)+' M':a>=1e3?(n/1e3).toFixed(1)+' k':(Math.round(n*10)/10).toString()};
const fmtB=b=>b>=1e9?(b/1e9).toFixed(2)+' GB':b>=1e6?(b/1e6).toFixed(1)+' MB':b>=1e3?(b/1e3).toFixed(0)+' kB':Math.round(b)+' B';
const fmtK=n=>{const a=Math.abs(n);return a>=1e6?+(n/1e6).toPrecision(2)+'M':a>=1e3?+(n/1e3).toPrecision(3)+'k':+n.toPrecision(3)+''};
const fmtT=s=>{const a=Math.abs(s);return a>=1?s.toFixed(2)+' s':a>=1e-3?(s*1e3).toFixed(a>=0.01?1:2)+' ms':(s*1e6).toFixed(0)+' µs'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- theme & colours ---------- */
let probe=null;
function css(v){if(!probe){probe=document.createElement('i');probe.style.display='none';document.body.append(probe)}probe.style.color=`var(${v})`;return getComputedStyle(probe).color}
function isDark(){const t=document.documentElement.dataset.theme;if(t)return t==='dark';return matchMedia('(prefers-color-scheme: dark)').matches}
function pal(){return isDark()?{bg:[13,16,20],on:[77,155,255],off:[255,99,105],hot:[255,214,102],grey:[150,160,172],ink:'#e8eaee',mute:'#9aa3af',grid:'rgba(255,255,255,.14)',axis:'rgba(255,255,255,.35)'}
 :{bg:[255,255,255],on:[31,111,235],off:[229,72,77],hot:[20,23,28],grey:[120,128,140],ink:'#14171c',mute:'#5c6470',grid:'rgba(0,0,0,.09)',axis:'rgba(0,0,0,.35)'}}
const rgb=c=>`rgb(${c[0]},${c[1]},${c[2]})`;
function onTheme(fn){matchMedia('(prefers-color-scheme: dark)').addEventListener('change',fn);new MutationObserver(fn).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})}

/* ---------- event rendering into ImageData ---------- */
function renderEvents(ev,img,W,t1,win,mode='pol',opt={}){
 const P=opt.pal||pal(),d=img.data,N=W*(img.height),a=ev.lb(t1-win),b=ev.lb(t1+1e-12);
 const bg=P.bg,mix=(o,c,k)=>{d[o]=bg[0]+(c[0]-bg[0])*k;d[o+1]=bg[1]+(c[1]-bg[1])*k;d[o+2]=bg[2]+(c[2]-bg[2])*k;d[o+3]=255};
 const acc=opt.acc&&opt.acc.length===N?opt.acc:new Float64Array(N);
 const label=opt.label,stride=Math.max(1,Math.floor((b-a)/2e6));
 if(mode==='ts'){acc.fill(-1e15);const pp=opt.pp&&opt.pp.length===N?opt.pp:new Uint8Array(N);
  for(let e=a;e<b;e+=stride){if(label&&!label(e))continue;const i=ev.y[e]*W+ev.x[e];acc[i]=ev.t[e];pp[i]=ev.p[e]}
  const tau=win/3;for(let i=0,o=0;i<N;i++,o+=4){const dt=t1-acc[i];if(dt>win)mix(o,bg,0);else mix(o,pp[i]?P.on:P.off,Math.exp(-dt/tau))}}
 else if(mode==='cnt'){acc.fill(0);for(let e=a;e<b;e+=stride){if(label&&!label(e))continue;acc[ev.y[e]*W+ev.x[e]]++}
  let mx=1;for(let i=0;i<N;i++)if(acc[i]>mx)mx=acc[i];const l=Math.log(mx+1);for(let i=0,o=0;i<N;i++,o+=4)mix(o,P.hot,acc[i]?Math.log(acc[i]+1)/l:0)}
 else{acc.fill(0);for(let e=a;e<b;e+=stride){if(label&&!label(e))continue;acc[ev.y[e]*W+ev.x[e]]+=ev.p[e]?1:-1}
  const g=opt.gray;for(let i=0,o=0;i<N;i++,o+=4){const v=acc[i];
   if(v===0){if(g){const q=g[i]*0.5;d[o]=d[o+1]=d[o+2]=q;d[o+3]=255}else mix(o,bg,0)}
   else mix(o,v>0?P.on:P.off,g?1:Math.min(1,0.45+Math.abs(v)*0.18))}}
 return b-a;
}

/* ---------- canvas + chart helpers ---------- */
function fit(c){const dpr=Math.min(2,devicePixelRatio||1),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return null;
 const W=Math.round(w*dpr),H=Math.round(h*dpr);if(c.width!==W||c.height!==H){c.width=W;c.height=H}const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);return{ctx:x,w,h}}
function ticks(a,b,n){const span=b-a;if(!(span>0))return[a];const step0=span/n,mag=Math.pow(10,Math.floor(Math.log10(step0))),f=step0/mag,st=(f<1.5?1:f<3.5?2:f<7.5?5:10)*mag;const out=[];for(let v=Math.ceil(a/st)*st;v<=b+st*1e-9;v+=st)out.push(+v.toFixed(12));return out}
/* plot(canvas,{xr,yr,xlab,ylab,series:[{pts:[[x,y]..],color,width,step,dots,fill,dash}],vlines:[{x,color,label}],hbands:[{y0,y1,color}],hlines:[{y,color,dash,label}],fmtx,fmty}) */
function plot(c,o){
 const f=fit(c);if(!f)return null;const {ctx,w,h}=f,P=pal(),small=w<420;
 ctx.clearRect(0,0,w,h);const L=small?40:(o.ylab?62:50),R=18,T=10,B=o.xlab?34:22;const pw=w-L-R,ph=h-T-B,ny=ph<80?2:ph<150?3:5;
 const [x0,x1]=o.xr,[y0,y1]=o.yr,X=v=>L+(v-x0)/(x1-x0)*pw,Y=v=>T+ph-(v-y0)/(y1-y0)*ph;
 ctx.font='12px "IBM Plex Mono",monospace';ctx.textBaseline='middle';
 for(const b of o.hbands||[]){ctx.fillStyle=b.color;ctx.fillRect(L,Y(b.y1),pw,Y(b.y0)-Y(b.y1))}
 const fx=o.fmtx||(v=>+v.toPrecision(3)),fy=o.fmty||(v=>+v.toPrecision(3));
 ctx.strokeStyle=P.grid;ctx.fillStyle=P.mute;ctx.lineWidth=1;
 for(const v of ticks(y0,y1,small?Math.min(3,ny):ny)){const y=Math.round(Y(v))+.5;ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(L+pw,y);ctx.stroke();ctx.textAlign='right';ctx.fillText(fy(v),L-6,y)}
 for(const v of ticks(x0,x1,small?3:6)){const x=Math.round(X(v))+.5;ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,T+ph);ctx.stroke();ctx.textAlign='center';ctx.fillText(fx(v),x,T+ph+11)}
 ctx.strokeStyle=P.axis;ctx.beginPath();ctx.moveTo(L+.5,T);ctx.lineTo(L+.5,T+ph+.5);ctx.lineTo(L+pw,T+ph+.5);ctx.stroke();
 if(o.xlab){ctx.textAlign='center';ctx.fillText(o.xlab,L+pw/2,h-8)}
 if(o.ylab&&!small){ctx.save();ctx.translate(10,T+ph/2);ctx.rotate(-Math.PI/2);ctx.textAlign='center';ctx.fillText(o.ylab,0,0);ctx.restore()}
 ctx.save();ctx.beginPath();ctx.rect(L,T,pw,ph);ctx.clip();
 for(const l of o.hlines||[]){ctx.strokeStyle=l.color;ctx.setLineDash(l.dash||[]);ctx.beginPath();ctx.moveTo(L,Y(l.y));ctx.lineTo(L+pw,Y(l.y));ctx.stroke();ctx.setLineDash([])}
 for(const s of o.series||[]){const pts=s.pts;if(!pts.length)continue;ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineWidth=s.width||1.6;ctx.setLineDash(s.dash||[]);
  if(s.bars){const bw=Math.max(1,pw/pts.length*0.85);for(const [x,y] of pts){const yy=Y(Math.max(y0,y));ctx.fillRect(X(x)-bw/2,yy,bw,Y(y0)-yy)}continue}
  if(s.stems){for(const [x,y] of pts){ctx.beginPath();ctx.moveTo(X(x),Y(0));ctx.lineTo(X(x),Y(y));ctx.stroke()}continue}
  if(!s.dots||s.line){ctx.beginPath();pts.forEach(([x,y],i)=>{const px=X(x),py=Y(y);if(!i)ctx.moveTo(px,py);else if(s.step){ctx.lineTo(px,Y(pts[i-1][1]));ctx.lineTo(px,py)}else ctx.lineTo(px,py)});ctx.stroke()}
  if(s.dots){const r=s.r||2.5;for(const [x,y] of pts){ctx.beginPath();ctx.arc(X(x),Y(y),r,0,7);ctx.fill()}}
  ctx.setLineDash([])}
 ctx.restore();
 for(const v of o.vlines||[]){const x=X(v.x);ctx.strokeStyle=v.color||P.ink;ctx.setLineDash(v.dash||[]);ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,T+ph);ctx.stroke();ctx.setLineDash([]);if(v.label){ctx.fillStyle=v.color||P.ink;ctx.textAlign=x>L+pw*0.7?'right':'left';ctx.fillText(v.label,x+(x>L+pw*0.7?-5:5),T+8)}}
 for(const l of o.hlines||[])if(l.label){ctx.fillStyle=l.color;ctx.textAlign='right';ctx.fillText(l.label,L+pw-4,Y(l.y)-8)}
 return{X,Y,L,T,pw,ph,ctx,w,h,inv:px=>x0+(px-L)/pw*(x1-x0)};
}

/* ---------- controls ---------- */
/* fields(container, defs:[{k,label,min,max,step,fmt,log?}], obj, onChange) */
function fields(el,defs,obj,on){
 el.innerHTML=defs.map(d=>`<div class="field"><label for="f-${d.k}">${d.label}</label><span class="num" id="fv-${d.k}">${d.fmt(obj[d.k])}</span><input type="range" id="f-${d.k}" min="${d.log?0:d.min}" max="${d.log?1000:d.max}" step="${d.log?1:d.step}" value="${d.log?Math.round(Math.log(obj[d.k]/d.min)/Math.log(d.max/d.min)*1000):obj[d.k]}"></div>`).join('');
 const set=(d,v)=>{obj[d.k]=v;el.querySelector('#fv-'+d.k).textContent=d.fmt(v)};
 el.addEventListener('input',e=>{const d=defs.find(x=>'f-'+x.k===e.target.id);if(!d)return;let v=+e.target.value;if(d.log)v=d.min*Math.pow(d.max/d.min,v/1000);set(d,v);on&&on(d.k,v)});
 return{update(){for(const d of defs){const i=el.querySelector('#f-'+d.k);i.value=d.log?Math.round(Math.log(obj[d.k]/d.min)/Math.log(d.max/d.min)*1000):obj[d.k];set(d,obj[d.k])}}};
}
function seg(el,opts,val,on){el.innerHTML=opts.map(([v,l])=>`<button type="button" data-v="${v}" aria-pressed="${v===val}">${l}</button>`).join('');
 el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));on(b.dataset.v)})}
function loop(fn){let last=performance.now();const t=ts=>{const dt=Math.min(0.1,(ts-last)/1000);last=ts;fn(dt,ts);requestAnimationFrame(t)};requestAnimationFrame(t)}
function onResize(els,fn){const ro=new ResizeObserver(fn);els.forEach(e=>e&&ro.observe(e));return ro}

/* ---------- saving files ---------- */
async function save(name,blob){
 let dl=null;try{if(window.claude&&window.claude.use)dl=await window.claude.use('downloads')}catch(e){dl=null}
 if(dl){try{await dl.save({filename:name,data:blob});toast('Saved '+name)}catch(e){toast(e&&e.code==='declined'?'Save cancelled.':'Could not save ('+((e&&e.code)||'error')+').',4000)}return}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);toast('Downloading '+name);
}
function csvBlob(ev,withLabel=false){return new Blob([C.toCSV(ev,withLabel)],{type:'text/csv'})}

return Object.assign({},C,{$,$$,MODULES,TEACH,REPO,VERSION,LOGO,header,footer,toast,clamp,fmtN,fmtK,fmtB,fmtT,esc,css,isDark,pal,rgb,onTheme,renderEvents,fit,ticks,plot,fields,seg,loop,onResize,save,csvBlob});
})();
