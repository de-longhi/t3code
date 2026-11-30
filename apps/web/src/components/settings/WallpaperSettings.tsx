import type { CSSProperties } from "react";
import { useRef, useState } from "react";
import { useGT, useMessages } from "gt-react";
import * as Schema from "effect/Schema";
import { BanIcon, ImagePlusIcon } from "lucide-react";

import { cn } from "../../lib/utils";
import {
  clearWallpaper,
  DEFAULT_WALLPAPER_VISIBILITY,
  MAX_WALLPAPER_VISIBILITY,
  MIN_WALLPAPER_VISIBILITY,
  selectBuiltInWallpaper,
  selectCustomWallpaper,
  setWallpaperMatchColors,
  setWallpaperVisibility,
  useWallpaper,
  WallpaperImageError,
} from "../../wallpaper";
import { BUILT_IN_WALLPAPERS, wallpaperDataUrl } from "../../wallpapers";
import { Switch } from "../ui/switch";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { SettingResetButton, SettingsRow, SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

const isWallpaperImageError = Schema.is(WallpaperImageError);

const TILE_CLASSNAME =
  "flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-muted/40 bg-cover bg-center text-muted-foreground transition-shadow hover:border-ring/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function WallpaperTile({
  label,
  selected,
  onSelect,
  style,
  children,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  style?: CSSProperties;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <button
        aria-label={label}
        aria-pressed={selected}
        className={cn(TILE_CLASSNAME, selected && "ring-2 ring-inset ring-ring")}
        onClick={onSelect}
        style={style}
        type="button"
      >
        {children}
      </button>
      <span className="truncate text-center text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

export function WallpaperSection() {
  const gt = useGT();
  const m = useMessages();
  const searchableSetting = useSearchableSetting();
  const wallpaper = useWallpaper();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isReading, setIsReading] = useState(false);
  const source = wallpaper.source;

  const notifyFailure = (cause: unknown) => {
    toastManager.add(
      stackedThreadToast({
        type: "error",
        title: gt("Couldn’t set wallpaper"),
        description: isWallpaperImageError(cause) ? cause.message : gt("Try again."),
      }),
    );
  };
  const run = (action: () => void) => {
    try {
      action();
    } catch (cause) {
      notifyFailure(cause);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setIsReading(true);
    await selectCustomWallpaper(file).catch(notifyFailure);
    setIsReading(false);
  };

  const visibilityRatio =
    (wallpaper.visibility - MIN_WALLPAPER_VISIBILITY) /
    (MAX_WALLPAPER_VISIBILITY - MIN_WALLPAPER_VISIBILITY);
  const visibilitySliderStyle = {
    "--settings-slider-progress": `${visibilityRatio * 100}%`,
    "--settings-slider-fill-offset": `${0.5 - visibilityRatio}rem`,
  } as CSSProperties;

  return (
    <SettingsSection id="appearance-wallpaper" title={gt("Wallpaper")}>
      <SettingsRow
        {...searchableSetting("wallpaper")}
        devicePreference
        description={gt("Show an image behind the sidebar and chat on this device.")}
      >
        <div
          aria-label={gt("Wallpaper")}
          className="grid grid-cols-2 gap-3 pt-3 sm:grid-cols-4"
          role="group"
        >
          <WallpaperTile
            label={gt("None", { $context: "no wallpaper" })}
            onSelect={() => run(clearWallpaper)}
            selected={source === null}
          >
            <BanIcon className="size-5" />
          </WallpaperTile>
          {BUILT_IN_WALLPAPERS.map((entry) => (
            <WallpaperTile
              key={entry.id}
              label={m(entry.label)}
              onSelect={() => run(() => selectBuiltInWallpaper(entry.id))}
              selected={source?.kind === "builtin" && source.id === entry.id}
              style={{ backgroundImage: `url("${wallpaperDataUrl(entry)}")` }}
            />
          ))}
          <WallpaperTile
            label={
              source?.kind === "custom"
                ? source.name
                : isReading
                  ? gt("Reading…")
                  : gt("Your image")
            }
            onSelect={() => fileInputRef.current?.click()}
            selected={source?.kind === "custom"}
          >
            <ImagePlusIcon className="size-5" />
          </WallpaperTile>
          <input
            ref={fileInputRef}
            accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
            className="sr-only"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              void handleFile(file);
            }}
            tabIndex={-1}
            type="file"
          />
        </div>
      </SettingsRow>

      <SettingsRow
        {...searchableSetting("wallpaper-colors")}
        devicePreference
        description={gt(
          "Build the app's colors from the wallpaper. Turning this off brings back your previous theme.",
        )}
        control={
          <Switch
            aria-label={gt("Match colors to wallpaper")}
            checked={wallpaper.matchColors}
            onCheckedChange={(checked) => run(() => setWallpaperMatchColors(Boolean(checked)))}
          />
        }
      />

      {source === null ? null : (
        <SettingsRow
          {...searchableSetting("wallpaper-visibility")}
          devicePreference
          description={gt("Lower values keep more of the theme's color over the image.")}
          resetAction={
            wallpaper.visibility !== DEFAULT_WALLPAPER_VISIBILITY ? (
              <SettingResetButton
                ariaLabel={gt("Reset wallpaper visibility to default")}
                onClick={() => setWallpaperVisibility(DEFAULT_WALLPAPER_VISIBILITY)}
              />
            ) : null
          }
          control={
            <div className="flex w-full items-center gap-3 sm:w-52">
              <output
                className="min-w-12 rounded-md bg-muted px-2 py-1 text-center font-mono text-xs font-medium tabular-nums text-foreground"
                htmlFor="wallpaper-visibility-slider"
              >
                {wallpaper.visibility}%
              </output>
              <input
                aria-label={gt("Wallpaper visibility")}
                className="settings-slider min-w-0 flex-1"
                id="wallpaper-visibility-slider"
                max={MAX_WALLPAPER_VISIBILITY}
                min={MIN_WALLPAPER_VISIBILITY}
                onChange={(event) => setWallpaperVisibility(Number(event.currentTarget.value))}
                step={5}
                style={visibilitySliderStyle}
                type="range"
                value={wallpaper.visibility}
              />
            </div>
          }
        />
      )}
    </SettingsSection>
  );
}
