// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The logic
// lives in src/ (GrillHub, Traeger client, scenes, widgets). Handlers are
// registered BEFORE connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { GrillHub } from './src/devices/grill.js';
import { createPoller } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { TraegerClient } from './src/traeger.js';

const gladys = new GladysIntegration();
const hub = new GrillHub(gladys);
let config = normalizeConfig();
hub.setConfig(config);

async function publishGrills() {
  if (!config.username) return;
  await gladys.publishDiscoveredDevices(await hub.discover());
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the grills of the account');
  await publishGrills();
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await hub.onSetValue(device, feature, value);
});

// Gladys polls once a minute; the poller applies the user's interval.
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  const polled = await pollDevice(device, config, async () => {
    if (!hub.grills.size) await hub.discover();
    const grillId = hub.grillIdOf(device.external_id);
    if (!grillId) throw new Error(`Unknown grill ${device.external_id}`);
    await hub.poll(grillId);
  });
  if (!polled) logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
});

// Configuration screen button: sign in and count the grills.
gladys.onAction('test_connection', async (fields) => {
  const settings = normalizeConfig({ ...config, ...fields });
  try {
    const grills = await new TraegerClient(settings).listGrills();
    return {
      en: `Connected: ${grills.length} grill(s) found.`,
      fr: `Connecté : ${grills.length} grill(s) trouvé(s).`,
      de: `Verbunden: ${grills.length} Grill(s) gefunden.`,
      es: `Conectado: ${grills.length} parrilla(s) encontrada(s).`,
    };
  } catch (err) {
    logger.error('Connection test failed', err.message);
    return {
      en: 'Connection failed: check the e-mail and password.',
      fr: 'Connexion impossible : vérifiez l’e-mail et le mot de passe.',
      de: 'Verbindung fehlgeschlagen: E-Mail und Passwort prüfen.',
      es: 'Conexión fallida: revise el correo y la contraseña.',
    };
  }
});

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(hub, { fields }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, () => widget.get(hub));
  gladys.onWidgetAction(widgetKey, (actionKey, params) =>
    widget.action(hub, { actionKey, params }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  hub.setConfig(config);
  try {
    // Idempotent upsert by external_id: the unit changes the features.
    await publishGrills();
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Publishing the grills failed', err.message);
    await gladys.setConnectionStatus(false, connectionError).catch(() => {});
  }
  refreshWidgets(gladys);
});

const connectionError = {
  en: 'Cannot reach the Traeger account: check the e-mail and password.',
  fr: 'Compte Traeger inaccessible : vérifiez l’e-mail et le mot de passe.',
  de: 'Traeger-Konto nicht erreichbar: E-Mail und Passwort prüfen.',
  es: 'Cuenta Traeger inaccesible: revise el correo y la contraseña.',
};

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    hub.setConfig(config);
    if (!config.username) {
      await gladys.setConnectionStatus(false, {
        en: 'Enter your Traeger account in the configuration.',
        fr: 'Saisissez votre compte Traeger dans la configuration.',
        de: 'Traeger-Konto in der Konfiguration eingeben.',
        es: 'Introduzca su cuenta Traeger en la configuración.',
      });
      return;
    }
    await publishGrills();
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err.message);
    await gladys.setConnectionStatus(false, connectionError).catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Traeger WiFIRE integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
