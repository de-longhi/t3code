import * as Schema from "effect/Schema";
import { msg } from "gt-react";

import { readThemePreference, refreshTheme, setTheme } from "./hooks/useTheme";
import {
  readLocalStorageValue,
  subscribeLocalStorageKey,
  useLocalStorage,
  writeLocalStorageValue,
} from "./hooks/useLocalStorage";
import { m } from "./i18n/messages";
import {
  createVividThemeColors,
  getCustomThemes,
  installCustomTheme,
  updateCustomTheme,
  type ThemeDefinition,
} from "./themePalette";
import { swatchesFromPixels, wallpaperSeeds, type WallpaperSeeds } from "./wallpaperPalette";
import { builtInWallpaper, wallpaperDataUrl } from "./wallpapers";

const WALLPAPER_STORAGE_KEY = "t3code:wallpaper:v1";
const WALLPAPER_THEME_ID = "wallpaper";
export const MIN_WALLPAPER_VISIBILITY = 10;
export const MAX_WALLPAPER_VISIBILITY = 50;
export const DEFAULT_WALLPAPER_VISIBILITY = 25;
const MAX_CUSTOM_WALLPAPER_BYTES = 16 * 1024 * 1024;
const MAX_CUSTOM_WALLPAPER_EDGE = 2560;
const PALETTE_SAMPLE_EDGE = 64;

const WallpaperSource = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("builtin"), id: Schema.String }),
  Schema.Struct({ kind: Schema.Literal("custom"), name: Schema.String, revision: Schema.Number }),
]);
export type WallpaperSource = typeof WallpaperSource.Type;

const SeedPair = Schema.Struct({ canvas: Schema.String, accent: Schema.String });
const StoredWallpaper = Schema.Struct({
  source: Schema.NullOr(WallpaperSource),
  visibility: Schema.Number,
  matchColors: Schema.Boolean,
  seeds: Schema.NullOr(
    Schema.Struct({
      appearance: Schema.Literals(["light", "dark"]),
      light: SeedPair,
      dark: SeedPair,
    }),
  ),
  /** The theme picked before the wallpaper's own, restored when the wallpaper lets go of it. */
  previousTheme: Schema.NullOr(Schema.String),
});
export type StoredWallpaper = typeof StoredWallpaper.Type;

const DEFAULT_WALLPAPER: StoredWallpaper = {
  source: null,
  visibility: DEFAULT_WALLPAPER_VISIBILITY,
  matchColors: true,
  seeds: null,
  previousTheme: null,
};

function readWallpaper(): StoredWallpaper {
  return readLocalStorageValue(WALLPAPER_STORAGE_KEY, DEFAULT_WALLPAPER, StoredWallpaper);
}

function writeWallpaper(next: StoredWallpaper): void {
  writeLocalStorageValue(WALLPAPER_STORAGE_KEY, next, DEFAULT_WALLPAPER, StoredWallpaper);
}

export function useWallpaper(): StoredWallpaper {
  return useLocalStorage(WALLPAPER_STORAGE_KEY, DEFAULT_WALLPAPER, StoredWallpaper)[0];
}

export function wallpaperThemeDefinition(seeds: WallpaperSeeds): ThemeDefinition {
  const other = seeds.appearance === "dark" ? "light" : "dark";
  const colorsFor = (appearance: "light" | "dark") =>
    createVividThemeColors(appearance, seeds[appearance].canvas, seeds[appearance].accent);
  return {
    id: WALLPAPER_THEME_ID,
    label: m(msg("Wallpaper")),
    appearance: seeds.appearance,
    colors: colorsFor(seeds.appearance),
    variants: { [other]: colorsFor(other) },
  };
}

/** Installs or refreshes the wallpaper's theme and selects it; returns the theme to restore later. */
function adoptWallpaperTheme(seeds: WallpaperSeeds, previousTheme: string | null): string | null {
  const theme = wallpaperThemeDefinition(seeds);
  if (getCustomThemes().some((existing) => existing.id === WALLPAPER_THEME_ID)) {
    updateCustomTheme(theme);
  } else {
    installCustomTheme(theme);
  }
  const current = readThemePreference();
  if (current === WALLPAPER_THEME_ID) {
    refreshTheme();
    return previousTheme;
  }
  setTheme(WALLPAPER_THEME_ID);
  return current;
}

function releaseWallpaperTheme(previousTheme: string | null): void {
  if (previousTheme !== null && readThemePreference() === WALLPAPER_THEME_ID)
    setTheme(previousTheme);
}

function select(source: WallpaperSource, seeds: WallpaperSeeds): void {
  const current = readWallpaper();
  const previousTheme = current.matchColors
    ? adoptWallpaperTheme(seeds, current.previousTheme)
    : current.previousTheme;
  writeWallpaper({ ...current, source, seeds, previousTheme });
}

export function selectBuiltInWallpaper(id: string): void {
  const wallpaper = builtInWallpaper(id);
  if (!wallpaper) return;
  select({ kind: "builtin", id }, wallpaperSeeds(wallpaper.swatches));
}

export class WallpaperImageError extends Schema.TaggedError<WallpaperImageError>()(
  "WallpaperImageError",
  { reason: Schema.Literals(["not-an-image", "too-large", "unreadable"]) },
) {
  override get message(): string {
    if (this.reason === "not-an-image") return m(msg("Choose an image file."));
    if (this.reason === "too-large") return m(msg("Choose an image of 16 MB or less."));
    return m(msg("This image could not be read."));
  }
}

async function encodeCustomWallpaper(
  file: Blob,
): Promise<{ readonly image: Blob; readonly seeds: WallpaperSeeds }> {
  if (!file.type.startsWith("image/")) {
    throw new WallpaperImageError({ reason: "not-an-image" });
  }
  if (file.size > MAX_CUSTOM_WALLPAPER_BYTES) {
    throw new WallpaperImageError({ reason: "too-large" });
  }
  // createImageBitmap decodes off the main thread, so a large photo does not stall rendering.
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new WallpaperImageError({ reason: "unreadable" });
  });
  try {
    const scale = Math.min(
      1,
      MAX_CUSTOM_WALLPAPER_EDGE / bitmap.width,
      MAX_CUSTOM_WALLPAPER_EDGE / bitmap.height,
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.9),
    );

    const sample = document.createElement("canvas");
    sample.width = PALETTE_SAMPLE_EDGE;
    sample.height = PALETTE_SAMPLE_EDGE;
    const context = sample.getContext("2d", { willReadFrequently: true });
    context?.drawImage(bitmap, 0, 0, PALETTE_SAMPLE_EDGE, PALETTE_SAMPLE_EDGE);
    const pixels = context?.getImageData(0, 0, PALETTE_SAMPLE_EDGE, PALETTE_SAMPLE_EDGE).data;
    if (!image || !pixels) throw new WallpaperImageError({ reason: "unreadable" });
    return { image, seeds: wallpaperSeeds(swatchesFromPixels(pixels)) };
  } finally {
    bitmap.close();
  }
}

export async function selectCustomWallpaper(file: File): Promise<void> {
  const { image, seeds } = await encodeCustomWallpaper(file);
  await customImageStore.put(image);
  select({ kind: "custom", name: file.name, revision: Date.now() }, seeds);
}

export function clearWallpaper(): void {
  const current = readWallpaper();
  if (current.matchColors) releaseWallpaperTheme(current.previousTheme);
  writeWallpaper({ ...current, source: null, seeds: null, previousTheme: null });
  void customImageStore.remove().catch(() => undefined);
}

export function setWallpaperMatchColors(matchColors: boolean): void {
  const current = readWallpaper();
  let previousTheme = current.previousTheme;
  if (current.seeds !== null) {
    if (matchColors) previousTheme = adoptWallpaperTheme(current.seeds, previousTheme);
    else {
      releaseWallpaperTheme(previousTheme);
      previousTheme = null;
    }
  }
  writeWallpaper({ ...current, matchColors, previousTheme });
}

export function setWallpaperVisibility(visibility: number): void {
  if (
    !Number.isFinite(visibility) ||
    visibility < MIN_WALLPAPER_VISIBILITY ||
    visibility > MAX_WALLPAPER_VISIBILITY
  ) {
    return;
  }
  writeWallpaper({ ...readWallpaper(), visibility });
}

const customImageStore = (() => {
  const STORE = "images";
  const KEY = "custom";
  let database: Promise<IDBDatabase> | undefined;
  const open = () =>
    (database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("t3code:wallpaper", 1);
      request.addEventListener("upgradeneeded", () => request.result.createObjectStore(STORE));
      request.addEventListener("success", () => resolve(request.result));
      request.addEventListener("error", () => reject(request.error));
    }));
  const run = async <A>(
    mode: IDBTransactionMode,
    use: (store: IDBObjectStore) => IDBRequest<A>,
  ): Promise<A> => {
    const transaction = (await open()).transaction(STORE, mode);
    const request = use(transaction.objectStore(STORE));
    return new Promise<A>((resolve, reject) => {
      transaction.addEventListener("complete", () => resolve(request.result));
      transaction.addEventListener("abort", () => reject(transaction.error));
      transaction.addEventListener("error", () => reject(transaction.error));
    });
  };
  return {
    get: () => run<unknown>("readonly", (store) => store.get(KEY)),
    put: (image: Blob) => run("readwrite", (store) => store.put(image, KEY)),
    remove: () => run("readwrite", (store) => store.delete(KEY)),
  };
})();

const WALLPAPER_IMAGE_VARIABLE = "--wallpaper-image";
const WALLPAPER_VISIBILITY_VARIABLE = "--wallpaper-visibility";
let shownSourceKey: string | null = null;
let objectUrl: string | null = null;
let loading: AbortController | null = null;

function showImage(source: string | null, url: string | null, revocable = false): void {
  const root = document.documentElement;
  if (url === null) {
    root.style.removeProperty(WALLPAPER_IMAGE_VARIABLE);
    delete root.dataset.wallpaper;
  } else {
    root.style.setProperty(WALLPAPER_IMAGE_VARIABLE, `url("${url}")`);
    root.dataset.wallpaper = source ?? "";
  }
  if (objectUrl !== null) URL.revokeObjectURL(objectUrl);
  objectUrl = revocable ? url : null;
}

function applyWallpaper(state: StoredWallpaper): void {
  const root = document.documentElement;
  root.style.setProperty(WALLPAPER_VISIBILITY_VARIABLE, `${state.visibility}%`);
  const source = state.source;
  const key = source === null ? null : JSON.stringify(source);
  if (key === shownSourceKey) return;
  shownSourceKey = key;
  loading?.abort();
  loading = null;
  if (source === null) {
    showImage(null, null);
    return;
  }
  if (source.kind === "builtin") {
    const wallpaper = builtInWallpaper(source.id);
    showImage(source.id, wallpaper ? wallpaperDataUrl(wallpaper) : null);
    return;
  }
  const controller = new AbortController();
  loading = controller;
  // The image loads after the first paint; the panes stay opaque until it is ready.
  void customImageStore.get().then(
    (image) => {
      if (controller.signal.aborted) return;
      loading = null;
      showImage("custom", image instanceof Blob ? URL.createObjectURL(image) : null, true);
    },
    () => {
      if (!controller.signal.aborted) shownSourceKey = null;
    },
  );
}

/** Paints the stored wallpaper and follows changes from Settings and other windows. */
export function startWallpaper(): () => void {
  if (typeof document === "undefined") return () => undefined;
  const reapply = () => applyWallpaper(readWallpaper());
  const unsubscribe = subscribeLocalStorageKey(WALLPAPER_STORAGE_KEY, reapply);
  reapply();
  return () => {
    unsubscribe();
    loading?.abort();
    loading = null;
    shownSourceKey = null;
    showImage(null, null);
  };
}
