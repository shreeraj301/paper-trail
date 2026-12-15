import { poems, type Poem } from "../../data/poems.ts";
import { clamp, mulberry32, type Position, type Camera, type Size } from "./geometry.ts";
export type Places = Record<string, Position>;
type Layout = ReturnType<typeof compose>;
export function normalizeQuery(input: string) {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’ʼ']/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function rankPoems(items: Poem[], query: string) {
  const normalized = normalizeQuery(query);
  if (!normalized) return [];
  const rank = (e: Poem) => {
    const t = normalizeQuery(e.title);
    return t === normalized
      ? 0
      : t.startsWith(normalized)
        ? 1
        : t.includes(normalized)
          ? 2
          : normalizeQuery(e.excerpt || "").includes(normalized)
            ? 3
            : normalizeQuery(e.body).includes(normalized)
              ? 4
              : [e.mood, ...e.tags].some((e) => normalizeQuery(e).includes(normalized))
                ? 5
                : 6;
  };
  return items
    .map((e) => ({
      p: e,
      rank: rank(e),
    }))
    .filter((e) => e.rank < 6)
    .sort((e, t) => e.rank - t.rank)
    .map((e) => e.p);
}
export function matchingLine(poem: Poem, query: string) {
  return (
    poem.body.split("\n").find((e) => normalizeQuery(e).includes(normalizeQuery(query))) ||
    poem.excerpt
  );
}
const paperHeights = {
  sticky: 223,
  letter: 272,
  folded: 257,
  plain: 250,
  torn: 270,
  postcard: 228,
};
export function paperHeight(poem: Poem) {
  return paperHeights[poem.paperType];
}
export function compose(items: Poem[], size: Size, seed: number, moved: Places = {}) {
  const random = mulberry32(seed),
    ordered = items.slice();
  if (seed)
    for (let e = ordered.length - 1; e > 0; e--) {
      const t = Math.floor(random() * (e + 1));
      [ordered[e], ordered[t]] = [ordered[t], ordered[e]];
    }
  const mobile = size.w < 610,
    columns = Math.min(
      Math.max(1, ordered.length),
      mobile ? 1 : size.w < 910 ? 2 : size.w < 1190 ? 3 : size.w < 1660 ? 4 : 5,
    ),
    gap = mobile ? 32 : clamp(Math.round(size.w * 0.037), 34, 68),
    width = mobile
      ? clamp(size.w - 76, 240, 305)
      : clamp(Math.floor((size.w - gap * (columns + 1)) / columns), 240, 299),
    places: Places = {},
    heights = Array(columns)
      .fill(0)
      .map((e, t) => (mobile ? 0 : [5, 25, 0, 17, 6][t]));
  for (const [e, t] of ordered.entries()) {
    const a = e % columns,
      f = seed ? (random() - 0.5) * 14 : [-3, 3, 0, 4, 4, -5, 4, 1][e % 8],
      p = seed ? (random() - 0.5) * 4 : [-1.85, 1.85, -1.1, 1.55, 1.2, -1.7, 0.85, -1.6][e % 8];
    places[t.id] = moved[t.id] || {
      x: a * (width + gap) + f,
      y: heights[a],
      rotation: p,
    };
    heights[a] += paperHeight(t) + (mobile ? 36 : 43) + ((e * 7) % 13);
  }
  return {
    places,
    width,
    bounds: extent(items, places, width),
  };
}
export function extent(items: Poem[], places: Places, width: number) {
  const positions = items.map((e) => places[e.id]);
  return items.length
    ? {
        left: Math.min(...positions.map((e) => e.x)),
        top: Math.min(...positions.map((e) => e.y)),
        right: Math.max(...positions.map((e) => e.x + width)),
        bottom: Math.max(...items.map((e) => places[e.id].y + paperHeight(e))),
      }
    : {
        left: 0,
        top: 0,
        right: width,
        bottom: 260,
      };
}
export function home(layout: Layout, size: Size, fit = false) {
  const { left, top, right, bottom } = layout.bounds,
    zoom = fit
      ? Math.min(1, (size.w - 48) / (right - left), Math.max(100, size.h - 125) / (bottom - top))
      : 1;
  return {
    zoom,
    x: Math.round((size.w - (right + left) * zoom) / 2),
    y: Math.round(
      Math.max(size.w < 610 ? 30 : 43, (size.h - 72 - (bottom - top) * zoom) / 2) - top * zoom,
    ),
  };
}
export function bounded(camera: Camera, layout: Layout, size: Size) {
  const { left, top, right, bottom } = layout.bounds,
    zoom = camera.zoom,
    limit = (e: number, t: number, n: number) => (t > n ? (t + n) / 2 : clamp(e, t, n)),
    margin = Math.min(size.w * 0.32, 165);
  return {
    x: limit(camera.x, size.w - margin - right * zoom, margin - left * zoom),
    y: limit(camera.y, size.h - 184 - bottom * zoom, 115 - top * zoom),
    zoom,
  };
}
export function nearest(camera: Camera, layout: Layout, size: Size) {
  let best = "",
    distance = Infinity;
  for (const a of poems) {
    const o = layout.places[a.id];
    if (!o) continue;
    const s = Math.hypot(
      (o.x + layout.width / 2) * camera.zoom + camera.x - size.w / 2,
      (o.y + paperHeight(a) / 2) * camera.zoom + camera.y - (size.h - 70) / 2,
    );
    if (s < distance) {
      distance = s;
      best = a.id;
    }
  }
  return best;
}
export function centered(poem: Poem, layout: Layout, size: Size, zoom: number) {
  const place = layout.places[poem.id];
  return bounded(
    {
      x: size.w / 2 - (place.x + layout.width / 2) * zoom,
      y: (size.h - 70) / 2 - (place.y + paperHeight(poem) / 2) * zoom,
      zoom,
    },
    layout,
    size,
  );
}
