import assert from 'node:assert/strict';
import { test } from 'node:test';
import { badWhenUp, columnBands, decorate, groupRows, strength, meaningOf, summarize, totalsOf } from '../src/lib/tableSemantics.ts';

test('column meaning comes from the name and the values', () => {
  assert.equal(meaningOf('revenue_change_pct', [1.2, -3]), 'change');
  assert.equal(meaningOf('qty_diff', [0, 6]), 'gap');
  assert.equal(meaningOf('refund_pct', [26.2]), 'rate');
  assert.equal(meaningOf('order_status', ['Live', 'Cancelled', 'Live']), 'status');
  assert.equal(meaningOf('stock_status', Array.from({ length: 30 }, (_, i) => `s${i}`)), 'text');   // too many values to be badges
  assert.equal(meaningOf('exchange_rate_name', ['a']), 'text');
});

test('a rise is good, except where more is bad news; zero is quiet', () => {
  assert.deepEqual(decorate('change', 'revenue_change_pct', 5), { arrow: '▲', tone: 'good' });
  assert.deepEqual(decorate('change', 'refund_change_pct', 5), { arrow: '▲', tone: 'bad' });
  assert.equal(decorate('change', 'revenue_change', -2).tone, 'bad');
  assert.equal(decorate('number', 'units', 0).tone, 'muted');
  assert.equal(decorate('status', 'status', 'Cancelled').tone, 'bad');
  assert.equal(decorate('status', 'status', 'LIVE').tone, 'good');
});

const rows = [
  { region: 'N', category: 'A', revenue: 10, refund_pct: 10, revenue_change: 5 },
  { region: 'N', category: 'B', revenue: 30, refund_pct: 30, revenue_change: -1 },
  { region: 'S', category: 'A', revenue: 5, refund_pct: 20, revenue_change: 2 },
];

test('groups nest, sum amounts and average rates', () => {
  const groups = groupRows(rows, ['region', 'category'], ['revenue', 'refund_pct']);
  assert.deepEqual(groups.map((g) => g.key), ['N', 'S']);
  assert.deepEqual(groups[0].totals, { revenue: 40, refund_pct: 20 });
  assert.deepEqual(groups[0].children.map((c) => c.path), ['/N/A', '/N/B']);
  assert.equal(totalsOf(rows, ['region']).region, null);
});

test('the line under the table', () => {
  assert.equal(summarize(['region', 'revenue_change'], rows), 'revenue change: rose in 2 and fell in 1 of 3 rows.');
  assert.equal(summarize(['region', 'revenue'], rows), '');
});

test('a % change total comes from the current and previous totals, not an average of percentages', () => {
  const r = [{ revenue: 120, prev_revenue: 100, revenue_change_pct: 20 }, { revenue: 80, prev_revenue: 95, revenue_change_pct: -15.8 }];
  const t = totalsOf(r, ['revenue', 'prev_revenue', 'revenue_change_pct']);
  assert.equal(t.revenue_change_pct?.toFixed(2), '2.56');   // (200 - 195) / 195
});

test('related pivot columns share a band; nothing to separate means no bands', () => {
  assert.deepEqual(columnBands(['Diamond A', 'Diamond B', 'Platinum A', 'New']), { 'Diamond A': 0, 'Diamond B': 0, 'Platinum A': 1, New: 2 });
  assert.deepEqual(columnBands(['North', 'South', 'East']), {});
  assert.deepEqual(columnBands(['Q1 2025', 'Q1 2026']), {});   // one family: nothing to tell apart
});

test('shade strength and which direction is bad', () => {
  assert.equal(strength(0, 10), 0);
  assert.equal(strength(-5, 10), 0.5);
  assert.equal(badWhenUp('qty_diff'), true);
  assert.equal(badWhenUp('revenue'), false);
});

test('growth percentages are never summed', () => {
  assert.equal(totalsOf([{ 'Growth %': 10 }, { 'Growth %': 30 }], ['Growth %'])['Growth %'], 20);
});
