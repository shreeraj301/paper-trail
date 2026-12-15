import assert from "node:assert/strict";
import { test } from "node:test";
import { poems } from "../../data/poems.ts";
import { materials } from "./materials.ts";
import { compose, home, rankPoems, matchingLine, paperHeight } from "./layout.ts";

test("the same sheet survives filtering and shuffling", () => {
  const before = structuredClone(materials);
  for (const w of [320, 390, 768, 1024, 1440, 1920]) {
    const size = { w, h: 760 };
    for (const seed of [0, 7, 19]) {
      const layout = compose(poems, size, seed);
      assert.deepEqual(layout, compose(poems, size, seed));
      assert.equal(Object.keys(layout.places).length, poems.length);
      const camera = home(layout, size, true);
      for (const poem of poems) {
        const { x, y } = layout.places[poem.id];
        assert.ok(x * camera.zoom + camera.x >= 0);
        assert.ok((x + layout.width) * camera.zoom + camera.x <= size.w);
        assert.ok(y * camera.zoom + camera.y >= 0);
        assert.ok((y + paperHeight(poem)) * camera.zoom + camera.y <= size.h);
      }
    }
  }
  const group = poems.filter((p) => p.mood === "Grief");
  assert.equal(Object.keys(compose(group, { w: 768, h: 1024 }, 3).places).length, group.length);
  assert.deepEqual(materials, before);
  for (const [index, poem] of poems.entries()) {
    const sheet = materials.get(poem.id)!;
    assert.equal(sheet.folio, String(index + 1).padStart(2, "0"));
    assert.equal(sheet.vars["--pt-day"], "var(--" + poem.paperColor + ")");
    assert.equal(!!sheet.vars["--pt-rip"], poem.paperType === "torn");
  }
});

test("search ranks exact titles first and matches lines with alternate apostrophes", () => {
  for (const poem of poems) assert.equal(rankPoems(poems, poem.title)[0]?.id, poem.id);
  const line = poems[0].body.split("\n").find((line) => line.includes("’"))!;
  const query = line.replaceAll("’", "'").toUpperCase();
  assert.ok(rankPoems(poems, query).includes(poems[0]));
  assert.equal(matchingLine(poems[0], query), line);
  assert.deepEqual(rankPoems(poems, "  "), []);
});
