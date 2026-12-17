// ── Airing ───────────────────────────────────────────────────────────────────
// Whether to air the home now, from the rooms' readings (CO₂, humidity, temperature, open windows) and the outdoors
// (temperature, humidity, air quality index, rain, pollen). Each room that needs air gives a reason to open; the
// outdoors gives reasons to wait (Meh) or not to open at all (No). The answer:
// - none: no room needs air (CO₂ and humidity under their thresholds);
// - no: a room needs air, but something outside forbids it (poor air, high pollen, a storm, a heat wave);
// - meh: a room needs air and the outdoors is not ideal (moderate air, pollen, rain, warmer outside): a short airing;
// - yes: a room needs air and nothing outside is against it.
// Rooms come from the `rooms` list of the config, or from Smart Comfort's room sensors (their readings are in their
// attributes), and the outdoors from its own options, or from Smart Comfort's alerts sensor.
// Besides CO₂ and humidity, a room can give chemical readings (formaldehyde, TVOC, VOC / NOx index, IAQ), particles (PM1 to
// PM10, a reason only when the air outside holds fewer) and a binary sensor of its own saying it needs air; the
// outdoors can add wind and gusts, particles, lightning and a binary sensor saying it is unsuitable.

// The thresholds, each one overridable in the config's `thresholds`. `aqi_meh` / `aqi_no` depend on the index's
// scale when unset: a European-style index (1 to 6, Atmo France) or a US-style AQI (0 to 500, WAQI).
// Indoors: formaldehyde in µg/m³ (WHO: 100), TVOC in µg/m³ (German UBA's precautionary RW I: 1000), the Sensirion
// VOC / NOx indexes (100 / 1 on average), Bosch's IAQ (151: moderately polluted), PM2.5 / PM10 in µg/m³ (WHO 24 h:
// 15 / 45); PM1 and PM4 only count with a threshold set.
// Outdoors: particles in µg/m³ (Atmo / EAQI levels 3 and 4: PM2.5 at 20 / 25, PM10 at 40 / 50), wind and gusts in
// km/h, and how long a lightning strike is recent (min).
export const AR_THRESHOLDS = {
  co2: 1000,
  co2_high: 1400,
  humidity: 65,
  hcho: 100,
  tvoc: 1000,
  voc: 250,
  nox: 20,
  iaq: 150,
  pm25: 15,
  pm10: 45,
  pollen_meh: 3,
  pollen_no: 5,
  heat: 30,
  warm_indoor: 25,
  cold: 5,
  rain_soon: 30,
  out_pm25_meh: 20,
  out_pm25_no: 25,
  out_pm10_meh: 40,
  out_pm10_no: 50,
  wind_meh: 40,
  wind_no: 60,
  gust_meh: 60,
  gust_no: 80,
  lightning_recent: 30,
};
// A room's chemical readings and its particles, in the order they are shown.
export const AR_CHEM = ["hcho", "tvoc", "voc", "nox", "iaq"];
export const AR_PM = ["pm1", "pm25", "pm4", "pm10"];
// Every reading a room of the config can have (an entity id each).
export const AR_READINGS = ["co2", "humidity", "temperature", ...AR_CHEM, ...AR_PM];
// Pollen levels given as text, on the same 0 to 6 scale as the numeric ones (Atmo: 4 high, 5 very high, 6 extreme), so
// that a word and its number give the same answer.
export const AR_POLLEN_TEXT = { none: 0, very_low: 1, low: 2, moderate: 3, medium: 3, high: 4, very_high: 5, extreme: 6 };
export const AR_AQI = { index: { meh: 3, no: 4 }, aqi: { meh: 101, no: 151 } };
// Weather conditions that forbid opening, and those that only make it a short airing.
export const AR_STORM = ["pouring", "lightning", "lightning-rainy", "hail", "exceptional"];
export const AR_RAIN = ["rainy", "snowy", "snowy-rainy"];

// A number from an entity's state (or one of its attributes), null when unknown or unavailable.
export const arNum = (hass, id, attr) => {
  if (!id) return null;
  const st = hass.states[id];
  if (!st) return null;
  const v = attr ? st.attributes?.[attr] : st.state;
  if (v == null || v === "" || ["unavailable", "unknown", "none"].includes(String(v).toLowerCase())) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// The unit of an entity, lower case ("" when it has none).
// A sensor's unit, lower case, the Greek mu read as the micro sign and m3 as m³ (µg/m3, μg/m³, ug/m³ alike).
const arUnit = (hass, id) =>
  String(hass.states[id]?.attributes?.unit_of_measurement || "")
    .trim()
    .toLowerCase()
    .replace(/μ/g, "µ")
    .replace(/^ug\//, "µg/")
    .replace(/m3$/, "m³");

// Formaldehyde in µg/m³, whatever its unit (ppb and ppm at 25 °C: 1 ppb = 1.23 µg/m³).
export const arHcho = (hass, id) => {
  const v = arNum(hass, id);
  if (v == null) return null;
  const u = arUnit(hass, id);
  return u === "ppb" ? v * 1.23 : u === "ppm" ? v * 1230 : u === "mg/m³" ? v * 1000 : v;
};

// Total VOC in µg/m³, whatever its unit: ppb and ppm are read as toluene (MW 92.14) at 25 °C, 1 ppb = 3.76 µg/m³.
export const arTvoc = (hass, id) => {
  const v = arNum(hass, id);
  if (v == null) return null;
  const u = arUnit(hass, id);
  return u === "ppb" ? v * 3.76 : u === "ppm" ? v * 3760 : u === "mg/m³" ? v * 1000 : v;
};

// A speed in km/h, whatever its unit (m/s, mph, knots; km/h when unset).
export const arSpeed = (hass, id) => {
  const v = arNum(hass, id);
  if (v == null) return null;
  const u = arUnit(hass, id);
  return u === "m/s" ? v * 3.6 : u === "mph" ? v * 1.609 : u === "kn" || u === "kt" ? v * 1.852 : v;
};

// A pollen level: a number, a word (none, low, medium, high…) or the `level` attribute; the highest of a list.
export const arPollen = (hass, ids) => {
  const list = (Array.isArray(ids) ? ids : ids ? [ids] : [])
    .map((id) => {
      const n = arNum(hass, id) ?? arNum(hass, id, "level");
      if (n != null) return n;
      const w = String(hass.states[id]?.state ?? "").toLowerCase().replace(/[\s-]+/g, "_");
      return w in AR_POLLEN_TEXT ? AR_POLLEN_TEXT[w] : null;
    })
    .filter((v) => v != null);
  return list.length ? Math.max(...list) : null;
};

// Lightning: a binary sensor on, a timestamp of the last strike, or a sensor (count, distance…) updated with a value
// above 0, within `recent` minutes. null when no source is set or it is unavailable.
export const arLightning = (hass, id, now, recent) => {
  const s = id && hass.states[id];
  if (!s || ["unavailable", "unknown", ""].includes(s.state)) return null;
  if (id.startsWith("binary_sensor.")) return s.state === "on";
  const n = Number(s.state);
  const at = Number.isFinite(n) ? (n > 0 ? Date.parse(s.last_updated || s.last_changed) : Number.NaN) : Date.parse(s.state);
  return Number.isFinite(at) && now - at <= recent * 60000;
};

// A binary sensor: true when on, false when off, null when unset or unavailable.
const arFlag = (hass, id) => {
  const s = id && hass.states[id]?.state;
  return s === "on" ? true : s === "off" ? false : null;
};

// Grams of water per m³ of air at `t` °C and `rh` % (Magnus formula): opening a window only dries a room when the
// air outside holds less water, whatever its relative humidity.
export const arAbsHumidity = (t, rh) => (6.112 * Math.exp((17.67 * t) / (t + 243.5)) * rh * 2.1674) / (273.15 + t);

// The air quality index's scale from its value: up to 10, a European-style index; above, a US-style AQI.
export const arAqiScale = (v) => (v <= 10 ? "index" : "aqi");

// An open window: a binary sensor on (one id or a list), or Smart Comfort's `open` attribute (a list or a boolean).
export const arOpen = (hass, ids) => {
  const list = Array.isArray(ids) ? ids : ids ? [ids] : [];
  const known = list.map((id) => hass.states[id]?.state).filter((v) => v === "on" || v === "off");
  if (!known.length) return null;
  return known.includes("on");
};

// "storm", "now", "soon" (with its minutes), "dry" or null (no rain source): from the weather's condition and the
// `rain` entity — a binary sensor (on: raining), a next-rain timestamp (Météo-France) or a rain rate.
export const arRain = (hass, c, now, soon) => {
  const w = c.weather && hass.states[c.weather]?.state;
  if (AR_STORM.includes(w)) return { kind: "storm" };
  const r = c.rain && hass.states[c.rain];
  let kind = AR_RAIN.includes(w) ? "now" : null;
  if (!kind && r && !["unavailable", "unknown", ""].includes(r.state)) {
    if (c.rain.startsWith("binary_sensor.")) kind = r.state === "on" ? "now" : "dry";
    // A rain rate is what falls now, not a forecast: it keeps its value for the chip.
    else if (Number.isFinite(Number(r.state))) {
      if (Number(r.state) > 0) return { kind: "now", rate: Number(r.state), unit: r.attributes?.unit_of_measurement || "" };
      kind = "dry";
    }
    else {
      const t = Date.parse(r.state);
      if (Number.isFinite(t)) {
        const min = Math.round((t - now) / 60000);
        if (min <= 0) kind = "now";
        else if (min <= soon) return { kind: "soon", min };
        else kind = "dry";
      }
    }
  }
  if (kind) return { kind };
  return w || r ? { kind: "dry" } : null;
};

// Smart Comfort's room sensors (enum sensors of the smart_comfort platform with a `room_name`): one room each, its
// readings from the attributes (CO₂, humidity, temperature, TVOC, formaldehyde).
export const arSmartRooms = (hass) =>
  Object.keys(hass.states)
    .filter((id) => id.startsWith("sensor.") && hass.entities?.[id]?.platform === "smart_comfort" && hass.states[id].attributes?.room_name != null)
    .map((id) => {
      const a = hass.states[id].attributes;
      const open = Array.isArray(a.open) ? a.open.length > 0 : a.open == null ? null : !!a.open;
      // TVOC and formaldehyde: already in µg/m³ (Smart Comfort converts its sensors' units).
      const tvoc = arAttr(a.tvoc);
      const hcho = arAttr(a.hcho);
      return {
        id,
        name: a.room_name,
        roomId: a.room_id ?? null,
        co2: arAttr(a.co2),
        humidity: arAttr(a.humidity),
        temperature: arAttr(a.temperature),
        tvoc,
        tvocRaw: tvoc,
        tvocUnit: "µg/m³",
        hcho,
        hchoRaw: hcho,
        hchoUnit: "µg/m³",
        open,
      };
    });

const arAttr = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));

// Smart Comfort's alerts sensor (its outdoor readings), when present.
export const arSmartOutdoor = (hass) => {
  const id = Object.keys(hass.states).find((i) => hass.entities?.[i]?.platform === "smart_comfort" && "outdoor_temperature" in (hass.states[i].attributes || {}));
  if (!id) return {};
  const a = hass.states[id].attributes;
  return { temperature: arAttr(a.outdoor_temperature), air: arAttr(a.outdoor_air_quality) };
};

// A room of the config: { name, co2, humidity, temperature, hcho, tvoc, voc, nox, iaq, pm1, pm25, pm4, pm10, window,
// needs_air, thresholds } (entity ids; window one or a list; thresholds its own, over the card's). `missing`: a
// reading set but unavailable; `hchoRaw` / `hchoUnit` and `tvocRaw` / `tvocUnit`: formaldehyde and TVOC as their
// sensor gives them (compared in µg/m³, shown in their own unit).
export const arRoom = (hass, r) => {
  const id = AR_READINGS.map((k) => r[k]).find(Boolean) || (Array.isArray(r.window) ? r.window[0] : r.window) || r.needs_air || null;
  const name = r.name || (id && hass.states[id]?.attributes?.friendly_name) || id || "";
  const room = { id, name, open: arOpen(hass, r.window), custom: arFlag(hass, r.needs_air), thresholds: r.thresholds, missing: [] };
  for (const k of ["hcho", "tvoc"]) {
    room[`${k}Raw`] = arNum(hass, r[k]);
    room[`${k}Unit`] = hass.states[r[k]]?.attributes?.unit_of_measurement || "µg/m³";
  }
  for (const k of AR_READINGS) {
    room[k] = k === "hcho" ? arHcho(hass, r[k]) : k === "tvoc" ? arTvoc(hass, r[k]) : arNum(hass, r[k]);
    if (r[k] && room[k] == null) room.missing.push(k);
  }
  if (r.needs_air && room.custom == null) room.missing.push("needs_air");
  return room;
};

// `excluded_areas`: a room left out when one of the list (area ids or names, any case) is its name, its Smart Comfort
// room id, or the area of its entity (the entity's own area or its device's), by id or by name.
const arKey = (v) => String(v ?? "").trim().toLowerCase();
export const arExcluded = (hass, c, room) => {
  const list = (Array.isArray(c.excluded_areas) ? c.excluded_areas : c.excluded_areas ? [c.excluded_areas] : []).map(arKey).filter(Boolean);
  if (!list.length) return false;
  const ent = room.id ? hass.entities?.[room.id] : null;
  const area = ent?.area_id || (ent?.device_id && hass.devices?.[ent.device_id]?.area_id) || null;
  const keys = [room.name, room.roomId, area, area && hass.areas?.[area]?.name].map(arKey).filter(Boolean);
  return keys.some((k) => list.includes(k));
};

// Every room: the config's, then Smart Comfort's (with `smart_comfort: auto` only when the config lists none), less
// those of `excluded_areas`.
export const arRooms = (hass, c) => {
  const own = (c.rooms || []).map((r) => arRoom(hass, r));
  const sc = c.smart_comfort === true || (c.smart_comfort !== false && !own.length) ? arSmartRooms(hass) : [];
  const names = new Set(own.map((r) => r.name));
  return [...own, ...sc.filter((r) => !names.has(r.name))].filter((r) => !arExcluded(hass, c, r));
};

const arMean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const arMax = (list) => (list.length ? Math.max(...list) : null);

// The whole verdict: { answer, minutes, rooms (each with its level and reasons), reasons (chips), indoor, outdoor }.
// `answer` is "unknown" when rooms are set but none of them gives a reading.
export const arEvaluate = (hass, c, now) => {
  const t = { ...AR_THRESHOLDS, ...(c.thresholds || {}) };
  const sco = arSmartOutdoor(hass);
  // `pm2_5` and `pm10` (#18): the names asked in the issue, kept as aliases of `outdoor_pm25` and `outdoor_pm10`.
  const pm25Id = c.outdoor_pm25 ?? c.pm2_5;
  const pm10Id = c.outdoor_pm10 ?? c.pm10;
  const out = {
    temperature: arNum(hass, c.outdoor_temperature) ?? sco.temperature ?? null,
    humidity: arNum(hass, c.outdoor_humidity),
    air: arNum(hass, c.air_quality) ?? sco.air ?? null,
    pollen: arPollen(hass, c.pollen),
    pm25: arNum(hass, pm25Id),
    pm10: arNum(hass, pm10Id),
    wind: arSpeed(hass, c.wind),
    gust: arSpeed(hass, c.wind_gust),
  };
  out.rain = arRain(hass, c, now, t.rain_soon);
  out.lightning = arLightning(hass, c.lightning, now, t.lightning_recent);
  out.unsuitable = arFlag(hass, c.outdoor_unsuitable);
  out.abs = out.temperature != null && out.humidity != null ? arAbsHumidity(out.temperature, out.humidity) : null;
  // An outdoor source set but unavailable (the rain's, weather's and lightning's states are words or times).
  const outMissing =
    ["outdoor_temperature", "outdoor_humidity", "air_quality", "wind", "wind_gust"].some((k) => c[k] && arNum(hass, c[k]) == null) ||
    (pm25Id && out.pm25 == null) ||
    (pm10Id && out.pm10 == null) ||
    (c.pollen && out.pollen == null) ||
    (c.outdoor_unsuitable && out.unsuitable == null) ||
    ["weather", "rain", "lightning"].some((k) => c[k] && ["unavailable", undefined].includes(hass.states[c[k]]?.state));
  const rooms = arRooms(hass, c);
  const known = (k) => rooms.map((r) => r[k]).filter((v) => v != null);
  const meanT = arMean(known("temperature"));
  for (const r of rooms) {
    r.abs = r.humidity != null && (r.temperature ?? meanT) != null ? arAbsHumidity(r.temperature ?? meanT, r.humidity) : null;
  }
  const indoor = { co2: arMax(known("co2")), humidity: arMax(known("humidity")), temperature: meanT, abs: arMax(known("abs")) };
  for (const k of [...AR_CHEM, ...AR_PM]) indoor[k] = arMax(known(k));
  // Formaldehyde and TVOC shown as the sensor of the room with the most gives them.
  for (const k of ["hcho", "tvoc"]) {
    const top = indoor[k] != null ? rooms.find((r) => r[k] === indoor[k]) : null;
    if (top) Object.assign(indoor, { [`${k}Raw`]: top[`${k}Raw`], [`${k}Unit`]: top[`${k}Unit`] });
  }
  for (const r of rooms) {
    const rt = { ...t, ...(r.thresholds || {}) };
    r.needs = [];
    r.over = [];
    if (r.co2 != null && r.co2 >= rt.co2) r.needs.push("co2");
    // Humid: only a reason when the air outside would dry the room (or nothing says it would not).
    if (r.humidity != null && r.humidity >= rt.humidity && (out.abs == null || r.abs == null || out.abs < r.abs)) r.needs.push("humid");
    r.wetter = r.humidity != null && r.humidity >= rt.humidity && !r.needs.includes("humid");
    for (const k of AR_CHEM) if (r[k] != null && rt[k] != null && r[k] >= rt[k]) r.over.push(k);
    if (r.over.length) r.needs.push("chem");
    // Particles: only a reason when the air outside holds fewer of the same size (or is not measured).
    const pm = AR_PM.filter((k) => r[k] != null && rt[k] != null && r[k] >= rt[k]);
    const cleaner = pm.filter((k) => (k === "pm1" || k === "pm25" ? out.pm25 : out.pm10) == null || r[k] > (k === "pm1" || k === "pm25" ? out.pm25 : out.pm10));
    if (cleaner.length) {
      r.needs.push("pm");
      r.over.push(...cleaner);
    }
    r.dustier = pm.length > 0 && !cleaner.length;
    if (r.custom) r.needs.push("custom");
    r.co2High = r.co2 != null && r.co2 >= rt.co2_high;
    const readings = AR_READINGS.some((k) => r[k] != null) || r.open != null || r.custom != null;
    r.level = !readings ? "na" : r.open ? "open" : r.needs.length ? "air" : "ok";
  }
  const reasons = [];
  const infos = [];
  const names = (need) => rooms.filter((r) => r.needs.includes(need)).map((r) => r.name);
  for (const [need, key] of [
    ["co2", "r_co2"],
    ["humid", "r_humid"],
    ["chem", "r_chem"],
    ["pm", "r_pm"],
    ["custom", "r_custom"],
  ])
    if (names(need).length) reasons.push({ key, level: "warn", rooms: names(need) });
  if (rooms.some((r) => r.wetter)) infos.push({ key: "r_wetter", level: "info" });
  if (rooms.some((r) => r.dustier)) infos.push({ key: "r_dustier", level: "info" });
  const blockers = [];
  const cautions = [];
  if (out.unsuitable) blockers.push({ key: "r_outdoor_custom", level: "alert" });
  const pmNo = (out.pm25 != null && out.pm25 >= t.out_pm25_no) || (out.pm10 != null && out.pm10 >= t.out_pm10_no);
  const pmMeh = (out.pm25 != null && out.pm25 >= t.out_pm25_meh) || (out.pm10 != null && out.pm10 >= t.out_pm10_meh);
  const pmLevel = pmNo ? "no" : pmMeh ? "meh" : out.pm25 != null || out.pm10 != null ? "good" : null;
  let aqiLevel = null;
  if (out.air != null) {
    const scale = arAqiScale(out.air);
    const meh = t.aqi_meh ?? AR_AQI[scale].meh;
    const no = t.aqi_no ?? AR_AQI[scale].no;
    aqiLevel = out.air >= no ? "no" : out.air >= meh ? "meh" : "good";
  }
  const levels = c.combined_outdoor_air_quality !== false ? [aqiLevel, pmLevel].filter(Boolean) : aqiLevel ? [aqiLevel] : [];
  if (levels.length) {
    const rank = { good: 0, meh: 1, no: 2 };
    out.airLevel = levels.reduce((a, b) => (rank[b] > rank[a] ? b : a));
    const key = `r_air_${out.airLevel}`;
    (out.airLevel === "no" ? blockers : out.airLevel === "meh" ? cautions : infos).push({
      key,
      level: out.airLevel === "no" ? "alert" : out.airLevel === "meh" ? "warn" : "ok",
    });
  }
  if (pmNo) blockers.push({ key: "r_pm_out_no", level: "alert" });
  else if (pmMeh) cautions.push({ key: "r_pm_out_meh", level: "warn" });
  if (out.pollen != null && out.pollen >= t.pollen_meh) {
    const high = out.pollen >= t.pollen_no;
    (high ? blockers : cautions).push({ key: high ? "r_pollen_no" : "r_pollen_meh", level: high ? "alert" : "warn" });
  }
  const rain = out.rain?.kind;
  if (rain === "storm") blockers.push({ key: "r_storm", level: "alert" });
  else if (out.lightning) blockers.push({ key: "r_lightning", level: "alert" });
  if (rain === "now") cautions.push(out.rain.rate != null ? { key: "r_rain_rate", level: "warn", rate: out.rain.rate, unit: out.rain.unit } : { key: "r_rain", level: "warn" });
  else if (rain === "soon") cautions.push({ key: "r_rain_soon", level: "warn", min: out.rain.min });
  else if (rain === "dry") infos.push({ key: "r_dry", level: "info" });
  const windNo = (out.wind != null && out.wind >= t.wind_no) || (out.gust != null && out.gust >= t.gust_no);
  const windMeh = (out.wind != null && out.wind >= t.wind_meh) || (out.gust != null && out.gust >= t.gust_meh);
  if (windNo) blockers.push({ key: "r_wind_no", level: "alert", speed: Math.max(out.wind ?? 0, out.gust ?? 0) });
  else if (windMeh) cautions.push({ key: "r_wind_meh", level: "warn" });
  const inT = indoor.temperature;
  if (out.temperature != null && inT != null && out.temperature > inT) {
    if (out.temperature >= t.heat) blockers.push({ key: "r_hot", level: "alert", temp: out.temperature });
    else if (inT >= t.warm_indoor) cautions.push({ key: "r_warm", level: "warn" });
  }
  const cold = out.temperature != null && out.temperature < t.cold;
  if (cold) infos.push({ key: "r_cold", level: "info" });
  // Data set but unavailable: said, so that a missing sensor never reads as good air.
  const missing = rooms.filter((r) => r.missing?.length).map((r) => r.name);
  if (missing.length || outMissing) infos.push({ key: "r_missing", level: "info", rooms: missing, outdoors: outMissing });
  const open = rooms.filter((r) => r.open).map((r) => r.name);
  const needs = rooms.some((r) => r.needs.length);
  const blind = rooms.length > 0 && rooms.every((r) => r.level === "na");
  const answer = blind ? "unknown" : !needs ? "none" : blockers.length ? "no" : cautions.length ? "meh" : "yes";
  const minutes = answer === "yes" || answer === "meh" ? arMinutes(c, rooms, cold || answer === "meh") : 0;
  return { answer, minutes, rooms, reasons: [...reasons, ...blockers, ...cautions, ...infos], indoor, outdoor: out, open };
};

// The advised time: the longest of the reasons' durations (`durations`: co2, co2_high, humid, chemical, particles,
// custom — `duration` each by default, 5 more for co2_high), cut to `durations.short` (5) when `short` (not ideal
// outside, or cold).
export const arMinutes = (c, rooms, short) => {
  const base = Math.max(1, Math.round(Number(c.duration) || 10));
  const d = { co2: base, co2_high: base + 5, humid: base, chemical: base, particles: base, custom: base, short: 5, ...(c.durations || {}) };
  const of = { co2: "co2", humid: "humid", chem: "chemical", pm: "particles", custom: "custom" };
  const list = rooms.flatMap((r) => [...r.needs.map((n) => d[of[n]]), ...(r.co2High ? [d.co2_high] : [])]).map(Number).filter((v) => Number.isFinite(v) && v > 0);
  let minutes = Math.round(list.length ? Math.max(...list) : base);
  if (short) minutes = Math.min(minutes, Math.max(1, Math.round(Number(d.short) || 5)));
  return minutes;
};

// The airing under way: a timer helper running, or the card's own countdown. { left (min), until (ms) } or null.
export const arTimer = (hass, c, local, now) => {
  const st = c.timer && hass.states[c.timer];
  if (st) {
    if (st.state !== "active") return null;
    const until = Date.parse(st.attributes?.finishes_at);
    return Number.isFinite(until) && until > now ? { until, left: Math.ceil((until - now) / 60000) } : null;
  }
  return local && local > now ? { until: local, left: Math.ceil((local - now) / 60000) } : null;
};

// The Intl formats, made once per language and options (a render formats many numbers).
export const arIntlCache = new Map();
export const arIntl = (lang, opts) => {
  const key = `${lang}|${JSON.stringify(opts)}`;
  if (!arIntlCache.has(key)) arIntlCache.set(key, new Intl.NumberFormat(lang, opts));
  return arIntlCache.get(key);
};
