import * as React from "react";
import {
  ArrowUpRight,
  ChevronDown,
  CircleHelp,
  Dices,
  Menu,
  Move,
  RotateCcw,
  Search,
  Shuffle,
  X,
} from "lucide-react";
import type { Poem } from "@/data/poems";
import { poems, MOODS } from "@/data/poems";
import { rankPoems, matchingLine } from "@/lib/wall/layout";
import { fibres, paperPose } from "@/lib/wall/materials";
import { WallCanvas } from "./WallCanvas";
import { PoemReader } from "./PoemReader";
import { HelpDialog } from "./HelpDialog";
const moodCounts = MOODS.map((e) => ({
  name: e,
  count: poems.filter((t) => t.mood === e).length,
})).filter((e) => e.count);
export function WallPage({
  poem,
  mood,
  setMood,
  open,
  close,
}: {
  poem?: Poem;
  mood: string;
  setMood: (mood: string) => void;
  open: (poem: Poem) => void;
  close: () => void;
}) {
  React.useLayoutEffect(fibres, []);
  const activeMood = MOODS.find((e) => e.toLowerCase() === mood.toLowerCase()),
    items = React.useMemo(
      () => (activeMood ? poems.filter((e) => e.mood === activeMood) : poems),
      [activeMood],
    ),
    [query, setQuery] = React.useState(""),
    [cursor, setCursor] = React.useState(0),
    [panel, setPanel] = React.useState(""),
    [arrange, setArrange] = React.useState(false),
    [seed, setSeed] = React.useState(0),
    [reset, setReset] = React.useState(0),
    input = React.useRef<HTMLInputElement>(null),
    menu = React.useRef<HTMLButtonElement>(null),
    [focusId, setFocusId] = React.useState<string>(),
    trimmed = query.trim(),
    results = React.useMemo(() => rankPoems(poems, trimmed), [trimmed]),
    filtered = results.filter((e) => items.includes(e)),
    searching = panel === "search" && !!trimmed,
    matches = trimmed ? new Set(filtered.map((e) => e.id)) : null,
    returnTo = React.useRef<{ el: HTMLElement | null; search: boolean } | null>(null),
    wasOpen = React.useRef(!!poem),
    [heldPoem, setHeldPoem] = React.useState(poem),
    [start, setStart] = React.useState<ReturnType<typeof paperPose> | null>(),
    [notice, setNotice] = React.useState(""),
    lastPick = React.useRef(""),
    fromSearch = React.useRef(false),
    show = (e: Poem, t: string) => {
      const n = document.getElementById("paper-" + e.id);
      returnTo.current = {
        el: t === "note" ? n : t === "search" ? input.current : document.getElementById("pick"),
        search: t === "search",
      };
      setStart(t === "note" ? (paperPose(n) ?? null) : null);
      fromSearch.current = t === "search";
      setPanel("");
      setArrange(false);
      open(e);
    };
  function selectMood(e: string) {
    setPanel("");
    setArrange(false);
    setCursor(0);
    setMood(e.toLowerCase());
  }
  function editSearch(e: string) {
    setCursor(0);
    setQuery(e);
    setPanel("search");
  }
  function clearSearch() {
    editSearch("");
    input.current?.focus();
  }
  function pick() {
    const e = trimmed ? filtered : items,
      t = e.length > 1 ? e.filter((e) => e.id !== lastPick.current) : e,
      n = t[Math.floor(Math.random() * t.length)];
    if (n) {
      lastPick.current = n.id;
      show(n, "pick");
    }
  }
  React.useLayoutEffect(() => {
    if (poem) {
      setHeldPoem(poem);
      wasOpen.current = true;
    } else if (wasOpen.current) {
      wasOpen.current = false;
      const e = returnTo.current,
        t = e?.search || (!e && fromSearch.current && query);
      if (t) {
        setPanel("search");
        requestAnimationFrame(() => input.current?.focus());
      }
      if (!e && !t && heldPoem && items.includes(heldPoem)) {
        setFocusId(heldPoem.id);
      }
      (t
        ? input.current
        : e?.el?.isConnected
          ? e.el
          : document.getElementById("paper-" + heldPoem?.id) || document.getElementById("wall")
      )?.focus({
        preventScroll: true,
      });
      returnTo.current = null;
    }
  }, [poem, heldPoem, items, query]);
  React.useEffect(() => {
    if (!notice) return;
    const e = window.setTimeout(() => setNotice(""), 1750);
    return () => clearTimeout(e);
  }, [notice]);
  React.useEffect(() => {
    const t = (e: Event) => {
        if (
          panel &&
          panel !== "help" &&
          e.target instanceof Element &&
          !e.target.closest("." + panel + "-zone") &&
          !e.target.closest(".search-btn")
        ) {
          setPanel("");
        }
      },
      n = (t: KeyboardEvent) => {
        if (!poem) {
          if (t.key === "Escape") {
            if (panel === "help" || panel === "menu") {
              menu.current?.focus();
            }
            if (panel === "search" && !trimmed) {
              input.current?.blur();
            }
            if (!panel && trimmed) {
              setQuery("");
            }
            setPanel("");
          } else {
            if (!(
              panel === "help" ||
              t.target instanceof HTMLInputElement ||
              t.ctrlKey ||
              t.metaKey ||
              t.altKey
            )) {
              if (t.key === "/") {
                t.preventDefault();
                setPanel("search");
                input.current?.focus();
              }
              if (t.key === "?") {
                t.preventDefault();
                setPanel("help");
              }
            }
          }
        }
      };
    document.addEventListener("pointerdown", t);
    document.addEventListener("focusin", t);
    document.addEventListener("keydown", n);
    return () => {
      document.removeEventListener("pointerdown", t);
      document.removeEventListener("focusin", t);
      document.removeEventListener("keydown", n);
    };
  }, [panel, poem, trimmed]);
  const moodOptions = (
      <React.Fragment>
        {[
          {
            name: "",
            count: poems.length,
          },
          ...moodCounts,
        ].map(({ name: e, count: t }) => (
          <button key={e} aria-pressed={e === (activeMood || "")} onClick={() => selectMood(e)}>
            {e ? (
              <span className="mood" data-mood={e}>
                {e}
              </span>
            ) : (
              "All poems"
            )}
            <small>{t}</small>
          </button>
        ))}
      </React.Fragment>
    ),
    menuOpen = panel === "menu",
    noResults = !!trimmed && !filtered.length,
    emptyLabel =
      results.length && activeMood ? "No matches in " + activeMood : "No poems match these words",
    searchAction = (
      <button
        onClick={() => {
          if (results.length && activeMood) {
            selectMood("");
            setPanel("search");
            input.current?.focus();
          } else {
            clearSearch();
          }
        }}
      >
        {results.length && activeMood ? "Search all moods" : "Clear search"}
      </button>
    );
  return (
    <React.Fragment>
      <main
        className={"app" + (panel === "search" ? " searching" : "")}
        inert={!!poem || panel === "help"}
      >
        <a
          className="skip"
          href="#wall"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("wall")?.focus();
          }}
        >
          {"Skip to the wall"}
        </a>
        <header>
          <div className="toolbar">
            <button
              className="brand"
              onClick={() => {
                selectMood("");
                setQuery("");
                setReset((e) => e + 1);
              }}
              aria-label="Paper Trail home"
            >
              <img src="/favicon.svg" alt="" width="44" height="48" />
              <span>
                {"Paper Trail"}
                <small>{"Poems by Shreeraj Narwade"}</small>
              </span>
            </button>
            <div className="search-zone">
              <div className="search-field">
                <Search />
                <input
                  type="search"
                  role="combobox"
                  aria-label="Search poems"
                  id="poem-search"
                  placeholder="Search poems"
                  autoComplete="off"
                  ref={input}
                  value={query}
                  aria-expanded={searching}
                  aria-controls={searching && filtered.length ? "results" : undefined}
                  aria-activedescendant={searching && filtered[cursor] ? "r" + cursor : undefined}
                  onChange={(e) => editSearch(e.target.value)}
                  onFocus={() => setPanel("search")}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      e.stopPropagation();
                      if (trimmed && panel === "search") {
                        setQuery("");
                      } else {
                        input.current?.blur();
                        setPanel("");
                      }
                    } else if (
                      filtered.length &&
                      (e.key === "Enter" &&
                        (e.preventDefault(), show(filtered[cursor] || filtered[0], "search")),
                      e.key === "ArrowDown" || e.key === "ArrowUp")
                    ) {
                      e.preventDefault();
                      setPanel("search");
                      const t =
                        (cursor + (e.key === "ArrowDown" ? 1 : -1) + filtered.length) %
                        filtered.length;
                      setCursor(t);
                      document.getElementById("r" + t)?.scrollIntoView({
                        block: "nearest",
                      });
                    }
                  }}
                />
                {query ? (
                  <button aria-label="Clear search" onClick={clearSearch}>
                    <X />
                  </button>
                ) : (
                  <kbd>{"/"}</kbd>
                )}
              </div>
              {searching && (
                <div className="results pop">
                  {filtered.length ? (
                    <React.Fragment>
                      <div role="status">
                        {filtered.length} {filtered.length === 1 ? "poem" : "poems"}
                        {activeMood ? " in " + activeMood : ""}
                      </div>
                      <div id="results" role="listbox" aria-label="Search results">
                        {filtered.map((e, t) => (
                          <button
                            key={e.id}
                            id={"r" + t}
                            role="option"
                            aria-selected={cursor === t}
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={() => show(e, "search")}
                          >
                            <span>
                              {e.title}
                              <small>{matchingLine(e, trimmed)}</small>
                            </span>
                            <ArrowUpRight />
                          </button>
                        ))}
                      </div>
                    </React.Fragment>
                  ) : (
                    <div className="miss" role="status">
                      {emptyLabel}
                      {searchAction}
                    </div>
                  )}
                </div>
              )}
            </div>
            <button
              className="search-btn search-zone-toggle"
              aria-label={panel === "search" ? "Close search" : "Search poems"}
              onClick={() => {
                if (panel === "search") {
                  setPanel("");
                  setQuery("");
                  input.current?.blur();
                } else {
                  setPanel("search");
                  requestAnimationFrame(() => input.current?.focus());
                }
              }}
            >
              {panel === "search" ? <X /> : <Search />}
            </button>
            <div className="actions">
              <button
                className="shuffle"
                title="Shuffle layout"
                aria-label="Shuffle layout"
                onClick={() => {
                  setSeed(1 + Math.floor(Math.random() * 999999));
                  setArrange(false);
                  setNotice("Notes shuffled");
                }}
              >
                <Shuffle />
                <span>{"Shuffle"}</span>
              </button>
              <button
                id="pick"
                className="primary-btn"
                disabled={trimmed ? !filtered.length : !items.length}
                onClick={pick}
              >
                <Dices />
                {"Pick a poem"}
              </button>
              <div className="menu-zone">
                <button
                  ref={menu}
                  className="menu-toggle"
                  aria-label="Wall menu"
                  aria-expanded={menuOpen}
                  onClick={() => setPanel(menuOpen ? "" : "menu")}
                >
                  <Menu />
                </button>
                {menuOpen && (
                  <div className="pop menulist">
                    <button
                      onClick={() => {
                        setPanel("");
                        setArrange(!arrange);
                      }}
                    >
                      <Move />
                      {arrange ? "Finish arranging" : "Arrange notes"}
                    </button>
                    <button
                      onClick={() => {
                        setPanel("");
                        setSeed(0);
                        setReset((e) => e + 1);
                        setArrange(false);
                        setNotice("Layout restored");
                      }}
                    >
                      <RotateCcw />
                      {"Restore layout"}
                    </button>
                    <button onClick={() => setPanel("help")}>
                      <CircleHelp />
                      {"How to explore"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="mood-bar">
            <div className="filters" role="group" aria-label="Filter by mood">
              {moodOptions}
            </div>
            <div className="mood-zone">
              <button
                className="mood-switch"
                aria-expanded={panel === "mood"}
                onClick={() => setPanel(panel === "mood" ? "" : "mood")}
              >
                {activeMood || "All poems"} <span>{items.length}</span>
                <ChevronDown />
              </button>
              {panel === "mood" && <div className="pop menulist">{moodOptions}</div>}
            </div>
            <span className="direction">
              <Move />
              {" Drag to explore"}
            </span>
          </div>
        </header>
        <div className="board">
          <WallCanvas
            items={items}
            matches={matches}
            locked={!!poem || !!heldPoem || panel === "help"}
            seed={seed}
            reset={reset}
            arrange={arrange}
            onArrange={setArrange}
            focusId={focusId}
            onOpen={(e) => show(e, "note")}
          />
          {!items.length && !trimmed && (
            <div className="empty">
              <h2>
                {"No "}
                {activeMood}
                {" poems yet"}
              </h2>
              <button onClick={() => selectMood("")}>{"See all poems"}</button>
            </div>
          )}
          {noResults && !searching && (
            <div className="empty">
              <h2>{emptyLabel}</h2>
              {searchAction}
            </div>
          )}
          {notice && (
            <div className="toast" role="status">
              {notice}
            </div>
          )}
        </div>
      </main>
      {panel === "help" && (
        <HelpDialog
          open={true}
          onClose={() => {
            setPanel("");
            requestAnimationFrame(() => menu.current?.focus());
          }}
        />
      )}
      {(poem || heldPoem) && (
        <PoemReader
          key={(poem || heldPoem)!.id}
          poem={(poem || heldPoem)!}
          start={start}
          visible={!!poem}
          onClose={close}
          onFinish={() => {
            setHeldPoem(undefined);
            setStart(undefined);
          }}
        />
      )}
    </React.Fragment>
  );
}
