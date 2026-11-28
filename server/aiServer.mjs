import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {scenarioSnapshot} from '../src/aiPlanning.js';
import {validateConfig} from '../src/engine.js';
import {providerConfig,providerStatus,requestProposals} from './providers.mjs';
export function createAiServer({env=process.env,fetchImpl=fetch}={}){
 const allowedOrigin=env.AI_ALLOWED_ORIGIN||'http://127.0.0.1:5173';let active=false;
 return http.createServer(async(req,res)=>{
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  if(req.headers.origin&&req.headers.origin!==allowedOrigin)return send(403,{error:'Недопустимый Origin'});
  let settings;try{settings=providerConfig(env);}catch(e){return send(400,{error:e.message});}
  if(req.url==='/api/ai/status'&&req.method==='GET')return send(200,await providerStatus(settings,fetchImpl));
  if(req.url!=='/api/ai/plan'||req.method!=='POST')return send(404,{error:'Не найдено'});
  if(!settings.local&&(!settings.key||!settings.model))return send(503,{error:'ИИ не подключён. Укажите AI_API_KEY и AI_MODEL в серверном .env.'});
  if(active)return send(429,{error:'Дождитесь завершения текущего подбора'});
  active=true;
  try{
   if(!req.headers['content-type']?.startsWith('application/json'))throw Error('Ожидается JSON');
   let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>100000)throw Error('Слишком большой запрос');}
   const {config:raw,goal}=JSON.parse(body);if(typeof goal!=='string'||goal.length>1000)throw Error('Цель: до 1000 символов');
   const config=validateConfig(raw),snapshot=scenarioSnapshot(config);
   send(200,await requestProposals(settings,{goal,snapshot},fetchImpl));
  }catch(e){send(400,{error:e.name==='TimeoutError'?'Истекло время ожидания ИИ. Локальной модели может требоваться больше ресурсов.':e.message==='fetch failed'?'Не удалось связаться с моделью. Для Ollama запустите pnpm ollama:start.':e.message});}finally{active=false;}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)createAiServer().listen(Number(process.env.AI_PORT)||8787,'127.0.0.1',()=>console.log('AI planning API: http://127.0.0.1:8787'));
