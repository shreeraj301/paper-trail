import { poems } from "../../data/poems.ts";
export function paperPose(card: HTMLElement | null) {
  const leaf = card?.querySelector<HTMLElement>(".leaf"),
    viewport = card?.closest(".viewport");
  if (!card || !leaf || !viewport) return;
  const rect = leaf.getBoundingClientRect(),
    bounds = viewport.getBoundingClientRect();
  if (
    rect.bottom <= bounds.top ||
    rect.top >= bounds.bottom ||
    rect.right <= bounds.left ||
    rect.left >= bounds.right
  )
    return;
  const cardMatrix = new DOMMatrixReadOnly(getComputedStyle(card).transform),
    leafMatrix = new DOMMatrixReadOnly(getComputedStyle(leaf).transform),
    angle = Math.atan2(cardMatrix.b, cardMatrix.a) + Math.atan2(leafMatrix.b, leafMatrix.a),
    scale =
      Math.hypot(cardMatrix.a, cardMatrix.b) *
      new DOMMatrixReadOnly(getComputedStyle(card.parentElement!).transform).a;
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    width: leaf.offsetWidth * scale,
    height: leaf.offsetHeight * scale,
    angle,
  };
}
export function fibres() {
  if (document.documentElement.style.getPropertyValue("--pt-fibres")) return;
  const cv = document.createElement("canvas");
  cv.width = 494;
  cv.height = 464;
  const g = cv.getContext("2d");
  if (!g) return;
  let seed = 896;
  const r = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let n = 0; n < 7200; n++) {
    const x = r() * 494,
      y = r() * 464,
      a = r() * Math.PI,
      b = 1.5 + Math.pow(r(), 3) * 15;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + b * 0.5 * Math.cos(a + 0.3),
      y + b * 0.5 * Math.sin(a + 0.3),
      x + Math.cos(a) * b,
      y + Math.sin(a) * b,
    );
    g.lineWidth = 0.35 + r() * 0.95;
    g.strokeStyle = r() < 0.58 ? "rgba(113,73,32,.19)" : "rgba(255,255,245,.35)";
    g.stroke();
  }
  document.documentElement.style.setProperty("--pt-fibres", "url(" + cv.toDataURL() + ")");
}
const ptNight = {
  cream: "#393127",
  sun: "#43351c",
  blue: "#27363e",
  sage: "#2b392f",
  blush: "#422e2b",
  white: "#363533",
  kraft: "#412e20",
  lilac: "#373043",
};
// Each sheet keeps its fastener, grain offset and torn edge through sorting and reading.
export const materials = new Map(
  poems.map((p, i) => {
    let seed = 0;
    for (const c of p.id) seed = (Math.imul(31, seed) + c.charCodeAt(0)) | 0;
    const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
    const mount = [
      "pin red",
      "tape",
      "pin blue",
      "clip",
      "pin brass",
      "pin red",
      "tape tilt",
      "pin brass",
      "clip",
      "pin red",
    ][i % 10];
    const vars: Record<string, string> = {
      "--pt-grain": (Math.abs(seed) % 155) + "px",
      "--pt-night": ptNight[p.paperColor],
      "--pt-day": "var(--" + p.paperColor + ")",
    };
    if (p.paperType === "torn") {
      const edge = ["0 0", "100% 0"];
      const notch = 20 + rand() * 55;
      for (let x = 100; x >= 0; x -= 0.5) {
        const y =
          6.8 +
          2.5 * Math.sin(x * 0.49) +
          1.4 * Math.sin(x * 1.5) +
          rand() * 4 +
          Math.max(0, 5 - Math.abs(notch - x) * 2);
        edge.push(x + "% calc(100% - " + y.toFixed(1) + "px)");
      }
      vars["--pt-rip"] = "polygon(" + edge.join(",") + ")";
    }
    return [
      p.id,
      {
        i,
        mount,
        vars,
        folio: String(i + 1).padStart(2, "0"),
      },
    ];
  }),
);
