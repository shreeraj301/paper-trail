import * as React from "react";
import { Check, LocateFixed, Minus, Move, Plus, Scan, Undo2 } from "lucide-react";
import type { Poem } from "@/data/poems";
import { getPoemById } from "@/data/poems";
import {
  clamp,
  prefersReducedMotion,
  type Position,
  type Size,
  type Camera,
} from "@/lib/wall/geometry";
import {
  compose,
  nearest,
  bounded,
  centered,
  home,
  paperHeight,
  type Places,
} from "@/lib/wall/layout";
import { PaperPoem } from "./PaperPoem";
type Point = { x: number; y: number };
type Gesture = {
  start: Point;
  last: Point;
  time: number;
  velocity: Point;
  id: number;
  paper?: string;
  origin?: Position;
  committed?: Position;
  moved: boolean;
  touch: boolean;
  startCamera: Camera;
};
type CanvasProps = {
  items: Poem[];
  matches: Set<string> | null;
  locked: boolean;
  seed: number;
  reset: number;
  arrange: boolean;
  onArrange: (value: boolean) => void;
  onOpen: (poem: Poem) => void;
  focusId?: string;
};
const cameraTransform = (e: Camera) =>
    "translate3d(" + e.x + "px," + e.y + "px,0) scale(" + e.zoom + ")",
  translate = (e: Point) => "translate3d(" + e.x + "px," + e.y + "px,0)",
  point = (e: React.PointerEvent) => ({
    x: e.clientX,
    y: e.clientY,
  }),
  zero = {
    x: 0,
    y: 0,
  },
  easing = "cubic-bezier(.21,.75,.24,1)";
export function WallCanvas({
  items,
  matches,
  locked,
  seed,
  reset,
  arrange,
  onArrange,
  onOpen,
  focusId,
}: CanvasProps) {
  const viewport = React.useRef<HTMLDivElement>(null),
    world = React.useRef<HTMLDivElement>(null),
    meter = React.useRef<HTMLButtonElement>(null),
    [size, setSize] = React.useState({
      w: 0,
      h: 0,
    }),
    layoutKey = items.map((e) => e.id).join(",") + "|" + seed + "|" + reset,
    [historyByLayout, setHistoryByLayout] = React.useState<Record<string, Places[]>>({}),
    history = React.useMemo(() => historyByLayout[layoutKey] || [{}], [historyByLayout, layoutKey]);
  function updateHistory(e: (history: Places[]) => Places[]) {
    setHistoryByLayout((t) => ({
      ...t,
      [layoutKey]: e(t[layoutKey] || [{}]),
    }));
  }
  const [selected, select] = React.useState(""),
    layout = React.useMemo(
      () => compose(items, size, seed, history.at(-1)),
      [items, size, seed, history],
    ),
    previous = React.useRef<{
      size: Size;
      layout: ReturnType<typeof compose>;
      seed: number;
      reset: number;
      items: Poem[];
    } | null>(null),
    camera = React.useRef({
      x: 0,
      y: 0,
      zoom: 1,
    }),
    frame = React.useRef(0),
    drag = React.useRef<Gesture | null>(null),
    suppressClick = React.useRef(false),
    current = React.useRef({
      layout,
      size,
      locked,
    }),
    actions = React.useRef({
      zoom,
      pan,
      cancel: cancelGesture,
      reveal,
    });
  React.useLayoutEffect(() => {
    actions.current = {
      zoom,
      pan,
      cancel: cancelGesture,
      reveal,
    };
  });
  const fitting = React.useRef(false),
    getCard = (e: string) => document.getElementById("paper-" + e);
  function cancelFrame() {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }
  function applyCamera(e: Camera) {
    camera.current = e;
    if (world.current) world.current.style.transform = cameraTransform(e);
    if (meter.current) {
      const t = Math.round(e.zoom * 100) + "%";
      if (meter.current.textContent !== t) {
        meter.current.textContent = t;
      }
    }
  }
  function animateCamera(e: Camera, t = 300) {
    cancelFrame();
    const n = camera.current;
    if (prefersReducedMotion() || !t) return applyCamera(e);
    const r = performance.now(),
      i = (a: number) => {
        const o = 1 - (1 - clamp((a - r) / t, 0, 1)) ** 4;
        applyCamera({
          x: n.x + (e.x - n.x) * o,
          y: n.y + (e.y - n.y) * o,
          zoom: n.zoom + (e.zoom - n.zoom) * o,
        });
        if (o < 1) {
          frame.current = requestAnimationFrame(i);
        }
      };
    frame.current = requestAnimationFrame(i);
  }
  function pan(e: number, t: number) {
    const { layout: n, size: r } = current.current,
      i = camera.current;
    applyCamera(
      bounded(
        {
          ...i,
          x: i.x + e,
          y: i.y + t,
        },
        n,
        r,
      ),
    );
  }
  function zoom(e: number, t = size.w / 2, n = (size.h - 70) / 2, r = true) {
    const { layout: i, size: a } = current.current,
      o = camera.current,
      s = clamp(o.zoom * e, Math.min(0.55, home(i, a, true).zoom), 1.7);
    fitting.current = false;
    animateCamera(
      bounded(
        {
          x: t - ((t - o.x) * s) / o.zoom,
          y: n - ((n - o.y) * s) / o.zoom,
          zoom: s,
        },
        i,
        a,
      ),
      r ? 180 : 0,
    );
  }
  function goHome(e = false) {
    fitting.current = e;
    animateCamera(home(layout, size, e));
  }
  function reveal(e: Poem, t = false) {
    const n = layout.places[e.id];
    if (!n || !size.w) return;
    const r = camera.current,
      i = r.x + n.x * r.zoom,
      a = r.y + n.y * r.zoom;
    if (
      t ||
      i < 8 ||
      i + layout.width * r.zoom > size.w - 8 ||
      a < 12 ||
      a + paperHeight(e) * r.zoom > size.h - 78
    ) {
      animateCamera(centered(e, layout, size, t ? 1 : r.zoom), t ? 240 : 0);
    }
  }
  function release(e: string) {
    const t = getCard(e);
    if (t) {
      t.style.removeProperty("--lean");
      t.classList.remove("held");
    }
  }
  function cancelGesture() {
    const e = drag.current;
    cancelFrame();
    drag.current = null;
    viewport.current?.classList.remove("moving");
    if (e?.paper && e.committed) {
      const t = getCard(e.paper);
      if (t) {
        t.style.transform = translate(e.committed);
      }
      release(e.paper);
    }
    if (e) {
      suppressClick.current = true;
      const t = e.paper ? getCard(e.paper) : viewport.current;
      if (t?.hasPointerCapture(e.id)) {
        t.releasePointerCapture(e.id);
      }
    }
  }
  React.useLayoutEffect(() => {
    const e = viewport.current!,
      t = () => {
        const t = e.clientWidth,
          n = e.clientHeight;
        setSize((e) =>
          e.w === t && e.h === n
            ? e
            : {
                w: t,
                h: n,
              },
        );
      };
    t();
    const n = new ResizeObserver(t);
    n.observe(e);
    function r(t: WheelEvent) {
      if (!(current.current.locked || drag.current)) {
        t.preventDefault();
        cancelFrame();
        if (t.ctrlKey || t.metaKey) {
          const n = e.getBoundingClientRect();
          actions.current.zoom(
            Math.exp(-t.deltaY * 0.002),
            t.clientX - n.left,
            t.clientY - n.top,
            false,
          );
        } else {
          const n = t.deltaMode === 1 ? 16 : t.deltaMode === 2 ? e.clientHeight : 1;
          actions.current.pan(-t.deltaX * n, -t.deltaY * n);
        }
      }
    }
    const i = (e: TouchEvent) => {
      if (e.cancelable && e.touches.length === 1 && drag.current?.touch) {
        e.preventDefault();
      }
    };
    e.addEventListener("touchmove", i, {
      passive: false,
    });
    e.addEventListener("wheel", r, {
      passive: false,
    });
    const a = () => actions.current.cancel(),
      o = window.matchMedia("(prefers-reduced-motion: reduce)");
    o.addEventListener("change", a);
    window.addEventListener("blur", a);
    document.addEventListener("visibilitychange", a);
    return () => {
      cancelFrame();
      n.disconnect();
      e.removeEventListener("touchmove", i);
      e.removeEventListener("wheel", r);
      o.removeEventListener("change", a);
      window.removeEventListener("blur", a);
      document.removeEventListener("visibilitychange", a);
    };
  }, []);
  React.useLayoutEffect(() => {
    current.current = {
      layout,
      size,
      locked,
    };
    const t = previous.current;
    if (!size.w || !size.h) return;
    const a = !t || items !== t.items || seed !== t.seed || reset !== t.reset,
      o = t && size !== t.size;
    if (locked || o || a) cancelGesture();
    if (a || o || t?.layout !== layout) {
      const s = camera.current;
      let c = s;
      if (a) {
        fitting.current = false;
        c = home(layout, size);
      } else if (o && t) {
        const e = getPoemById(nearest(s, t.layout, t.size));
        c = fitting.current
          ? home(layout, size, true)
          : e && s.y < 0
            ? centered(e, layout, size, s.zoom)
            : home(layout, size);
      }
      if (!t || a || o) {
        applyCamera(c);
      }
      const l = new Map(
        items.map((e) => {
          const n = getCard(e.id);
          return [
            e.id,
            t && !o && !prefersReducedMotion() && n
              ? new DOMMatrixReadOnly(getComputedStyle(n).transform)
              : null,
          ];
        }),
      );
      for (const [r, i] of items.entries()) {
        const e = getCard(i.id);
        if (!e || drag.current?.paper === i.id) continue;
        const o = translate(layout.places[i.id]);
        if (!t && !locked && !prefersReducedMotion() && layout.places[i.id].y < 40) {
          e.querySelector(".stock")?.animate(
            [
              {
                transform: "perspective(900px) rotateX(-1.2deg)",
              },
              {
                transform: "perspective(900px) rotateX(.22deg)",
                offset: 0.73,
              },
              {
                transform: "none",
              },
            ],
            {
              duration: 230,
              delay: r * 7,
              easing: "ease-out",
              fill: "backwards",
            },
          );
        }
        const matrix = l.get(i.id);
        if (t && matrix) {
          const n = t.layout.places[i.id],
            u = n && (n.x !== layout.places[i.id].x || n.y !== layout.places[i.id].y);
          if (a || u) {
            e.getAnimations().forEach((e) => e.cancel());
            const u = n
                ? {
                    x: (s.x + matrix.m41 * s.zoom - c.x) / c.zoom,
                    y: (s.y + matrix.m42 * s.zoom - c.y) / c.zoom,
                    rotation: 0,
                  }
                : null,
              d = u ? translate(u) + " scale(" + s.zoom / c.zoom + ")" : o + " translateY(10px)",
              p =
                u &&
                Math.abs(u.x - layout.places[i.id].x) + Math.abs(u.y - layout.places[i.id].y) > 2,
              m = (e: Point) =>
                e.x * c.zoom + c.x < size.w + 50 &&
                e.y * c.zoom + c.y < size.h + 50 &&
                (e.x + layout.width) * c.zoom + c.x > -50 &&
                (e.y + paperHeight(i)) * c.zoom + c.y > -50;
            if ((p || !u) && (m(layout.places[i.id]) || (u && m(u)))) {
              const t = u
                  ? Math.hypot(u.x - layout.places[i.id].x, u.y - layout.places[i.id].y)
                  : 0,
                n = t > 80 ? clamp(t * 0.055, 6, 32) : 0,
                l =
                  u && n
                    ? [
                        {
                          transform:
                            translate({
                              ...u,
                              x: (u.x + layout.places[i.id].x) / 2,
                              y: (u.y + layout.places[i.id].y) / 2 - n,
                            }) +
                            " scale(" +
                            (s.zoom / c.zoom + 1) / 2 +
                            ") rotate(" +
                            (r % 2 ? -1.2 : 1.2) +
                            "deg)",
                        },
                      ]
                    : [];
              e.animate(
                [
                  {
                    transform: d,
                    opacity: +!!u,
                  },
                  ...l,
                  {
                    transform: o,
                    opacity: 1,
                  },
                ],
                {
                  duration: u ? (a ? 350 : 185) : 190,
                  delay: a ? Math.min(r * 11, 66) : 0,
                  easing,
                  fill: "backwards",
                },
              );
            }
          }
        }
        e.style.transform = o;
      }
      previous.current = {
        size,
        layout,
        seed,
        reset,
        items,
      };
    }
  });
  React.useLayoutEffect(() => {
    if (focusId) {
      const e = getPoemById(focusId);
      if (e) {
        actions.current.reveal(e, true);
      }
    }
  }, [focusId]);
  React.useLayoutEffect(() => {
    if (!arrange) {
      select("");
    }
  }, [arrange]);
  React.useLayoutEffect(() => {
    select("");
  }, [layoutKey]);
  React.useLayoutEffect(() => {
    setHistoryByLayout({});
  }, [seed, reset]);
  function flutter(e: string, t: number) {
    const n = getCard(e);
    if (!n || prefersReducedMotion()) return;
    const r = n.querySelector(".stock"),
      i = Number(n.style.getPropertyValue("--flex")) || 1,
      a = clamp(t * 1.7, -2.2, 2.2) * i;
    r?.animate(
      [
        {
          transform: "none",
        },
        {
          transform: "perspective(850px) rotateX(" + -2 * i + "deg) skewX(" + a * 0.2 + "deg)",
          offset: 0.34,
        },
        {
          transform: "perspective(850px) rotateX(.35deg)",
          offset: 0.78,
        },
        {
          transform: "none",
        },
      ],
      {
        duration: 265,
        easing: "ease-out",
      },
    );
  }
  function coast(e: Point) {
    if (prefersReducedMotion() || Math.hypot(e.x, e.y) < 0.14) return;
    const t = performance.now();
    let n = t;
    function r(i: number) {
      const a = clamp(i - n, 0, 32);
      n = i;
      const o = a * Math.exp(-(i - t) / 100);
      pan(e.x * o, e.y * o);
      if (i - t < 310) {
        frame.current = requestAnimationFrame(r);
      } else {
        frame.current = 0;
        flutter(nearest(camera.current, layout, size), e.x);
      }
    }
    frame.current = requestAnimationFrame(r);
  }
  function pointerDown(e: React.PointerEvent) {
    if (locked || e.button !== 0 || !e.isPrimary) {
      if (!e.isPrimary) {
        cancelGesture();
      }
      return;
    }
    cancelFrame();
    suppressClick.current = false;
    const t = (e.target as Element).closest<HTMLElement>("[data-paper]")?.dataset.paper,
      r = t && (arrange || e.pointerType === "mouse") ? t : undefined;
    drag.current = {
      start: point(e),
      last: point(e),
      time: e.timeStamp,
      velocity: zero,
      id: e.pointerId,
      paper: r,
      origin: r ? layout.places[r] : undefined,
      committed: r ? layout.places[r] : undefined,
      moved: false,
      touch: e.pointerType !== "mouse",
      startCamera: camera.current,
    };
    if (!t && arrange && selected) {
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      if (t) {
        getCard(t)?.setPointerCapture(e.pointerId);
      } else {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
  }
  function dragPosition(e: Gesture) {
    const t = camera.current;
    return {
      ...e.origin!,
      x: e.origin!.x + (e.last.x - e.start.x) / t.zoom,
      y: e.origin!.y + (e.last.y - e.start.y) / t.zoom,
    };
  }
  function drawDrag(e: Gesture) {
    if (e.paper) {
      const t = getCard(e.paper);
      if (!t) return;
      t.style.transform = translate(dragPosition(e));
      if (!prefersReducedMotion()) {
        t.style.setProperty("--lean", clamp(e.velocity.x * 1.3, -3, 3) + "deg");
      }
    } else {
      const t = e.startCamera;
      applyCamera(
        bounded(
          {
            ...t,
            x: t.x + e.last.x - e.start.x,
            y: t.y + e.last.y - e.start.y,
          },
          current.current.layout,
          current.current.size,
        ),
      );
    }
  }
  function pointerMove(e: React.PointerEvent) {
    const t = drag.current;
    if (!t || t.id !== e.pointerId) return;
    const n = Math.max(4, e.timeStamp - t.time);
    t.velocity = {
      x: clamp((e.clientX - t.last.x) / n, -2, 2),
      y: clamp((e.clientY - t.last.y) / n, -2, 2),
    };
    t.time = e.timeStamp;
    t.last = point(e);
    if (!t.moved) {
      if (Math.hypot(t.last.x - t.start.x, t.last.y - t.start.y) < (t.touch ? 9 : 5)) return;
      t.moved = true;
      if (t.paper) {
        const e = getCard(t.paper);
        if (!e || !t.origin) return cancelGesture();
        const n = new DOMMatrixReadOnly(getComputedStyle(e).transform);
        t.origin = {
          ...t.origin,
          x: n.m41,
          y: n.m42,
        };
        const r = e.getBoundingClientRect();
        e.getAnimations().forEach((e) => e.cancel());
        e.style.setProperty(
          "--grip",
          (t.start.x - r.left) / camera.current.zoom +
            "px " +
            (t.start.y - r.top) / camera.current.zoom +
            "px",
        );
        e.classList.add("held");
      } else viewport.current?.classList.add("moving");
    }
    frame.current ||= requestAnimationFrame(() => {
      frame.current = 0;
      drawDrag(t);
    });
  }
  function commitMove(e: string, t: Position) {
    const n = getPoemById(e);
    if (!n) return;
    const r = camera.current,
      i = (e: number, t: number, n: number) => (t > n ? (t + n) / 2 : clamp(e, t, n)),
      a = i(t.x, (10 - r.x) / r.zoom, (size.w - 10 - r.x) / r.zoom - layout.width),
      o = i(t.y, (16 - r.y) / r.zoom, (size.h - 75 - r.y) / r.zoom - paperHeight(n));
    updateHistory((n) => [
      ...n.slice(-24),
      {
        ...n.at(-1),
        [e]: {
          ...t,
          x: a,
          y: o,
        },
      },
    ]);
  }
  function pointerUp(e: React.PointerEvent) {
    const t = drag.current;
    if (t && t.id === e.pointerId) {
      drag.current = null;
      cancelFrame();
      viewport.current?.classList.remove("moving");
      if (!t.moved) {
        if (arrange && selected && !(e.target as Element).closest<HTMLElement>("[data-paper]")) {
          const t = viewport.current!.getBoundingClientRect(),
            n = camera.current;
          commitMove(selected, {
            ...layout.places[selected],
            x: (e.clientX - t.left - n.x) / n.zoom - layout.width / 2,
            y: (e.clientY - t.top - n.y) / n.zoom - paperHeight(getPoemById(selected)!) / 2,
          });
          select("");
        }
      } else {
        suppressClick.current = true;
        t.last = point(e);
        drawDrag(t);
        if (t.paper) {
          release(t.paper);
          commitMove(t.paper, dragPosition(t));
          select("");
          flutter(t.paper, t.velocity.x);
        } else {
          if (t.touch && e.timeStamp - t.time < 65) {
            coast(t.velocity);
          }
        }
      }
    }
  }
  function keyDown(e: React.KeyboardEvent) {
    const t = e.shiftKey ? 90 : 35,
      n = {
        ArrowLeft: [-t, 0],
        ArrowRight: [t, 0],
        ArrowDown: [0, t],
        ArrowUp: [0, -t],
      }[e.key];
    if (e.key === "Escape") {
      cancelGesture();
      select("");
      if (arrange) {
        onArrange(false);
      }
    } else if (e.key === "Home") {
      e.preventDefault();
      goHome();
    } else if (n) {
      e.preventDefault();
      cancelFrame();
      if (arrange && selected) {
        const e = layout.places[selected];
        commitMove(selected, {
          ...e,
          x: e.x + n[0],
          y: e.y + n[1],
        });
      } else pan(-n[0], -n[1]);
    }
  }
  return (
    <React.Fragment>
      <div
        id="wall"
        aria-label="Poetry wall"
        role="region"
        tabIndex={0}
        ref={viewport}
        className={"viewport" + (arrange ? " arranging" : "")}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={cancelGesture}
        onLostPointerCapture={(e) => {
          if (drag.current?.id === e.pointerId) {
            cancelGesture();
          }
        }}
        onKeyDown={keyDown}
        onClick={(e) => {
          const t = (e.target as Element).closest<HTMLElement>("[data-paper]")?.dataset.paper;
          if (!(!t || locked || (e.detail && suppressClick.current))) {
            if (arrange) {
              select(selected === t ? "" : t);
            } else {
              cancelFrame();
              const poem = getPoemById(t);
              if (poem) onOpen(poem);
            }
          }
        }}
      >
        <div
          ref={world}
          className="world"
          style={{
            visibility: size.w ? "visible" : "hidden",
          }}
        >
          {items.map((e) => (
            <PaperPoem
              key={e.id}
              poem={e}
              position={layout.places[e.id]}
              width={layout.width}
              selected={e.id === selected}
              dim={!!matches && !matches.has(e.id)}
              onFocus={(t) => {
                // Returning focus during a close must preserve the measured landing position.
                if (!locked && !drag.current && t.currentTarget.matches(":focus-visible")) {
                  reveal(e);
                }
              }}
            />
          ))}
        </div>
      </div>
      {arrange && (
        <div className="instruction" role="status">
          {selected
            ? "Tap empty space to place the note or use arrow keys."
            : "Drag a note or select one to move it."}
        </div>
      )}
      <div className="dock" role="group" aria-label="Wall controls">
        <button aria-label="Zoom out" title="Zoom out" onClick={() => zoom(1 / 1.17)}>
          <Minus />
        </button>
        <button
          className="percent"
          ref={meter}
          aria-label="Centre view"
          title="Centre view"
          onClick={() => goHome()}
        >
          {"100%"}
        </button>
        <button aria-label="Zoom in" title="Zoom in" onClick={() => zoom(1.17)}>
          <Plus />
        </button>
        <i />
        <button title="Fit all notes" aria-label="Fit all notes" onClick={() => goHome(true)}>
          <Scan />
        </button>
        <button title="Centre wall" aria-label="Centre wall" onClick={() => goHome()}>
          <LocateFixed />
        </button>
        <i />
        {arrange && (
          <button
            title="Undo move"
            aria-label="Undo move"
            disabled={history.length < 2}
            onClick={() => updateHistory((e) => e.slice(0, -1))}
          >
            <Undo2 />
          </button>
        )}
        <button className="arrange" aria-pressed={arrange} onClick={() => onArrange(!arrange)}>
          {arrange ? <Check /> : <Move />}
          {arrange ? "Done" : "Arrange"}
        </button>
      </div>
    </React.Fragment>
  );
}
