// The in-place redraw (#5): a Home Assistant update brings the card up to date without rewriting it, so the page and
// the editor's preview keep their scroll, and its listeners are wired once. Drawn on test/dom.mjs (real nodes).
import assert from "node:assert/strict";
import { test } from "node:test";
import { dom } from "./dom.mjs";
import { CONFIG, makeHass, NOW } from "./hass.mjs";
import { load } from "./load.mjs";

const ar = load({ now: NOW, dom });

const html = (markup) => {
  const root = dom.shadowRoot(null);
  root.innerHTML = markup;
  return root;
};

test("rcMorph: same nodes, text and attributes updated, keyed items moved, the card's own nodes and kept attributes left", () => {
  const root = html('<div class="a" data-wrap=""><b data-id="x">1</b><b data-id="y">2</b><i>old</i></div>');
  const div = root.querySelector("div");
  const [x, y] = root.querySelectorAll("b");
  const own = dom.createElement("button");
  own.setAttribute("data-rc-own", "");
  div.appendChild(own);
  ar.rcMorph(root, '<div class="b"><b data-id="y">20</b><b data-id="x">10</b><i>new</i><span>added</span></div>');
  assert.equal(root.querySelector("div"), div);
  assert.equal(div.className, "b");
  // data-wrap is set by the card after drawing (the pill's place): kept.
  assert.ok(div.hasAttribute("data-wrap"));
  const bs = root.querySelectorAll("b");
  assert.equal(bs[0], y);
  assert.equal(bs[1], x);
  assert.equal(y.textContent, "20");
  assert.equal(x.textContent, "10");
  assert.equal(root.querySelector("i").textContent, "new");
  assert.equal(root.querySelector("span").textContent, "added");
  assert.equal(root.querySelector("[data-rc-own]"), own);
  ar.rcMorph(root, "<p>gone</p>");
  assert.equal(root.querySelector("div"), null);
  assert.equal(root.querySelector("p").textContent, "gone");
});

// A card drawn on real nodes; `hass(overrides)` gives a new state of the house.
const mount = (tag, config = CONFIG) => {
  const card = new ar.cards[tag]();
  card.attachShadow({ mode: "open" });
  card.setConfig({ type: `custom:${tag}`, ...config });
  card.hass = makeHass();
  return card;
};

test("full card: an update keeps the card, the table and the room tiles, and brings their values up to date (#5)", () => {
  const card = mount("airing-card");
  const root = card.shadowRoot;
  const haCard = root.querySelector("ha-card");
  const table = root.querySelector(".tbl");
  const tiles = root.querySelectorAll(".rt");
  assert.ok(haCard && table && tiles.length, "drawn");
  const before = table.textContent;
  // A reading changes, the card is drawn again.
  card.hass = makeHass({ "sensor.living_co2": "1875" });
  assert.equal(root.querySelector("ha-card"), haCard, "same <ha-card>");
  assert.equal(root.querySelector(".tbl"), table, "same table");
  const after = root.querySelectorAll(".rt");
  assert.equal(after.length, tiles.length);
  for (let i = 0; i < tiles.length; i++) assert.equal(after[i], tiles[i], "same tile");
  assert.notEqual(table.textContent, before, "the table shows the new reading");
  assert.match(table.textContent, /1,875 ppm/);
});

test("full card: the listeners are wired once, however many updates (#5)", () => {
  const card = mount("airing-card");
  for (let i = 0; i < 5; i++) {
    card.hass = makeHass({ "sensor.living_co2": String(1500 + i * 50) });
  }
  const root = card.shadowRoot;
  for (const tile of root.querySelectorAll(".rt[data-id]")) assert.equal(tile.listenerCount("click"), 1);
  const go = root.querySelector(".go");
  assert.ok(go, "the airing button is shown");
  assert.equal(go.listenerCount("click"), 1);
});

test("mini card: one zoom button, kept across updates and views (#5)", () => {
  const card = mount("airing-mini-card", { ...CONFIG, zoom: true });
  const root = card.shadowRoot;
  const zoom = root.querySelector(".zoom");
  assert.ok(zoom);
  card.hass = makeHass();
  assert.equal(root.querySelectorAll(".zoom").length, 1);
  assert.equal(root.querySelector(".zoom"), zoom);
  zoom.click();
  assert.ok(card._zoomed);
  assert.equal(root.querySelectorAll(".zoom").length, 1);
  assert.ok(root.querySelector(".tbl"), "the full card in place");
  root.querySelector(".zoom").click();
  assert.ok(!card._zoomed);
  assert.equal(root.querySelectorAll(".zoom").length, 1);
});
