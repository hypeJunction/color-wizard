# Systematic Color Palette Generator

Welcome to my Palette Generator. I have built this tool as I was struggling to find a palette generator that was easy to use and customize. I hope you find it useful.
          
Systematic palette generator uses a parabolic formula to autofill color saturation for various intervals, given color hue and luminance. The tools gives you a wide range of control over palette parameters and allows you to bulk edit HSL levels, as well as define the number of shades and hues in your palette. It also makes it easier to work color contrast and accessibility.

Each color swatch also shows you the color contrast against black/white text. WCAG 2.0 specification requires color contrast of at least 4.5:1 for texts under 18pt (24px) for a contrast to be considered accessible for people with vision impairments.
          
Inspired by Jeeyoung Jung's article [Designing Systematic Colors](https://uxplanet.org/designing-systematic-colors-b5d2605b15c)

## [Demo](https://hypejunction.github.io/color-wizard/)

![image](https://github.com/hypeJunction/color-wizard/blob/master/public/color-wizard.png)

## Project setup
```
yarn install
```

### Compiles and hot-reloads for development
```
yarn run serve
```

### Compiles and minifies for production
```
yarn run build
```

### Run your tests
```
yarn run test
```

### Lints and fixes files
```
yarn run lint
```

### Run your unit tests
```
yarn run test:unit
```

### Customize configuration
See [Configuration Reference](https://cli.vuejs.org/config/).


## Presets

The **Presets** tab lists the palettes in [`presets/`](presets). Pick one to load it, copy a link to it,
or submit your current palette as a new preset (see [CONTRIBUTING](CONTRIBUTING.md)).

## For agents

Everything runs locally and deterministically; nothing needs to be sent to a server.

```
yarn install
yarn -s cli --list                                   # bundled presets
yarn -s cli --preset muted --format css              # css | scss | json | csv | tokens | link
cat my-preset.json | yarn -s cli --format tokens     # a preset or a bare model, from stdin
```

- Input format: [`public/schema.json`](public/schema.json) (JSON Schema). Out-of-range numbers are clamped; wrong types, unknown formula types and oversized arrays are rejected with a list of errors.
- `--format link` prints a URL that opens the app on that palette (`#state=<base64url JSON>`). The app validates the state and ignores it if it is invalid.
- Published files for agents: `/llms.txt`, `/schema.json`, `/presets/index.json` and `/presets/<slug>.json` on the demo site.
- The pure library is in `src/core/` (`palette.ts`, `export.ts`, `validate.ts`, `state.ts`, `preset.ts`).

## License

The MIT License

Copyright 2018 Ismayil Khayredinov

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
