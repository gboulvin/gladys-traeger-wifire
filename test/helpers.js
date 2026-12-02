import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { GrillHub } from '../src/devices/grill.js';
import { normalizeConfig } from '../src/config.js';

// A scripted Traeger client: no network. `statuses` is edited by the tests.
export function createFakeClient(statuses = {}) {
  const client = {
    statuses,
    commands: [],
    listGrills: async () => [{ id: 'THING123', name: 'Pro 780' }],
    getStatus: async (id) => client.statuses[id],
    setTemperature: async (id, f) => client.commands.push(['set', id, f]),
    shutdown: async (id) => client.commands.push(['shutdown', id]),
  };
  return client;
}

export function createHub(options = {}) {
  const gladys = createFakeGladys();
  const client = createFakeClient();
  const hub = new GrillHub(gladys, { createClient: () => client });
  hub.setConfig(normalizeConfig({ username: 'a@b.c', password: 'x', ...options }));
  return { gladys, hub, client };
}

export const status = (overrides = {}) => ({
  online: true,
  state: 'preheating',
  grillTemp: 200,
  targetTemp: 350,
  probeTemp: null,
  probeTarget: null,
  ...overrides,
});
