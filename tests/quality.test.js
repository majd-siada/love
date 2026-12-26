import test from 'node:test';
import assert from 'node:assert/strict';
import { backingRatio, createGovernor, MAX_PIXELS } from '../src/quality.js';

test('renders native 4K and 8K, and never beyond 8K', () => {
  assert.equal(backingRatio(1920, 1080, 2), 2);
  assert.equal(backingRatio(3840, 2160, 2), 2);
  const r = backingRatio(5120, 2880, 2);
  assert.ok(5120 * r * 2880 * r <= MAX_PIXELS + 1);
});

test('lowers resolution only while moving slowly, then restores it', () => {
  const factor = createGovernor();
  assert.equal(factor(12, true), 1);
  for (let i = 0; i < 60; i++) factor(50, true);
  assert.ok(factor(50, true) < 1);
  for (let i = 0; i < 40; i++) factor(16, false);
  assert.equal(factor(16, false), 1);
});
