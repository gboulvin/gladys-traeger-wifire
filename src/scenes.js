// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest `key` and
// registered by index.js with `gladys.onSceneAction`. Fields arrive resolved
// (a `"source": "devices"` field is the device external_id). The resolved
// object holds the declared scalar `outputs`; throwing fails this action only.
// Scene TRIGGERS are fired by the GrillHub (src/devices/grill.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

function grillIdOf(hub, externalId) {
  const grillId = hub.grillIdOf(externalId);
  if (!grillId) throw new Error(`Unknown grill ${externalId}`);
  return grillId;
}

export const SCENE_ACTIONS = {
  async set_temperature(hub, { fields }) {
    logger.info(`Scene action set_temperature <- ${fields.device}`);
    await hub.setTarget(grillIdOf(hub, fields.device), Number(fields.temperature));
    return { sent: true };
  },

  async shutdown_grill(hub, { fields }) {
    logger.info(`Scene action shutdown_grill <- ${fields.device}`);
    await hub.shutdown(grillIdOf(hub, fields.device));
    return { sent: true };
  },
};
