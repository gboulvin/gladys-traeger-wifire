// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`). The content is declarative: the core
// renders it. Live tiles follow the published states; the status row and the
// buttons are computed here.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE } from './devices/grill.js';

const logger = createLogger({ name: 'widgets' });

export const GRILL_STATUS_WIDGET = 'grill_status';
export const SHUTDOWN_ACTION = 'shutdown';

// The content budget allows 8 components: status row + 3 × (tile + button).
const MAX_GRILLS = 3;

const STATE_LABELS = {
  idle: { en: 'Off', fr: 'Éteint', de: 'Aus', es: 'Apagada' },
  igniting: { en: 'Igniting', fr: 'Allumage', de: 'Zündung', es: 'Encendiendo' },
  preheating: { en: 'Preheating', fr: 'Préchauffage', de: 'Vorheizen', es: 'Precalentando' },
  cooking: { en: 'Cooking', fr: 'Cuisson', de: 'Garen', es: 'Cocinando' },
  cooling: { en: 'Cooling down', fr: 'Refroidissement', de: 'Abkühlen', es: 'Enfriando' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
};
const STATE_COLORS = {
  idle: WIDGET_COLORS.NEUTRAL,
  igniting: WIDGET_COLORS.WARNING,
  preheating: WIDGET_COLORS.WARNING,
  cooking: WIDGET_COLORS.SUCCESS,
  cooling: WIDGET_COLORS.INFO,
  offline: WIDGET_COLORS.DANGER,
};

export const WIDGETS = {
  [GRILL_STATUS_WIDGET]: {
    async get(hub) {
      logger.debug(`onWidgetGet <- ${GRILL_STATUS_WIDGET}`);
      const grills = [...hub.grills.values()].slice(0, MAX_GRILLS);
      if (grills.length === 0) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: {
                en: 'No grill found: check the account in the configuration.',
                fr: 'Aucun grill trouvé : vérifiez le compte dans la configuration.',
                de: 'Kein Grill gefunden: Konto in der Konfiguration prüfen.',
                es: 'Ninguna parrilla: revise la cuenta en la configuración.',
              },
            },
          ],
        };
      }
      return {
        ttl_seconds: 60,
        components: [
          {
            type: 'status',
            items: grills.map((grill) => {
              const state = hub.statuses.get(grill.id)?.state ?? 'offline';
              return {
                label: grill.name.slice(0, 24),
                icon: 'flame',
                value: STATE_LABELS[state],
                color: STATE_COLORS[state],
              };
            }),
          },
          ...grills.flatMap((grill) => [
            {
              type: 'value',
              label: grill.name.slice(0, 24),
              icon: 'thermometer',
              device_feature: hub.ids(grill.id).feature(FEATURE.TEMPERATURE),
            },
            {
              type: 'button',
              label: {
                en: 'Shut down',
                fr: 'Éteindre',
                de: 'Ausschalten',
                es: 'Apagar',
              },
              icon: 'power',
              style: 'secondary',
              // `params` are declared here and sent back as-is.
              action: { key: SHUTDOWN_ACTION, params: { device: hub.ids(grill.id).device } },
            },
          ]),
        ],
      };
    },

    async action(hub, { actionKey, params }) {
      logger.info(`onWidgetAction <- ${GRILL_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === SHUTDOWN_ACTION) {
        const grillId = hub.grillIdOf(params.device);
        if (!grillId) throw new Error(`Unknown grill ${params.device}`);
        await hub.shutdown(grillId);
        return {
          en: 'Shutdown sent: the grill starts its cool-down.',
          fr: 'Arrêt envoyé : le grill lance son refroidissement.',
          de: 'Ausschalten gesendet: Der Grill kühlt ab.',
          es: 'Apagado enviado: la parrilla se enfría.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
