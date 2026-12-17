import test from 'node:test';
import assert from 'node:assert/strict';
import { monthlyChart, categoryChart, niceCeiling, periodLabel } from '../src/charts.js';

test('chart scale is positive, rounded and never below actual spending', () => {
  for (const value of [0,1,12,88,999,20400000,1000000000]) {
    const ceiling=niceCeiling(value);
    assert.ok(ceiling>0 && ceiling>=value);
  }
  assert.equal(niceCeiling(20400000),25000000);
});

test('monthly chart reports actual months, recorded monthly average and latest spend', () => {
  const monthly=[{month:'2025-12',spend:100},{month:'2026-01',spend:300}];
  const html=monthlyChart(monthly);
  assert.match(html,/Monthly average/);
  assert.match(html,/₹200/);
  assert.match(html,/January|Jan 2026/);
  assert.match(html,/₹300/);
  assert.equal(periodLabel(monthly),'Dec 2025 – Jan 2026');
  assert.match(monthlyChart([]),/No spending records/);
  assert.doesNotMatch(monthlyChart([{month:'2026-01',spend:0}]),/NaN|Infinity/);
});

test('composition chart uses proportional amounts and escapes source labels', () => {
  const html=categoryChart([{name:'Network <ops>',spend:80},{name:'Software',spend:20}],100);
  assert.match(html,/80\.0%/);assert.match(html,/20\.0%/);
  assert.match(html,/Network &lt;ops&gt;/);
  assert.match(html,/conic-gradient/);
  assert.doesNotMatch(html,/Network <ops>/);
  assert.match(categoryChart([],0),/No spending records/);
  assert.match(categoryChart([{name:'Single category',spend:100}],100),/100\.0%/);
});
