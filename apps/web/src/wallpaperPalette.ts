import "culori/css";
import { clampChroma, converter, formatHex } from "culori/fn";

export type WallpaperRgb = Readonly<{ r: number; g: number; b: number }>;
export type WallpaperSwatch = Readonly<{ color: WallpaperRgb; weight: number }>;
export type WallpaperAppearance = "light" | "dark";
export type WallpaperSeedPair = Readonly<{ canvas: string; accent: string }>;
export type WallpaperSeeds = Readonly<{
  appearance: WallpaperAppearance;
  light: WallpaperSeedPair;
  dark: WallpaperSeedPair;
}>;

type Oklch = { mode: "oklch"; l: number; c: number; h: number };

const toOklch = converter("oklch");
const toRgb = converter("rgb");

/** WCAG floor for the accent against its canvas: focus rings and controls must stay visible. */
export const WALLPAPER_ACCENT_MIN_CONTRAST = 3;
const MIN_ACCENT_CHROMA = 0.06;
const MIN_ACCENT_SHARE = 0.01;
const FALLBACK_ACCENT_CHROMA = 0.12;

function oklchOf({ r, g, b }: WallpaperRgb): Oklch {
  const color = toOklch({ mode: "rgb", r: r / 255, g: g / 255, b: b / 255 });
  return { mode: "oklch", l: color.l, c: color.c, h: color.h ?? 0 };
}

function hexOf(color: Oklch): string {
  return formatHex(clampChroma(color, "oklch"));
}

function channelToLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function luminanceOfHex(hex: string): number {
  const { r, g, b } = toRgb(hex) ?? { r: 0, g: 0, b: 0 };
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

export function contrastRatio(first: string, second: string): number {
  const a = luminanceOfHex(first);
  const b = luminanceOfHex(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Buckets RGBA pixels (4 bits per channel) into swatches, heaviest first.
 * Mostly transparent pixels are skipped, so a cut-out image does not read as black.
 */
export function swatchesFromPixels(pixels: ArrayLike<number>): ReadonlyArray<WallpaperSwatch> {
  const buckets = new Map<number, { r: number; g: number; b: number; count: number }>();
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    if (pixels[index + 3]! < 128) continue;
    const r = pixels[index]!;
    const g = pixels[index + 1]!;
    const b = pixels[index + 2]!;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
      bucket.count += 1;
    } else buckets.set(key, { r, g, b, count: 1 });
  }
  return [...buckets.values()]
    .map(({ r, g, b, count }) => ({
      color: { r: Math.round(r / count), g: Math.round(g / count), b: Math.round(b / count) },
      weight: count,
    }))
    .toSorted((first, second) => second.weight - first.weight);
}

function canvasFor(dominant: Oklch, appearance: WallpaperAppearance): Oklch {
  return appearance === "dark"
    ? {
        mode: "oklch",
        l: Math.min(0.24, Math.max(0.16, dominant.l)),
        c: Math.min(0.04, dominant.c),
        h: dominant.h,
      }
    : {
        mode: "oklch",
        l: Math.min(0.985, Math.max(0.95, dominant.l)),
        c: Math.min(0.02, dominant.c),
        h: dominant.h,
      };
}

/** Moves the accent's lightness away from the canvas until it clears the contrast floor. */
function readableAccent(accent: Oklch, canvasHex: string, appearance: WallpaperAppearance): string {
  const step = appearance === "dark" ? 0.02 : -0.02;
  const candidate: Oklch = { ...accent };
  for (let index = 0; index < 50; index += 1) {
    const hex = hexOf(candidate);
    if (contrastRatio(hex, canvasHex) >= WALLPAPER_ACCENT_MIN_CONTRAST) return hex;
    candidate.l = Math.min(0.98, Math.max(0.02, candidate.l + step));
  }
  return appearance === "dark" ? "#ffffff" : "#000000";
}

/**
 * Picks the theme seeds for a wallpaper: the heaviest swatch tints the canvas and the most
 * colorful swatch with a visible share of the image becomes the accent. Each appearance gets
 * its own pair, so the theme stays readable in light and dark mode.
 */
export function wallpaperSeeds(swatches: ReadonlyArray<WallpaperSwatch>): WallpaperSeeds {
  const total = swatches.reduce((sum, swatch) => sum + swatch.weight, 0);
  const colors = swatches
    .filter((swatch) => swatch.weight > 0)
    .map((swatch) => ({
      color: oklchOf(swatch.color),
      share: total > 0 ? swatch.weight / total : 0,
    }));
  const dominant =
    colors.toSorted((first, second) => second.share - first.share)[0]?.color ??
    ({ mode: "oklch", l: 0.5, c: 0, h: 0 } satisfies Oklch);
  const averageLightness = colors.reduce((sum, entry) => sum + entry.color.l * entry.share, 0);
  const appearance: WallpaperAppearance = averageLightness < 0.6 ? "dark" : "light";

  const accentSource =
    colors
      .filter((entry) => entry.color.c >= MIN_ACCENT_CHROMA && entry.share >= MIN_ACCENT_SHARE)
      .toSorted(
        (first, second) =>
          second.color.c * Math.sqrt(second.share) - first.color.c * Math.sqrt(first.share),
      )[0]?.color ??
    ({ mode: "oklch", l: 0.6, c: FALLBACK_ACCENT_CHROMA, h: dominant.h } satisfies Oklch);

  const pair = (mode: WallpaperAppearance): WallpaperSeedPair => {
    const canvas = hexOf(canvasFor(dominant, mode));
    return { canvas, accent: readableAccent(accentSource, canvas, mode) };
  };
  return { appearance, light: pair("light"), dark: pair("dark") };
}
