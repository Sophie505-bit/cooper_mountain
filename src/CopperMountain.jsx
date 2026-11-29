import React, {useMemo} from 'react';
import {simulate, captureWorkPlan} from './engine.js';

export function Crystal() {
  return <svg className="cm-crystal" viewBox="0 0 64 64" role="img" aria-label="Малахит, кристалл Медной горы">
    <path fill="#c98154" d="M4 31 11 21 22 29 27 54 12 49Z"/>
    <path fill="#ffbe84" d="m4 31 7-10 2 14 9-6-6 17Z"/>
    <path fill="#408d77" d="m39 30 13-14 8 10-5 24-18 7Z"/>
    <path fill="#85d6ad" d="m52 16-2 18 10-8Z"/>
    <path fill="#59b993" d="M16 23 31 4l15 17-2 29-12 10-14-10Z"/>
    <path fill="#b7f2cb" d="M16 23 31 4l-4 21Z"/>
    <path fill="#7dd7ad" d="m31 4 15 17-19 4Z"/>
    <path fill="#32816e" d="m46 21-9 8-5 31 12-10Z"/>
    <g fill="#103931"><circle cx="24" cy="34" r="2"/><circle cx="34" cy="33" r="2"/></g>
    <path d="M26 39q4 4 7-1" fill="none" stroke="#103931" strokeWidth="2" strokeLinecap="round"/>
  </svg>;
}
const number = value => Math.round(value).toLocaleString('ru-RU');

export function NightComparison({config, policy}) {
  const choices = useMemo(() => [33, 34].map(requested => {
    const staff = [...config.staff];
    staff[1] = requested;
    const baseline = {...config, staff};
    const repair = {...baseline, events:1, baselinePolicy:policy.id, baselineOffset:config.maintenanceOffset, ...captureWorkPlan(baseline,'baseline')};
    const result = simulate({...repair, events:2, firstReplanPolicy:policy.id, firstReplanOffset:config.maintenanceOffset, ...captureWorkPlan(repair,'firstReplan')}, policy);
    return {requested,result};
  }), [config, policy]);
  return <section className="night-study"><h3>Резерв ночной смены</h3><p>Прогноз после ремонта GRIND и двух невыходов при текущей стратегии и одинаковых назначениях.</p>
    <div className="table-scroll"><table><thead><tr>{['Заявка','Выйдут','Дефицит к сроку, лезвий','Незавершённые работы'].map(title=><th key={title}>{title}</th>)}</tr></thead><tbody>
    {choices.map(({requested,result})=><tr key={requested}><td>{requested}</td><td>{requested-2}</td><td>{result.orderStats.filter(o=>o.quantity-o.onTime>0.5).map(o=>o.id+' · '+number(o.quantity-o.onTime)).join(', ')||'0 · все заказы в срок'}</td><td>{result.remainingWorks.length}</td></tr>)}
    </tbody></table></div></section>;
}

export function IncidentSummary({config,result}) {
  const night = result.shiftStats[1], actual = config.staff[1]-2;
  return <section className="incident-summary" aria-live="polite"><h3>{config.events===2?'Невыход в смену 2':'Ремонт GRIND'}</h3>
    <p>{config.events===2?`Заявка — ${config.staff[1]}, выйдут — ${actual}, пик назначений — ${night.peak}. Остаток резерва на пике — ${actual-night.peak} чел.`:result.repairMachine?`${result.repairMachine.toUpperCase()} · 10:00–13:00 · 150 рабочих минут ремонта.`:'В момент события нет работающего GRIND.'}</p>
    <strong>{result.missed>0.5?`К сроку не успевают ${number(result.missed)} лезвий.`:'Все заказы успевают к сроку.'}</strong></section>;
}
