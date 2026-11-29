import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {retrieve} from './knowledge.mjs';

let loading, busy=false;
async function load() {
  const {getLlama,LlamaChatSession}=await import(pathToFileURL(resolve('.local-ai/node_modules/node-llama-cpp/dist/index.js')).href);
  const llama=await getLlama({gpu:false});
  const model=await llama.loadModel({modelPath:resolve('.local-ai/model.gguf')});
  const context=await model.createContext({contextSize:1536,threads:4});
  const grammars=await Promise.all([1,2,3].map(count=>llama.createGrammar({
    grammar:'root ::= '+Array.from({length:count},(_,i)=>'"'+(i+1)+'"').join(' | ')
  })));
  return {context,grammars,LlamaChatSession};
}
const unknown={answer:'В материалах проекта нет ответа на этот вопрос. Можно спросить о маршруте продукта, оборудовании, заказах или согласовании плана.'};
async function handler(req,res) {
  const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value))};
  if(req.method!=='POST')return send(405,{error:'Требуется POST.'});
  if(req.headers.origin && !['http://','https://'].some(prefix=>req.headers.origin===prefix+req.headers.host))return send(403,{error:'Запрос с другого сайта.'});
  if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'Требуется JSON.'});
  let body='';
  try{
    for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>4096)return send(413,{error:'Слишком длинный запрос.'})}
    const {question}=JSON.parse(body);
    if(typeof question!=='string'||!question.trim()||question.length>450)return send(400,{error:'Введите вопрос длиной до 450 символов.'});
    const passages=retrieve(question);
    if(!passages.length)return send(200,unknown);
    if(busy)return send(429,{error:'Помощник отвечает на другой вопрос. Повторите через несколько секунд.'});
    busy=true;
    try{
      loading??=load().catch(e=>{loading=null;throw e});
      const {context,grammars,LlamaChatSession}=await loading;
      const session=new LlamaChatSession({contextSequence:context.getSequence(),systemPrompt:'Выбери наиболее подходящий фрагмент для ответа на вопрос. Выведи его номер.'});
      try{
        const prompt=passages.map((p,i)=>(i+1)+'. '+p.passage).join('\n')+'\nВопрос: '+question+'\nНомер:';
        const result=await session.prompt(prompt,{temperature:0,maxTokens:4,grammar:grammars[passages.length-1]});
        const n=Number(result.trim().match(/^[0-3](?=[.\s)]|$)/)?.[0]);
        const fact=passages[n-1];
        return send(200,fact?{answer:fact.passage,section:fact.section}:unknown);
      }finally{session.dispose({disposeSequence:true})}
    }catch(e){console.error('Project assistant:',e.message);return send(503,{error:'Локальная модель недоступна. Проверьте установку по инструкции в README.'})}
    finally{busy=false}
  }catch{return send(400,{error:'Не удалось прочитать вопрос.'})}
}
export function projectChat(){
  const mount=server=>{server.middlewares.use('/api/project-chat',handler)};
  return {name:'project-chat',configureServer:mount,configurePreviewServer:mount};
}
