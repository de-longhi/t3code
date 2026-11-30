import { describe, expect, it } from "vite-plus/test";

import { wallpaperThemeDefinition } from "./wallpaper";
import { contrastRatio, wallpaperSeeds } from "./wallpaperPalette";
import { BUILT_IN_WALLPAPERS } from "./wallpapers";
import { getThemeColorsForMode, themeColorToHex } from "./themePalette";

const hex = (color: string) => themeColorToHex(color)!;

describe("built-in wallpaper themes", () => {
  it.each(BUILT_IN_WALLPAPERS.map((wallpaper) => [wallpaper.id, wallpaper] as const))(
    "%s keeps text and accent readable in light and dark mode",
    (_id, wallpaper) => {
      const theme = wallpaperThemeDefinition(wallpaperSeeds(wallpaper.swatches));

      for (const mode of ["light", "dark"] as const) {
        const colors = getThemeColorsForMode(theme, mode)!;
        expect(contrastRatio(hex(colors.text), hex(colors.canvas))).toBeGreaterThanOrEqual(7);
        expect(contrastRatio(hex(colors.textMuted), hex(colors.canvas))).toBeGreaterThanOrEqual(
          4.5,
        );
        expect(
          contrastRatio(hex(colors.sidebarForeground), hex(colors.sidebar)),
        ).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(hex(colors.accent), hex(colors.canvas))).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it("follows each artwork's own lightness", () => {
    const appearances = Object.fromEntries(
      BUILT_IN_WALLPAPERS.map((wallpaper) => [
        wallpaper.id,
        wallpaperSeeds(wallpaper.swatches).appearance,
      ]),
    );

    expect(appearances).toEqual({
      dusk: "dark",
      orbits: "light",
      bands: "dark",
      bauhaus: "light",
      tide: "dark",
      prism: "light",
    });
  });
});
