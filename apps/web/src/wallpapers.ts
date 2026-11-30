import { msg } from "gt-react";

import type { WallpaperSwatch } from "./wallpaperPalette";

export type BuiltInWallpaper = Readonly<{
  id: string;
  label: string;
  /** Colors the artwork paints, weighted by roughly how much of it they cover. */
  swatches: ReadonlyArray<WallpaperSwatch>;
  svg: string;
}>;

const WIDTH = 1600;
const HEIGHT = 1000;

function hex(value: string) {
  const parsed = Number.parseInt(value.slice(1), 16);
  return { r: (parsed >> 16) & 255, g: (parsed >> 8) & 255, b: parsed & 255 };
}

function swatches(
  entries: ReadonlyArray<readonly [string, number]>,
): ReadonlyArray<WallpaperSwatch> {
  return entries.map(([color, weight]) => ({ color: hex(color), weight }));
}

function svg(body: string, background: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice"><rect width="${WIDTH}" height="${HEIGHT}" fill="${background}"/>${body}</svg>`;
}

// Deterministic, so every client renders the same artwork.
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function mixHex(from: string, to: string, amount: number): string {
  const a = hex(from);
  const b = hex(to);
  const channel = (x: number, y: number) =>
    Math.round(x + (y - x) * Math.min(1, Math.max(0, amount)))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(a.r, b.r)}${channel(a.g, b.g)}${channel(a.b, b.b)}`;
}

function lowPoly(): string {
  const next = random(7);
  const columns = 12;
  const rows = 8;
  const points: Array<Array<readonly [number, number]>> = [];
  for (let row = 0; row <= rows; row += 1) {
    const line: Array<readonly [number, number]> = [];
    for (let column = 0; column <= columns; column += 1) {
      const edgeX = column === 0 || column === columns;
      const edgeY = row === 0 || row === rows;
      const x = (column / columns) * WIDTH + (edgeX ? 0 : (next() - 0.5) * 90);
      const y = (row / rows) * HEIGHT + (edgeY ? 0 : (next() - 0.5) * 90);
      line.push([Math.round(x), Math.round(y)]);
    }
    points.push(line);
  }
  const stops = ["#121a33", "#262b57", "#4a3474", "#8a4f86"];
  const fill = (cx: number, cy: number) => {
    const t = (cx / WIDTH) * 0.6 + (1 - cy / HEIGHT) * 0.4 + (next() - 0.5) * 0.12;
    const scaled = Math.min(0.999, Math.max(0, t)) * (stops.length - 1);
    const index = Math.floor(scaled);
    return mixHex(stops[index]!, stops[index + 1]!, scaled - index);
  };
  const triangles: string[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = points[row]![column]!;
      const b = points[row]![column + 1]!;
      const c = points[row + 1]![column]!;
      const d = points[row + 1]![column + 1]!;
      for (const [p, q, r] of [
        [a, b, d],
        [a, d, c],
      ] as const) {
        const cx = (p[0] + q[0] + r[0]) / 3;
        const cy = (p[1] + q[1] + r[1]) / 3;
        const color = fill(cx, cy);
        triangles.push(
          `<path d="M${p[0]} ${p[1]}L${q[0]} ${q[1]}L${r[0]} ${r[1]}Z" fill="${color}" stroke="${color}"/>`,
        );
      }
    }
  }
  return svg(triangles.join(""), stops[0]!);
}

function orbits(): string {
  const rings = ["#d9734e", "#e9c9a8", "#8aa896", "#f3efe6", "#2f3e5c", "#f3efe6"];
  const circles = Array.from({ length: 14 }, (_, index) => {
    const radius = 1250 - index * 85;
    return `<circle cx="1180" cy="760" r="${radius}" fill="${rings[index % rings.length]}"/>`;
  });
  return svg(`${circles.join("")}<circle cx="1180" cy="760" r="70" fill="#d9734e"/>`, "#f3efe6");
}

function bands(): string {
  const colors = ["#0f2b2e", "#123a3d", "#16494b", "#1d5c5a", "#123a3d", "#e9b44c"];
  const widths = [260, 220, 180, 140, 240, 24];
  let offset = -600;
  const stripes: string[] = [];
  for (let index = 0; offset < WIDTH + HEIGHT; index += 1) {
    const width = widths[index % widths.length]!;
    const color = colors[index % colors.length]!;
    stripes.push(
      `<path d="M${offset} ${HEIGHT}L${offset + HEIGHT} 0L${offset + HEIGHT + width} 0L${offset + width} ${HEIGHT}Z" fill="${color}"/>`,
    );
    offset += width;
  }
  return svg(stripes.join(""), "#0f2b2e");
}

function bauhaus(): string {
  const palette = ["#c8452c", "#2a4d8f", "#e8b830", "#1c1c1c", "#efe9dc"];
  const next = random(11);
  const size = 200;
  const tiles: string[] = [];
  for (let row = 0; row < HEIGHT / size; row += 1) {
    for (let column = 0; column < WIDTH / size; column += 1) {
      const x = column * size;
      const y = row * size;
      const background = next() < 0.72 ? "#efe9dc" : palette[Math.floor(next() * 4)]!;
      let shapeColor = palette[Math.floor(next() * 4)]!;
      if (shapeColor === background) shapeColor = "#efe9dc";
      tiles.push(`<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${background}"/>`);
      const kind = Math.floor(next() * 4);
      const corner = Math.floor(next() * 4);
      const cx = x + (corner === 1 || corner === 2 ? size : 0);
      const cy = y + (corner >= 2 ? size : 0);
      if (kind === 0) {
        tiles.push(
          `<circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size * 0.36}" fill="${shapeColor}"/>`,
        );
      } else if (kind === 1) {
        const dx = cx === x ? size : -size;
        const dy = cy === y ? size : -size;
        tiles.push(
          `<path d="M${cx} ${cy}L${cx + dx} ${cy}A${size} ${size} 0 0 ${dx * dy > 0 ? 1 : 0} ${cx} ${cy + dy}Z" fill="${shapeColor}"/>`,
        );
      } else if (kind === 2) {
        tiles.push(
          `<path d="M${x} ${y + size}A${size / 2} ${size / 2} 0 0 1 ${x + size} ${y + size}Z" fill="${shapeColor}"/>`,
        );
      }
    }
  }
  return svg(tiles.join(""), "#efe9dc");
}

function tide(): string {
  const colors = ["#12324a", "#1b4b66", "#2a6f8a", "#57a3b3"];
  const waves = colors.map((color, index) => {
    const base = 330 + index * 170;
    const amplitude = 60 - index * 10;
    const half = 360 + index * 70;
    const start = -index * 230;
    let path = `M${start} ${base}Q${start + half / 2} ${base - amplitude} ${start + half} ${base}`;
    for (let x = start + half; x < WIDTH; x += half) path += `T${x + half} ${base}`;
    return `<path d="${path}L${WIDTH + half} ${HEIGHT}L${start} ${HEIGHT}Z" fill="${color}"/>`;
  });
  return svg(waves.join(""), "#0b1d2e");
}

function prism(): string {
  const palette = ["#faf3e8", "#f6dcc2", "#f2c4a0", "#e59a73", "#c96d5a", "#7c4a6b"];
  const weights = [0.42, 0.2, 0.15, 0.11, 0.08, 0.04];
  const next = random(23);
  const pick = () => {
    let roll = next();
    for (let index = 0; index < palette.length; index += 1) {
      roll -= weights[index]!;
      if (roll <= 0) return palette[index]!;
    }
    return palette[0]!;
  };
  const size = 160;
  const height = Math.round(size * 0.866);
  const triangles: string[] = [];
  for (let row = 0; row * height < HEIGHT + height; row += 1) {
    const shift = row % 2 === 0 ? 0 : -size / 2;
    for (let column = -1; column * size < WIDTH + size; column += 1) {
      const x = column * size + shift;
      const y = row * height;
      triangles.push(
        `<path d="M${x} ${y + height}L${x + size / 2} ${y}L${x + size} ${y + height}Z" fill="${pick()}"/>`,
        `<path d="M${x + size / 2} ${y}L${x + size * 1.5} ${y}L${x + size} ${y + height}Z" fill="${pick()}"/>`,
      );
    }
  }
  return svg(triangles.join(""), palette[0]!);
}

export const BUILT_IN_WALLPAPERS: ReadonlyArray<BuiltInWallpaper> = [
  {
    id: "dusk",
    label: msg("Dusk"),
    swatches: swatches([
      ["#121a33", 30],
      ["#262b57", 30],
      ["#4a3474", 25],
      ["#8a4f86", 15],
    ]),
    svg: lowPoly(),
  },
  {
    id: "orbits",
    label: msg("Orbits"),
    swatches: swatches([
      ["#f3efe6", 45],
      ["#d9734e", 18],
      ["#e9c9a8", 15],
      ["#8aa896", 12],
      ["#2f3e5c", 10],
    ]),
    svg: orbits(),
  },
  {
    id: "bands",
    label: msg("Bands"),
    swatches: swatches([
      ["#0f2b2e", 25],
      ["#123a3d", 35],
      ["#16494b", 17],
      ["#1d5c5a", 13],
      ["#e9b44c", 3],
    ]),
    svg: bands(),
  },
  {
    id: "bauhaus",
    label: msg("Bauhaus"),
    swatches: swatches([
      ["#efe9dc", 60],
      ["#c8452c", 12],
      ["#2a4d8f", 11],
      ["#e8b830", 10],
      ["#1c1c1c", 7],
    ]),
    svg: bauhaus(),
  },
  {
    id: "tide",
    label: msg("Tide"),
    swatches: swatches([
      ["#0b1d2e", 30],
      ["#12324a", 18],
      ["#1b4b66", 18],
      ["#2a6f8a", 17],
      ["#57a3b3", 17],
    ]),
    svg: tide(),
  },
  {
    id: "prism",
    label: msg("Prism"),
    swatches: swatches([
      ["#faf3e8", 42],
      ["#f6dcc2", 20],
      ["#f2c4a0", 15],
      ["#e59a73", 11],
      ["#c96d5a", 8],
      ["#7c4a6b", 4],
    ]),
    svg: prism(),
  },
];

export function builtInWallpaper(id: string): BuiltInWallpaper | undefined {
  return BUILT_IN_WALLPAPERS.find((wallpaper) => wallpaper.id === id);
}

export function wallpaperDataUrl(wallpaper: BuiltInWallpaper): string {
  return `data:image/svg+xml,${encodeURIComponent(wallpaper.svg)}`;
}
