import assert from "node:assert/strict";
import { test } from "node:test";
import { CONFIG, makeHass, NOW, st } from "./hass.mjs";
import { fakeNode, load } from "./load.mjs";

const ar = load({ now: NOW });
const { cards } = ar;
const json = (v) => JSON.parse(JSON.stringify(v));
const settle = () => new Promise((r) => setTimeout(r, 0));
const verdict = (hass, config = CONFIG) => ar.arEvaluate(hass, { ...config, smart_comfort: "auto" }, NOW);

// A card whose shadow root answers every selector with nodes recording their click listeners.
const make = async (tag, config = CONFIG, hass = makeHass()) => {
  const card = new cards[tag]();
  card.attachShadow();
  const nodes = {};
  card.shadowRoot.querySelector = (s) => (nodes[s] ||= fakeNode());
  card.setConfig({ type: `custom:${tag}`, ...config });
  card.hass = hass;
  await settle();
  return card;
};

test("both cards are registered, with their editors and a picker entry", () => {
  for (const tag of ["airing-card", "airing-mini-card"]) {
    assert.ok(ar.customElements.get(tag), tag);
    assert.ok(ar.customElements.get(`${tag}-editor`), `${tag}-editor`);
  }
  assert.deepEqual(json(ar.window.customCards.map((c) => c.type)), ["airing-card", "airing-mini-card"]);
});

test("first config: the CO₂ sensors as rooms (named by their area) and the weather", () => {
  assert.deepEqual(json(cards["airing-card"].getStubConfig(makeHass())), {
    rooms: [
      { name: "Living room", co2: "sensor.living_co2" },
      { name: "Bedroom CO₂", co2: "sensor.bedroom_co2" },
    ],
    weather: "weather.home",
  });
});

test("yes: a room needs air and nothing outside is against it", () => {
  const v = verdict(makeHass());
  assert.equal(v.answer, "yes");
  assert.equal(v.minutes, 10);
  assert.deepEqual(json(v.rooms.map((r) => [r.name, r.level, r.needs])), [
    ["Living room", "air", ["co2"]],
    ["Bedroom", "ok", []],
  ]);
  assert.deepEqual(json(v.reasons.map((r) => r.key)), ["r_co2", "r_air_good", "r_dry"]);
  assert.deepEqual(json([v.indoor.co2, v.indoor.humidity, v.indoor.temperature, Math.round(v.indoor.abs * 10) / 10]), [1240, 58, 21.4, 10.9]);
});

test("no need: every room under its thresholds", () => {
  const v = verdict(makeHass({ "sensor.living_co2": "700" }));
  assert.equal(v.answer, "none");
  assert.equal(v.minutes, 0);
});

test("meh: moderate air, pollen, rain or rain soon make it a short airing", () => {
  assert.deepEqual([verdict(makeHass({ "sensor.air_index": "3" })).answer, verdict(makeHass({ "sensor.air_index": "3" })).minutes], ["meh", 5]);
  assert.equal(verdict(makeHass({ "sensor.pollen": "3" })).answer, "meh");
  assert.equal(verdict(makeHass({ "weather.home": "rainy" })).answer, "meh");
  const soon = verdict(makeHass({ "sensor.next_rain": new Date(NOW + 12 * 60000).toISOString() }));
  assert.equal(soon.answer, "meh");
  assert.deepEqual(json(soon.reasons.find((r) => r.key === "r_rain_soon")), { key: "r_rain_soon", level: "warn", min: 12 });
  const later = verdict(makeHass({ "sensor.next_rain": new Date(NOW + 50 * 60000).toISOString() }));
  assert.equal(later.answer, "yes", "rain beyond rain_soon: dry for now");
});

test("no: poor air, high pollen, a storm or a heat wave forbid opening", () => {
  assert.equal(verdict(makeHass({ "sensor.air_index": "4" })).answer, "no");
  assert.equal(verdict(makeHass({ "sensor.pollen": "5" })).answer, "no");
  assert.equal(verdict(makeHass({ "weather.home": "lightning-rainy" })).answer, "no");
  const hot = verdict(makeHass({ "sensor.outdoor_temperature": "33" }));
  assert.equal(hot.answer, "no");
  assert.deepEqual(json(hot.reasons.find((r) => r.key === "r_hot")), { key: "r_hot", level: "alert", temp: 33 });
});

test("air quality: the scale comes from the value (index 1-6 or AQI 0-500), thresholds overridable", () => {
  assert.deepEqual([ar.arAqiScale(4), ar.arAqiScale(80)], ["index", "aqi"]);
  assert.equal(verdict(makeHass({ "sensor.air_index": "80" })).answer, "yes", "AQI 80 is good");
  assert.equal(verdict(makeHass({ "sensor.air_index": "120" })).answer, "meh");
  assert.equal(verdict(makeHass({ "sensor.air_index": "160" })).answer, "no");
  assert.equal(verdict(makeHass({ "sensor.air_index": "3" }), { ...CONFIG, thresholds: { aqi_meh: 4, aqi_no: 5 } }).answer, "yes");
});

test("humidity: only a reason when the air outside would dry the room", () => {
  const dry = verdict(makeHass({ "sensor.living_co2": "700", "sensor.living_humidity": "72", "sensor.outdoor_humidity": "60" }));
  assert.equal(dry.answer, "yes");
  assert.deepEqual(json(dry.rooms[0].needs), ["humid"]);
  // 72 % at 21 °C holds less water than 95 % at 22 °C outside: airing would not dry the room.
  const wet = verdict(makeHass({ "sensor.living_co2": "700", "sensor.living_humidity": "72", "sensor.outdoor_temperature": "22", "sensor.outdoor_humidity": "95" }));
  assert.equal(wet.answer, "none");
  assert.ok(wet.reasons.some((r) => r.key === "r_wetter"));
  assert.ok(ar.arAbsHumidity(20, 50) > 8 && ar.arAbsHumidity(20, 50) < 9.5);
});

test("time: +5 min when CO₂ is very high, 5 at most when it is cold", () => {
  assert.equal(verdict(makeHass({ "sensor.living_co2": "1500" })).minutes, 15);
  const cold = verdict(makeHass({ "sensor.living_co2": "1500", "sensor.outdoor_temperature": "2" }));
  assert.deepEqual([cold.answer, cold.minutes], ["yes", 5]);
  assert.ok(cold.reasons.some((r) => r.key === "r_cold"));
  assert.equal(verdict(makeHass(), { ...CONFIG, duration: 20 }).minutes, 20);
});

test("rain sources: a binary sensor, a rain rate, a next-rain time", () => {
  const h = makeHass({ "binary_sensor.rain": "on", "sensor.rate": "0.4" });
  assert.deepEqual(json(ar.arRain(h, { rain: "binary_sensor.rain" }, NOW, 30)), { kind: "now" });
  assert.deepEqual(json(ar.arRain(h, { rain: "sensor.rate" }, NOW, 30)), { kind: "now", rate: 0.4, unit: "" });
  assert.deepEqual(json(ar.arRain(h, { weather: "weather.home" }, NOW, 30)), { kind: "dry" });
  assert.equal(ar.arRain(h, {}, NOW, 30), null);
});

test("Smart Comfort: its room sensors and its outdoor readings when the config has no rooms", () => {
  const hass = makeHass(
    {
      "sensor.sc_kitchen": ["co2", { room_name: "Kitchen", co2: 1310, humidity: 55, temperature: 22, open: [] }],
      "sensor.sc_alerts": ["1", { outdoor_temperature: 9, outdoor_air_quality: 2 }],
    },
    { entities: { "sensor.sc_kitchen": { platform: "smart_comfort" }, "sensor.sc_alerts": { platform: "smart_comfort" } } },
  );
  const v = verdict(hass, {});
  assert.deepEqual(json(v.rooms.map((r) => [r.name, r.co2, r.open, r.level])), [["Kitchen", 1310, false, "air"]]);
  assert.deepEqual(json([v.outdoor.temperature, v.outdoor.air]), [9, 2]);
  assert.equal(v.answer, "yes");
  // Rooms in the config: Smart Comfort's only with smart_comfort: true.
  assert.equal(ar.arRooms(hass, { rooms: [{ name: "Hall", co2: "sensor.bedroom_co2" }] }).length, 1);
  assert.equal(ar.arRooms(hass, { rooms: [{ name: "Hall", co2: "sensor.bedroom_co2" }], smart_comfort: true }).length, 2);
});

test("excluded_areas: rooms left out by area id or name, any case", () => {
  const hass = makeHass(
    {
      "sensor.sc_kitchen": ["co2", { room_name: "Kitchen", room_id: "kitchen", co2: 1310 }],
      "sensor.sc_stairs": ["ok", { room_name: "Staircase", room_id: "staircase" }],
      "sensor.sc_garage": ["ok", { room_name: "Garage", room_id: "garage" }],
      "sensor.sc_hall": ["ok", { room_name: "Hall", room_id: "hall" }],
    },
    {
      areas: { living: { name: "Living room" }, entry: { name: "Entrance" } },
      devices: { dev_hall: { area_id: "entry" } },
      entities: {
        "sensor.living_co2": { area_id: "living" },
        "sensor.sc_kitchen": { platform: "smart_comfort" },
        "sensor.sc_stairs": { platform: "smart_comfort" },
        "sensor.sc_garage": { platform: "smart_comfort" },
        "sensor.sc_hall": { platform: "smart_comfort", device_id: "dev_hall" },
      },
    },
  );
  const names = (c) => ar.arRooms(hass, c).map((r) => r.name);
  // Unset or empty: every room, as before.
  assert.deepEqual(json(names({})), ["Kitchen", "Staircase", "Garage", "Hall"]);
  assert.deepEqual(json(names({ excluded_areas: [] })), ["Kitchen", "Staircase", "Garage", "Hall"]);
  // By room id or name (any case), and by the area of the entity's device (id or name).
  assert.deepEqual(json(names({ excluded_areas: ["staircase", " GARAGE "] })), ["Kitchen", "Hall"]);
  assert.deepEqual(json(names({ excluded_areas: ["entrance"] })), ["Kitchen", "Staircase", "Garage"]);
  assert.deepEqual(json(names({ excluded_areas: ["entry"] })), ["Kitchen", "Staircase", "Garage"]);
  // A room of the config: by its name, or by the area of its first entity.
  const rooms = [{ name: "Lounge", co2: "sensor.living_co2" }, { name: "Bedroom", co2: "sensor.bedroom_co2" }];
  assert.deepEqual(json(names({ rooms, excluded_areas: ["Living room"] })), ["Bedroom"]);
  assert.deepEqual(json(names({ rooms, excluded_areas: "bedroom" })), ["Lounge"]);
  // Excluded rooms count for nothing in the verdict: the kitchen's CO₂ no longer asks for air.
  assert.equal(verdict(hass, {}).answer, "yes");
  assert.equal(verdict(hass, { excluded_areas: ["kitchen", "staircase", "garage", "hall"] }).answer, "none");
});

test("Smart Comfort: the TVOC and formaldehyde of its rooms, in µg/m³", () => {
  const hass = makeHass(
    {
      "sensor.sc_office": ["tvoc_high", { room_name: "Office", co2: 600, tvoc: 1250, hcho: 40, open: [] }],
      "sensor.sc_hall": ["ok", { room_name: "Hall", co2: 500 }],
    },
    { entities: { "sensor.sc_office": { platform: "smart_comfort" }, "sensor.sc_hall": { platform: "smart_comfort" } } },
  );
  const [office, hall] = ar.arRooms(hass, {});
  assert.deepEqual(json([office.tvoc, office.tvocUnit, office.hcho, office.hchoUnit]), [1250, "µg/m³", 40, "µg/m³"]);
  assert.deepEqual(json([hall.tvoc, hall.hcho]), [null, null]);
  const v = verdict(hass, {});
  const room = v.rooms.find((r) => r.name === "Office");
  assert.deepEqual(json(room.over), ["tvoc"]);
});

test("full card: the answer in the header, the table, the reasons, the rooms and the button", async () => {
  const card = await make("airing-card");
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /<ha-card class="lvl-yes">/);
  assert.match(html, /<span class="bpt">Good time<\/span>/);
  assert.match(html, /<div class="subt">Yes · 10 min advised<\/div>/);
  assert.match(html, /<span class="tc warn">1,240 ppm<\/span>/);
  assert.match(html, /Good · 2/);
  assert.match(html, /<span class="chip k-warn">High CO₂: Living room<\/span>/);
  assert.match(html, /<span class="rn">Living room<\/span><span class="rs2">1,240 ppm · 58% · 21.4°C · air it<\/span>/);
  assert.match(html, /Windows closed/);
  assert.match(html, /<button class="go" data-k="go">Air for 10 min<\/button>/);
});

test("the button starts and stops the timer helper, or the card's own countdown", async () => {
  const hass = makeHass();
  const timed = await make("airing-card", { ...CONFIG, timer: "timer.airing" }, hass);
  timed._go({ stopPropagation() {} });
  assert.deepEqual(json(hass.calls), [["timer", "start", { entity_id: "timer.airing", duration: "00:10:00" }]]);
  hass.states["timer.airing"] = st("timer.airing", "active", { finishes_at: new Date(NOW + 7 * 60000).toISOString() });
  timed.hass = hass;
  assert.equal(timed._items.state, "airing");
  assert.match(timed.shadowRoot.innerHTML, /<div class="subt">7 min left<\/div>/);
  timed._go({ stopPropagation() {} });
  assert.deepEqual(json(hass.calls[1]), ["timer", "cancel", { entity_id: "timer.airing" }]);
  const local = await make("airing-card");
  local._go({ stopPropagation() {} });
  assert.equal(local._items.state, "airing");
  assert.match(local.shadowRoot.innerHTML, /class="go stop"/);
  local._go({ stopPropagation() {} });
  assert.equal(local._items.state, "yes");
});

test("mini card: the answer, the time and the main reason on two lines", async () => {
  const card = await make("airing-mini-card", CONFIG, makeHass({ "weather.home": "rainy" }));
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /<ha-card class="lvl-meh bn">/);
  assert.match(html, /<span class="bpt">Not ideal<\/span>/);
  assert.match(html, /Briefly · 5 min · High CO₂: Living room/);
  card._zoomed = true;
  card._sig = null;
  card._render();
  assert.match(card.shadowRoot.innerHTML, /class="tbl"/);
});

test("mini card: illustration false is plain collapsed and zoomed, true or omitted keeps the banner", async () => {
  for (const extra of [{}, { illustration: true }]) {
    const c = await make("airing-mini-card", { ...CONFIG, ...extra }, makeHass({ "weather.home": "rainy" }));
    assert.match(c.shadowRoot.innerHTML, /class="banner/, JSON.stringify(extra));
  }
  const card = await make("airing-mini-card", { ...CONFIG, ...{ illustration: false } }, makeHass({ "weather.home": "rainy" }));
  const html = card.shadowRoot.innerHTML;
  assert.doesNotMatch(html, /class="banner/, "no banner collapsed");
  assert.match(html, /<div class="mini">/);
  assert.match(html, /<span class="st" title="Not ideal">/);
  card._zoomed = true;
  card._sig = null;
  card._render();
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="banner/, "no banner zoomed");
  assert.match(card.shadowRoot.innerHTML, /class="tbl"/);
});

test("the rooms open their entity's details", async () => {
  const card = await make("airing-card");
  const events = [];
  card.dispatchEvent = (e) => events.push(e.detail?.entityId);
  const rooms = [{ dataset: { id: "sensor.living_co2" }, addEventListener(_type, fn) { this.fn = fn; } }];
  card.shadowRoot.querySelectorAll = (s) => (s.includes(".rt[data-id]") ? rooms : []);
  card._bindAfter(card.shadowRoot);
  rooms[0].fn();
  assert.deepEqual(events, ["sensor.living_co2"]);
});

test("in French: numbers and reasons", async () => {
  const card = await make("airing-card", { ...CONFIG, language: "fr" });
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /1 240 ppm/);
  assert.match(html, /CO₂ élevé : Living room/);
  assert.match(html, /Aérer 10 min/);
});

test("translations: every language has every English key", () => {
  const en = Object.keys(ar.AR_I18N.en);
  for (const [lang, table] of Object.entries(ar.AR_I18N)) assert.deepEqual(en.filter((k) => !(k in table)), [], lang);
  assert.equal(Object.keys(ar.AR_I18N).length, 22);
});

test("the editor writes only what differs from the defaults", () => {
  const ed = new (ar.customElements.get("airing-card-editor"))();
  ed.setConfig({ type: "custom:airing-card" });
  ed.hass = makeHass();
  const form = ed.children[0];
  const names = form.schema.flatMap((s) => (s.schema ? s.schema.map((x) => x.name) : [s.name]));
  for (const n of ["outdoor_temperature", "air_quality", "weather", "rain", "pollen", "outdoor_pm25", "combined_outdoor_air_quality", "wind", "lightning", "outdoor_unsuitable", "timer", "duration", "columns", "smart_comfort", "show_details", "rooms", "thresholds", "durations", "language"]) assert.ok(names.includes(n), n);
  // The built-in WAQI sensors carry no device_class, so the PM pickers must not filter on it.
  for (const n of ["outdoor_pm25", "outdoor_pm10"]) {
    const field = form.schema.find((s) => s.name === n);
    assert.ok(field, n);
    assert.equal(field.selector.entity.device_class, undefined, n);
  }
  let out;
  ed.dispatchEvent = (e) => (out = e.detail.config);
  form.listeners["value-changed"]({ detail: { value: { type: "custom:airing-card", duration: 10, smart_comfort: "auto", combined_outdoor_air_quality: true, weather: "weather.home" } } });
  assert.deepEqual(json(out), { type: "custom:airing-card", weather: "weather.home" });
  form.listeners["value-changed"]({ detail: { value: { type: "custom:airing-card", combined_outdoor_air_quality: false } } });
  assert.deepEqual(json(out), { type: "custom:airing-card", combined_outdoor_air_quality: false });
});

// The readings of issue #3: chemical sensors, particles, custom binary sensors, wind, lightning, text pollen.
const EXT = {
  ...CONFIG,
  rooms: [{ name: "Office", co2: "sensor.office_co2", hcho: "sensor.office_hcho", voc: "sensor.office_voc", nox: "sensor.office_nox", iaq: "sensor.office_iaq", pm25: "sensor.office_pm25" }],
};
const extHass = (over = {}) =>
  makeHass({
    "sensor.office_co2": "814",
    "sensor.office_hcho": ["114.2", { unit_of_measurement: "ppb" }],
    "sensor.office_voc": "349",
    "sensor.office_nox": "1",
    "sensor.office_iaq": "150",
    "sensor.office_pm25": "3.26",
    ...over,
  });

test("chemical readings: formaldehyde (ppb to µg/m³), VOC and IAQ over their thresholds need air, under CO₂'s", () => {
  const v = verdict(extHass(), EXT);
  assert.equal(v.answer, "yes");
  assert.deepEqual(json([v.rooms[0].needs, v.rooms[0].over]), [["chem"], ["hcho", "voc", "iaq"]]);
  assert.ok(Math.abs(v.rooms[0].hcho - 140.5) < 0.1);
  assert.deepEqual(json(v.reasons[0]), { key: "r_chem", level: "warn", rooms: ["Office"] });
  // Per-room thresholds win over the card's.
  const lax = verdict(extHass(), { ...EXT, rooms: [{ ...EXT.rooms[0], thresholds: { hcho: 200, voc: 400, iaq: 200 } }] });
  assert.equal(lax.answer, "none");
});

test("TVOC: a concentration converted to µg/m³ whatever its unit, over its threshold", async () => {
  const c = { ...CONFIG, rooms: [{ name: "Office", tvoc: "sensor.office_tvoc" }] };
  const room = (value, cfg = c) => verdict(makeHass({ "sensor.office_tvoc": value }), cfg).rooms[0];
  // Read as toluene (MW 92.14, 25 °C): 1 ppb = 3.76 µg/m³, 1 ppm = 3760 µg/m³, 1 mg/m³ = 1000 µg/m³.
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} != ${b}`);
  near(room("266").tvoc, 266);
  near(room(["266", { unit_of_measurement: "ppb" }]).tvoc, 1000.16);
  near(room(["0.5", { unit_of_measurement: "ppm" }]).tvoc, 1880);
  near(room(["1.2", { unit_of_measurement: "mg/m³" }]).tvoc, 1200);
  near(room(["750", { unit_of_measurement: "ug/m³" }]).tvoc, 750);
  near(room(["750", { unit_of_measurement: "μg/m³" }]).tvoc, 750);
  near(room(["750", { unit_of_measurement: "µg/m3" }]).tvoc, 750);
  near(room(["1.2", { unit_of_measurement: "mg/m3" }]).tvoc, 1200);
  near(room(["266", { unit_of_measurement: " PPB " }]).tvoc, 1000.16);
  // 1000 µg/m³ by default (the German UBA's precautionary RW I): the reason and the colour follow it, as for formaldehyde.
  const over = verdict(makeHass({ "sensor.office_tvoc": ["266", { unit_of_measurement: "ppb" }] }), c);
  assert.deepEqual(json([over.answer, over.rooms[0].over, over.rooms[0].hcho]), ["yes", ["tvoc"], null]);
  assert.deepEqual(json(over.reasons[0]), { key: "r_chem", level: "warn", rooms: ["Office"] });
  assert.equal(verdict(makeHass({ "sensor.office_tvoc": "265" }), c).answer, "none");
  assert.equal(verdict(makeHass({ "sensor.office_tvoc": ["0.9", { unit_of_measurement: "mg/m³" }] }), c).answer, "none");
  // Its own threshold, over the card's.
  const lax = { ...CONFIG, rooms: [{ name: "Office", tvoc: "sensor.office_tvoc", thresholds: { tvoc: 2000 } }] };
  assert.equal(verdict(makeHass({ "sensor.office_tvoc": "1500" }), lax).answer, "none");
  // No sensor: no reading, no row, no reason.
  const blind = verdict(makeHass(), { ...CONFIG, rooms: [{ name: "Office", co2: "sensor.office_co2" }] });
  assert.equal(blind.rooms[0].tvoc, null);
  assert.equal(blind.reasons.some((r) => r.key === "r_chem"), false);
  // The row, in its sensor's unit, coloured when it is a reason.
  const html = (await make("airing-card", c, makeHass({ "sensor.office_tvoc": ["266", { unit_of_measurement: "ppb" }] }))).shadowRoot.innerHTML;
  assert.match(html, /<span class="tl">TVOC<\/span><span class="tc warn">266 ppb<\/span>/);
  const calm = (await make("airing-card", c, makeHass({ "sensor.office_tvoc": "300" }))).shadowRoot.innerHTML;
  assert.match(calm, /<span class="tl">TVOC<\/span><span class="tc">300 µg\/m³<\/span>/);
});

test("particles: a reason only when the air outside holds fewer", () => {
  const dusty = { ...EXT, outdoor_pm25: "sensor.out_pm25" };
  const inside = verdict(extHass({ "sensor.office_voc": "100", "sensor.office_iaq": "50", "sensor.office_hcho": "10", "sensor.office_pm25": "30", "sensor.out_pm25": "8" }), dusty);
  assert.deepEqual(json([inside.answer, inside.rooms[0].needs]), ["yes", ["pm"]]);
  const outside = verdict(extHass({ "sensor.office_voc": "100", "sensor.office_iaq": "50", "sensor.office_hcho": "10", "sensor.office_pm25": "30", "sensor.out_pm25": "60" }), dusty);
  assert.equal(outside.answer, "none");
  assert.ok(outside.reasons.some((r) => r.key === "r_dustier"));
  // Many particles outside forbid opening for another reason too (Atmo/EAQI levels 3 and 4: PM2.5 20/25, PM10 40/50).
  assert.equal(verdict(extHass({ "sensor.out_pm25": "60" }), dusty).answer, "no");
  assert.equal(verdict(extHass({ "sensor.out_pm25": "25" }), dusty).answer, "no");
  assert.equal(verdict(extHass({ "sensor.out_pm25": "22" }), dusty).answer, "meh");
});

test("#24: combined outdoor air quality takes the worst of AQI, PM2.5 and PM10", async () => {
  const cfg = { ...CONFIG, air_quality: "sensor.aqi", outdoor_pm25: "sensor.out_pm25", outdoor_pm10: "sensor.out_pm10" };
  // All good: Good · AQI 57 and green chip.
  const good = verdict(makeHass({ "sensor.aqi": "57", "sensor.out_pm25": "10", "sensor.out_pm10": "20" }), cfg);
  assert.equal(good.outdoor.airLevel, "good");
  assert.equal(good.answer, "yes");
  assert.ok(good.reasons.some((r) => r.key === "r_air_good"));
  // Good AQI + moderate PM2.5 (or PM10): overall Moderate, no green "Outdoor air is good" chip.
  const meh = verdict(makeHass({ "sensor.aqi": "57", "sensor.out_pm25": "22", "sensor.out_pm10": "45" }), cfg);
  assert.equal(meh.outdoor.airLevel, "meh");
  assert.equal(meh.answer, "meh");
  assert.equal(meh.reasons.some((r) => r.key === "r_air_good"), false);
  assert.ok(meh.reasons.some((r) => r.key === "r_air_meh" && r.level === "warn"));
  assert.ok(meh.reasons.some((r) => r.key === "r_pm_out_meh" && r.level === "warn"));
  // Issue #24 readings (AQI 57, PM2.5 37, PM10 48): PM2.5 >= 25 (Poor), so Poor · AQI 57 in table and red chips.
  const poorPm = verdict(makeHass({ "sensor.aqi": "57", "sensor.out_pm25": "37", "sensor.out_pm10": "48" }), cfg);
  assert.equal(poorPm.outdoor.airLevel, "no");
  assert.equal(poorPm.answer, "no");
  assert.equal(poorPm.reasons.some((r) => r.key === "r_air_good"), false);
  assert.ok(poorPm.reasons.some((r) => r.key === "r_air_no" && r.level === "alert"));
  const card = await make("airing-card", cfg, makeHass({ "sensor.aqi": "57", "sensor.out_pm25": "37", "sensor.out_pm10": "48" }));
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /<span class="tc aq-no">Poor · AQI 57<\/span>/);
  assert.doesNotMatch(html, /Outdoor air is good/);
  assert.match(html, /Outdoor air is poor/);
  // Poor AQI + good PM: overall Poor.
  assert.equal(verdict(makeHass({ "sensor.aqi": "160", "sensor.out_pm25": "8", "sensor.out_pm10": "15" }), cfg).outdoor.airLevel, "no");
  // Moderate AQI + poor PM10: overall Poor.
  assert.equal(verdict(makeHass({ "sensor.aqi": "120", "sensor.out_pm25": "8", "sensor.out_pm10": "60" }), cfg).outdoor.airLevel, "no");
  // Outdoor PM alone (no air_quality sensor): table shows the assessment without an AQI number.
  const pmOnly = await make(
    "airing-card",
    { ...CONFIG, air_quality: undefined, outdoor_pm25: "sensor.out_pm25" },
    makeHass({ "sensor.out_pm25": "22" }),
  );
  assert.match(pmOnly.shadowRoot.innerHTML, /<span class="tc aq-meh">Moderate<\/span>/);
  // Opt-out (combined_outdoor_air_quality: false): keeps AQI-only level in table and chip while PM still blocks.
  const splitCfg = { ...cfg, combined_outdoor_air_quality: false };
  const split = verdict(makeHass({ "sensor.aqi": "57", "sensor.out_pm25": "37", "sensor.out_pm10": "48" }), splitCfg);
  assert.equal(split.outdoor.airLevel, "good");
  assert.equal(split.answer, "no");
  assert.ok(split.reasons.some((r) => r.key === "r_air_good"));
  const splitCard = await make("airing-card", splitCfg, makeHass({ "sensor.aqi": "57", "sensor.out_pm25": "37", "sensor.out_pm10": "48" }));
  assert.match(splitCard.shadowRoot.innerHTML, /<span class="tc aq-good">Good · AQI 57<\/span>/);
});

test("#18: pm2_5 and pm10 are aliases of outdoor_pm25 and outdoor_pm10", () => {
  const hass = extHass({ "sensor.office_pm25": "30", "sensor.out_pm25": "8", "sensor.out_pm10": "50" });
  const v = verdict(hass, { ...EXT, pm2_5: "sensor.out_pm25", pm10: "sensor.out_pm10" });
  const canonical = verdict(hass, { ...EXT, outdoor_pm25: "sensor.out_pm25", outdoor_pm10: "sensor.out_pm10" });
  assert.deepEqual(json(v), json(canonical));
  assert.equal(v.outdoor.pm25, 8);
  assert.equal(v.outdoor.pm10, 50);
  // A missing aliased sensor is reported missing, as the canonical ones.
  const gone = verdict(extHass({ "sensor.out_pm25": "unavailable" }), { ...EXT, pm2_5: "sensor.out_pm25" });
  assert.equal(gone.reasons.find((r) => r.key === "r_missing").outdoors, true);
  // The canonical name keeps winning when both are set.
  assert.equal(verdict(hass, { ...EXT, outdoor_pm25: "sensor.out_pm25", pm2_5: "sensor.nope" }).outdoor.pm25, 8);
});

test("custom binary sensors: a room that needs air, an outdoors that forbids it", () => {
  const c = { ...CONFIG, rooms: [{ name: "Hall", needs_air: "binary_sensor.hall_air" }], outdoor_unsuitable: "binary_sensor.outside_bad" };
  assert.equal(verdict(makeHass({ "binary_sensor.hall_air": "on", "binary_sensor.outside_bad": "off" }), c).answer, "yes");
  const no = verdict(makeHass({ "binary_sensor.hall_air": "on", "binary_sensor.outside_bad": "on" }), c);
  assert.equal(no.answer, "no");
  assert.ok(no.reasons.some((r) => r.key === "r_outdoor_custom"));
  assert.equal(verdict(makeHass({ "binary_sensor.hall_air": "off" }), c).answer, "none");
});

test("wind and gusts (converted to km/h), lightning", () => {
  const c = { ...CONFIG, wind: "sensor.wind", wind_gust: "sensor.gust", lightning: "sensor.last_strike" };
  const calm = { "sensor.wind": ["3", { unit_of_measurement: "m/s" }], "sensor.gust": "20", "sensor.last_strike": new Date(NOW - 3 * 3600000).toISOString() };
  assert.equal(verdict(makeHass(calm), c).answer, "yes");
  assert.equal(verdict(makeHass({ ...calm, "sensor.wind": ["12", { unit_of_measurement: "m/s" }] }), c).answer, "meh");
  const gale = verdict(makeHass({ ...calm, "sensor.gust": "90" }), c);
  assert.deepEqual(json(gale.reasons.find((r) => r.key === "r_wind_no")), { key: "r_wind_no", level: "alert", speed: 90 });
  assert.equal(verdict(makeHass({ ...calm, "sensor.last_strike": new Date(NOW - 10 * 60000).toISOString() }), c).answer, "no");
  assert.equal(ar.arLightning(makeHass({ "binary_sensor.storm": "on" }), "binary_sensor.storm", NOW, 30), true);
});

test("pollen as words or a level attribute, the highest of a list", () => {
  const h = makeHass({ "sensor.grass": "high", "sensor.birch": ["unknown", { level: 2 }], "sensor.ragweed": "Very low" });
  assert.equal(ar.arPollen(h, ["sensor.birch", "sensor.ragweed"]), 2);
  assert.equal(ar.arPollen(h, ["sensor.grass", "sensor.birch"]), 4);
  // "high" is 4, as on the Atmo scale: not ideal, like a numeric 4; "very high" forbids opening.
  assert.equal(verdict(h, { ...CONFIG, pollen: ["sensor.grass"] }).answer, "meh");
  assert.equal(verdict(makeHass({ "sensor.pollen": "4" })).answer, "meh");
  assert.equal(verdict(makeHass({ "sensor.pollen": "very high" })).answer, "no");
});

test("missing data is told apart from good air", () => {
  const blind = verdict(makeHass({ "sensor.living_co2": "unavailable", "sensor.living_humidity": "unavailable", "sensor.living_temperature": "unavailable", "binary_sensor.living_window": "unavailable", "sensor.bedroom_co2": "unavailable", "sensor.bedroom_humidity": "unavailable" }));
  assert.equal(blind.answer, "unknown");
  const part = verdict(makeHass({ "sensor.living_co2": "700", "sensor.bedroom_co2": "unavailable", "sensor.outdoor_humidity": "unavailable" }));
  assert.equal(part.answer, "none");
  assert.deepEqual(json(part.reasons.find((r) => r.key === "r_missing")), { key: "r_missing", level: "info", rooms: ["Bedroom"], outdoors: true });
});

test("airing times by reason, cut short when not ideal", () => {
  const durations = { co2: 12, chemical: 25, short: 8 };
  assert.equal(verdict(extHass(), { ...EXT, durations }).minutes, 25);
  assert.equal(verdict(makeHass(), { ...CONFIG, durations }).minutes, 12);
  assert.equal(verdict(makeHass({ "weather.home": "rainy" }), { ...CONFIG, durations }).minutes, 8);
});

test("full card: the other readings in the tiles, the new rows, the columns and the no-data state", async () => {
  const card = await make("airing-card", { ...EXT, outdoor_pm25: "sensor.out_pm25", columns: 2 }, extHass({ "sensor.out_pm25": "4" }));
  const html = card.shadowRoot.innerHTML;
  assert.match(html.replace(/\u00a0/g, " "), /<span class="rs3"><span class="hi">Formaldehyde 114 ppb<\/span> · <span class="hi">VOC index 349<\/span> · <span>NOx index 1<\/span> · <span class="hi">IAQ 150<\/span> · <span>PM2.5 3.3 µg\/m³<\/span><\/span>/);
  assert.match(html, /Absolute humidity/);
  assert.match(html, /<span class="tl">Formaldehyde<\/span><span class="tc warn">114 ppb<\/span>/);
  assert.match(html, /<span class="tl">PM2.5<\/span><span class="tc">3.3 µg\/m³<\/span><span class="tc">4 µg\/m³<\/span>/);
  assert.match(html, /<div class="rooms" style="grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)">/);
  assert.match(html, /Stale air: Office/);
  const hidden = await make("airing-card", { ...EXT, show_details: false }, extHass());
  assert.doesNotMatch(hidden.shadowRoot.innerHTML, /class="rs3"/);
  const blind = await make("airing-card", { rooms: [{ name: "Hall", co2: "sensor.nope" }] });
  assert.match(blind.shadowRoot.innerHTML, /<span class="bpt">No data<\/span>/);
  assert.match(blind.shadowRoot.innerHTML, /No data: Hall/);
});

test("the table colours a reading only when it is a reason (room thresholds, particles cleaner outside)", async () => {
  const rooms = [{ ...EXT.rooms[0], thresholds: { hcho: 200, voc: 400, iaq: 200 } }];
  const lax = (await make("airing-card", { ...EXT, rooms }, extHass())).shadowRoot.innerHTML;
  assert.match(lax, /<span class="tl">VOC index<\/span><span class="tc">349<\/span>/);
  const dusty = { ...EXT, outdoor_pm25: "sensor.out_pm25" };
  const out = (await make("airing-card", dusty, extHass({ "sensor.office_pm25": "30", "sensor.out_pm25": "40" }))).shadowRoot.innerHTML;
  assert.match(out, /<span class="tl">PM2.5<\/span><span class="tc">30 µg\/m³<\/span>/);
  const inn = (await make("airing-card", dusty, extHass({ "sensor.office_pm25": "30", "sensor.out_pm25": "8" }))).shadowRoot.innerHTML;
  assert.match(inn, /<span class="tl">PM2.5<\/span><span class="tc warn">30 µg\/m³<\/span>/);
});

test("table: an indoor descriptive air quality sensor, the outdoor AQI named apart from Bosch's IAQ (#7)", async () => {
  const hass = makeHass({ "sensor.indoor_aq": "Slightly polluted", "sensor.aqi": "46" });
  const card = await make("airing-card", { ...CONFIG, air_quality: "sensor.aqi", indoor_air_quality: "sensor.indoor_aq" }, hass);
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /<span class="tc">Slightly polluted<\/span>/);
  assert.match(html, /Good · AQI 46/);
  // Unavailable: the indoor cell falls back to a dash, the verdict does not change.
  const off = await make("airing-card", { ...CONFIG, indoor_air_quality: "sensor.indoor_aq" }, makeHass({ "sensor.indoor_aq": "unavailable" }));
  assert.doesNotMatch(off.shadowRoot.innerHTML, /unavailable/);
});

test("an editor drawn before its language's translations were in is relabelled once they are (same config)", () => {
  const fr = ar.AR_I18N.fr;
  const saved = { ...fr };
  // The French texts not loaded yet: the table holds none of its own (English shows through).
  for (const k of Object.keys(fr)) delete fr[k];
  try {
    const ed = new (ar.customElements.get("airing-card-editor"))();
    const config = { type: "custom:airing-card", language: "fr" };
    ed.setConfig(config);
    ed.hass = makeHass();
    const form = ed.children[0];
    const first = form.schema;
    const label = form.computeLabel;
    Object.assign(fr, saved);
    // The redraw of the split translations: setConfig with the same config object.
    ed.setConfig(config);
    assert.notEqual(form.schema, first, "schema rebuilt");
    assert.notEqual(form.computeLabel, label, "label function set again");
  } finally {
    Object.assign(fr, saved);
  }
});

test("charter: no filled button, 10 px tiles", () => {
  const css = cards["airing-card"].styles.replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (sel) => css.match(new RegExp(`(?:^|[}\\s])${sel.replace(/[.()]/g, "\\$&")} \\{([^}]*)\\}`))?.[1] ?? "";
  assert.match(rule(".go"), /background: transparent;/);
  assert.match(rule(".go"), /border: 1px solid color-mix\(in srgb, var\(--c\) 60%, transparent\)/);
  assert.match(rule(".go"), /border-radius: 18px;/);
  assert.match(rule(".go"), /font-size: 13px; font-weight: 500;/);
  assert.match(rule(".rt"), /border-radius: 10px;/);
});
