import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { GRILL_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { createHub, status } from './helpers.js';

const widget = WIDGETS[GRILL_STATUS_WIDGET];

test('the content is valid with and without grills', async () => {
  const { hub, client } = createHub();
  const empty = await widget.get(hub);
  assert.deepEqual(validateWidgetContent(empty), []);
  await hub.discover();
  client.statuses.THING123 = status();
  await hub.poll('THING123');
  const content = await widget.get(hub);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components.find((c) => c.type === 'status').items[0].color, 'warning');
});

test('live tiles reference features the integration publishes', async () => {
  const { hub } = createHub();
  const devices = await hub.discover();
  const ids = new Set(devices.flatMap((d) => d.features.map((f) => f.external_id)));
  const tiles = (await widget.get(hub)).components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) assert.ok(ids.has(tile.device_feature));
});

test('the shutdown button works and answers a short toast', async () => {
  const { hub, client } = createHub();
  await hub.discover();
  const button = (await widget.get(hub)).components.find((c) => c.type === 'button');
  const toast = await widget.action(hub, {
    actionKey: button.action.key,
    params: button.action.params,
  });
  assert.ok(toast.en && toast.en.length <= 200);
  assert.deepEqual(client.commands, [['shutdown', 'THING123']]);
});

test('an unknown widget action fails', async () => {
  const { hub } = createHub();
  await assert.rejects(widget.action(hub, { actionKey: 'x', params: {} }), /Unknown widget action/);
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
