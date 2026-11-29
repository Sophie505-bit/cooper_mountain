import test from 'node:test';
import assert from 'node:assert/strict';
import {retrieve} from '../scripts/knowledge.mjs';

test('справка выбирает данные конкретного заказа и продукта',()=>{
  assert.match(retrieve('Какой срок заказа ORD-3?')[0].passage,/ORD-3/);
  assert.match(retrieve('Какой маршрут продукта В?')[0].passage,/Продукт В.*Лазер/);
  assert.equal(retrieve('Как согласовать план?')[0].section,'passport');
});

test('посторонние вопросы и отсутствующие заказы не получают источник',()=>{
  assert.deepEqual(retrieve('Какая погода завтра?'),[]);
  assert.deepEqual(retrieve('Какой срок заказа ORD-99?'),[]);
});
