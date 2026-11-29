import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawn,execFileSync} from 'node:child_process';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
const root=fileURLToPath(new URL('../',import.meta.url)),local=path.join(root,'.local'),model=process.env.AI_MODEL||'qwen2.5:1.5b',base=process.env.OLLAMA_BASE_URL||'http://127.0.0.1:11434';
if(new URL(base).hostname!=='127.0.0.1'||new URL(base).port!=='11434')throw Error('Автозапуск поддерживает 127.0.0.1:11434. Другой локальный адрес запустите самостоятельно.');
if(/cloud/i.test(model))throw Error('Для этого режима выберите локальную модель, без cloud.');
// A child-process-only profile keeps Ollama keys/config inside the project.
// The user's Windows profile and persistent environment are never changed.
const env={...process.env,...(process.platform==='win32'?{USERPROFILE:path.join(local,'profile')}:{}),OLLAMA_HOST:'127.0.0.1:11434',OLLAMA_MODELS:path.join(local,'models'),OLLAMA_NO_CLOUD:'1'};
async function alive(){try{return (await fetch(base+'/api/tags',{signal:AbortSignal.timeout(1500)})).ok;}catch{return false;}}
async function download(url,target){const response=await fetch(url);if(!response.ok)throw Error(`Download HTTP ${response.status}`);let bytes=0,last=Date.now();const total=Number(response.headers.get('content-length'));
 const progress=new TransformStream({transform(chunk,controller){bytes+=chunk.length;if(Date.now()-last>15000){console.log(`Downloaded ${Math.round(bytes/1e6)} / ${Math.round(total/1e6)} MB`);last=Date.now();}controller.enqueue(chunk);}});
 await pipeline(Readable.fromWeb(response.body.pipeThrough(progress)),fs.createWriteStream(target));
}
async function binary(install){
 const portable=path.join(local,'ollama','ollama.exe');if(fs.existsSync(portable))return portable;
 try{return execFileSync(process.platform==='win32'?'where.exe':'which',['ollama'],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/)[0];}catch{}
 if(!install)throw Error('Ollama не установлен. Запустите pnpm ollama:setup.');
 if(process.platform!=='win32')throw Error('Установите Ollama с https://ollama.com/download и повторите pnpm ollama:setup.');
 await fsp.mkdir(local,{recursive:true});
 const response=await fetch('https://api.github.com/repos/ollama/ollama/releases/latest',{headers:{'User-Agent':'copper-mountain-local-setup'}});if(!response.ok)throw Error('Не удалось получить официальный релиз Ollama');const release=await response.json();
 const asset=release.assets.find(a=>a.name==='ollama-windows-amd64.zip'),checksums=release.assets.find(a=>a.name==='sha256sum.txt');if(!asset||!checksums)throw Error('В релизе отсутствует Windows CLI');
 const archive=path.join(local,'ollama.zip');console.log(`Downloading official Ollama ${release.tag_name}, ${Math.round(asset.size/1e6)} MB`);await download(asset.browser_download_url,archive);
 const sums=await (await fetch(checksums.browser_download_url)).text(),line=sums.split('\n').find(x=>x.trim().endsWith(asset.name)),hash=crypto.createHash('sha256');for await(const chunk of fs.createReadStream(archive))hash.update(chunk);if(!line?.startsWith(hash.digest('hex')))throw Error('Контрольная сумма Ollama не совпала');
 const destination=path.dirname(portable),quote=s=>"'"+s.replaceAll("'","''")+"'";
 execFileSync('powershell.exe',['-NoProfile','-Command',`Expand-Archive -LiteralPath ${quote(archive)} -DestinationPath ${quote(destination)} -Force`],{windowsHide:true,stdio:'inherit'});await fsp.unlink(archive);return portable;
}
async function start(install=false){
 if(await alive()){console.log('Ollama already available on '+base);return;}
 const executable=await binary(install);await fsp.mkdir(path.join(local,'profile'),{recursive:true});
 const out=fs.openSync(path.join(local,'ollama.log'),'a'),err=fs.openSync(path.join(local,'ollama-error.log'),'a');
 const child=spawn(executable,['serve'],{env,detached:true,windowsHide:true,stdio:['ignore',out,err]});child.on('error',e=>console.error(e.message));child.unref();fs.closeSync(out);fs.closeSync(err);
 for(let i=0;i<60;i++){if(await alive()){console.log('Local Ollama started, cloud disabled.');return;}await new Promise(r=>setTimeout(r,500));}
 throw Error('Ollama не запустился. Проверьте .local/ollama-error.log');
}
try{
 if(process.argv[2]==='serve'){
  if(await alive()){console.log('Ollama already available on '+base);process.exit(0);}
  const executable=await binary(false);await fsp.mkdir(path.join(local,'profile'),{recursive:true});console.log('Serving local Ollama, cloud disabled. Keep this terminal open.');
  const child=spawn(executable,['serve'],{env,windowsHide:true,stdio:'inherit'});await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error('Ollama stopped')));});
 }else{
 const setup=process.argv[2]==='setup';await start(setup);
 if(setup){console.log('Downloading local model '+model+' (first run requires internet)…');const response=await fetch(base+'/api/pull',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,stream:true})});if(!response.ok)throw Error('Не удалось скачать модель');let pending='',last=0,status='';
  const decoder=new TextDecoder();for await(const chunk of response.body){pending+=decoder.decode(chunk,{stream:true});let newline;while((newline=pending.indexOf('\n'))>=0){const line=pending.slice(0,newline);pending=pending.slice(newline+1);if(!line.trim())continue;const item=JSON.parse(line);if(item.error)throw Error(item.error);if(Date.now()-last>5000||status!==item.status){console.log(item.total?`${item.status}: ${Math.round(100*(item.completed||0)/item.total)}%`:item.status);last=Date.now();status=item.status;}}}
  const tags=await (await fetch(base+'/api/tags')).json();if(!tags.models?.some(m=>m.name===model||m.name===model+':latest'))throw Error('Модель ещё не установлена. Повторите setup.');console.log('Ready. Run pnpm ollama:start, pnpm ai:server and pnpm dev.');}
 }
}catch(e){console.error(e.message);process.exitCode=1;}
