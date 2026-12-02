import React from 'react';
import {Button} from './components/ui/button';

export function RoleSwitch({role,onChange,compact=false}){
 return <div className={`role-picker ${compact?'compact':''}`} role="group" aria-label="Рабочая роль">
  {!compact&&<small>Вы работаете как</small>}
  {['Планер','Начальник участка'].map(r=><Button key={r} aria-pressed={role===r} onClick={()=>onChange(r)}>{r}</Button>)}
 </div>;
}
export function RoleDesk({role,stage,locked,result,decision,navigate,edit,switchRole}){
 const planner=role==='Планер';
 const titles=['Подготовьте потребность','Сформируйте выполнимый план','Проверьте и согласуйте','План согласован'];
 const owner=stage===1?'Начальник участка':'Планер';
 const waiting=stage<3&&owner!==role;
 const tasks=planner?[
  ['1','Заказы','Объёмы, сроки и приоритеты',edit],
  ['2','Проверка результата','Выпуск к сроку и отклонения',()=>navigate('orders')],
  ['3','Согласование','Принять план или вернуть с замечанием',()=>navigate('passport')]
 ]:[
  ['1','Ресурсы','Люди, ТО и валидации',()=>navigate('resources')],
  ['2','Расписание','Оборудование и последовательность работ',()=>navigate('factory')],
  ['3','Подбор плана','Сравнение стратегий и последствий',()=>navigate('compare')]
 ];
 const description=stage===3?'Решение сохранено в истории. Изменение заказов или ресурсов потребует нового согласования.':waiting?`Сейчас следующий шаг у роли «${owner}». Вы можете просматривать общий план или перейти в её рабочий экран.`:stage===0?'Задайте объёмы, сроки и приоритеты. Затем нажмите «Передать заказы» в нижней панели.':stage===1?'Распределите ресурсы, проверьте обязательные работы и зафиксируйте заявку. Затем передайте план на согласование.':'Сверьте выпуск с заказами. Согласуйте план в нижней панели или верните его с замечанием.';
 return <section className="role-desk" aria-label="Ваш рабочий процесс">
  <div className="role-desk-heading"><div><small>{role} · общий сценарий</small><h2>{waiting?'Ожидается '+owner.toLowerCase():titles[stage]}</h2><p>{description}</p></div>
   {waiting&&<Button className="button" onClick={()=>switchRole(owner)}>Перейти: {owner}</Button>}
  </div>
  <ol className="role-progress" aria-label="Стадии согласования">{['Заказы планера','План участка','Согласование','Принят'].map((label,i)=><li key={label} aria-current={i===stage?'step':undefined} className={i<stage?'complete':i===stage?'current':''}><span>{i<stage?'✓':i+1}</span>{label}</li>)}</ol>
  {decision?.action==='returned'&&stage===1&&<p className="role-feedback"><strong>Замечание планера:</strong> {decision.note}</p>}
  {!planner&&<p className="role-checks">Заявка: {locked?'зафиксирована':'нужно зафиксировать'} · Незавершённые работы: {result.remainingWorks.length} · Конфликты событий: {result.incidentConflicts.length}</p>}
  <div className="role-tasks">{tasks.map(([number,title,detail,action])=><button key={title} onClick={action}><span>{number}</span><div><strong>{title}</strong><small>{detail}</small></div><b aria-hidden="true">↗</b></button>)}</div>
 </section>;
}
