import * as React from "react";
import type { Poem } from "@/data/poems";
import { materials } from "@/lib/wall/materials";
import { paperHeight } from "@/lib/wall/layout";
import type { Position } from "@/lib/wall/geometry";
const flex = {
  postcard: 0.42,
  letter: 0.68,
  folded: 0.82,
  plain: 1,
  sticky: 1.18,
  torn: 1.4,
};
export function PaperPoem({
  poem,
  position,
  width,
  selected,
  dim,
  onFocus,
}: {
  poem: Poem;
  position: Position;
  width: number;
  selected: boolean;
  dim: boolean;
  onFocus: React.FocusEventHandler<HTMLButtonElement>;
}) {
  const { i: index, mount } = materials.get(poem.id)!;
  return (
    <button
      id={"paper-" + poem.id}
      aria-label={poem.title + ", " + poem.mood + (selected ? ", selected for moving" : "")}
      onFocus={onFocus}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse" || e.buttons) return;
        const t = e.currentTarget.getBoundingClientRect(),
          n = (e.clientX - t.left) / t.width - 0.5;
        e.currentTarget.style.setProperty("--pivot", (1.1 * n).toFixed(2) + "deg");
      }}
      data-paper={poem.id}
      data-testid={"paper-" + poem.id}
      className={"paper " + poem.paperType + (selected ? " chosen" : "") + (dim ? " dim" : "")}
      tabIndex={dim ? -1 : 0}
      style={
        {
          ...materials.get(poem.id)!.vars,
          width,
          height: paperHeight(poem),
          "--angle": position.rotation + "deg",
          "--flex": flex[poem.paperType],
          "--anchor": mount === "clip" ? "17% 6%" : mount.includes("pin") ? "50% 17.5px" : "50% 0",
          "--stock": "var(--" + poem.paperColor + ")",
        } as React.CSSProperties
      }
    >
      <span className="leaf">
        <span className="stock" />
        <span className={"fastener " + mount} />
        {poem.paperType === "postcard" && (
          <svg className="stamp" viewBox="0 0 75 38" fill="none" stroke="currentColor">
            <circle cx="54" cy="19" r="17" />
            <circle cx="54" cy="19" r="14" />
            <path d="M1 13q9 -4 18 0t18 0t18 0 M1 19q9 -4 18 0t18 0t18 0 M1 25q9 -4 18 0t18 0t18 0" />
          </svg>
        )}
        <span className="words">
          <span className="poem-title">{poem.title}</span>
          <span className="excerpt">{poem.body.split("\n").slice(0, 2).join("\n")}</span>
        </span>
        <span className="foot">
          <span className="mood" data-mood={poem.mood}>
            {poem.mood}
          </span>
          <span className="folio">{String(index + 1).padStart(2, "0")}</span>
        </span>
      </span>
    </button>
  );
}
