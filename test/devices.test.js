import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createPoller } from '../src/devices/index.js';
import {
  FEATURE,
  GRILL_OFFLINE_TRIGGER,
  GRILL_READY_TRIGGER,
  PROBE_TARGET_REACHED_TRIGGER,
} from '../src/devices/grill.js';
import { createHub, status } from './helpers.js';

test('the discovery payload is accepted by Gladys and complete', async () => {
  const { gladys, hub } = createHub();
  const devices = await hub.discover();
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(devices);
  assert.equal(fresh.fake.discoveredDevices.length, 1);
  for (const feature of devices[0].features) {
    assert.ok(feature.name, 'name');
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max));
    assert.ok(feature.min <= feature.max);
    assert.equal(typeof feature.read_only, 'boolean');
    assert.equal(typeof feature.has_feedback, 'boolean');
  }
  assert.equal(devices[0].external_id, gladys.externalIds('grill', 'THING123').device);
  assert.equal(devices[0].poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
});

test('the temperature unit follows the config', async () => {
  const { hub } = createHub({ unit: 'celsius' });
  const [device] = await hub.discover();
  assert.ok(device.features.filter((f) => f.unit).every((f) => f.unit === 'celsius'));
});

test('poll publishes the states in the configured unit', async () => {
  const { gladys, hub, client } = createHub({ unit: 'celsius' });
  client.statuses.THING123 = status({ probeTemp: 140 });
  await hub.poll('THING123');
  const id = (key) => hub.ids('THING123').feature(key);
  assert.equal(gladys.fake.lastState(id(FEATURE.TEMPERATURE)), 93);
  assert.equal(gladys.fake.lastState(id(FEATURE.TARGET)), 177);
  assert.equal(gladys.fake.lastState(id(FEATURE.PROBE)), 60);
  assert.equal(gladys.fake.lastState(id(FEATURE.POWER)), 1);
});

test('triggers fire once per transition, never on the first read', async () => {
  const { gladys, hub, client } = createHub();
  client.statuses.THING123 = status({ grillTemp: 300, probeTemp: 100, probeTarget: 150 });
  await hub.poll('THING123');
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first read');

  client.statuses.THING123 = status({ grillTemp: 350, probeTemp: 150, probeTarget: 150 });
  await hub.poll('THING123');
  await hub.poll('THING123');
  const keys = gladys.fake.sceneEvents.map((e) => e.key);
  assert.deepEqual(keys, [GRILL_READY_TRIGGER, PROBE_TARGET_REACHED_TRIGGER]);

  client.statuses.THING123 = status({ online: false, state: 'offline' });
  await hub.poll('THING123');
  assert.equal(gladys.fake.sceneEvents.at(-1).key, GRILL_OFFLINE_TRIGGER);
});

test('setting the target converts to °F, checks the range and confirms the state', async () => {
  const { gladys, hub, client } = createHub({ unit: 'celsius' });
  await hub.discover();
  const device = { external_id: hub.ids('THING123').device };
  const feature = { external_id: hub.ids('THING123').feature(FEATURE.TARGET) };
  await hub.onSetValue(device, feature, 177);
  assert.deepEqual(client.commands, [['set', 'THING123', 351]]);
  assert.equal(gladys.fake.lastState(feature.external_id), 177);
  await assert.rejects(hub.onSetValue(device, feature, 500), /out of range/);
});

test('the power switch only shuts down', async () => {
  const { hub, client } = createHub();
  await hub.discover();
  const device = { external_id: hub.ids('THING123').device };
  const feature = { external_id: hub.ids('THING123').feature(FEATURE.POWER) };
  await assert.rejects(hub.onSetValue(device, feature, 1), /cannot be lit/);
  await hub.onSetValue(device, feature, 0);
  assert.deepEqual(client.commands, [['shutdown', 'THING123']]);
  await assert.rejects(hub.onSetValue({ external_id: 'nope' }, feature, 0), /Unknown grill/);
});

test('commands fail clearly without an account', async () => {
  const { hub } = createHub({ username: '' });
  await assert.rejects(hub.discover(), /not configured/);
});

test('the poller reads at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const pollDevice = createPoller();
  const device = { external_id: 'd' };
  const config = { poll_frequency: 300 };
  let reads = 0;
  const read = async () => (reads += 1);
  assert.equal(await pollDevice(device, config, read), true);
  for (let i = 1; i < 5; i += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await pollDevice(device, config, read), false);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pollDevice(device, config, read), true);
  assert.equal(reads, 2);
});

test('a failed read is retried at the next poll', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const pollDevice = createPoller();
  const device = { external_id: 'd' };
  await assert.rejects(
    pollDevice(device, { poll_frequency: 300 }, async () => {
      throw new Error('down');
    }),
    /down/,
  );
  assert.equal(await pollDevice(device, { poll_frequency: 300 }, async () => {}), true);
});
