# Traeger WiFIRE

Monitor and control your Traeger WiFIRE grills from Gladys, through the Traeger cloud.

## Installation

In Gladys, open **Integrations**, then the external integrations store, search for **Traeger WiFIRE** and click **Install**.

## Configuration

Enter the e-mail and password of your Traeger app account, choose the temperature unit and the refresh interval, then save. The **Test the Traeger account** button checks the sign-in. The account is used only to reach the Traeger cloud; the password is stored as a secret.

## Usage

Each grill of the account is found by a scan and added as a device: grill temperature, probe temperature, target temperature (adjustable) and a "Lit" switch (it can only be turned off: a grill is never lit remotely).

## Scenes and dashboards

**Triggers**: grill at temperature, probe target reached, grill offline. **Actions**: set the grill temperature, shut down the grill. **Widget**: _Grill status_ shows the state and temperature of your grills with a shutdown button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-traeger-wifire/issues). Traeger publishes no official API: if the cloud changes, the integration may stop working until it is updated.
