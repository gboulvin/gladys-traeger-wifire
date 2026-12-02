// -----------------------------------------------------------------------------
// Device type: GRILL (a Traeger WiFIRE barbecue).
//
// The grills come from the cloud account, so the devices are discovered, not
// hard-coded: `GrillHub` lists them, publishes their states and fires the scene
// triggers on the transitions it sees between two polls.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import {
  MAX_TEMPERATURE_F,
  MIN_TEMPERATURE_F,
  TraegerClient,
  celsiusToFahrenheit,
  fahrenheitToCelsius,
} from '../traeger.js';

const logger = createLogger({ name: 'grill' });

export const DEVICE_TYPE = 'grill';
export const FEATURE = {
  TEMPERATURE: 'temperature',
  TARGET: 'target-temperature',
  PROBE: 'probe-temperature',
  POWER: 'power',
};

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const GRILL_READY_TRIGGER = 'grill_ready';
export const PROBE_TARGET_REACHED_TRIGGER = 'probe_target_reached';
export const GRILL_OFFLINE_TRIGGER = 'grill_offline';
export const SCENE_TRIGGER_KEYS = [
  GRILL_READY_TRIGGER,
  PROBE_TARGET_REACHED_TRIGGER,
  GRILL_OFFLINE_TRIGGER,
];

// A grill within this many °F of its target counts as "at temperature".
const READY_MARGIN_F = 5;

const isLit = (status) => ['igniting', 'preheating', 'cooking'].includes(status?.state);

export class GrillHub {
  constructor(gladys, { createClient } = {}) {
    this.gladys = gladys;
    this.createClient = createClient ?? ((config) => new TraegerClient(config));
    this.config = null;
    this.client = null;
    this.grills = new Map(); // grill id -> { id, name }
    this.statuses = new Map(); // grill id -> last parsed status
  }

  /** Apply a new config: the next call signs in again with the new account. */
  setConfig(config) {
    this.config = config;
    this.client = config.username ? this.createClient(config) : null;
    this.statuses.clear();
  }

  requireClient() {
    if (!this.client) {
      throw new Error('Traeger account not configured');
    }
    return this.client;
  }

  convert(fahrenheit) {
    if (fahrenheit === null) return null;
    return this.config.unit === 'celsius' ? fahrenheitToCelsius(fahrenheit) : fahrenheit;
  }

  toFahrenheit(value) {
    return this.config.unit === 'celsius' ? celsiusToFahrenheit(value) : Math.round(value);
  }

  ids(grillId) {
    return this.gladys.externalIds(DEVICE_TYPE, grillId);
  }

  /** The grill id a Gladys device refers to, or `undefined`. */
  grillIdOf(externalId) {
    return [...this.grills.keys()].find((id) => this.ids(id).device === externalId);
  }

  buildDevice(grill) {
    const ids = this.ids(grill.id);
    const celsius = this.config.unit === 'celsius';
    const unit = celsius ? DEVICE_FEATURE_UNITS.CELSIUS : DEVICE_FEATURE_UNITS.FAHRENHEIT;
    const min = celsius ? fahrenheitToCelsius(MIN_TEMPERATURE_F) : MIN_TEMPERATURE_F;
    const max = celsius ? fahrenheitToCelsius(MAX_TEMPERATURE_F) : MAX_TEMPERATURE_F;
    const sensor = (key, name) => ({
      name,
      external_id: ids.feature(key),
      category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit,
      min: 0,
      max,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    });
    return {
      name: grill.name,
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        sensor(FEATURE.TEMPERATURE, 'Grill temperature'),
        sensor(FEATURE.PROBE, 'Probe temperature'),
        {
          name: 'Target temperature',
          external_id: ids.feature(FEATURE.TARGET),
          category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
          type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
          unit,
          min,
          max,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
        {
          // ON while the grill is lit. Only OFF can be sent: a grill is never
          // lit remotely (safety rule of the cloud).
          name: 'Lit',
          external_id: ids.feature(FEATURE.POWER),
          category: DEVICE_FEATURE_CATEGORIES.SWITCH,
          type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
          min: 0,
          max: 1,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
      ],
    };
  }

  /** Read the grills of the account and build the discovery payload. */
  async discover() {
    const grills = await this.requireClient().listGrills();
    this.grills = new Map(grills.map((grill) => [grill.id, grill]));
    return grills.map((grill) => this.buildDevice(grill));
  }

  /** Read a grill, publish its states and fire the triggers it earned. */
  async poll(grillId) {
    if (!this.grills.has(grillId)) {
      await this.discover();
    }
    const previous = this.statuses.get(grillId);
    const status = await this.requireClient().getStatus(grillId);
    this.statuses.set(grillId, status);
    await this.publishStatus(grillId, status);
    await this.fireTriggers(grillId, previous, status);
    return status;
  }

  async publishStatus(grillId, status) {
    const ids = this.ids(grillId);
    const publish = (key, value) => this.gladys.publishState(ids.feature(key), value);
    await publish(FEATURE.POWER, isLit(status) ? 1 : 0);
    if (!status.online) return;
    if (status.grillTemp !== null)
      await publish(FEATURE.TEMPERATURE, this.convert(status.grillTemp));
    if (status.targetTemp) await publish(FEATURE.TARGET, this.convert(status.targetTemp));
    if (status.probeTemp !== null) await publish(FEATURE.PROBE, this.convert(status.probeTemp));
  }

  // One event per TRANSITION, never one per poll: the core admits 300 events a
  // minute. `data` stays flat; `device` is the filter of the trigger.
  async fireTriggers(grillId, previous, status) {
    const base = { device: this.ids(grillId).device, grill: this.grills.get(grillId)?.name };
    const atTemp = (s) =>
      s?.online && isLit(s) && s.targetTemp && s.grillTemp >= s.targetTemp - READY_MARGIN_F;
    const probeDone = (s) =>
      s?.online && s.probeTemp !== null && s.probeTarget !== null && s.probeTemp >= s.probeTarget;
    // No event on the very first read: it says nothing about a transition.
    if (!previous) return;
    if (atTemp(status) && !atTemp(previous)) {
      await this.gladys.publishSceneEvent(GRILL_READY_TRIGGER, {
        ...base,
        temperature: this.convert(status.grillTemp),
      });
    }
    if (probeDone(status) && !probeDone(previous)) {
      await this.gladys.publishSceneEvent(PROBE_TARGET_REACHED_TRIGGER, {
        ...base,
        temperature: this.convert(status.probeTemp),
      });
    }
    if (!status.online && previous.online) {
      await this.gladys.publishSceneEvent(GRILL_OFFLINE_TRIGGER, base);
    }
  }

  /** Set the grill target temperature, in the unit of the config. */
  async setTarget(grillId, value) {
    const fahrenheit = this.toFahrenheit(value);
    if (fahrenheit < MIN_TEMPERATURE_F || fahrenheit > MAX_TEMPERATURE_F) {
      throw new Error(`Temperature out of range (${MIN_TEMPERATURE_F}-${MAX_TEMPERATURE_F} °F)`);
    }
    logger.info(`Setting the target of ${grillId}`);
    await this.requireClient().setTemperature(grillId, fahrenheit);
    await this.gladys.publishState(
      this.ids(grillId).feature(FEATURE.TARGET),
      this.convert(fahrenheit),
    );
  }

  async shutdown(grillId) {
    logger.info(`Shutting down ${grillId}`);
    await this.requireClient().shutdown(grillId);
    await this.gladys.publishState(this.ids(grillId).feature(FEATURE.POWER), 0);
  }

  /** Handle a user command on one of the features. */
  async onSetValue(device, feature, value) {
    const grillId = this.grillIdOf(device.external_id);
    if (!grillId) throw new Error(`Unknown grill ${device.external_id}`);
    if (feature.external_id === this.ids(grillId).feature(FEATURE.TARGET)) {
      return this.setTarget(grillId, value);
    }
    if (feature.external_id === this.ids(grillId).feature(FEATURE.POWER)) {
      if (value === 1) throw new Error('A grill cannot be lit remotely');
      return this.shutdown(grillId);
    }
    throw new Error(`Read-only feature ${feature.external_id}`);
  }
}
