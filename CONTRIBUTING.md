# Contributing

## Adding a preset

The easiest way: open the app, adjust a palette, go to the **Presets** tab and choose
**Submit current palette as preset**. Review the file shown there, then follow the link to GitHub.
Nothing is sent until you commit the file on GitHub; if you can't push to this repository
GitHub will offer to fork it and open a pull request for you.

By hand: add `presets/<slug>.json` (lowercase letters, digits and hyphens only) following
[`public/schema.json`](public/schema.json), then run `yarn build` to validate it. Presets are
published under this repository's MIT license, so use a name and description suitable for a public project.

A maintainer reviews every preset before merging. Merged presets appear in the app and at
`/presets/<slug>.json` automatically.

## Code changes

```
yarn typecheck && yarn lint && yarn test:unit
```

Palette logic lives in `src/core/` (no Vue dependency). All external input (URL state, presets,
CLI input) must go through `src/core/validate.ts`.
