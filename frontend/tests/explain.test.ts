import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explain, formulas, sourceColumns } from '../src/features/dashboards/explain.ts';

const sql = "SELECT category, SUM(revenue) AS amount_inr, COALESCE(SUM(quantity) FILTER (WHERE order_status = 'Delivered'), 0) AS quantity FROM ds_toy GROUP BY 1";

test('formulas and source columns come from the query', () => {
  assert.equal(formulas(sql)[0], 'amount (INR) = SUM(revenue)');
  assert.equal(formulas(sql).length, 2);
  assert.deepEqual(sourceColumns(sql), ['category', 'revenue', 'quantity', 'order_status']);
});

test('every type gets an explanation, unknown ones too', () => {
  assert.equal(explain('bar', 'category', 'amount_inr', sql).badge, 'Bar chart');
  assert.equal(explain('mystery', undefined, undefined, '').badge, 'Chart');
});
