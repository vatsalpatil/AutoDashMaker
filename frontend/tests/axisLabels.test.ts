import assert from 'node:assert/strict';
import { test } from 'node:test';
import { axisFit } from '../src/features/charts/render/axisLabels.ts';

const names = ['Vehicles', 'Dolls', 'Educational & STEM', 'Board Games & Puzzles', 'Arts & Crafts'];

test('categories are never skipped and tilt only when narrow', () => {
  assert.equal(axisFit(names, 1, 1200).angle, 0);
  assert.deepEqual([axisFit(names, 1, 400).interval, axisFit(names, 1, 400).angle], [0, -30]);
});

test('bar values are dropped when bars are too thin; dates may skip', () => {
  assert.equal(axisFit(Array(12).fill('Pune'), 2, 500).roomForValues, false);
  assert.equal(axisFit(['2026-01', '2026-02'], 1, 100).interval, 'preserveEnd');
});
