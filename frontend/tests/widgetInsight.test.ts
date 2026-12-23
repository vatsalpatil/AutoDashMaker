import { test } from 'node:test';
import assert from 'node:assert/strict';
import { driversPath, factsPath, signed } from '../src/features/dashboards/widgetInsight.ts';

test('insight paths follow the API contract', () => {
  assert.equal(factsPath('ch_1'), '/charts/ch_1/facts');
  assert.equal(driversPath('ch_1'), '/charts/ch_1/drivers?days=30');
  assert.equal(driversPath('ch_1', 7), '/charts/ch_1/drivers?days=7');
});

test('signed marks rises with a plus', () => {
  assert.equal(signed(12), '+12');
  assert.equal(signed(-12), '-12');
  assert.equal(signed(0), '0');
});
