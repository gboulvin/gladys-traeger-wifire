# Traeger WiFIRE

Suivez et pilotez vos grills Traeger WiFIRE depuis Gladys, via le cloud Traeger.

## Installation

Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes, cherchez **Traeger WiFIRE** et cliquez sur **Installer**.

## Configuration

Saisissez l'e-mail et le mot de passe de votre compte de l'application Traeger, choisissez l'unité de température et l'intervalle de rafraîchissement, puis enregistrez. Le bouton **Tester le compte Traeger** vérifie la connexion. Le compte sert uniquement à joindre le cloud Traeger ; le mot de passe est stocké comme un secret.

## Utilisation

Chaque grill du compte est trouvé par un scan et ajouté comme appareil : température du grill, température de la sonde, température cible (réglable) et interrupteur « Allumé » (il ne peut qu'éteindre : un grill ne s'allume jamais à distance).

## Scènes et tableaux de bord

**Déclencheurs** : grill à température, sonde à la cible, grill hors ligne. **Actions** : régler la température du grill, éteindre le grill. **Widget** : _État des grills_ affiche l'état et la température de vos grills, avec un bouton pour les éteindre.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-traeger-wifire/issues). Traeger ne publie pas d'API officielle : si le cloud change, l'intégration peut cesser de fonctionner jusqu'à sa mise à jour.
