import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pivotShape, RATE } from '../src/features/charts/render/pivotShape.ts';

const result = (columns: string[]) => ({ columns, rows: [] }) as never;
const spec = (encoding: object) => ({ type: 'pivot', encoding }) as never;

test('a column per month is shown as a table', () => {
  assert.equal(pivotShape(spec({ x: 'year', y: 'jan' }), result(['year', 'jan', 'feb', 'mar'])), 'table');
});

test('a year column becomes the pivot columns, not a number to add up', () => {
  const s = pivotShape(spec({ x: 'region', y: 'year' }), result(['region', 'year', 'total_profit']));
  assert.deepEqual((s as { encoding: object }).encoding, { x: 'region', y: 'total_profit', color: 'year' });
});

test('an ordinary pivot is left alone', () => {
  const s = spec({ x: 'region', y: 'profit', color: 'category' });
  assert.equal(pivotShape(s, result(['region', 'category', 'profit'])), s);
});

test('rates are recognised', () => {
  assert.ok(RATE.test('profit_margin_pct'));
  assert.ok(!RATE.test('total_profit'));
});

test('empty bands close while side-by-side widgets stay put', async () => {
  const { closeGaps } = await import('../src/features/dashboards/autoFit.ts');
  const out = closeGaps([{ i: 'a', x: 0, y: 5, w: 6, h: 3 }, { i: 'b', x: 6, y: 5, w: 6, h: 2 }, { i: 'c', x: 0, y: 10, w: 12, h: 4 }]);
  assert.deepEqual(out.map((c) => [c.i, c.x, c.y]), [['a', 0, 0], ['b', 6, 0], ['c', 0, 3]]);
});
