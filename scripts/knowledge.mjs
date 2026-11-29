import {MACHINES, ROUTES, TYPES, DEFAULT_ORDERS, fmtTime} from '../src/engine.js';

const facts = [];
function add(section, subject, passage) {
  facts.push({section, subject, passage});
}
add('factory','сколько станков машин оборудования участок цех', `Количество машин на участке — ${MACHINES.length}. Групп оборудования — ${TYPES.length}.`);
for (const t of TYPES) {
  add('factory', `${t.name} ${t.id} количество скорость производительность операторы`, `${t.name}: машин — ${t.count}, номинальная скорость одной машины — ${t.speed} лезвий/мин. Норма обслуживания — ${t.operators} чел. на группу до ${t.group} машин.`);
}
for (const [p,route] of Object.entries(ROUTES)) {
  add('factory', `маршрут продукта ${p} операции стадии`, `Продукт ${p} проходит маршрут: ${route.map(id=>TYPES.find(t=>t.id===id).name).join(' → ')}.`);
}
for (const order of DEFAULT_ORDERS) {
  add('orders', `исходный заказ ${order.id} объем срок приоритет`, `В исходном кейсе заказ ${order.id}: продукт ${order.product}, ${order.quantity.toLocaleString('ru-RU')} лезвий, срок ${fmtTime(order.due)}, приоритет ${order.priority}. Изменённые обязательства указаны в разделе «Заказы».`);
}
add('factory','поломка ремонт grind-2 сколько длится авария','GRIND-2 ремонтируют с 10:00 до 13:00. Это 180 календарных минут и 150 рабочих. Ремонт не заменяет обязательное ТО-2.');
add('orders','смены персонал штат сотрудники невыход люди ночная заявка','Первые две смены фиксируются до 12:00 дня D. Следующие две смены прогнозные. При невыходе двух сотрудников фактическая численность ночной смены снижается на два человека.');
add('compare','оптимизация подобрать план варианты стратегии оптимальный','Подбор сравнивает четыре стратегии очередности заказов с тремя смещениями ТО. Из 12 комбинаций одинаковые расписания удаляются. Глобальный оптимум не гарантирован.');
add('passport','согласование согласовать утверждение версия решения планер роли план','Начальник участка фиксирует заявку на персонал и предлагает план. Планер согласует версию или возвращает её с замечанием. После изменения условий требуется решение по новой версии.');
add('orders','валидация переналадка обязательные работы обслуживание','Валидация требует дополнительного работника на машину и проходит одновременно с выпуском нужного продукта. Обычная переналадка сама по себе не создаёт новую валидацию.');
add('factory','воспроизведение симуляция модель посмотреть расписание переходы потоки','Выберите станок на модели или в списке оборудования. Кнопка воспроизведения запускает общую шкалу времени. Нажатие на интервал расписания переводит модель к соответствующему моменту.');
add('orders','нзп запасы остатки переходящие расчет балансы','Начальные остатки уменьшают потребность в предыдущих операциях. В паспорте смены указаны остатки по продуктам и стадиям, которые переходят в следующую смену.');
add('orders','выпуск график итог упаковка','График показывает накопленный выпуск после упаковки. В разделе заказов объём, выпущенный к сроку, сопоставляется с обязательством по каждому заказу.');
const common = new Set('а как какая какой какие какую почему сколько сколько ли по про для на и в к у с из что это мне меня нас наш наша проект проекта по расскажи покажи объясни пожалуйста происходит работает длится будет нужно есть чем когда где кто такое завода завод сайте сайта сколько'.split(' '));
function terms(text) {
  return [...new Set((text.toLowerCase().replaceAll('ё','е').match(/[a-zа-я0-9]+(?:-[a-zа-я0-9]+)*/g)||[])
    .filter(w=>!common.has(w)).map(w=>w.length>5?w.slice(0,5):w))];
}
export function retrieve(question) {
  const words=terms(question);
  if (!words.length) return [];
  const identifier=question.toLowerCase().match(/(?:ord|grind)-\d+/)?.[0];
  if(identifier && !facts.some(f=>terms(f.subject).includes(identifier))) return [];
  const specific=identifier||question.toLowerCase().match(/продукт[ау]?\s+[абв](?![а-я])/iu)?.[0];
  const ranked=facts.map(fact=>{
    const titles=terms(fact.subject),body=terms(fact.passage);
    const hits=words.filter(w=>titles.includes(w)||body.includes(w));
    const score=hits.reduce((s,w)=>s+(titles.includes(w)?2:1),0);
    const exact=specific && (fact.subject+' '+fact.passage).toLowerCase().includes(specific);
    return {fact,score:score+(exact?8:0),eligible:hits.length>0 && hits.length/words.length>=.48 && words.some(w=>titles.includes(w))};
  }).filter(r=>r.eligible).sort((a,b)=>b.score-a.score);
  return ranked.filter(r=>r.score>=ranked[0].score*.8).slice(0,3).map(r=>r.fact);
}

