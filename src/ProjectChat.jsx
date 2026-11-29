import {Crystal} from './CopperMountain';
import React,{useEffect,useRef,useState} from 'react';
import {BookOpen,MessageCircle,Send,X} from 'lucide-react';
import './project-chat.css';

const sections={factory:'Участок',orders:'Заказы',compare:'Варианты',passport:'Паспорт и решения'};
export default function ProjectChat({navigate}){
  const [open,setOpen]=useState(false),[draft,setDraft]=useState(''),[log,setLog]=useState([]),[busy,setBusy]=useState(false);
  const input=useRef(null),trigger=useRef(null),history=useRef(null),active=useRef(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  useEffect(()=>{if(open)input.current?.focus()},[open]);
  useEffect(()=>{if(history.current)history.current.scrollTop=history.current.scrollHeight},[log,busy,open]);
  function close(){setOpen(false);trigger.current?.focus()}
  async function ask(text){
    const question=text.trim();
    if(!question||active.current)return;
    const controller=new AbortController();active.current=controller;
    setLog(prev=>[...prev,{user:true,text:question}]);setDraft('');setBusy(true);
    try{
      const response=await fetch('/api/project-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question}),signal:controller.signal});
      if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('Для чата откройте сайт через локальный сервер.');
      const data=await response.json();
      if(!response.ok)throw new Error(data.error);
      setLog(prev=>[...prev,{text:data.answer,section:data.section}]);
    }catch(e){if(!controller.signal.aborted)setLog(prev=>[...prev,{text:e instanceof TypeError?'Нет связи с сервером помощника. Проверьте, что сайт запущен через npm run dev.':e.message}])}
    finally{active.current=null;setBusy(false)}
  }
  return <aside className="project-chat" onKeyDown={e=>{if(open&&e.key==='Escape'){e.stopPropagation();close()}}}>
    {open&&<section className="chat-window" aria-labelledby="chat-title" id="project-conversation">
      <header><h2 id="chat-title">Помощник участка</h2><button type="button" aria-label="Закрыть чат" onClick={close}><X size={18}/></button></header>
      <div ref={history} className="chat-history" role="log" aria-live="polite">
        {!log.length&&<><p>Что хотите узнать о производственном плане?</p>{['Сколько станков на участке?','Как согласовать план?','Сколько длится ремонт GRIND-2?'].map(q=><button className="chat-suggestion" key={q} onClick={()=>ask(q)}>{q}</button>)}</>}
        {log.map((m,i)=><div key={i} className={'chat-message'+(m.user?' from-user':'')}><p>{m.text}</p>{m.section&&<button className="chat-source" onClick={()=>{close();navigate(m.section)}}><BookOpen size={14}/>{sections[m.section]}</button>}</div>)}
        {busy&&<p role="status">Ищу ответ в материалах проекта…</p>}
      </div>
      <form onSubmit={e=>{e.preventDefault();ask(draft)}}><input ref={input} aria-label="Вопрос по проекту" placeholder="Вопрос по проекту…" maxLength={450} value={draft} onChange={e=>setDraft(e.target.value)}/><button aria-label="Отправить вопрос" disabled={busy||!draft.trim()}><Send size={17}/></button></form>
    </section>}
    <button ref={trigger} className="chat-launcher" type="button" aria-expanded={open} aria-label="Помощник участка" onClick={()=>open?close():setOpen(true)}><Crystal/></button>
  </aside>
}
