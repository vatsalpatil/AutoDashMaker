import assert from 'node:assert/strict';
import { test } from 'node:test';
import { takeaway } from '../src/features/dashboards/takeaway.ts';

test('trend: latest and peak, no change claim for a possibly unfinished period', () => {
  const rows = [{ m: '2025-01-01', v: 100 }, { m: '2025-02-01', v: 200 }, { m: '2025-03-01', v: 6 }];
  assert.equal(takeaway({ type: 'line', encoding: { x: 'm', y: ['v'] } }, ['m', 'v'], rows), 'v: latest 6 (2025-03), highest 200 (2025-02).');
});

test('daily dates keep the day', () => {
  const rows = [{ d: '2025-02-28T00:00:00', v: 100 }, { d: '2025-03-01T00:00:00', v: 90 }];
  assert.equal(takeaway({ type: 'area' }, ['d', 'v'], rows), 'v: latest 90 (2025-03-01), highest 100 (2025-02-28).');
});

test('ranking: top item, share only for amounts', () => {
  assert.equal(takeaway({ type: 'bar' }, ['r', 'sales'], [{ r: 'North', sales: 30 }, { r: 'South', sales: 10 }]), 'North has the highest sales: 30, 75.0% of the 2 shown.');
  assert.equal(takeaway({ type: 'bar' }, ['r', 'return_rate'], [{ r: 'a', return_rate: 0.043 }, { r: 'b', return_rate: 0.012 }]), 'a has the highest return rate: 0.043.');
});

test('says nothing when it cannot be sure', () => {
  const two = [{ r: 'b', v: 1 }, { r: 'a', v: 2 }];
  assert.equal(takeaway({ type: 'line' }, ['r', 'v'], two), null);                                   // not a time series
  assert.equal(takeaway({ type: 'bar', encoding: { color: 'c' } }, ['r', 'v', 'c'], two), null);     // split series
  assert.equal(takeaway({ type: 'bar', options: { limit: 5 } }, ['r', 'v'], two), null);             // chart draws something else
  assert.equal(takeaway({ type: 'bar' }, ['r', 'v'], [{ r: 'a', v: 1 }, { r: 'a', v: 2 }]), null);   // repeated x
  assert.equal(takeaway({ type: 'kpi' }, ['v'], two), null);
});
