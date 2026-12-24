# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- A Traeger server that never answers no longer blocks the integration for up to five minutes: every request now gives up after 15 seconds.

## [1.1.0] - 2026-12-02

### Added

- Traeger WiFIRE integration through the Traeger cloud: grills discovered from the account, with grill, probe and target temperatures, an adjustable target and a shutdown switch.
- Scene triggers (grill at temperature, probe target reached, grill offline), scene actions (set the temperature, shut down) and a "Grill status" dashboard widget.
- Descriptions, manifest texts and documentation in English, French, German and Spanish; cover image.

### Changed

- The Gladys integration SDK is at its latest version (0.16.1).

### Removed

- The demonstration devices, weather provider and example scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-traeger-wifire/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-traeger-wifire/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-traeger-wifire/releases/tag/v1.1.0
