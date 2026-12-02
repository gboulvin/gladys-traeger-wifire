import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { createHub } from './helpers.js';

test('set_temperature sends the command and reports it', async () => {
  const { hub, client } = createHub();
  await hub.discover();
  const device = hub.ids('THING123').device;
  assert.deepEqual(
    await SCENE_ACTIONS.set_temperature(hub, { fields: { device, temperature: '300' } }),
    { sent: true },
  );
  assert.deepEqual(client.commands, [['set', 'THING123', 300]]);
});

test('shutdown_grill sends the shutdown', async () => {
  const { hub, client } = createHub();
  await hub.discover();
  const device = hub.ids('THING123').device;
  assert.deepEqual(await SCENE_ACTIONS.shutdown_grill(hub, { fields: { device } }), { sent: true });
  assert.deepEqual(client.commands, [['shutdown', 'THING123']]);
});

test('an unknown grill fails the action', async () => {
  const { hub } = createHub();
  await hub.discover();
  await assert.rejects(
    SCENE_ACTIONS.shutdown_grill(hub, { fields: { device: 'nope' } }),
    /Unknown grill/,
  );
});
