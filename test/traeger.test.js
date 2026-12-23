import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TraegerClient,
  celsiusToFahrenheit,
  fahrenheitToCelsius,
  parseStatus,
} from '../src/traeger.js';

const json = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });

function scripted(routes) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return routes(url, init);
  };
  return { calls, fetchImpl };
}

const routes = (url) =>
  url.includes('cognito')
    ? json({ AuthenticationResult: { IdToken: 'tok', ExpiresIn: 3600 } })
    : url.endsWith('/users/self')
      ? json({ things: [{ thingName: 'T1', friendlyName: 'Ironwood' }, { thingName: 'T2' }] })
      : json({ status: { grill: 225, set: 250, probe: 0, system_status: 5 } });

test('lists the grills after signing in, once per token', async () => {
  const { calls, fetchImpl } = scripted(routes);
  const client = new TraegerClient({ username: 'u', password: 'p', fetchImpl });
  assert.deepEqual(await client.listGrills(), [
    { id: 'T1', name: 'Ironwood' },
    { id: 'T2', name: 'T2' },
  ]);
  await client.listGrills();
  assert.equal(calls.filter((c) => c.url.includes('cognito')).length, 1);
  assert.equal(calls.at(-1).init.headers.Authorization, 'tok');
  // A silent server must not block the integration: every request has a deadline.
  for (const { init } of calls) assert.ok(init.signal instanceof AbortSignal);
});

test('sends commands as "code,value"', async () => {
  const { calls, fetchImpl } = scripted(routes);
  const client = new TraegerClient({ username: 'u', password: 'p', fetchImpl });
  await client.setTemperature('T1', 275.4);
  await client.shutdown('T1');
  assert.equal(JSON.parse(calls.at(-2).init.body).command, '11,275');
  assert.equal(JSON.parse(calls.at(-1).init.body).command, '17');
});

test('a refused sign-in throws without leaking the password', async () => {
  const { fetchImpl } = scripted(() => json({}, false, 400));
  const client = new TraegerClient({ username: 'u', password: 'secret-pw', fetchImpl });
  await assert.rejects(
    client.listGrills(),
    (err) => /HTTP 400/.test(err.message) && !/secret-pw/.test(err.message),
  );
});

test('a missing account fails before any request', async () => {
  const { calls, fetchImpl } = scripted(routes);
  await assert.rejects(
    new TraegerClient({ username: '', password: '', fetchImpl }).login(),
    /Missing/,
  );
  assert.equal(calls.length, 0);
});

test('parseStatus normalizes the raw status', async () => {
  assert.deepEqual(parseStatus({ status: { grill: 225, set: 250, probe: 0, system_status: 5 } }), {
    online: true,
    state: 'cooking',
    grillTemp: 225,
    targetTemp: 250,
    probeTemp: null,
    probeTarget: null,
  });
  assert.equal(parseStatus({ status: { connected: false } }).state, 'offline');
});

test('temperature conversions round trip on grill values', () => {
  assert.equal(fahrenheitToCelsius(350), 177);
  assert.equal(celsiusToFahrenheit(177), 351);
});
