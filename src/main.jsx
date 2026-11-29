import {Crystal, NightComparison, IncidentSummary} from './CopperMountain';
import ProjectChat from './ProjectChat.jsx';
import Workspace from './Workspace.jsx';
import {workspaceIndex,scenarioStorage,createScenario,saveIndex,scenarioName} from './scenarioStore.js';
import {Placement,ScenarioReport} from './ScenarioReport';
import {decisionStage} from './decisions';
import {Button} from "./components/ui/button";
import {Input} from "./components/ui/input";
import "./kit.css";import {Choice,Range} from "./components/Controls";import {Card} from "./components/ui/card";
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "./components/ui/table";
import React,{useState,useMemo,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {Box,Layers3,GitBranch,SlidersHorizontal,Upload,Download,Play,Pause,RotateCcw,Check,ChevronDown,Clock3,Users,Package,Activity,ArrowUpRight,Settings2,Wrench,AlertTriangle,CheckCircle2,X,Info,Maximize2,MousePointer2,Search,LockKeyhole,FileCheck2,BookOpen,Menu} from 'lucide-react';
import OptimizerWorker from './optimizer.worker.js?worker&inline';
import Factory from './Factory.jsx';
import {DEFAULT_CONFIG,POLICIES,PRODUCTS,MACHINES,TYPES,simulate,optimize,stateAt,fmtTime,validateConfig,workMinutes,captureWorkPlan} from './engine.js';

import './theme.css';
import './copper.css';
import {Agreement} from './Agreement.jsx';
import {appendDecision} from './versions.js';
import {describeFlows} from './flows.js';
import CommandMenu from './CommandMenu.jsx';
import OutputChart from './OutputChart.jsx';
const nf=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0});
const num=n=>nf.format(Math.max(0,Math.round(n))),million=n=>(n/1e6).toLocaleString('ru-RU',{maximumFractionDigits:2});
const STATUS={running:'В работе',setup:'Переналадка',maintenance:'ТО',repair:'Ремонт',waiting:'Ожидание',idle:'Свободна',break:'Перерыв'};
const load=store=>{try{const s=JSON.parse(store.getItem('epoch-config'));return s?validateConfig(s):structuredClone(DEFAULT_CONFIG);}catch{return structuredClone(DEFAULT_CONFIG);}};
function Icon({icon:I,...props}){return <I size={18} strokeWidth={1.7} {...props}/>;}
function App({index,store,manage}){
 const [showFlows,setShowFlows]=useState(false);
 const [tempo,setTempo]=useState(80);
 const dialAngle=n=>(.78+1.44*n)*Math.PI;
 const dialPoint=(fraction,radius)=>({x:100+radius*Math.cos(dialAngle(fraction)),y:91+radius*Math.sin(dialAngle(fraction))});
 const knob=dialPoint((tempo-1)/119,76);
 function dialPointer(e){const r=e.currentTarget.getBoundingClientRect();const angle=Math.atan2((e.clientY-r.top)/r.height*155-91,(e.clientX-r.left)/r.width*200-100);const start=.78*Math.PI,span=1.44*Math.PI;let d=(angle-start+2*Math.PI)%(2*Math.PI);if(d>span)d=d>(span+2*Math.PI)/2?0:span;setTempo(Math.round(1+119*d/span))}
 const currentScenario=index.items.find(i=>i.id===index.active);
 const [config,setConfig]=useState(()=>load(store)),[policy,setPolicy]=useState(()=>POLICIES.find(p=>p.id===store.getItem('epoch-policy'))||POLICIES[0]),[time,setTime]=useState(160),[playing,setPlaying]=useState(false),[selected,setSelected]=useState('grind-2'),[tab,setTab]=useState('orders'),[view,setView]=useState('iso'),[modal,setModal]=useState(null),[toast,setToast]=useState(''),[locked,setLocked]=useState(()=>store.getItem('epoch-locked')==='true'||config.events>0),[role,setRole]=useState('Планер'),[search,setSearch]=useState(''),[optimizing,setOptimizing]=useState(false),[optimization,setOptimization]=useState(null),[menu,setMenu]=useState(false);
 const [decision,setDecision]=useState(()=>{try{return JSON.parse(store.getItem('epoch-decisions')||'[]').at(-1);}catch{return null;}});
 const planner=role==='Планер';
 const stage=decisionStage(decision,config,policy,locked),approved=stage===3;
 function recordDecision(entry,context={config,policy,locked}){
   try{
     const saved=JSON.parse(store.getItem('epoch-decisions')||'[]');
     if(!Array.isArray(saved))throw Error();
     const record=appendDecision(saved,entry,context.config,context.policy,context.locked);
     store.setItem('epoch-decisions',JSON.stringify([...saved,record]));
     setDecision(record);
   }catch{notify('Не удалось сохранить решение в этом браузере');}
 }
 const file=useRef(),worker=useRef(),request=useRef(0);const result=useMemo(()=>simulate(config,policy),[config,policy]);const states=useMemo(()=>stateAt(result,time),[result,time]);
 const epoch=result.epochs.find(e=>time>=e.start&&time<e.end)||result.epochs.at(-1),machine=MACHINES.find(m=>m.id===selected),ms=states[selected],type=TYPES.find(t=>t.id===machine.type),shift=Math.min(3,Math.floor(time/720));
 const flows=useMemo(()=>describeFlows(states,epoch.rates),[states,epoch]);
 const fraction=Math.min(1,Math.max(0,(time-epoch.start)/(epoch.end-epoch.start)));
 const completed=PRODUCTS.reduce((sum,p)=>sum+epoch.finalStart[p]+(epoch.final[p]-epoch.finalStart[p])*fraction,0),required=config.orders.reduce((a,o)=>a+o.quantity,0),ontime=Math.max(0,100*(1-result.missed/required));
 const notify=s=>{setToast(s);setTimeout(()=>setToast(''),4500);};
 const update=(patch,replace=false)=>{request.current++;worker.current?.terminate();setOptimizing(false);setConfig(c=>replace?patch:({...c,...patch}));setOptimization(null);};
 useEffect(()=>{store.setItem('epoch-config',JSON.stringify(config));},[config]);
 useEffect(()=>{store.setItem('epoch-locked',String(locked));},[locked]);
 useEffect(()=>{const onKey=e=>{if(e.key==='Escape'){setModal(null);setMenu(false);}};document.addEventListener('keydown',onKey);return()=>document.removeEventListener('keydown',onKey);},[]);
 useEffect(()=>{
   if(!playing)return;
   let last=performance.now();
   const timer=setInterval(()=>{
     const now=performance.now(), advance=(now-last)*tempo/1000;
     last=now;
     setTime(t=>Math.min(2879,t+advance));
   },100);
   return ()=>clearInterval(timer);
 },[playing,tempo]);
 useEffect(()=>{if(playing&&time>=2879)setPlaying(false)},[time,playing]);
 function togglePlayback(){
   if(!playing&&time>=2879)setTime(0);
   setPlaying(active=>!active);
 }
 const runOptimize=()=>{
   worker.current?.terminate();
   const id=++request.current;
   setOptimizing(true);
   function accept(result){
     if(id!==request.current)return;
     setOptimizing(false);setOptimization(result);setModal('variants');
   }
   function localCalculation(){
     setTimeout(()=>{
       if(id!==request.current)return;
       try{accept(optimize(config));}catch(error){setOptimizing(false);notify(error.message);}
     },0);
   }
   try{
     const w=new OptimizerWorker();
     worker.current=w;
     w.onmessage=({data})=>{
       w.terminate();
       if(id!==request.current)return;
       if(data.ok)accept(data.result);
       else {setOptimizing(false);notify(data.error);}
     };
     w.onerror=e=>{e.preventDefault();w.terminate();localCalculation();};
     w.postMessage(config);
   }catch{localCalculation();}
 };
 useEffect(()=>()=>{request.current++;worker.current?.terminate();},[]);
 useEffect(()=>{store.setItem('epoch-policy',policy.id);},[policy]);
 const download=()=>{const data={...config};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='epoch-scenario.json';a.click();URL.revokeObjectURL(url);notify('Параметры сценария сохранены в JSON');};
 const importFile=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>100000)throw Error('Файл должен быть меньше 100 КБ.');const c=validateConfig(JSON.parse(await f.text()));if(locked&&c.staff.some((n,i)=>i<2&&n!==config.staff[i]))throw Error('Заявка на смены 1–2 зафиксирована. Сбросьте сценарий, чтобы загрузить другую заявку.');if(config.events>0)throw Error('Для импорта другого сценария сначала восстановите исходный кейс.');update(c,true);if(c.events>0)setLocked(true);notify('Сценарий загружен и пересчитан');}catch(err){notify(err.message);}e.target.value='';};
 const setVariant=v=>{setPolicy(v.policy);update({maintenanceOffset:v.offset??config.maintenanceOffset});setModal(null);notify(`Применён вариант «${v.policy.name}». План стал черновиком.`);};
 const applyBreakdown=()=>{if(!locked){notify('Сначала зафиксируйте заявку на смены 1–2 в параметрах');setModal('parameters');return;}if(config.events===0){const next={...config,events:1,baselinePolicy:policy.id,baselineOffset:config.maintenanceOffset,...captureWorkPlan(config,'baseline')};update(next,true);recordDecision({stage:stage?1:0,action:'incident',at:new Date().toISOString(),role,note:'Поломка GRIND в 10:00, ремонт до 13:00'},{config:next,policy,locked});}setTime(120);};
 const applyAbsence=()=>{if(config.events===1){const next={...config,events:2,firstReplanPolicy:policy.id,firstReplanOffset:config.maintenanceOffset,...captureWorkPlan(config,'firstReplan')};update(next,true);recordDecision({stage:stage?1:0,action:'incident',at:new Date().toISOString(),role,note:'Сообщение в 19:30: два невыхода на смену 2'},{config:next,policy,locked});}setTime(690);};
 useEffect(()=>{
   const observer=new IntersectionObserver(entries=>{
     for(const entry of entries)if(entry.isIntersecting){
       entry.target.classList.add('section-arrived');
       observer.unobserve(entry.target);
     }
   },{threshold:.06});
   for(const section of document.querySelectorAll('.content > :is(.stats,.factory-layout,.event-strip,.production-report,.white-panel,.variant-grid,.logic-content,.playback)'))observer.observe(section);
   return ()=>observer.disconnect();
 },[tab]);
 useEffect(()=>{
   if(!modal)return;
   const focus=document.activeElement;
   const old=document.body.style.overflow;
   document.querySelector('.control-panel')?.scrollIntoView({block:'start',behavior:'instant'});
   document.querySelector('.modal-close')?.focus({preventScroll:true});
   return ()=>{document.body.style.overflow=old;focus?.focus({preventScroll:true});};
 },[modal]);
 const nav=[['factory',Box,'Участок'],['orders',Package,'Заказы'],['compare',GitBranch,'Варианты'],['passport',FileCheck2,'Паспорт и решения']];
 return <div className={"spatial-app cm-app view-"+tab+(modal?" in-subview":"")}>
  <ProjectChat navigate={page=>{setTab(page);setModal(null);requestAnimationFrame(()=>document.querySelector('.control-panel')?.scrollIntoView({block:'start'}))}}/>
  <Factory flows={flows} states={states} selected={selected} onSelect={setSelected} view={view} playing={playing} showFlows={showFlows}/>
  <header className="spatial-header"><nav aria-label="Разделы">{nav.map(([id,I,label])=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);setModal(null);window.scrollTo({top:0,behavior:'instant'})}}><I size={17}/>{label}</button>)}</nav><button className="space-button" onClick={()=>setModal('workspace')} aria-label="Рабочее пространство"><Layers3 size={16} aria-hidden="true"/></button></header>
  <main className="control-panel"><section className="cm-desk"><div className="cm-brand"><Crystal/><div><strong>copper mountain</strong><small>{config.events===0?'Планирование · день D, 11:00':config.events===1?'Событие · D+1, 10:00':'Событие · D+1, 19:30'}</small></div></div>
  <Agreement config={config} policy={policy} locked={locked} role={role} setRole={r=>{setRole(r);setTab(r==='Планер'?'orders':'factory');setModal(null);window.scrollTo(0,0)}} result={result} stage={stage} onDecision={recordDecision} openStaff={()=>setModal('parameters')}/></section>{tab==="factory"&&!modal&&(<section className="cockpit" aria-label="Управление моделью">
 <div className="deck-machine frost"><div className="deck-label"><Settings2 size={17}/> Оборудование</div><Choice aria-label="Выбрать машину" value={selected} onChange={e=>setSelected(e.target.value)}>{MACHINES.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</Choice><small>{STATUS[ms.status]} · продукт {ms.product} · {num(flows.machineRates[selected]||0)} лезвий/мин</small></div>
 <button className="deck-view frost" onClick={()=>setView(view==='iso'?'top':'iso')}><Maximize2/>Ракурс <b>{view==='iso'?'Изометрия':'Сверху'}</b></button>
 <button className="deck-flow frost" aria-pressed={showFlows} onClick={()=>setShowFlows(!showFlows)}><Activity/>Потоки <b>{showFlows?'Все связи':'Выбранный станок'}</b></button>
 <div className="deck-dial frost"><strong>Темп симуляции</strong><small><i/>{playing?'Воспроизведение':'Пауза'}</small><div className="dial-face"><svg viewBox="0 0 200 155" aria-hidden="true"><path d="M 41 139 A 76 76 0 1 1 159 139" pathLength="100" className="dial-base"/><path d="M 41 139 A 76 76 0 1 1 159 139" pathLength="100" strokeDasharray={((tempo-1)/119*100)+' 100'} className="dial-on"/>{Array.from({length:31},(_,i)=>{const a=dialPoint(i/30,61),b=dialPoint(i/30,i%5===0?54:57);return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="white" strokeWidth="1.4"/>})}<circle cx={knob.x} cy={knob.y} r="6" fill="#fff" stroke="#ff1688" strokeWidth="2"/></svg><input aria-label="Темп симуляции" type="range" min="1" max="120" value={tempo} onChange={e=>setTempo(+e.target.value)} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);dialPointer(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))dialPointer(e)}}/><button aria-label={playing?'Приостановить':'Воспроизвести'} type="button" onClick={togglePlayback}>{playing?<Pause/>:<Play/>}</button><b>{tempo}×</b></div></div>
 <div className="deck-time frost"><div><button aria-label="В начало" onClick={()=>{setPlaying(false);setTime(0)}}><RotateCcw size={16}/></button><b>{fmtTime(time)}</b><small>Смена {shift+1} из 4</small></div><Range aria-label="Время симуляции" type="range" min="0" max="2879" step="1" value={time} onChange={e=>{setTime(+e.target.value);setPlaying(false)}}/></div>
 </section>)}<div className="panel-tools"><button onClick={()=>setModal('workspace')}><Layers3 size={15}/>{currentScenario.name}</button><span>{fmtTime(time)} · Смена {shift+1}</span><CommandMenu actions={[[ "Рабочее пространство",()=>setModal("workspace")],...nav.map(([id,,label])=>[label,()=>{setTab(id);setModal(null)}]),["Параметры сценария",()=>setModal("parameters")],["Подобрать план",runOptimize]]}/></div>
   <div className="content" key={tab} hidden={!!modal}>
    <div className="page-heading"><div><div className="eyebrow">Горизонт · двое производственных суток</div><h1>{tab==='factory'?'План участка':tab==='orders'?'Заказы и выпуск':tab==='compare'?'Варианты плана':tab==='passport'?'Паспорт сценария':'Как устроен расчёт'} <span className={`badge ${approved?'good':''}`}>{['Черновик заказов','Подготовка плана','На согласовании','Согласован'][stage]}</span></h1><p>{tab==='factory'?'Состояние оборудования, выпуск и расписание на четыре смены':tab==='orders'?'Потребность и выпуск после участка PACK':tab==='compare'?'Сравнение решений на одинаковых исходных данных':'Маршруты, ограничения и правила расчёта'}</p></div><div className="heading-actions"><Button className="button" onClick={()=>setModal('parameters')}><SlidersHorizontal size={16}/>Параметры</Button><Button className="button primary" onClick={runOptimize} disabled={optimizing}><GitBranch size={17}/>{optimizing?'Считаем варианты…':'Подобрать план'}</Button></div></div>
    <div className="stats"><Stat label="Выпуск за двое суток" value={`${million(result.total)} млн`} hint={`из ${million(required)} млн лезвий`} icon={Package}/><Stat label="Выполнение к сроку" value={`${ontime.toLocaleString('ru-RU',{maximumFractionDigits:1})}%`} hint={result.missed>1?`${num(result.missed)} лезвий не к сроку`:'Все заказы в срок'} icon={CheckCircle2} color={result.missed>1?'orange':'green'}/><Stat label="Пик занятых в плане" value={`${Math.max(...result.shiftStats.map(s=>s.peak))} чел.`} hint={`${num(result.labor)} человеко-часов за 4 смены`} icon={Users}/><Stat label="Обязательные работы" value={`${result.maint.length+result.vals.length-result.remainingWorks.length} / ${result.maint.length+result.vals.length}`} hint={result.remainingWorks.length?'Есть незавершённые работы':'5 ТО и 4 валидационные работы · по машинам'} icon={Wrench} color={result.remainingWorks.length?'orange':'green'}/></div>
    {tab==='factory'&&<>

     <div className="section-toolbar"><div className="segmented"><span className="selected" style={{display:"inline-flex",gap:6,alignItems:"center",padding:"0 10px"}}><Box size={15}/>3D-участок</span><Button onClick={()=>{setSearch('');setModal('schedule');}}><Activity size={15}/>Расписание</Button></div><div className="toolbar-right"><span className="scenario-label">Вариант</span><Choice aria-label="Стратегия плана" disabled={planner} value={policy.id} onChange={e=>{setPolicy(POLICIES.find(p=>p.id===e.target.value));}}>{POLICIES.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</Choice></div></div>
     <div className="station-tools"><details className="flow-readout"><summary>Потоки · {flows.links.length} · персонал {epoch.used}/{epoch.available}</summary><p>Лезвий/мин. Скорость этапа распределена поровну между работающими машинами. Связи показывают расчётное распределение.</p>{flows.links.map(x=><div key={x.product+x.from+x.to}>{x.product} · {x.from} → {x.to} <b>{num(x.rate)}</b></div>)}</details></div><div className="station-data">
     <aside className="detail-panel"><div className="detail-heading"><span className="eyebrow">Оборудование</span><Settings2 size={16}/></div><strong>{machine.name}</strong><div className={`status-pill ${ms.status}`}><i/>{STATUS[ms.status]}{ms.validation?' · валидация':''}</div><div className="detail-grid"><div>Продукт<strong><span className={`product-dot p${PRODUCTS.indexOf(ms.product)}`}/>{ms.product}</strong></div><div>Текущий выпуск, лезвий/мин<strong>{num(flows.machineRates[selected]||0)} / {num(type.speed*.85)}</strong></div><div>Обслуживание<strong>{type.operators} на {type.group} маш.</strong></div><div>Текущий интервал<strong>{fmtTime(ms.end).split(' ')[1]}</strong></div></div><div className="detail-explanation"><Info size={16}/><span>{ms.status==='repair'?'Ремонт 10:00–13:00. Потеря 150 рабочих минут. Оператор освобождён.':ms.validation?'Машина выпускает продукцию. На время валидации назначен +1 работник.':ms.status==='maintenance'?'Во время ТО выпуска нет. Штатный оператор доступен для других работ.':ms.reason||'Скорость учитывает коэффициент 0,85. Подсветка показывает состояние в выбранное время.'}</span></div><Button className="button full" onClick={()=>{setSearch(machine.id);setModal('schedule');}}><Clock3 size={15}/>Показать в расписании</Button></aside></div>
     
     <div className="event-strip"><div><span className="event-icon"><Activity size={17}/></span><div><strong>Проверить устойчивость плана</strong><small>События применяются последовательно</small></div></div><Button disabled={planner||config.events>=1} className={`event-button ${config.events>=1?'applied':''}`} onClick={applyBreakdown}><Wrench size={15}/>{config.events>=1?<Check size={14}/>:null}Поломка GRIND · 10:00</Button><Button disabled={planner||config.events!==1} className={`event-button ${config.events===2?'applied':''}`} onClick={applyAbsence}><Users size={15}/>{config.events===2?<Check size={14}/>:null}−2 человека · ночная смена</Button><Button disabled={planner||!config.events} className="icon-btn" title="Убрать события" onClick={()=>{setPolicy(POLICIES.find(p=>p.id===config.baselinePolicy)||POLICIES[0]);update({events:0,maintenanceOffset:config.baselineOffset??0,baselinePolicy:undefined,baselineOffset:undefined,firstReplanPolicy:undefined,firstReplanOffset:undefined,workStarts:config.baselineWorkStarts??config.workStarts,maintenanceMachines:config.baselineMaintenanceMachines??config.maintenanceMachines,validationMachines:config.baselineValidationMachines??config.validationMachines,baselineWorkStarts:undefined,baselineMaintenanceMachines:undefined,baselineValidationMachines:undefined,firstReplanWorkStarts:undefined,firstReplanMaintenanceMachines:undefined,firstReplanValidationMachines:undefined});setTime(160);}}><RotateCcw size={15}/></Button></div>
     {config.events>0&&<IncidentSummary config={config} result={result}/>}
     <OutputChart epochs={result.epochs} products={PRODUCTS}/>

    </>}
    {tab==='orders'&&<Orders planner={planner} update={update} result={result} config={config} onEdit={()=>setModal('parameters')}/>}
    {tab==='compare'&&<Variants config={config} optimization={optimization} onApply={planner?null:setVariant} current={policy.id} run={runOptimize}/>}
    {tab==='passport'&&<ScenarioReport store={store} config={config} result={result}/>}

  
    <footer><span><span className="pulse-dot"/>Расчёт обновлён · {result.epochs.length} эпох · {result.ms.toFixed(1)} мс</span><span>Учебная модель · дискретный участок · {MACHINES.length} машин</span><span>copper mountain · v1.5</span></footer>
   </div>
  {modal&&<div className="panel-subview"><section className={`modal ${modal==='parameters'?'parameters-modal':''}`} role="region" aria-label={modal==='workspace'?'Рабочее пространство':modal==='schedule'?'Расписание оборудования':modal==='parameters'?'Параметры сценария':'Сравнение вариантов'} onClick={e=>e.stopPropagation()}><Button className="modal-close icon-btn" onClick={()=>setModal(null)} aria-label="Закрыть"><X size={20}/></Button>
   {modal==='workspace'&&<Workspace index={index} manage={manage} stage={stage} result={result} go={(page,minute,machineId,orderId)=>{setModal(null);setTab(page);if(machineId)setSelected(machineId);if(orderId)requestAnimationFrame(()=>document.getElementById('order-'+orderId)?.focus());if(minute!==undefined){setPlaying(false);setTime(minute);}}}/>}
   {modal==='schedule'&&<Timeline result={result} time={time} selected={selected} onSelect={setSelected} setTime={setTime} search={search} setSearch={setSearch}/>}
   {modal==='parameters'&&<><h2>Параметры сценария</h2><p className="muted">Изменения сразу пересчитывают план. Эксперименты с объёмами — отдельное допущение к кейсу. После запуска событий объёмы зафиксированы.</p><div className="parameter-actions"><Button className="button" disabled={planner} onClick={()=>file.current.click()}><Upload size={16}/>Загрузить JSON</Button><Button className="button" onClick={download}><Download size={16}/>Сохранить JSON</Button><Input ref={file} type="file" accept=".json,application/json" hidden onChange={importFile}/></div>{!config.events&&<NightComparison config={config} policy={policy}/>}<h3>Заявка на персонал</h3><div className="staff-inputs">{config.staff.map((n,i)=><label key={i}>Смена {i+1}<Input aria-label={`Персонал смена ${i+1}`} type="number" min="0" max="100" disabled={planner||(locked&&i<2)} value={n} onChange={e=>{const v=Math.max(0,Math.min(100,Math.floor(+e.target.value)));update({staff:config.staff.map((x,j)=>j===i?v:x)});}}/><small>{i<2?(locked?'Заявка зафиксирована':'Заявка на D+1'):'Прогноз на D+2'}</small></label>)}</div><div className="inline-notice"><LockKeyhole size={17}/><span>До 12:00 дня D фиксируется заявка на обе смены D+1. После фиксации людей добавить нельзя. Невыход уменьшает фактическую численность.</span></div><Button className="button" disabled={locked||role!=="Начальник участка"} title="Заявку фиксирует начальник участка" onClick={()=>{if(!config.reserveNote?.trim()&&config.staff[1]>result.shiftStats[1].peak)update({reserveNote:`Ночная заявка: ${config.staff[1]} чел., пик по плану: ${result.shiftStats[1].peak}. Резерв на пике: ${config.staff[1]-result.shiftStats[1].peak} чел. для подмены при невыходе.`});setLocked(true);notify('Заявка на смены 1–2 зафиксирована');}}><LockKeyhole size={15}/>{locked?'Заявка зафиксирована':'Зафиксировать заявку'}</Button><label className="range-label">Для чего нужен резерв смены<Input disabled={planner||locked} aria-label="Обоснование резерва" maxLength={500} value={config.reserveNote||''} onChange={e=>update({reserveNote:e.target.value})} placeholder="Например, подмена операторов при невыходе"/></label><h3>Заказы · объём в тысячах лезвий</h3><div className="order-inputs">{config.orders.map((o,i)=><label key={o.id}><span>{o.id} <b className={`product-chip p${PRODUCTS.indexOf(o.product)}`}>{o.product}</b></span><Input aria-label={`Объем ${o.id}, тысяч лезвий`} type="number" min="1" max="100000" disabled={!planner||config.events>0} value={o.quantity/1000} onChange={e=>update({orders:config.orders.map((x,j)=>j===i?{...x,quantity:Math.max(1,Math.min(100000,+e.target.value))*1000}:x)})}/><span>Срок<Choice aria-label={`Срок ${o.id}`} disabled={!planner||config.events>0} value={o.due} onChange={e=>update({orders:config.orders.map((x,j)=>j===i?{...x,due:Number(e.target.value)}:x)})}>{[1,2,3,4].map(n=><option key={n} value={720*n}>Смена {n}</option>)}</Choice></span><span>Приоритет<Choice aria-label={`Приоритет ${o.id}`} disabled={!planner||config.events>0} value={o.priority} onChange={e=>update({orders:config.orders.map((x,j)=>j===i?{...x,priority:Number(e.target.value)}:x)})}>{["Низкий","Средний","Высокий"].map((v,k)=><option key={v} value={k+1}>{v}</option>)}</Choice></span></label>)}</div><fieldset disabled={planner} className="cm-placement"><Placement config={config} result={result} update={update}/><h3>Размещение ТО</h3><label className="range-label">Смещение от базового размещения <b>{config.maintenanceOffset} мин</b><Range aria-label="Смещение ТО" type="range" min="0" max="120" step="30" value={config.maintenanceOffset} onChange={e=>update({maintenanceOffset:+e.target.value})}/></label></fieldset><div className="modal-footer"><Button className="text-btn" onClick={()=>{request.current++;worker.current?.terminate();setOptimizing(false);recordDecision({stage:0,action:'reset',at:new Date().toISOString(),role},{config:structuredClone(DEFAULT_CONFIG),policy:POLICIES[0],locked:false});setConfig(structuredClone(DEFAULT_CONFIG));setLocked(false);setPolicy(POLICIES[0]);setOptimization(null);notify('Восстановлены исходные условия кейса');}}>Восстановить кейс</Button><Button className="button primary" onClick={()=>setModal(null)}>Готово</Button></div></>}
   {modal==='variants'&&<><h2>Выберите следующий план</h2><Variants config={config} optimization={optimization} onApply={planner?null:setVariant} current={policy.id} run={runOptimize}/></>}

  </section></div>}
  </main>
  {toast&&<div className="toast" role="status"><Info size={18}/>{toast}<Button onClick={()=>setToast('')} aria-label="Закрыть уведомление"><X size={16}/></Button></div>}


 </div>;
}
function Stat({label,value,hint,icon:I,color}){return <Card className="stat"><div className="stat-top">{label}</div><strong>{value}</strong><small className={color}>{color==='green'&&<Check size={12}/>} {hint}</small></Card>;}
function Timeline({result,time,selected,onSelect,setTime,search,setSearch}){
 const exact=MACHINES.find(m=>m.id===search.toLowerCase());
 const list=exact?[exact]:MACHINES.filter(m=>`${m.name} ${m.id}`.toLowerCase().includes(search.toLowerCase()));
 return <section className="timeline-section" id="timeline"><div className="panel-heading"><div><h2>Расписание оборудования <span>{list.length}</span></h2><p>Нажмите на интервал, чтобы перейти к этому моменту</p></div><label className="search"><Search size={15}/><Input aria-label="Поиск оборудования" placeholder="Найти машину" value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<Button onClick={()=>setSearch('')} aria-label="Сбросить поиск"><X size={14}/></Button>}</label></div><div className="timeline-scroll"><div className="timeline-head"><div>Оборудование</div><div className="timeline-hours">{['D+1 · 08:00','20:00','D+2 · 08:00','20:00'].map(x=><span key={x}>{x}</span>)}</div></div><div className="timeline-rows">{list.map(m=><div key={m.id} className={`timeline-row ${selected===m.id?'selected':''}`}><Button onClick={()=>onSelect(m.id)}>{m.name}</Button><div className="track" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();setTime(Math.min(2879,Math.max(0,(e.clientX-r.left)/r.width*2880)));onSelect(m.id);}}>{[1,2,3].map(i=><i key={i} className="shift-line" style={{left:`${i*25}%`}}/>)}{result.timeline[m.id].map((a,i)=><div key={i} title={`${STATUS[a.status]} · ${a.product} · ${fmtTime(a.start)}–${fmtTime(a.end)}${a.validation?' · '+a.validation:''}`} className={`bar ${a.status} product-${PRODUCTS.indexOf(a.product)} ${a.validation?'validation':''}`} style={{left:`${a.start/28.8}%`,width:`${(a.end-a.start)/28.8}%`}}>{a.end-a.start>115&&a.status==='running'?a.product:a.end-a.start>150&&a.status==='maintenance'?'ТО':''}</div>)}<div className="time-cursor" style={{left:`${time/28.8}%`}}/></div></div>)}</div></div></section>;
}
function Orders({result,config,onEdit,update,planner}){return <section className="white-panel"><div className="panel-heading"><div><h2>Обязательства по заказам</h2><p>Показатели по итогам полного горизонта</p></div><Button className="button" disabled={!planner||config.events>0} onClick={onEdit}>Изменить объёмы</Button></div><div className="table-scroll"><Table><TableHeader><TableRow><TableHead>Заказ</TableHead><TableHead>Продукт</TableHead><TableHead>Объём</TableHead><TableHead>К сроку</TableHead><TableHead>Завершение</TableHead><TableHead>Статус</TableHead></TableRow></TableHeader><TableBody>{result.orderStats.map((o,i)=><TableRow key={o.id} id={"order-"+o.id} tabIndex={-1}><TableCell><strong>{o.id}</strong><span>Срок<Choice aria-label={`Срок ${o.id}`} disabled={!planner||config.events>0} value={o.due} onChange={e=>update({orders:config.orders.map((x,j)=>j===i?{...x,due:Number(e.target.value)}:x)})}>{[1,2,3,4].map(n=><option key={n} value={720*n}>Смена {n}</option>)}</Choice></span><span>Приоритет<Choice aria-label={`Приоритет ${o.id}`} disabled={!planner||config.events>0} value={o.priority} onChange={e=>update({orders:config.orders.map((x,j)=>j===i?{...x,priority:Number(e.target.value)}:x)})}>{["Низкий","Средний","Высокий"].map((v,k)=><option key={v} value={k+1}>{v}</option>)}</Choice></span></TableCell><TableCell><span className={`product-chip p${PRODUCTS.indexOf(o.product)}`}>{o.product}</span></TableCell><TableCell>{num(o.quantity)}</TableCell><TableCell>{num(o.onTime)}</TableCell><TableCell>{o.finish?fmtTime(o.finish):'За горизонтом'}</TableCell><TableCell><span className={`badge ${o.quantity-o.onTime<1?'good':'warn'}`}>{o.quantity-o.onTime<1?'В срок':`Дефицит ${num(o.quantity-o.onTime)}`}</span></TableCell></TableRow>)}</TableBody></Table></div><h3 className="inset-heading">Паспорт сценария · по сменам</h3><div className="table-scroll"><Table><TableHeader><TableRow><TableHead>Смена</TableHead><TableHead>Выпуск А / Б / В, тыс.</TableHead><TableHead>Заявка / факт</TableHead><TableHead>Пик людей</TableHead><TableHead>Занято / свободно, чел·ч</TableHead><TableHead>Остаток НЗП, тыс.</TableHead></TableRow></TableHeader><TableBody>{result.shiftStats.map((s,i)=><TableRow key={i}><TableCell>{i+1} {i>1&&<small>Прогноз</small>}</TableCell><TableCell>{PRODUCTS.map(p=>num(s.products[p]/1000)).join(' / ')}</TableCell><TableCell>{config.staff[i]} / {Math.max(0,config.staff[i]-(config.events===2&&i===1?2:0))}</TableCell><TableCell>{s.peak}</TableCell><TableCell>{num(s.labor)} / {num(s.idle)}</TableCell><TableCell>{num(Object.values(s.stocks||{}).flatMap(x=>Object.values(x)).reduce((a,b)=>a+b,0)/1000)}</TableCell></TableRow>)}</TableBody></Table></div><Inventory result={result}/><Works result={result}/></section>;}
function Inventory({result}){return <details className="inventory-details"><summary>Переходящие остатки по продуктам и стадиям</summary><p className="muted">Тысячи лезвий на конец смены. Остатки переходят в следующую смену без повторного задания. Внутренние остатки учтены отдельно.</p><div className="table-scroll"><Table><TableHeader><TableRow><TableHead>Смена</TableHead><TableHead>Продукт</TableHead><TableHead>После X</TableHead><TableHead>После Y</TableHead><TableHead>После Z</TableHead><TableHead>Внутри процессов</TableHead></TableRow></TableHeader><TableBody>{result.shiftStats.flatMap((s,i)=>PRODUCTS.map(p=>{const v=s.stocks?.[p]||{},x=(v.print||0)+(v.laser||0),y=v.grind||0,z=v.lube||0,other=Object.entries(v).filter(([k])=>!['print','laser','grind','lube','pack'].includes(k)).reduce((a,[,n])=>a+n,0);return <TableRow key={i+p}><TableCell>{i+1}</TableCell><TableCell><span className={'product-chip p'+PRODUCTS.indexOf(p)}>{p}</span></TableCell><TableCell>{num(x/1000)}</TableCell><TableCell>{num(y/1000)}</TableCell><TableCell>{num(z/1000)}</TableCell><TableCell>{num(other/1000)}</TableCell></TableRow>;}))}</TableBody></Table></div></details>;}
function Works({result}){return <><h3 className="inset-heading">Обязательные работы</h3><div className="work-list">{[...result.maint,...result.vals].map(w=><div key={w.id}><span>{w.id}</span><strong>{w.machine.toUpperCase()}</strong><span>{num(w.duration-w.left)} / {w.duration} раб. мин</span><span className={w.left<.001?'green':'orange'} title={w.interruptionReason}>{w.interruptedAt!==undefined?'Прервана: '+w.interruptionReason:w.left<.001?'Выполнено':'Не завершено'}</span></div>)}</div></>;}
function Variants({config,optimization,onApply,current,run}){
 const results=useMemo(()=>optimization?optimization.candidates.filter((c,i,all)=>all.findIndex(v=>v.policy.id===c.policy.id)===i):POLICIES.map(p=>simulate(config,p)),[config,optimization]);
 return <><p className="muted">{optimization?`Проверено ${optimization.evaluated} комбинаций; ${optimization.candidates.length} уникальных вариантов за ${optimization.ms.toFixed(0)} мс. Лучший найденный вариант отмечен ниже.`:'Четыре стратегии на текущих данных. Подбор дополнительно проверяет три размещения ТО.'} Глобальная оптимальность не доказана.</p><div className="variant-grid">{results.map(r=>{const best=optimization?.best===r;const applied=r.policy.id===current && (r.offset??config.maintenanceOffset)===config.maintenanceOffset;return <article key={r.policy.id} className={`variant-card ${best?'recommended':''}`}><div className="variant-top"><GitBranch size={20}/><span>{best?'Лучший найденный':r.policy.id===current?'Текущий':'Альтернатива'}</span></div><h3>{r.policy.name}</h3><p>{r.policy.description}</p><dl><div><dt>Выпуск</dt><dd>{million(r.total)} млн</dd></div><div><dt>Не к сроку</dt><dd className={r.missed>1?'orange':'green'}>{num(r.missed)}</dd></div><div><dt>Трудозатраты</dt><dd>{num(r.labor)} ч</dd></div><div><dt>Переналадки</dt><dd>{num(r.setupMinutes)} маш. мин</dd></div><div><dt>Обязательные работы</dt><dd className={r.feasible?'green':'orange'}>{r.incidentConflicts.length?'Конфликт события':r.feasible?'Выполнены':`Не завершено: ${r.remainingWorks.length}`}</dd></div></dl><Button className={`button full ${best?'primary':''}`} disabled={applied||!onApply} onClick={()=>onApply(r)}>{applied?'В плане':'Применить вариант'}</Button></article>;})}</div><div className="inline-notice"><Info size={18}/><span>Порядок сравнения: обязательные работы, недовыпуск к сроку, трудозатраты, переналадки. После сбоя варианты сохраняют решения до момента события. Вариант с незавершёнными работами нельзя согласовать.</span></div><Button className="button" onClick={run}><GitBranch size={16}/>Пересчитать варианты</Button></>;
}
function Platform(){
 const [index,setIndex]=useState(()=>workspaceIndex(localStorage));
 const store=useMemo(()=>scenarioStorage(localStorage,index.active),[index.active]);
 function manage(action,value){
   const current=workspaceIndex(localStorage);
   if(action==='open'){
     if(!current.items.some(i=>i.id===value))throw Error('Сценарий не найден');
     setIndex(saveIndex(localStorage,{...current,active:value}));
   }else if(action==='rename'){
     const name=scenarioName(current.items,value,index.active);
     setIndex(saveIndex(localStorage,{active:index.active,items:current.items.map(i=>i.id===index.active?{...i,name}:i)}));
   }else setIndex(createScenario(localStorage,current,value,action==='copy'?index.active:null));
 }
 return <App key={index.active} index={index} store={store} manage={manage}/>;
}
createRoot(document.getElementById('root')).render(<Platform/>);



