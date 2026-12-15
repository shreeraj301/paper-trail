import * as React from "react";
import { Check, Link2, Minus, Moon, Plus, Sun, X } from "lucide-react";
import { useFocusTrap } from "@/lib/wall/use-focus-trap";
import type { Poem } from "@/data/poems";
import { prefersReducedMotion } from "@/lib/wall/geometry";
import { materials, paperPose } from "@/lib/wall/materials";
// Opening and return durations in milliseconds, followed by the sheet's flexibility.
const ptStocks = {
  letter: [365, 280, 1],
  folded: [340, 265, 0.77],
  torn: [335, 250, 1.2],
  sticky: [325, 245, 1.35],
  postcard: [295, 230, 0.2],
  plain: [315, 240, 0.52],
};
function ptPreferences() {
  try {
    return JSON.parse(localStorage.getItem("pt.read") || "{}") || {};
  } catch {
    return {};
  }
}
function ptControl(id: "still" | "motion", key?: string) {
  const defs = {
    motion: ["M2.5 7h7m-7 5h4m-4 5h7", "M17 6a6 6 0 1 1-5.2 9", "m14 9 3-3-3-3"],
    still: ["M7 5v14M17 5v14"],
  };
  return (
    <svg
      key={key}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={true}
    >
      {defs[id].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
export function PoemReader({
  poem,
  start,
  visible,
  onClose,
  onFinish,
}: {
  poem: Poem;
  start: ReturnType<typeof paperPose> | null;
  visible: boolean;
  onClose: () => void;
  onFinish: () => void;
}) {
  const h = React.createElement,
    { useState, useRef, useLayoutEffect } = React;
  const root = useRef<HTMLDivElement>(null),
    page = useRef<HTMLElement>(null),
    scroller = useRef<HTMLDivElement>(null),
    session = useRef<{ anims: Animation[]; visible: boolean; destroy: () => void } | null>(null),
    finish = useRef(onFinish),
    closing = useRef(false),
    anchor = useRef<{ first: Element; y: number } | null>(null);
  // A direct link hydrates with the same type and colour as the server.
  function readPrefs() {
    const x = ptPreferences();
    return {
      dark: x.dark === true,
      size: [16, 18, 20, 22, 24, 26, 28].includes(x.size) ? x.size : 20,
      quiet: x.quiet === true,
    };
  }
  const [prefs, setPrefs] = useState(() =>
    start === undefined ? { dark: false, size: 20, quiet: false } : readPrefs(),
  );
  useLayoutEffect(() => {
    if (start === undefined) setPrefs(readPrefs());
  }, [start]);
  const { dark, size, quiet } = prefs;
  const [copy, setCopy] = useState(""),
    [systemQuiet, setSystem] = useState(() =>
      start === undefined ? false : prefersReducedMotion(),
    );
  const meta = materials.get(poem.id)!,
    stock = poem.paperType,
    clip = meta.mount === "clip",
    adhesive = meta.mount.startsWith("tape");
  const lines = poem.body.split("\n"),
    link = "https://papertrail.shreerajnarwade.com/poem/" + poem.slug;
  const reduced = quiet || systemQuiet;
  const stash = useRef(0);
  function change(delta: Partial<typeof prefs>) {
    const sc = scroller.current!;
    if (delta.size && sc.scrollTop > 0) {
      const top = sc.getBoundingClientRect().top;
      const first = [...sc.querySelectorAll(".verse")].find(
        (el) => el.getBoundingClientRect().bottom > top,
      );
      if (first)
        anchor.current = {
          first,
          y: first.getBoundingClientRect().top,
        };
    }
    const next = {
      ...prefs,
      ...delta,
    };
    setPrefs(next);
    try {
      localStorage.setItem("pt.read", JSON.stringify(next));
    } catch {
      /* Reading still works with storage disabled. */
    }
  }
  function close() {
    if (visible && !closing.current) {
      closing.current = true;
      onClose();
    }
  }
  async function share() {
    clearTimeout(stash.current);
    try {
      await navigator.clipboard.writeText(link);
      setCopy("ok");
      stash.current = window.setTimeout(() => setCopy(""), 2300);
    } catch {
      setCopy("manual");
    }
  }
  useLayoutEffect(() => {
    finish.current = onFinish;
    if (anchor.current) {
      const { first, y } = anchor.current;
      scroller.current!.scrollTop += first.getBoundingClientRect().top - y;
      anchor.current = null;
    }
  });
  useLayoutEffect(() => {
    if (visible) closing.current = false;
  }, [visible]);
  useLayoutEffect(() => {
    const original = document.getElementById("paper-" + poem.id);
    original?.classList.add("pt-away");
    return () => original?.classList.remove("pt-away");
  }, [poem.id]);
  useLayoutEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)"),
      listen = () => setSystem(q.matches);
    listen();
    q.addEventListener("change", listen);
    return () => {
      clearTimeout(stash.current);
      q.removeEventListener("change", listen);
      session.current?.destroy();
    };
  }, []);
  useFocusTrap(visible, root);
  useLayoutEffect(() => {
    if (copy === "manual") {
      const input = root.current!.querySelector("input");
      input?.focus();
      input?.select();
    }
  }, [copy]);
  useLayoutEffect(() => {
    let disposed = false,
      deadline = 0;
    const node = root.current!,
      host = node.parentElement!,
      paper = page.current!,
      sc = scroller.current!,
      bar = node.querySelector(".pt-tools");
    const card = document.getElementById("paper-" + poem.id);
    const last = session.current;
    const [opening, returning, flex] = ptStocks[stock];
    const done = () => {
      if (disposed) return;
      session.current?.destroy();
      session.current = null;
      if (!visible) finish.current();
    };
    const watch = (anims: Animation[]) => {
      const primary = anims[0];
      const complete = () => {
        if (!disposed && session.current?.anims === anims) {
          clearTimeout(deadline);
          done();
        }
      };
      primary.finished.then(complete).catch(() => {});
      const duration = Number(primary.effect!.getTiming().duration);
      const pos = Number(primary.currentTime ?? 0);
      const remaining = primary.playbackRate < 0 ? pos : duration - pos;
      if (primary.playState !== "paused")
        deadline = window.setTimeout(complete, Math.min(duration, Math.max(0, remaining)) + 24);
    };
    if (
      last &&
      !reduced &&
      last.visible !== visible &&
      last.anims.some((a) => a.playState === "running" || a.pending)
    ) {
      last.visible = visible;
      const now = document.timeline.currentTime;
      const base = last.anims[0],
        current = Number(base.currentTime ?? 0);
      const velocity = base.playbackRate > 0 ? -1 : 1;
      for (const a of last.anims) {
        a.playbackRate = velocity;
        if (now != null) a.startTime = Number(now) - current / velocity;
        else {
          a.currentTime = current;
          a.play();
        }
      }
      watch(last.anims);
    } else {
      last?.destroy();
      session.current = null;
      const origin = start && card ? (visible ? start : paperPose(card)) : null;
      if (reduced || !node.animate || (visible && start === undefined)) {
        if (!visible) finish.current();
      } else {
        const anims: Animation[] = [],
          extras: HTMLElement[] = [];
        const timing: KeyframeAnimationOptions = {
          duration: origin ? (visible ? opening : returning) : 118,
          direction: visible ? "normal" : "reverse",
          fill: "both",
          easing: "linear",
        };
        const now = document.timeline.currentTime;
        function run(el: Element | null, frames: Keyframe[]) {
          if (el) {
            const anim = el.animate(frames, timing);
            if (now != null && anim.playState !== "paused") anim.startTime = now;
            anims.push(anim);
          }
        }
        const fade = (el: Element | null, b: number, e: number) =>
          run(el, [
            {
              opacity: 0,
            },
            {
              opacity: 0,
              offset: b,
            },
            {
              opacity: 1,
              offset: e,
            },
            {
              opacity: 1,
            },
          ]);
        const dispose = () => {
          for (const a of anims) a.cancel();
          for (const e of extras) e.remove();
        };
        session.current = {
          anims,
          visible,
          destroy: dispose,
        };
        try {
          if (!origin || !card) {
            run(host, [
              {
                opacity: 0,
              },
              {
                opacity: 1,
              },
            ]);
          } else {
            const box = sc.getBoundingClientRect(),
              face = paper.getBoundingClientRect();
            const w = card.offsetWidth,
              h = card.offsetHeight,
              sourceScale = origin.width / w;
            const shiftX = face.left + face.width / 2 - box.left - box.width / 2;
            const tx = origin.x - (box.left + box.width / 2),
              ty = origin.y - (box.top + box.height / 2);
            const finalClip = node.querySelector(".pt-clasp");
            const clipPose = finalClip?.getBoundingClientRect();
            const ratio = origin.width / face.width;
            const art = card.querySelector(".leaf");
            const ghost = document.createElement("div");
            ghost.className = "pt-flying " + stock;
            ghost.setAttribute("aria-hidden", "true");
            ghost.inert = true;
            Object.assign(ghost.style, {
              width: w + "px",
              height: h + "px",
              left: origin.x - w / 2 + "px",
              top: origin.y - h / 2 + "px",
            });
            for (const [key, val] of Object.entries(meta.vars)) ghost.style.setProperty(key, val);
            ghost.style.setProperty("--stock", "var(--" + poem.paperColor + ")");
            const ranges =
              stock === "letter"
                ? [
                    [0, 33.45, 33.33, -6],
                    [33.25, 66.8, 50, 0],
                    [66.55, 100, 66.67, 9],
                  ]
                : [[0, 100, 5, stock === "sticky" ? -9 : -4]];
            const parts: [HTMLElement, number][] = [];
            for (const [top, bottom, pivot, bend] of ranges) {
              const panel = document.createElement("div"),
                skin = art!.cloneNode(true) as HTMLElement;
              panel.className = "pt-panel";
              panel.style.transformOrigin = "50% " + pivot + "%";
              if (ranges.length > 1)
                panel.style.clipPath = "inset(" + top + "% 0 " + (100 - bottom) + "% 0)";
              skin.className = "pt-skin";
              skin.querySelector(".fastener")?.remove();
              panel.append(skin);
              ghost.append(panel);
              parts.push([panel, bend]);
            }
            host.append(ghost);
            extras.push(ghost);
            const poses = Array.from(
              {
                length: 25,
              },
              (_, i) => {
                const t = i / 24,
                  v = 1 - t,
                  p = 1 - v * v * v * (1 + 3 * t);
                return [t, p, Math.sin(p * Math.PI)];
              },
            );
            const path = (flying: boolean) => {
              return poses.map(([offset, p, l]) => {
                const x =
                    tx * (flying ? -p : 1 - p) + (flying ? shiftX * p : -shiftX * ratio * (1 - p)),
                  y = ty * (flying ? -p : 1 - p) - l * Math.min(22, box.height * 0.026);
                const angle = origin.angle * (1 - p) + Math.sign(origin.angle || 1) * l * 0.009;
                const z = ratio + (1 - ratio) * p;
                const scale = flying ? (z * face.width) / w : z;
                return {
                  offset,
                  transform:
                    "translate3d(" +
                    x +
                    "px," +
                    y +
                    "px,0) rotate(" +
                    angle +
                    "rad) scale(" +
                    scale +
                    ")",
                };
              });
            };
            run(ghost, path(true));
            run(sc, path(false));
            // Restrict the first reveal to the original silhouette before relaxing the crop.
            const cap = Math.max(0, (box.height - (face.width * h) / w) * 0.5);
            if (cap > 1) {
              const folded = "inset(" + cap + "px 0px)";
              run(sc, [
                {
                  clipPath: folded,
                },
                {
                  clipPath: folded,
                  offset: 0.29,
                },
                {
                  clipPath: "inset(0px 0px)",
                  offset: 0.68,
                },
                {
                  clipPath: "inset(0px 0px)",
                },
              ]);
            }
            for (const skin of ghost.querySelectorAll(".stock")) {
              run(skin, [
                {
                  opacity: 1,
                },
                {
                  opacity: 1,
                  offset: 0.29,
                },
                {
                  opacity: 0,
                  offset: 0.43,
                },
                {
                  opacity: 0,
                },
              ]);
            }
            if (!["torn", "folded"].includes(stock)) {
              ghost.style.boxShadow = "none";
              const shade = document.createElement("div");
              shade.style.cssText =
                "position:absolute;inset:0;box-shadow:1px 2px 4px #27160942,5px 16px 26px #351b0b3d";
              ghost.prepend(shade);
              run(shade, [
                {
                  opacity: 1,
                },
                {
                  opacity: 1,
                  offset: 0.22,
                },
                {
                  opacity: 0,
                  offset: 0.38,
                },
                {
                  opacity: 0,
                },
              ]);
            }
            run(ghost, [
              {
                opacity: 1,
              },
              {
                opacity: 1,
                offset: 0.32,
              },
              {
                opacity: 0,
                offset: 0.51,
              },
              {
                opacity: 0,
              },
            ]);
            const fastener = art?.querySelector(".clip");
            if (clip && clipPose && fastener) {
              const fixture = fastener.cloneNode(true) as HTMLElement;
              fixture.className = "pt-clasp pt-loose";
              fixture.setAttribute("aria-hidden", "true");
              host.append(fixture);
              extras.push(fixture);
              const isTop = clipPose.top > box.top - 12;
              const ax = -0.33 * w * sourceScale,
                ay = (16 - h / 2) * sourceScale;
              const a0 = origin.angle;
              const x0 = origin.x + ax * Math.cos(a0) - ay * Math.sin(a0);
              const y0 = origin.y + ax * Math.sin(a0) + ay * Math.cos(a0);
              const x1 = clipPose.left + clipPose.width / 2,
                y1 = isTop ? clipPose.top + clipPose.height / 2 : box.top + 20;
              const mismatch = Math.max(0, y1 - box.top - 36),
                lift = Math.min(22, box.height * 0.026);
              const k1 = clipPose.width / 39;
              run(
                fixture,
                poses.map(([offset, p, l]) => ({
                  offset,
                  opacity: isTop ? 1 : Math.max(0, 1 - p * 1.8),
                  transform:
                    "translate3d(" +
                    (x0 + (x1 - x0) * p) +
                    "px," +
                    (y0 +
                      (y1 - y0) * p -
                      l * lift +
                      Math.max(0, cap - mismatch - 24) *
                        p *
                        Math.max(0, 1 - (offset - 0.29) / 0.39)) +
                    "px,0) rotate(" +
                    (9 + a0 * (1 - p) * 57.296) +
                    "deg) scale(" +
                    (sourceScale * 0.73 * (1 - p) + k1 * p) +
                    ")",
                })),
              );
              run(finalClip, [
                {
                  opacity: 0,
                },
                {
                  opacity: 0,
                },
              ]);
            }
            for (const [el, bend] of parts) {
              if (!bend) continue;
              run(el, [
                {
                  transform: "perspective(920px) rotateX(0deg)",
                },
                {
                  transform: "perspective(920px) rotateX(" + bend * flex + "deg)",
                  offset: bend > 0 ? 0.36 : 0.28,
                },
                {
                  transform: "perspective(920px) rotateX(0deg)",
                  offset: 0.68,
                },
                {
                  transform: "none",
                },
              ]);
            }
            fade(sc, 0.19, 0.295);
            fade(node.querySelector(".pt-ink"), 0.51, 0.81);
            fade(bar, 0.54, 0.9);
            fade(host.querySelector(".pt-wash"), 0.01, 0.8);
            run(node.querySelector(".pt-swell"), [
              {
                opacity: 0,
              },
              {
                opacity: 0.67,
                offset: 0.34,
              },
              {
                opacity: 0.18,
                offset: 0.82,
              },
              {
                opacity: 0,
              },
            ]);
            const edge = node.querySelector(".pt-fold") || node.querySelector(".pt-lip");
            run(edge, [
              {
                transform: "perspective(650px) rotateX(0deg)",
              },
              {
                transform: "perspective(650px) rotateX(" + 15 * flex + "deg)",
                offset: 0.53,
              },
              {
                transform: "perspective(650px) rotateX(" + -2 * flex + "deg)",
                offset: 0.84,
              },
              {
                transform: "perspective(650px) rotateX(0deg)",
              },
            ]);
            if (dark) fade(node.querySelector(".pt-night"), 0.28, 0.715);
          }
          watch(anims);
        } catch {
          done();
        }
      }
    }
    const settle = () => {
      if (session.current) done();
    };
    window.addEventListener("resize", settle);
    document.addEventListener("visibilitychange", settle);
    return () => {
      disposed = true;
      clearTimeout(deadline);
      window.removeEventListener("resize", settle);
      document.removeEventListener("visibilitychange", settle);
    };
    // Theme and type changes must not restart the flight. Read the current
    // sheet when direction or motion preference changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, poem.id, reduced]);
  const btn = (name: string, fn: () => void, content: React.ReactNode, props = {}) =>
    h(
      "button",
      {
        type: "button",
        title: name,
        "aria-label": name,
        onClick: fn,
        ...props,
      },
      content,
    );
  const div = (name: string, ...kids: React.ReactNode[]) =>
    h(
      "div",
      {
        className: name,
      },
      ...kids,
    );
  const stamp = h(
    "svg",
    {
      viewBox: "0 0 85 44",
      className: "pt-stamp",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.15,
    },
    h("circle", {
      cx: 62,
      cy: 22,
      r: 19,
    }),
    h("circle", {
      cx: 62,
      cy: 22,
      r: 15.6,
    }),
    h("path", {
      d: "M2 14q10 -5 20 0t20 0t20 0M2 21q10 -5 20 0t20 0t20 0M2 28q10 -5 20 0t20 0t20 0",
    }),
  );
  return h(
    "div",
    {
      className: "reader-backdrop pt-view" + (dark ? " dark" : ""),
      "aria-hidden": !visible,
      inert: !visible,
      onClick: (evt) => {
        if (
          evt.target === evt.currentTarget ||
          (evt.target as Element).classList.contains("pt-dialog") ||
          (evt.target as Element).classList.contains("pt-scroll")
        )
          close();
      },
    },
    div("pt-wash"),
    h(
      "div",
      {
        className: "pt-dialog",
        role: "dialog",
        "aria-labelledby": "reader-title",
        "aria-modal": true,
        ref: root,
        onKeyDown: (evt) => {
          if (evt.key === "Escape") {
            evt.stopPropagation();
            if (copy === "manual") {
              setCopy("");
              root.current!.querySelector<HTMLElement>(".pt-copy")?.focus();
            } else close();
          }
        },
      },
      h(
        "div",
        {
          className: "pt-tools",
          "aria-label": "Reading controls",
          role: "group",
        },
        btn(
          "Close poem",
          close,
          [
            h(X, {
              key: 1,
            }),
            h(
              "span",
              {
                key: 2,
              },
              "Close",
            ),
          ],
          {
            className: "pt-close",
          },
        ),
        div(
          "pt-size",
          btn(
            "Smaller text",
            () =>
              change({
                size: size - 2,
              }),
            h(Minus),
            {
              disabled: size <= 16,
            },
          ),
          h(
            "span",
            {
              "aria-live": "polite",
              "aria-label": "Text size " + size,
            },
            "Aa",
          ),
          btn(
            "Larger text",
            () =>
              change({
                size: size + 2,
              }),
            h(Plus),
            {
              disabled: size >= 28,
            },
          ),
        ),
        btn(
          dark ? "Light reading surface" : "Dark reading surface",
          () =>
            change({
              dark: !dark,
            }),
          h(dark ? Sun : Moon),
        ),
        !systemQuiet &&
          btn(
            quiet ? "Enable paper motion" : "Reduce paper motion",
            () =>
              change({
                quiet: !quiet,
              }),
            ptControl(quiet ? "still" : "motion"),
            {
              "aria-pressed": quiet,
              className: "pt-motion",
            },
          ),
        h("i", {
          "aria-hidden": true,
        }),
        btn(
          copy === "ok" ? "Link copied" : "Copy link",
          share,
          [
            h(copy === "ok" ? Check : Link2, {
              key: 1,
            }),
            h(
              "span",
              {
                key: 2,
              },
              copy === "ok" ? "Copied" : "Copy link",
            ),
          ],
          {
            className: "pt-copy",
          },
        ),
      ),
      h(
        "span",
        {
          className: "pt-live",
          role: "status",
        },
        copy === "ok" ? "Poem link copied" : "",
      ),
      copy === "manual" &&
        div(
          "pt-manual",
          h("input", {
            readOnly: true,
            value: link,
            "aria-label": "Poem link",
            onFocus: (e) => e.target.select(),
          }),
          btn(
            "Dismiss link",
            () => {
              setCopy("");
              root.current!.querySelector<HTMLElement>(".pt-copy")?.focus();
            },
            h(X),
          ),
        ),
      h(
        "div",
        {
          className: "pt-scroll reader-scroll",
          tabIndex: 0,
          "aria-label": "Poem text",
          ref: scroller,
        },
        h(
          "article",
          {
            ref: page,
            className: "pt-page pt-" + stock + " pt-" + poem.paperColor,
            style: meta.vars,
          },
          h(
            "div",
            {
              className: "pt-decor",
              "aria-hidden": true,
            },
            div(
              "pt-surface",
              div("pt-night"),
              div("pt-fibres"),
              div("pt-relief"),
              stock === "letter" && div("pt-crease first"),
              stock === "letter" && div("pt-crease second"),
              stock === "postcard" && stamp,
              stock === "folded" ? div("pt-fold") : div("pt-lip"),
              div("pt-swell"),
            ),
            clip ? div("pt-clasp") : div(adhesive ? "pt-trace" : "pt-hole"),
          ),
          div(
            "pt-ink",
            div(
              "pt-meta",
              h(
                "span",
                {
                  className: "mood",
                  "data-mood": poem.mood,
                },
                poem.mood,
              ),
              h(
                "span",
                {
                  className: "pt-folio",
                },
                meta.folio,
              ),
            ),
            h(
              "h1",
              {
                id: "reader-title",
              },
              poem.title,
            ),
            h(
              "p",
              {
                className: "pt-author",
              },
              "Shreeraj Narwade",
            ),
            h(
              "div",
              {
                className: "verses",
                style: {
                  fontSize: size,
                },
              },
              lines.map((line, i) =>
                h(
                  "span",
                  {
                    key: i,
                    className: "verse",
                  },
                  line + (i < lines.length - 1 ? "\n" : ""),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}
