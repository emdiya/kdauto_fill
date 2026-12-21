# KDAuto Fill

A browser extension by KD Digital that detects empty form fields and fills them with generated test data or saved profiles. Review suggestions, edit values, and fill without submitting the form.

**Current version: 2.0.0** · [Version history](CHANGELOG.md)

## Features

- Generate sample values locally using field types, labels, names, placeholders, examples, and constraints.
- Search detected fields and filter **Needs input** to find fields without values.
- Review editable field cards with ready and skipped indicators.
- Save reusable profiles, remember field mappings per site, and import or export JSON and CSV.
- Enable automatic profile filling on selected sites or accept suggestions with Tab.
- Switch between light and dark themes with matching KD logos.

## Install

Use Node.js 24 and npm to build from source:

```sh
npm ci
npm run build
```

For Chrome or Edge:

1. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `.output/chrome-mv3` inside this project.
3. Pin **KDAuto Fill** to the toolbar for quick access.

Select the build directory containing `manifest.json`, rather than the project root. On macOS, press Cmd+Shift+G in the folder picker to enter the hidden `.output` path. Extract downloaded archives before loading them and keep the extracted folder.

For Firefox, run `npm run firefox`, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `.output/firefox-mv3/manifest.json`. Firefox 128 or later is required. Temporary installations are removed when Firefox restarts.

After rebuilding, reload the extension on the browser's extensions page. Refresh open form tabs after updating from an older version that used Series title suggestions.

## Generate and fill test data

1. Open a webpage containing a form and click **KDAuto Fill**.
2. In **Generate test data**, review the detected empty fields. Use **Search fields** or **Needs input** to narrow the list.
3. Edit suggestions as needed. A blank value is skipped. Use **Regenerate values** to replace the current suggestions, including edits.
4. Click **Fill N fields**, then review the webpage before submitting it yourself.

Use **Scan again** after adding fields or changing pages. Scanning creates fresh suggestions and replaces unsaved edits in the popup. Existing webpage values are preserved.

Generation uses local heuristics. Unfamiliar fields receive format-based suggestions or generic sample text; these values may need editing. Unsupported constraints can leave fields blank, and the fill step skips values that fail browser validation.

## Saved profiles

1. Choose **Saved profiles**, then **Profiles** to open the editor.
2. Set a profile name and field values. Use **New** for another profile or **Field** for another entry.
3. Click **Save all** before closing the popup.
4. Select a profile and review the field mappings. Choose a profile field from each dropdown or select **Skip**.
5. Click **Fill N fields** and review the result.

Mappings are remembered per site origin and field layout. Changes in field order may require remapping.

To fill automatically, select a saved profile, turn **Auto-fill this site** on, and allow site access. Matching empty fields are filled immediately, on future visits, and when forms appear later. Turn the setting off to stop automatic filling on that site.

For keyboard suggestions, expand **More options** and choose **Enable Tab autocomplete for 5 minutes**. Close the popup, focus a matched empty field, and press Tab when prompted. Escape dismisses the hint. Suggestions end after five minutes, another scan, or navigation.

## Import and export

In the profile editor, expand **Import / export profiles**. Export JSON for an exact backup or CSV for spreadsheet editing. CSV columns are `profile,field,value`.

Import replaces the editor contents. Review the imported profiles and click **Save all** to persist them. CSV formula protection may prefix values such as international phone numbers with an apostrophe; use JSON to preserve those values exactly.

## Supported fields and privacy

Visible, editable main-document inputs, textareas, and single-choice selects are supported. Custom widgets, checkboxes, radio buttons, frames, and shadow roots require manual input. Existing values are preserved, and forms are never submitted automatically.

Generated data and profiles are processed locally. Profiles, theme preferences, and site mappings are stored locally without encryption. Exports contain plain text profile data. Sensitive-field filtering is heuristic; avoid passwords, secrets, and financial data. Sites can read values once filled.

The extension uses `activeTab`, `storage`, and `scripting`. Automatic profile filling requests optional access to the sites you enable. Series search and the TVmaze integration have been removed.

## Development

Built with WXT, React, TypeScript, Tailwind CSS, and Radix Slot. No account or application server is required.

```sh
npm ci
npm run dev
```

Validate production builds with:

```sh
npm run check
npm test
npm run build
npm run firefox
node smoke.cjs
```

If the environment blocks the test runner's IPC socket, run `node --import tsx test.ts` instead of `npm test`.

Builds are written to `.output/chrome-mv3` and `.output/firefox-mv3`. Generated builds are unsigned. Popup smoke checks simulate browser APIs; they do not replace testing in an installed browser extension.

## Versioning

Release notes are maintained in [CHANGELOG.md](CHANGELOG.md). The release version comes from `package.json`; WXT uses it for the extension manifest. Keep the root package version in `package-lock.json` synchronized.

For future changes, add notes under **Unreleased**. When releasing, move those notes into a section with the version and release date. Use a major version for breaking changes, a minor version for compatible features, and a patch version for compatible fixes. Document upgrade steps when behavior or stored data changes.

Create an annotated Git tag on the validated release commit. Tags use a `v` prefix and match the package and changelog version:

```sh
git tag -a v2.0.0 -m "KDAuto Fill 2.0.0"
```

For each future release, replace `2.0.0` with its version and create the tag after committing the release changes. When a remote is configured and you are ready to publish, push the release commit and its tag:

```sh
git push origin HEAD
git push origin v2.0.0
```
