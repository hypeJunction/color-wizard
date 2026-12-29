import tinycolor from 'tinycolor2';
import type { Instance as TinycolorInstance } from 'tinycolor2';

export interface Level {
  offset: number;
  lightText: boolean;
}

export interface ColorLevel {
  offset: number;
}

export interface ColorDefinition {
  name: string;
  hue: number;
  saturationOffset: number;
  luminanceOffset: number;
  levels: ColorLevel[];
}

export interface Swatch extends TinycolorInstance {
  name: string;
  text: string;
  contrast: number;
  baseColor: ColorDefinition;
}

export const FORMULA_TYPES = [
  'parabolic',
  'linear',
  'constant',
  'sinusoidal',
  'exponential',
  'power',
  'gaussian',
  'sigmoid',
  'logarithmic',
  'cubic',
  'inverse',
] as const;

export type FormulaType = typeof FORMULA_TYPES[number];

export interface FormulaParams {
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface Model {
  luminance: number;
  hue: number;
  formulaType: FormulaType;
  formulaParams: FormulaParams;
  contrast: number;
  light: string;
  dark: string;
  levels: Level[];
  colors: ColorDefinition[];
}

export const DEFAULT_OFFSETS = [44, 40, 36, 27, 18, 9, 0, -9, -18, -27];

export const DEFAULT_HUES: Record<string, number> = {
  red: 360,
  pink: 339,
  grape: 288,
  violet: 255,
  indigo: 230,
  blue: 208,
  cyan: 188,
  teal: 162,
  green: 131,
  lime: 85,
  yellow: 39,
  orange: 24,
  grey: 0,
};

export const createLevels = (): Level[] => DEFAULT_OFFSETS.map((offset, index) => ({
  offset,
  lightText: index >= 6,
}));

export const createColors = (): ColorDefinition[] => Object.keys(DEFAULT_HUES).map((name) => ({
  name,
  hue: DEFAULT_HUES[name],
  saturationOffset: name === 'grey' ? -100 : 0,
  luminanceOffset: 0,
  levels: DEFAULT_OFFSETS.map(() => ({ offset: 0 })),
}));

export const createDefaultModel = (): Model => ({
  luminance: 50,
  hue: 0,
  formulaType: 'parabolic',
  formulaParams: { a: 0, b: 0, c: 0.8, d: 0 },
  contrast: 4.5,
  light: '#ffffff',
  dark: '#000000',
  levels: createLevels(),
  colors: createColors(),
});

const minmax = (val: number): number => Math.max(Math.min(val, 0.99), 0.01);

export const calcLuminance = (
  model: Model,
  levelIndex: number,
  color: ColorDefinition | null = null,
): number => {
  const colorOffset = color ? color.levels[levelIndex].offset + color.luminanceOffset : 0;
  const offset = model.levels[levelIndex].offset + colorOffset;
  const luminance = model.luminance + offset;
  return minmax(luminance / 100);
};

export const calcSaturation = (
  model: Pick<Model, 'formulaType' | 'formulaParams'>,
  luminance: number,
): number => {
  const { a, b, c, d } = model.formulaParams;
  let saturation: number;

  switch (model.formulaType) {
    case 'parabolic':
      // S = aL² + bL + c
      saturation = a * (luminance ** 2) + b * luminance + c;
      break;
    case 'linear':
      // S = aL + b
      saturation = a * luminance + b;
      break;
    case 'constant':
      // S = c
      saturation = c;
      break;
    case 'sinusoidal':
      // S = a × sin(bL + c) + d
      saturation = a * Math.sin(b * luminance + c) + d;
      break;
    case 'exponential':
      // S = a × e^(bL) + c
      saturation = a * Math.exp(b * luminance) + c;
      break;
    case 'power':
      // S = a × L^b + c
      saturation = a * (luminance ** b) + c;
      break;
    case 'gaussian':
      // S = a × e^(-(L-b)²/c²) + d - bell curve peaking at L=b
      saturation = a * Math.exp(-((luminance - b) ** 2) / (c ** 2)) + d;
      break;
    case 'sigmoid':
      // S = a / (1 + e^(-b(L-c))) + d - smooth S-curve
      saturation = a / (1 + Math.exp(-b * (luminance - c))) + d;
      break;
    case 'logarithmic':
      // S = a × ln(bL + 1) + c - rapid initial change
      saturation = a * Math.log(b * luminance + 1) + c;
      break;
    case 'cubic':
      // S = aL³ + bL² + cL + d
      saturation = a * (luminance ** 3) + b * (luminance ** 2) + c * luminance + d;
      break;
    case 'inverse':
      // S = a / (L + b) + c - hyperbolic decay
      saturation = a / (luminance + b) + c;
      break;
    default:
      saturation = c;
  }

  return minmax(saturation);
};

export const calcContrast = (foreground: TinycolorInstance, background: TinycolorInstance): number => {
  const relBrightness = (light: number): number => {
    const sRgb = light / 255;
    if (sRgb <= 0.03928) {
      return sRgb / 12.92;
    }
    return ((sRgb + 0.055) / 1.055) ** 2.4;
  };

  const relLuminance = (rgb: { r: number; g: number; b: number }): number => (
    0.2126 * relBrightness(rgb.r)
    + 0.7152 * relBrightness(rgb.g)
    + 0.0722 * relBrightness(rgb.b)
  );

  const fRL = relLuminance(foreground.toRgb());
  const bRL = relLuminance(background.toRgb());

  return Number(((Math.max(fRL, bRL) + 0.05) / (Math.min(fRL, bRL) + 0.05)).toFixed(2));
};

export const generateSwatches = (model: Model): Swatch[][] => (
  model.colors.map((color) => (
    Object.keys(model.levels).map((i) => {
      const levelIndex = Number(i);
      const luminance = calcLuminance(model, levelIndex, color);
      const saturation = calcSaturation(model, luminance);
      const isLightText = model.levels[levelIndex].lightText;

      const swatch = tinycolor({
        h: color.hue || 0,
        s: saturation + color.saturationOffset / 100,
        l: luminance,
      }) as Swatch;

      swatch.name = `${color.name}-${i}`;
      swatch.text = isLightText ? model.light : model.dark;
      swatch.contrast = calcContrast(tinycolor(swatch.text), swatch);
      swatch.baseColor = color;

      return swatch;
    })
  ))
);
