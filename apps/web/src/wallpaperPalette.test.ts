import { describe, expect, it } from "vite-plus/test";

import {
  contrastRatio,
  swatchesFromPixels,
  wallpaperSeeds,
  WALLPAPER_ACCENT_MIN_CONTRAST,
} from "./wallpaperPalette";

const rgb = (r: number, g: number, b: number) => ({ r, g, b });

describe("swatchesFromPixels", () => {
  it("groups near colors, orders them by coverage, and skips transparent pixels", () => {
    const pixels = [
      [10, 20, 30, 255],
      [12, 22, 28, 255],
      [11, 21, 31, 255],
      [240, 80, 40, 255],
      [255, 255, 255, 0],
    ].flat();

    const swatches = swatchesFromPixels(pixels);

    expect(swatches).toEqual([
      { color: rgb(11, 21, 30), weight: 3 },
      { color: rgb(240, 80, 40), weight: 1 },
    ]);
  });
});

describe("wallpaperSeeds", () => {
  it("prefers dark mode for a dark image and light mode for a pale one", () => {
    const dark = wallpaperSeeds([
      { color: rgb(15, 20, 40), weight: 90 },
      { color: rgb(200, 90, 40), weight: 10 },
    ]);
    const light = wallpaperSeeds([
      { color: rgb(245, 240, 230), weight: 90 },
      { color: rgb(40, 80, 160), weight: 10 },
    ]);

    expect(dark.appearance).toBe("dark");
    expect(light.appearance).toBe("light");
  });

  it("takes the accent hue from a colorful minority color, not the gray majority", () => {
    const seeds = wallpaperSeeds([
      { color: rgb(30, 30, 30), weight: 80 },
      { color: rgb(220, 40, 40), weight: 20 },
    ]);

    const { r, g, b } = hexChannels(seeds.dark.accent);
    expect(r).toBeGreaterThan(g + 60);
    expect(r).toBeGreaterThan(b + 60);
  });

  it("keeps the accent readable against the canvas in both modes, even for a low-contrast image", () => {
    const seeds = wallpaperSeeds([
      { color: rgb(240, 240, 235), weight: 70 },
      { color: rgb(250, 235, 120), weight: 30 },
    ]);

    for (const mode of ["light", "dark"] as const) {
      expect(contrastRatio(seeds[mode].accent, seeds[mode].canvas)).toBeGreaterThanOrEqual(
        WALLPAPER_ACCENT_MIN_CONTRAST,
      );
    }
  });

  it("still produces a usable palette from a fully gray or empty image", () => {
    for (const swatches of [[{ color: rgb(128, 128, 128), weight: 1 }], []]) {
      const seeds = wallpaperSeeds(swatches);
      expect(seeds.light.canvas).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrastRatio(seeds.dark.accent, seeds.dark.canvas)).toBeGreaterThanOrEqual(
        WALLPAPER_ACCENT_MIN_CONTRAST,
      );
    }
  });
});

function hexChannels(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}
