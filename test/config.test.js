import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the e-mail', () => {
  const config = normalizeConfig({ username: ' me@example.com ', password: 'pw', unit: 'celsius' });
  assert.equal(config.username, 'me@example.com');
  assert.equal(config.password, 'pw');
  assert.equal(config.unit, 'celsius');
});

test('normalizeConfig coerces numbers and falls back on an unknown unit', () => {
  const config = normalizeConfig({ poll_frequency: '600', unit: 'kelvin' });
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.unit, 'fahrenheit');
});
