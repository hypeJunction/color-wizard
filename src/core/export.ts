import type { Swatch } from './palette';

export interface SwatchJson {
  rgba: { r: number; g: number; b: number; a: number };
  hsla: { h: number; s: number; l: number; a: number };
  hsva: { h: number; s: number; v: number; a: number };
  text: string;
  contrast: number;
}

export interface DesignToken {
  $value: string;
  $description?: string;
}

export interface DesignTokenGroup {
  $type: string;
  [key: string]: string | { [level: string]: DesignToken };
}

export const toCss = (swatches: Swatch[][]): string => {
  const vars = swatches.flatMap((row) => row.map((e) => `  --${e.name}: ${e.toHslString()};`));
  return `:root {\n${vars.join('\n')}\n}`;
};

export const toScss = (swatches: Swatch[][]): string => (
  swatches
    .flatMap((row) => row.map((e) => `$color-${e.name}: ${e.toHslString()};`))
    .join('\n')
);

export const toJson = (swatches: Swatch[][]): Record<string, SwatchJson> => {
  const data: Record<string, SwatchJson> = {};
  swatches.forEach((row) => {
    row.forEach((e) => {
      data[e.name] = {
        rgba: e.toRgb(),
        hsla: e.toHsl(),
        hsva: e.toHsv(),
        text: e.text,
        contrast: e.contrast,
      };
    });
  });
  return data;
};

export const toCsv = (swatches: Swatch[][]): string => {
  const headers = ['name', 'hex', 'r', 'g', 'b', 'h', 's', 'l', 'text', 'contrast'];
  const rows = swatches.flatMap((colorSwatches) => (
    colorSwatches.map((swatch) => {
      const rgb = swatch.toRgb();
      const hsl = swatch.toHsl();
      return [
        swatch.name,
        swatch.toHexString(),
        rgb.r,
        rgb.g,
        rgb.b,
        Math.round(hsl.h),
        Math.round(hsl.s * 100),
        Math.round(hsl.l * 100),
        swatch.text,
        swatch.contrast,
      ].join(',');
    })
  ));
  return [headers.join(','), ...rows].join('\n');
};

export const toDesignTokens = (swatches: Swatch[][]): { color: DesignTokenGroup } => {
  const tokens: { color: DesignTokenGroup } = {
    color: {
      $type: 'color',
    },
  };

  swatches.forEach((colorSwatches) => {
    const colorName = colorSwatches[0].baseColor.name;
    const colorGroup: { [level: string]: DesignToken } = {};

    colorSwatches.forEach((swatch, levelIndex) => {
      colorGroup[String(levelIndex)] = {
        $value: swatch.toHexString(),
      };
    });

    tokens.color[colorName] = colorGroup;
  });

  return tokens;
};
