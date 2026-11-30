import { expect, it } from "vite-plus/test";

import { readThemePreference, setTheme } from "./hooks/useTheme";
import { getThemeDefinition } from "./themePalette";
import {
  clearWallpaper,
  selectBuiltInWallpaper,
  setWallpaperMatchColors,
  setWallpaperVisibility,
  startWallpaper,
} from "./wallpaper";

function setup() {
  localStorage.clear();
  setTheme("grove");
  const stop = startWallpaper();
  return {
    [Symbol.dispose]() {
      stop();
      localStorage.clear();
    },
  };
}

const root = () => document.documentElement;

it("shows a built-in wallpaper in its own colors and gives the previous theme back when cleared", () => {
  using _wallpaper = setup();
  selectBuiltInWallpaper("tide");

  expect(root().dataset.wallpaper).toBe("tide");
  expect(root().style.getPropertyValue("--wallpaper-image")).toMatch(
    /^url\("data:image\/svg\+xml,/,
  );
  expect(readThemePreference()).toBe("wallpaper");
  expect(getThemeDefinition("wallpaper")?.appearance).toBe("dark");

  clearWallpaper();

  expect(root().dataset.wallpaper).toBeUndefined();
  expect(root().style.getPropertyValue("--wallpaper-image")).toBe("");
  expect(readThemePreference()).toBe("grove");
});

it("keeps the image but restores the previous theme when color matching is turned off", () => {
  using _wallpaper = setup();
  selectBuiltInWallpaper("orbits");
  setWallpaperMatchColors(false);

  expect(root().dataset.wallpaper).toBe("orbits");
  expect(readThemePreference()).toBe("grove");

  setWallpaperMatchColors(true);
  expect(readThemePreference()).toBe("wallpaper");
});

it("leaves the theme alone when a wallpaper is picked with color matching off", () => {
  using _wallpaper = setup();
  setWallpaperMatchColors(false);
  selectBuiltInWallpaper("bauhaus");

  expect(readThemePreference()).toBe("grove");
});

it("switching wallpapers keeps the theme to restore from before the first one", () => {
  using _wallpaper = setup();
  selectBuiltInWallpaper("dusk");
  selectBuiltInWallpaper("prism");
  expect(getThemeDefinition("wallpaper")?.appearance).toBe("light");

  clearWallpaper();
  expect(readThemePreference()).toBe("grove");
});

it("applies the visibility within its range and ignores values outside it", () => {
  using _wallpaper = setup();
  selectBuiltInWallpaper("bands");
  setWallpaperVisibility(45);
  expect(root().style.getPropertyValue("--wallpaper-visibility")).toBe("45%");

  setWallpaperVisibility(95);
  expect(root().style.getPropertyValue("--wallpaper-visibility")).toBe("45%");
});
