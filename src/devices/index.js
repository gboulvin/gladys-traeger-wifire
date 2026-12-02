// -----------------------------------------------------------------------------
// Device helpers shared by index.js: the poll throttle. The grills themselves
// live in grill.js (one device type, discovered from the Traeger account).
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';

export { SCENE_TRIGGER_KEYS } from './grill.js';

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` throttle: Gladys polls at most once a minute, the user
 * may choose a slower `poll_frequency` (seconds), applied by skipping polls.
 * `read(device)` runs when due; resolves `true` when read, `false` when
 * skipped. A read that throws is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(device, config, read) {
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await read(device);
    lastReads.set(device.external_id, now);
    return true;
  };
}
