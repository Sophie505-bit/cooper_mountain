import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=path.resolve('screenshots');
fs.mkdirSync(dir,{recursive:true});
const base='http://127.0.0.1:19349';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let tab;
for(let i=0;i<50 && !tab;i++){try{tab=(await(await fetch(base+'/json/list')).json()).find(p=>p.type==='page')}catch{}if(!tab)await pause(200)}
const ws=new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
const pending=new Map();let id=0;
ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){const [res,rej]=pending.get(m.id);pending.delete(m.id);m.error?rej(Error(m.error.message)):res(m.result)}};
function call(method,params={}){return new Promise((r,j)=>{pending.set(++id,[r,j]);ws.send(JSON.stringify({id,method,params}))})}
async function ev(expression){const res=await call('Runtime.evaluate',{expression,returnByValue:true});if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description||expression);return res.result?.value}
const q=JSON.stringify;
const button=t=>'[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==='+q(t)+')';
const label=(s,t)=>'[...document.querySelectorAll('+q(s)+')].find(b=>b.textContent.trim()==='+q(t)+')';
const sel=s=>'document.querySelector('+q(s)+')';
const click=async e=>{await ev('(()=>{const b='+e+';if(!b||b.disabled)throw Error("Недоступно '+e.replaceAll('"','').replaceAll("'","")+'"); b.click()})()');await pause(300)};
const action=t=>click(button(t));
async function top(e){await ev(e?e+'.scrollIntoView({block:"start",behavior:"instant"});window.scrollBy({top:-82,behavior:"instant"})':'window.scrollTo({top:0,behavior:"instant"});document.querySelector(".content")?.scrollTo({top:0,behavior:"instant"})');await pause(550)}
const close=()=>click(sel('.modal-close'));
async function snap(name){await pause(650);if(await ev('!!document.querySelector(".webgl-fallback")'))throw Error('WebGL unavailable');const b=Buffer.from((await call('Page.captureScreenshot',{format:'png',fromSurface:true})).data,'base64');fs.writeFileSync(path.join(dir,name+'.png'),b);console.log(name,b.length);}
const waitfor=async e=>{for(let i=0;i<100;i++){if(await ev('Boolean('+e+')'))return;await pause(200)}throw Error('Timeout '+e)};
try{
await call('Emulation.setDeviceMetricsOverride',{width:1536,height:1024,deviceScaleFactor:1,mobile:false});
await call('Page.navigate',{url:pathToFileURL(path.resolve('docs/index.html')).href});
await waitfor(sel('.factory-canvas canvas'));await pause(1800);
await action('Логика модели');await top(sel('.logic-content'));await snap('14-model');
} finally {ws.close()}
