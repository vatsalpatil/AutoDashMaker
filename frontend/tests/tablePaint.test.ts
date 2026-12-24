import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellPaint, painter, parsePaint } from '../src/lib/tablePaint.ts';

test('bigger values get a stronger tint; both signs go two ways', () => {
  const low = cellPaint('blue', 0, { min: 0, max: 10 })!, high = cellPaint('blue', 10, { min: 0, max: 10 })!;
  assert.ok(low.includes(' 7%') && high.includes(' 55%'));
  assert.ok(cellPaint('heat', -5, { min: -10, max: 10 })!.includes('--destructive'));
  assert.ok(cellPaint('heat', 5, { min: -10, max: 10 })!.includes('--success'));
  assert.equal(cellPaint('heat', 0, { min: -10, max: 10 }), undefined);
  assert.equal(cellPaint(undefined, 5, { min: 0, max: 10 }), undefined);
});

test('a column colour wins over the row colour; status rows keep their meaning', () => {
  const rows = [{ s: 'Cancelled', v: 1 }, { s: 'Live', v: 2 }];
  const paint = painter(parsePaint('v=purple', 's'), ['s', 'v'], rows);
  assert.ok(paint('v', 1, rows[0])!.includes('--chart-4'));
  assert.ok(paint('s', 'Cancelled', rows[0])!.includes('--destructive'));
  assert.ok(paint('s', 'Live', rows[1])!.includes('--success'));
});

test('positive / negative shading goes on the cell only when asked, red for the bad direction', () => {
  const rows = [{ growth: 8 }, { growth: -4 }, { growth: 300 }];
  const text = painter(parsePaint('', '', 'text'), ['growth'], rows, { growth: false });
  assert.equal(text('growth', 8, rows[0]), undefined);
  const cell = painter(parsePaint('', '', 'cell'), ['growth'], rows, { growth: false });
  assert.ok(cell('growth', 8, rows[0])!.includes('--success'));
  assert.ok(cell('growth', -4, rows[1])!.includes('--destructive'));
  const returns = painter(parsePaint('', '', 'cell'), ['growth'], rows, { growth: true });
  assert.ok(returns('growth', 8, rows[0])!.includes('--destructive'));
});
