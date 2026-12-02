# Traeger WiFIRE

Überwachen und steuern Sie Ihre Traeger-WiFIRE-Grills in Gladys, über die Traeger-Cloud.

## Installation

Öffnen Sie in Gladys **Integrationen** und den Store für externe Integrationen, suchen Sie **Traeger WiFIRE** und klicken Sie auf **Installieren**.

## Konfiguration

Geben Sie E-Mail und Passwort Ihres Traeger-App-Kontos ein, wählen Sie Temperatureinheit und Aktualisierungsintervall und speichern Sie. Die Taste **Traeger-Konto testen** prüft die Anmeldung. Das Konto dient nur dem Zugriff auf die Traeger-Cloud; das Passwort wird als Geheimnis gespeichert.

## Nutzung

Jeder Grill des Kontos wird per Scan gefunden und als Gerät hinzugefügt: Grilltemperatur, Fühlertemperatur, Zieltemperatur (einstellbar) und ein Schalter „Eingeschaltet“ (nur Ausschalten möglich: ein Grill wird nie aus der Ferne gezündet).

## Szenen und Dashboards

**Auslöser**: Grill auf Temperatur, Fühler-Ziel erreicht, Grill offline. **Aktionen**: Grilltemperatur einstellen, Grill ausschalten. **Widget**: _Grill-Status_ zeigt Status und Temperatur Ihrer Grills mit einer Ausschalt-Taste.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-traeger-wifire/issues). Traeger veröffentlicht keine offizielle API: Ändert sich die Cloud, kann die Integration bis zu einem Update ausfallen.
