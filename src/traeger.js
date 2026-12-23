// -----------------------------------------------------------------------------
// Traeger cloud client (no dependency: Node's fetch).
//
// Traeger WiFIRE grills are only reachable through Traeger's cloud: the app
// signs in against an AWS Cognito user pool, then calls a REST API with the
// resulting ID token. The endpoints below are those used by the community
// clients of the app; Traeger publishes no official API, so every address and
// command code lives in this file only, to be fixed in one place if the cloud
// changes. Nothing here is logged but status codes: never tokens or passwords.
// -----------------------------------------------------------------------------

export const COGNITO_URL = 'https://cognito-idp.us-west-2.amazonaws.com/';
export const COGNITO_CLIENT_ID = '2fuohjtqv1e63dckp5v84rau0j';
export const API_URL = 'https://1ywgyc65d1.execute-api.us-west-2.amazonaws.com/prod';

// Command codes sent to a grill (the temperatures are in °F, as the grill
// reports them).
export const COMMANDS = { SET_TEMPERATURE: 11, SET_PROBE: 14, SHUTDOWN: 17 };

// Grill temperature range accepted by the grill, in °F.
export const MIN_TEMPERATURE_F = 165;
export const MAX_TEMPERATURE_F = 500;

// What the grill is doing, from the `system_status` code of its status.
export const GRILL_STATES = { IDLE: 'idle', IGNITING: 'igniting', PREHEATING: 'preheating' };
Object.assign(GRILL_STATES, { COOKING: 'cooking', COOLING: 'cooling', OFFLINE: 'offline' });
const STATE_BY_CODE = { 3: 'igniting', 4: 'preheating', 5: 'cooking', 6: 'cooking', 7: 'cooling' };

export const fahrenheitToCelsius = (f) => Math.round(((f - 32) * 5) / 9);
export const celsiusToFahrenheit = (c) => Math.round((c * 9) / 5 + 32);

const num = (value) => (Number.isFinite(Number(value)) && value !== null ? Number(value) : null);

/**
 * Normalize the raw status of a grill. Temperatures stay in °F; a probe that is
 * not plugged in reports 0 and becomes `null`.
 */
export function parseStatus(raw = {}) {
  const status = raw.status ?? raw;
  const online = status.connected !== false && raw.online !== false;
  const probe = num(status.probe);
  return {
    online,
    state: online ? (STATE_BY_CODE[status.system_status] ?? GRILL_STATES.IDLE) : 'offline',
    grillTemp: num(status.grill),
    targetTemp: num(status.set),
    probeTemp: probe ? probe : null,
    probeTarget: num(status.probe_set) || null,
  };
}

export class TraegerError extends Error {}

// `fetch` alone waits up to 5 minutes for a silent server.
const REQUEST_TIMEOUT_MS = 15_000;

export class TraegerClient {
  constructor({ username, password, fetchImpl = (...args) => globalThis.fetch(...args) }) {
    this.username = username;
    this.password = password;
    this.fetch = fetchImpl;
    this.token = null;
    this.expiresAt = 0;
  }

  async login() {
    if (!this.username || !this.password) {
      throw new TraegerError('Missing Traeger account e-mail or password');
    }
    const response = await this.fetch(COGNITO_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-amz-json-1.1',
        'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth',
      },
      body: JSON.stringify({
        AuthFlow: 'USER_PASSWORD_AUTH',
        ClientId: COGNITO_CLIENT_ID,
        AuthParameters: { USERNAME: this.username, PASSWORD: this.password },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new TraegerError(`Traeger sign-in refused (HTTP ${response.status})`);
    }
    const { AuthenticationResult: auth } = await response.json();
    if (!auth?.IdToken) {
      throw new TraegerError('Traeger sign-in returned no token');
    }
    this.token = auth.IdToken;
    // Renew a minute early.
    this.expiresAt = Date.now() + ((auth.ExpiresIn ?? 3600) - 60) * 1000;
  }

  async request(method, path, body) {
    if (!this.token || Date.now() >= this.expiresAt) {
      await this.login();
    }
    const response = await this.fetch(`${API_URL}${path}`, {
      method,
      headers: { Authorization: this.token, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new TraegerError(
        `Traeger API ${method} ${path.split('/')[1]} failed (HTTP ${response.status})`,
      );
    }
    return response.json();
  }

  /** The grills of the account: `[{ id, name }]`. */
  async listGrills() {
    const self = await this.request('GET', '/users/self');
    return (self.things ?? []).map((thing) => ({
      id: thing.thingName,
      name: thing.friendlyName || thing.thingName,
    }));
  }

  async getStatus(grillId) {
    return parseStatus(await this.request('GET', `/things/${encodeURIComponent(grillId)}`));
  }

  async sendCommand(grillId, code, value) {
    const command = value === undefined ? `${code}` : `${code},${value}`;
    await this.request('POST', `/things/${encodeURIComponent(grillId)}/commands`, { command });
  }

  setTemperature(grillId, fahrenheit) {
    return this.sendCommand(grillId, COMMANDS.SET_TEMPERATURE, Math.round(fahrenheit));
  }

  shutdown(grillId) {
    return this.sendCommand(grillId, COMMANDS.SHUTDOWN);
  }
}
