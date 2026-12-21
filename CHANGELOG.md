# Changelog

User-facing changes to KDAuto Fill are recorded by version. Versions follow `MAJOR.MINOR.PATCH`; dates use `YYYY-MM-DD`.

## Unreleased

No changes recorded yet.

## 2.0.0 — 2026-12-21

### Added

- Local test-data generation without requiring a saved profile.
- Dynamic suggestions from field types, labels, names, placeholders, example values, and constraints, with generic text for unfamiliar fields.
- JSON array and object example detection and compound-name format inference.
- Field search, a **Needs input** filter, readiness counts, and ready/skipped indicators.
- Editable field cards, multiline description editors, loading feedback, and empty states.
- A persistent fill action and collapsible keyboard autocomplete options.
- KD favicon assets and theme-aware popup logos.
- A versioned changelog and updated installation, usage, and development documentation.

### Changed

- Renamed the extension from KDFill to **KDAuto Fill** across the popup, manifest name, messages, documentation, and export filenames.
- Refined the popup layout, dark theme, keyboard focus indicators, and reduced-motion behavior.
- Extended checks for dynamic generation and popup filtering alongside profile filling.

### Fixed

- Unfamiliar text fields remaining blank solely because their names were missing from a predefined list.
- Compound year fields falling back to `1` instead of the current year.
- Duplicate value previews and truncated labels in the field review list.

### Removed

- The Series page, navigation entry, movie-specific manual-entry workflow, and spreadsheet paste interface.
- TVmaze search, on-page title suggestions, and the required TVmaze host permission.
- Legacy Series scripts and their documentation. An update handler unregisters previously persisted Series scripts.

### Upgrade notes

- Reload the extension after installing the rebuilt version, then refresh open form tabs to clear old Series suggestions.
- Saved profiles and site mappings retain their existing storage keys. The Firefox extension ID is retained for continuity.
- The former Series workflow is no longer available; use generated values or saved profiles for form filling.

Earlier release details are not recorded here because no verified version history is available in this checkout.
