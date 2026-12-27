/**
 * airing-card / airing-mini-card: whether to air the home now. The rooms' CO₂ and humidity give the reasons to open,
 * the outdoors (air quality, pollen, rain, temperature) the reasons to wait: Yes, Meh (a short airing), No, or No need.
 * The advised time, the reasons as chips, the indoor / outdoor table, each room's state and a button that times the
 * airing (a timer helper, or the card's own countdown).
 * https://github.com/juju35/ha-airing-card
 */

// Icon of each answer, and of the airing under way.
const AR_ICONS = { yes: "mdi:window-open-variant", meh: "mdi:window-open-variant", no: "mdi:window-closed-variant", none: "mdi:window-closed-variant", airing: "mdi:weather-windy", unknown: "mdi:help-circle-outline" };
// A room tile's icon, by its state.
const AR_ROOM_ICONS = {
  co2: "mdi:molecule-co2",
  humid: "mdi:water-percent",
  chem: "mdi:flask-outline",
  pm: "mdi:blur",
  custom: "mdi:fan",
  open: "mdi:window-open-variant",
  ok: "mdi:leaf",
  na: "mdi:help-circle-outline",
};
// One loop of the banner's animations (s): the curtains sway once, the breeze crosses the window once.
const AR_LOOP = 3;
// How often the card is drawn again while an airing is timed (ms): the minutes left.
const AR_TICK = 30 * 1000;

// The status pill's place, decided by measurement after each render and each new width (the same rule on every
// card): on the title row, right after the title, only when the whole title and the pill's whole label fit there;
// otherwise on its own line under the subtitle (clamped to one line). When the label is still cut there, or the text
// block leaves the banner or runs over its ground strip, the pill keeps its dot alone, on the title row (its label
// stays in title and aria-label). A card of 200 px or less shows the dot alone anyway (CSS), beside the title.
// A text's whole width (px, fractional), cut or not: its text measured by a range, which neither the ellipsis nor the
// box clips — scrollWidth and clientWidth are whole pixels, so a text cut by less than one went unseen.
const arTextWidth = (el) => {
  let w = 0;
  try {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    w = range.getBoundingClientRect().width;
  } catch {
    // No range (an old engine): the box's measures below.
  }
  return Math.max(w, el.scrollWidth > el.clientWidth ? el.scrollWidth : el.getBoundingClientRect().width);
};
const arPlacePill = (head, row, ground) => {
  if (!head) return;
  head.removeAttribute("data-wrap");
  head.removeAttribute("data-dot");
  const pill = row.querySelector(":scope > .bpill, :scope > .pill");
  const text = pill?.querySelector(".bpt, .pt");
  if (!text?.getBoundingClientRect || text.getBoundingClientRect().width <= 1) return;
  const name = row.querySelector(".title");
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
  const title = name ? arTextWidth(name) + gap : 0;
  if (title + pill.getBoundingClientRect().width <= row.getBoundingClientRect().width + 0.05) return;
  head.setAttribute("data-wrap", "");
  const box = row.parentElement.getBoundingClientRect();
  const frame = head.getBoundingClientRect();
  const out = ground && (box.bottom > ground.getBoundingClientRect().top + 0.5 || box.top < frame.top - 0.5);
  if (arTextWidth(text) > text.getBoundingClientRect().width + 0.05 || out) {
    head.removeAttribute("data-wrap");
    head.setAttribute("data-dot", "");
  }
};

// `smart_comfort`: auto (the default), true / on, false / off.
const arSmartMode = (v) => ({ true: true, on: true, false: false, off: false })[String(v)] ?? "auto";

// ── Card ─────────────────────────────────────────────────────────────────────
class AiringCard extends RcCard {
  static tag = "airing-card";
  static i18n = AR_I18N;
  static defaults = {
    illustration: true,
    illustration_theme: "auto",
    show_subtitle: true,
    show_table: true,
    show_rooms: true,
    show_details: true,
    combined_outdoor_air_quality: true,
    animations: true,
    duration: 10,
    smart_comfort: "auto",
  };

  // Smart Comfort's rooms when it is installed (nothing to write then); else the CO₂ sensors of the home, one room
  // each, and its first weather entity.
  static getStubConfig(hass) {
    if (!hass || arSmartRooms(hass).length) return {};
    const ids = Object.keys(hass.states);
    const rooms = ids
      .filter((id) => id.startsWith("sensor.") && hass.states[id].attributes?.device_class === "carbon_dioxide")
      .slice(0, 3)
      .map((co2) => {
        const area = hass.entities?.[co2]?.area_id;
        return { name: hass.areas?.[area]?.name || hass.states[co2].attributes.friendly_name || co2, co2 };
      });
    const weather = ids.find((id) => id.startsWith("weather."));
    return { ...(rooms.length ? { rooms } : {}), ...(weather ? { weather } : {}) };
  }

  getCardSize() {
    return 6;
  }

  connectedCallback() {
    super.connectedCallback?.();
    this._timer ??= setInterval(() => {
      if (!this._items?.timer) return;
      this._sig = null;
      this._render();
    }, AR_TICK);
    // A new width: the status pill is fitted again (in the next frame, and only for a new width).
    if (typeof ResizeObserver !== "function") return;
    this._resize ??= new ResizeObserver((entries) => {
      // The exact width: a CSS breakpoint crossed by a fraction of a pixel changes the header too.
      const w = entries.at(-1).contentRect.width;
      if (w === this._fitWidth) return;
      this._fitWidth = w;
      cancelAnimationFrame(this._fitFrame);
      this._fitFrame = requestAnimationFrame(() => this._fitPill());
    });
    this._resize.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback?.();
    clearInterval(this._timer);
    this._timer = undefined;
    this._resize?.disconnect();
    this._fitWidth = undefined;
    if (this._fitFrame) cancelAnimationFrame(this._fitFrame);
  }

  _collect() {
    const c = { ...this._config, smart_comfort: arSmartMode(this._config.smart_comfort) };
    const now = Date.now();
    const m = arEvaluate(this._hass, c, now);
    m.timer = arTimer(this._hass, c, this._local, now);
    m.state = m.timer ? "airing" : m.answer;
    m.name = c.title || this._t("title");
    return m;
  }

  _night() {
    const theme = this._config.illustration_theme;
    if (theme === "night" || theme === "day") return theme === "night";
    return this._dark();
  }

  _dark() {
    return !!this._hass.themes?.darkMode;
  }

  _animate() {
    if (this._config.animations === false) return false;
    try {
      return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return true;
    }
  }

  _num(v, digits = 0) {
    try {
      return arIntl(this._lang(), { maximumFractionDigits: digits }).format(v);
    } catch {
      return String(Math.round(v));
    }
  }

  _ppm(v) {
    return `${this._num(v)} ppm`;
  }

  _pct(v) {
    try {
      return arIntl(this._lang(), { style: "unit", unit: "percent", maximumFractionDigits: 0 }).format(v);
    } catch {
      return `${Math.round(v)}%`;
    }
  }

  // Particles, in µg/m³.
  _ug(v) {
    return `${this._num(v, v < 10 ? 1 : 0)} µg/m³`;
  }

  // Absolute humidity, in g/m³.
  _gm3(v) {
    return `${this._num(v, 1)} g/m³`;
  }

  // A concentration (formaldehyde, TVOC) in its sensor's unit.
  _conc(v, unit) {
    return `${this._num(v, v < 10 ? 1 : 0)} ${unit}`;
  }

  // A speed, in km/h.
  _kmh(v) {
    return `${this._num(v)} km/h`;
  }

  _deg(v) {
    try {
      return arIntl(this._lang(), { style: "unit", unit: "celsius", maximumFractionDigits: 1 }).format(v);
    } catch {
      return `${v}°C`;
    }
  }

  // A reason chip's text.
  _reason(r) {
    const rooms = [...(r.rooms || []), ...(r.outdoors ? [this._t("outdoors")] : [])].join(", ");
    const v = r.speed != null ? this._kmh(r.speed) : r.rate != null ? `${this._num(r.rate, 1)}${r.unit ? ` ${r.unit}` : ""}` : "";
    return this._t(r.key, { rooms, n: r.min, t: r.temp != null ? this._deg(r.temp) : "", v });
  }

  // The subtitle and the pill: what to do now.
  _sub(m) {
    if (m.state === "airing") return this._t("sub_airing", { n: m.timer.left });
    if (m.state === "yes") return this._t("sub_yes", { n: m.minutes });
    if (m.state === "meh") return this._t("sub_meh", { n: m.minutes });
    return this._t(`sub_${m.state}`);
  }

  // The illustrated header: the badge, the title, `sub` and the pill on the left, the window at the right, a 10 px
  // floor strip edge to edge. `scene`: the window's drawing.
  _banner(m, sub, scene, pill) {
    const c = this._config;
    const nav = c.navigation_path;
    const night = this._night();
    const chip = `<span class="bpill" title="${rcEsc(pill)}" aria-label="${rcEsc(pill)}"><span class="bdot"></span><span class="bpt">${rcEsc(pill)}</span></span>`;
    return `
      <div class="banner${night ? " night" : ""}">
        <div class="head${nav ? " nav" : ""}"${nav ? ' role="link" tabindex="0"' : ""}>
          <div class="badge"><ha-icon icon="${AR_ICONS[m.state]}"></ha-icon></div>
          <div class="tt"><div class="trow"><div class="title">${rcEsc(m.name)}</div>${chip}</div>${sub}</div>
        </div>
        <svg class="room" viewBox="200 0 230 80" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${scene}</svg>
        <div class="ground"></div>
      </div>`;
  }

  _scene(m) {
    return airingRoom({
      night: this._night(),
      open: ["meh", "yes", "airing"].includes(m.state),
      wide: m.state === "airing",
      rain: ["now", "storm"].includes(m.outdoor.rain?.kind),
      haze: m.outdoor.airLevel === "no",
      mark: { no: "no", meh: "short" }[m.state],
      loop: this._animate() ? AR_LOOP : 0,
    });
  }

  // A pill on a line of its own leaves it for a moment to be measured: the card keeps the height it had before the
  // drawing meanwhile, or a page scrolled to its end would move up.
  _fitPill() {
    const { style } = this;
    if (style) style.minHeight = `${this._fitHeight || 0}px`;
    this._measurePill();
    if (!style) return;
    style.minHeight = "";
    this._fitHeight = this.offsetHeight;
  }

  // The status pill's place, on the banner and on the classic header (see arPlacePill).
  _measurePill() {
    for (const row of this.shadowRoot?.querySelectorAll?.(".trow") || []) {
      const banner = row.closest(".banner");
      arPlacePill(banner || row.closest(".head"), row, banner?.querySelector(".ground"));
    }
    fitScene(this.shadowRoot, ".trow > .title, .subt, .bpill", 0.5);
  }

  // The indoor / outdoor table: a row per reading known on either side.
  _table(m) {
    const i = m.indoor;
    const o = m.outdoor;
    // A reading is in colour when it is a reason for a room (its own thresholds, particles only when cleaner outside).
    const need = { co2: "co2", humidity: "humid" };
    const over = (k) => (m.rooms.some((r) => (need[k] ? r.needs?.includes(need[k]) : r.over?.includes(k))) ? "warn" : "");
    // The outdoor index keeps its scale's name (AQI 0–500) so that it is not read as Bosch's IAQ (#7).
    const aqi = o.air != null ? (arAqiScale(o.air) === "aqi" ? `AQI ${this._num(o.air)}` : this._num(o.air)) : null;
    const aq = o.airLevel ? [this._t(`aq_${o.airLevel}`), aqi].filter(Boolean).join(" · ") : null;
    // Indoors: a descriptive sensor shown as Home Assistant words it (display only, never in the verdict).
    const ia = this._stateText(this._config.indoor_air_quality);
    const fmt = (v, f) => (v != null ? f(v) : null);
    const rows = [
      ["row_co2", fmt(i.co2, (v) => this._ppm(v)), null, over("co2")],
      ["row_humidity", fmt(i.humidity, (v) => this._pct(v)), fmt(o.humidity, (v) => this._pct(v)), over("humidity")],
      ["row_abs_humidity", fmt(i.abs, (v) => this._gm3(v)), fmt(o.abs, (v) => this._gm3(v)), ""],
      ["row_temperature", fmt(i.temperature, (v) => this._deg(Math.round(v * 10) / 10)), fmt(o.temperature, (v) => this._deg(v)), ""],
      ["row_hcho", i.hcho != null ? this._conc(i.hchoRaw, i.hchoUnit) : null, null, over("hcho")],
      ["row_tvoc", i.tvoc != null ? this._conc(i.tvocRaw, i.tvocUnit) : null, null, over("tvoc")],
      ["row_voc", fmt(i.voc, (v) => this._num(v)), null, over("voc")],
      ["row_nox", fmt(i.nox, (v) => this._num(v)), null, over("nox")],
      ["row_iaq", fmt(i.iaq, (v) => this._num(v)), null, over("iaq")],
      ["row_pm1", fmt(i.pm1, (v) => this._ug(v)), null, over("pm1")],
      ["row_pm25", fmt(i.pm25, (v) => this._ug(v)), fmt(o.pm25, (v) => this._ug(v)), over("pm25")],
      ["row_pm4", fmt(i.pm4, (v) => this._ug(v)), null, over("pm4")],
      ["row_pm10", fmt(i.pm10, (v) => this._ug(v)), fmt(o.pm10, (v) => this._ug(v)), over("pm10")],
      ["row_air", ia, aq, ""],
      ["row_pollen", null, fmt(o.pollen, (v) => this._num(v, 1)), ""],
      ["row_wind", null, fmt(o.wind, (v) => this._kmh(v)), ""],
      ["row_gust", null, fmt(o.gust, (v) => this._kmh(v)), ""],
    ].filter((r) => r[1] != null || r[2] != null);
    if (!rows.length) return "";
    const cell = (v, cls = "") => `<span class="tc${cls ? ` ${cls}` : ""}">${v == null ? "—" : rcEsc(v)}</span>`;
    const outCls = (k) => (k === "row_air" ? ` aq-${o.airLevel}` : "");
    return `<div class="tbl" role="table">
      <span class="th"></span><span class="th">${rcEsc(this._t("indoors"))}</span><span class="th">${rcEsc(this._t("outdoors"))}</span>
      ${rows.map(([k, a, b, w]) => `<span class="tl">${rcEsc(this._t(k))}</span>${cell(a, w)}${cell(b, outCls(k).trim())}`).join("")}
    </div>`;
  }

  // An entity's state as Home Assistant shows it (translated, with its unit), or null when unset or unavailable.
  _stateText(id) {
    const st = id ? this._hass.states[id] : null;
    if (!st || ["unknown", "unavailable", ""].includes(st.state)) return null;
    return this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state;
  }

  _chips(m) {
    if (!m.reasons.length) return "";
    return `<div class="chips">${m.reasons.map((r) => `<span class="chip k-${r.level}">${rcEsc(this._reason(r))}</span>`).join("")}</div>`;
  }

  // A room's tile: its icon by state, its name, its readings and what it needs.
  _roomTile(r) {
    const icon = r.level === "open" ? AR_ROOM_ICONS.open : r.level === "air" ? AR_ROOM_ICONS[r.needs[0]] : AR_ROOM_ICONS[r.level];
    const bits = [
      r.co2 != null ? this._ppm(r.co2) : null,
      r.humidity != null ? this._pct(r.humidity) : null,
      r.temperature != null ? this._deg(r.temperature) : null,
    ].filter(Boolean);
    const what = r.level === "na" ? this._t("unavailable") : this._t(`rm_${r.level}`);
    const text = [...bits, what].join(" · ");
    // The other readings on a line of their own, those over their threshold in colour.
    const extra = this._config.show_details === false ? [] : this._details(r);
    const line = extra.length ? `<span class="rs3">${extra.map(([k, v]) => `<span${r.over?.includes(k) ? ' class="hi"' : ""}>${rcEsc(v)}</span>`).join(" · ")}</span>` : "";
    const tip = [r.name, text, ...extra.map(([, v]) => v)].join(" · ");
    return `<button class="rt lv-${r.level}"${r.id ? ` data-id="${rcEsc(r.id)}"` : ""} title="${rcEsc(tip)}">
      <span class="ri"><ha-icon icon="${icon}"></ha-icon></span>
      <span class="rx"><span class="rn">${rcEsc(r.name)}</span><span class="rs2">${rcEsc(text)}</span>${line}</span>
      <span class="rd"></span>
    </button>`;
  }

  // A room's chemical readings and particles: [key, text] each.
  _details(r) {
    // The same labels as the rows of the table, in the card's language.
    return [...AR_CHEM, ...AR_PM]
      .filter((k) => r[k] != null)
      // Non-breaking spaces: a reading never wraps inside itself.
      .map((k) => {
        const v = k === "hcho" || k === "tvoc" ? this._conc(r[`${k}Raw`], r[`${k}Unit`]) : AR_PM.includes(k) ? this._ug(r[k]) : this._num(r[k]);
        return [k, `${this._t(`row_${k}`)} ${v}`.replace(/ /g, "\u00a0")];
      });
  }

  // Under the rooms: the windows open (or closed), and the button that times the airing.
  _foot(m) {
    const windows = m.open.length ? this._t("r_open", { rooms: m.open.join(", ") }) : m.rooms.some((r) => r.open === false) ? this._t("ft_closed") : "";
    let button = "";
    if (m.state === "airing") button = `<button class="go stop" data-k="go">${rcEsc(this._t("btn_stop"))}</button>`;
    else if (m.minutes) button = `<button class="go" data-k="go">${rcEsc(this._t("btn_start", { n: m.minutes }))}</button>`;
    if (!windows && !button) return "";
    return `<div class="foot"><span class="fw">${rcEsc(windows)}</span>${button}</div>`;
  }

  _draw(m) {
    const c = this._config;
    const dark = this._dark();
    const night = this._night();
    if (!this._changed([m.state, m.minutes, m.timer?.left, m.reasons, m.rooms, m.indoor, m.outdoor, dark, night])) return;
    const sub = c.show_subtitle === false ? "" : `<div class="subt">${rcEsc(this._sub(m))}</div>`;
    const pill = this._t(`st_${m.state}`);
    const head =
      c.illustration !== false
        ? this._banner(m, sub, this._scene(m), pill)
        : `<div class="head${c.navigation_path ? " nav" : ""}"${c.navigation_path ? ' role="link" tabindex="0"' : ""}>
            <div class="badge"><ha-icon icon="${AR_ICONS[m.state]}"></ha-icon></div>
            <div class="tt"><div class="trow"><div class="title">${rcEsc(m.name)}</div><span class="pill" title="${rcEsc(pill)}"><span class="pt">${rcEsc(pill)}</span></span></div>${sub}</div>
          </div>`;
    const empty = !m.rooms.length ? `<div class="box none">${rcEsc(this._t("nothing"))}</div>` : "";
    const cols = Math.round(Number(c.columns));
    const grid = cols >= 1 && cols <= 6 ? ` style="grid-template-columns: repeat(${cols}, minmax(0, 1fr))"` : "";
    const rooms = c.show_rooms !== false && m.rooms.length ? `<div class="rooms"${grid}>${m.rooms.map((r) => this._roomTile(r)).join("")}</div>` : "";
    const body = `${empty}${c.show_table !== false ? this._table(m) : ""}${this._chips(m)}${rooms}${this._foot(m)}`;
    this._paint(m.state, head + body, "", `${dark ? " dk" : ""}`);
    this._fitPill();
  }

  _bindAfter(root) {
    for (const b of root.querySelectorAll(".rt[data-id]") || []) b.addEventListener("click", () => rcMoreInfo(this, b.dataset.id), this._on);
    root.querySelector(".go")?.addEventListener("click", (ev) => this._go(ev), this._on);
  }

  // Starts the airing (the timer helper, or the card's own countdown), or stops it.
  _go(ev) {
    ev.stopPropagation();
    const c = this._config;
    const m = this._items;
    if (c.timer) {
      if (m.state === "airing") rcCall(this._hass, "timer", "cancel", { entity_id: c.timer });
      else rcCall(this._hass, "timer", "start", { entity_id: c.timer, duration: `00:${String(m.minutes).padStart(2, "0")}:00` });
      return;
    }
    this._local = m.state === "airing" ? null : Date.now() + m.minutes * 60000;
    this._sig = null;
    this._render();
  }

  static styles = `
    ha-card { --c: var(--rc-idle); }
    ha-card.lvl-yes { --c: var(--rc-ok); } ha-card.lvl-meh { --c: var(--rc-warn); } ha-card.lvl-no { --c: var(--rc-alert); }
    ha-card.lvl-none { --c: var(--rc-idle); } ha-card.lvl-airing { --c: var(--rc-info); } ha-card.lvl-unknown { --c: var(--rc-na); }
    .k-ok { --t: var(--rc-ok); } .k-warn { --t: var(--rc-warn); } .k-alert { --t: var(--rc-alert); } .k-info { --t: var(--rc-info); }
    .lv-air { --t: var(--rc-warn); } .lv-ok { --t: var(--rc-ok); } .lv-open { --t: var(--rc-info); } .lv-na { --t: var(--rc-na); }
    .tt { flex: 1 1 0; min-width: 5ch; display: flex; flex-direction: column; }
    .tt .title { flex: none; }
    .subt { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    :host([hide-title]) .head .tt { visibility: hidden; }
    .box { margin-top: 10px; border-radius: 10px; padding: 10px 12px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .none { font-size: 13px; color: var(--secondary-text-color); }
    /* The indoor / outdoor table. */
    .tbl { margin-top: 12px; display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1fr); border-radius: 12px; overflow: hidden;
           border: 1px solid var(--divider-color, rgba(127,127,127,.2)); font-size: 13px; }
    .tbl > span { padding: 8px 10px; min-width: 0; overflow-wrap: anywhere; }
    .tbl > span:nth-child(n + 4) { border-top: 1px solid var(--divider-color, rgba(127,127,127,.12)); }
    .th { background: var(--secondary-background-color, rgba(127,127,127,.08)); font-size: 11px; font-weight: 600; letter-spacing: .04em;
          text-transform: uppercase; color: var(--secondary-text-color); }
    .tl { color: var(--primary-text-color); }
    .tc { font-weight: 600; color: var(--primary-text-color); }
    .tc.warn { color: color-mix(in srgb, var(--rc-warn) 60%, var(--primary-text-color, #212121)); }
    .tc.aq-good { color: color-mix(in srgb, var(--rc-ok) 70%, var(--primary-text-color, #212121)); }
    .tc.aq-meh { color: color-mix(in srgb, var(--rc-warn) 60%, var(--primary-text-color, #212121)); }
    .tc.aq-no { color: color-mix(in srgb, var(--rc-alert) 70%, var(--primary-text-color, #212121)); }
    /* The reasons, as tinted chips (no plain fill). */
    .chips { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { font-size: 12px; font-weight: 500; padding: 4px 10px; border-radius: 999px; min-width: 0; overflow-wrap: anywhere;
            background: color-mix(in srgb, var(--t) 12%, transparent); color: color-mix(in srgb, var(--t) 55%, var(--primary-text-color, #212121)); }
    ha-card.dk .chip { color: color-mix(in srgb, var(--t) 55%, #fff); }
    /* The rooms: calm tiles (neutral background, tinted icon badge, the state in colour, a state dot). */
    .rooms { margin-top: 10px; display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 8px; }
    .rt { all: unset; box-sizing: border-box; position: relative; display: flex; align-items: center; gap: 10px; min-width: 0; padding: 10px;
          border-radius: 10px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .rt[data-id] { cursor: pointer; }
    .rt:focus-visible, .go:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .ri { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; color: var(--t);
          background: color-mix(in srgb, var(--t) 16%, transparent); }
    .ri ha-icon { --mdc-icon-size: 18px; }
    .rx { display: flex; flex-direction: column; min-width: 0; }
    .rn { font-size: 13px; font-weight: 600; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .rs2 { font-size: 12px; font-weight: 500; color: color-mix(in srgb, var(--t) 60%, var(--primary-text-color, #212121)); overflow-wrap: anywhere; }
    ha-card.dk .rs2 { color: color-mix(in srgb, var(--t) 55%, #fff); }
    .rs3 { font-size: 11px; color: var(--secondary-text-color); overflow-wrap: anywhere; }
    .rs3 .hi { font-weight: 600; color: color-mix(in srgb, var(--rc-warn) 60%, var(--primary-text-color, #212121)); }
    ha-card.dk .rs3 .hi { color: color-mix(in srgb, var(--rc-warn) 55%, #fff); }
    .rd { position: absolute; top: 8px; right: 8px; width: 7px; height: 7px; border-radius: 50%; background: var(--t); }
    /* Under the rooms: the windows, and the outlined button that times the airing (the block's main action: an outline in
       the answer's colour on a see-through face, ha-* charter). */
    .foot { margin-top: 12px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .fw { flex: 1 1 auto; min-width: 0; font-size: 12.5px; color: var(--secondary-text-color); }
    .go { all: unset; box-sizing: border-box; flex: none; cursor: pointer; min-height: 32px; padding: 6px 14px; border-radius: 18px; font-size: 13px; font-weight: 500;
          background: transparent; border: 1px solid color-mix(in srgb, var(--c) 60%, transparent); color: color-mix(in srgb, var(--c) 40%, var(--primary-text-color, #212121)); }
    .go:hover { background: color-mix(in srgb, var(--c) 8%, transparent); border-color: color-mix(in srgb, var(--c) 40%, transparent); }
    ha-card.dk .go { color: color-mix(in srgb, var(--c) 40%, #fff); }
    /* Illustrated header (banner): 90 px, edge to edge, the title on a pale green striped wall, the window at the right,
       fading in after the text, a 10 px floor strip at the bottom. The badge's icon is in the answer's colour, by day and night. */
    .banner { position: relative; display: flex; height: 90px; margin: -12px -12px 0; overflow: hidden;
              background: linear-gradient(#fff, #fff) 0 calc(100% - 10px) / 100% 6px no-repeat, repeating-linear-gradient(90deg, rgba(255,255,255,.28) 0 8px, transparent 8px 16px), linear-gradient(180deg, #f0f7e6 0%, #dcebcb 100%);
              --bt: #0d2a45; --bs: #3b5b78; --ic: color-mix(in srgb, var(--c) 85%, #10283f); --sw: min(200px, 56%); }
    .banner.night { background: linear-gradient(#3f4656, #3f4656) 0 calc(100% - 10px) / 100% 6px no-repeat, repeating-linear-gradient(90deg, rgba(255,255,255,.03) 0 8px, transparent 8px 16px), linear-gradient(180deg, #27352c 0%, #33443a 100%); --bt: #fff; --bs: rgba(255,255,255,.78); --ic: color-mix(in srgb, var(--c) 72%, #fff); }
    .banner .head { position: relative; z-index: 1; flex: 1; min-width: 0; height: 80px; box-sizing: border-box;
                    padding: 0 calc(var(--sw) + 4px) 0 14px; flex-wrap: nowrap; }
    .banner .head::after { content: none; }
    .banner .badge { position: relative; color: var(--ic); background: rgba(255,255,255,.7); box-shadow: inset 0 0 0 1px rgba(13,42,69,.12); }
    .banner.night .badge { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
    .banner .title { color: var(--bt); }
    .banner .subt { color: var(--bs); font-size: 13px; }
    .banner .room { position: absolute; right: 0; bottom: 10px; width: calc(230px * var(--sk, 1)); height: calc(80px * var(--sk, 1));
                    -webkit-mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px)); mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px)); }
    .banner .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 10px; background: linear-gradient(#a57a4e, #a57a4e) 0 0 / 100% 1px no-repeat, repeating-linear-gradient(90deg, #c79a6b 0 40px, #b98a5c 40px 41px); }
    .banner.night .ground { background: linear-gradient(#6b4d3a, #6b4d3a) 0 0 / 100% 1px no-repeat, repeating-linear-gradient(90deg, #5b4130 0 40px, #4a3426 40px 41px); }
    /* The mini card's expand / collapse button: 24 px, frosted, 5 px from the banner's top right corner. */
    .banner .zoom { position: absolute; z-index: 2; top: 5px; right: 5px; width: 24px; height: 24px; margin: 0; color: #33506b;
                    background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); backdrop-filter: blur(4px); }
    .banner.night .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
    .banner .zoom:hover { background: rgba(255,255,255,.75); color: #33506b; }
    .banner.night .zoom:hover { background: rgba(255,255,255,.22); color: #fff; }
    .banner .tt { min-width: 0; flex: 1 1 auto; }
    /* Status pill right after the title (see arPlacePill). */
    .trow { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .trow > .title { flex: 0 1 auto; min-width: 0; }
    .trow > .bpill, .trow > .pill { flex: none; max-width: none; }
    :host([hide-title]) .trow .title { visibility: hidden; }
    .head:has(.trow) { flex-wrap: nowrap; }
    .head:has(.trow)::after { content: none; }
    .bpill { display: inline-flex; align-items: center; gap: 4px; min-width: 0; box-sizing: border-box; overflow: hidden;
             white-space: nowrap; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; line-height: 16px;
             background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }
    .banner.night .bpill { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
    .bdot { width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
    .bpt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    [data-wrap] .trow { display: contents; }
    [data-wrap] .trow > .bpill, [data-wrap] .trow > .pill { order: 9; align-self: flex-start; max-width: 100%; margin-top: 3px; }
    .banner[data-wrap] .trow > .bpill { max-width: calc(100cqw - 80px); }
    [data-wrap] .subt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    [data-dot] .bpill { padding: 0; background: none; }
    [data-dot] .bpt, [data-dot] .trow > .pill .pt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    [data-dot] .trow > .pill { padding: 0; width: 18px; height: 18px; justify-content: center; background: none; }
    [data-dot] .trow > .pill::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
    @container (max-width: 200px) {
      .bpill { padding: 0; background: none; }
      .bpt, .trow > .pill .pt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .trow > .pill { padding: 0; width: 18px; height: 18px; justify-content: center; background: none; }
      .trow > .pill::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
    }
    /* The mini card: the banner alone. */
    ha-card.bn { padding: 0; }
    ha-card.bn > .banner { margin: 0; --sw: min(200px, 46%); }
    /* Narrower cards: less room kept for the window beside the text, then a smaller window (62 %, 50 %). */
    @container (max-width: 420px) { .banner, ha-card.bn > .banner { --sw: 150px; } }
    @container (max-width: 340px) { .banner, ha-card.bn > .banner { --sw: 112px; --sk: .62; } }
    @container (max-width: 260px) { .banner, ha-card.bn > .banner { --sw: 70px; --sk: .5; } .tbl { font-size: 12px; } }
    /* The mini card: its longer line runs up to the window. */
    ha-card.bn > .banner { --sw: 124px; }
    @container (max-width: 340px) { ha-card.bn > .banner .room { display: none; } ha-card.bn > .banner .head { padding-right: 34px; } }
  `;
}

// ── Editor ───────────────────────────────────────────────────────────────────
const arEntity = (name, domain, extra = {}) => ({ name, selector: { entity: { domain, ...extra } } });
const arSchema = (booleans) => (lang) => [
  { name: "title", selector: { text: {} } },
  { name: "navigation_path", selector: { navigation: {} } },
  arEntity("outdoor_temperature", "sensor", { device_class: "temperature" }),
  arEntity("outdoor_humidity", "sensor", { device_class: "humidity" }),
  arEntity("air_quality", "sensor"),
  arEntity("indoor_air_quality", "sensor"),
  arEntity("weather", "weather"),
  arEntity("rain", ["sensor", "binary_sensor"]),
  arEntity("pollen", "sensor"),
  arEntity("outdoor_pm25", "sensor"),
  arEntity("outdoor_pm10", "sensor"),
  { name: "combined_outdoor_air_quality", selector: { boolean: {} } },
  arEntity("wind", "sensor", { device_class: "wind_speed" }),
  arEntity("wind_gust", "sensor", { device_class: "wind_speed" }),
  arEntity("lightning", ["binary_sensor", "sensor"]),
  arEntity("outdoor_unsuitable", "binary_sensor"),
  arEntity("timer", "timer"),
  { name: "duration", selector: { number: { min: 1, max: 60, step: 1, mode: "box", unit_of_measurement: "min" } } },
  {
    name: "smart_comfort",
    selector: { select: { mode: "dropdown", options: ["auto", "on", "off"].map((value) => ({ value, label: rcT(AR_I18N, lang, `ed_sc_${value}`) })) } },
  },
  { name: "columns", selector: { number: { min: 1, max: 6, step: 1, mode: "box" } } },
  ...rcBooleans(...booleans),
  {
    name: "illustration_theme",
    selector: { select: { mode: "dropdown", options: ["auto", "day", "night"].map((value) => ({ value, label: rcT(AR_I18N, lang, `ed_theme_${value}`) })) } },
  },
  ...rcAdvanced(AR_I18N, lang, "rooms", "thresholds", "durations", "language"),
];

const AR_HELPERS = [
  "title",
  "air_quality",
  "indoor_air_quality",
  "weather",
  "rain",
  "pollen",
  "combined_outdoor_air_quality",
  "lightning",
  "outdoor_unsuitable",
  "timer",
  "duration",
  "smart_comfort",
  "columns",
  "zoom",
  "rooms",
  "thresholds",
  "durations",
  "language",
];

const AiringCardEditor = rcEditor({
  card: AiringCard,
  helpers: AR_HELPERS,
  schema: arSchema(["show_title", "show_subtitle", "show_table", "show_rooms", "show_details", "illustration", "animations"]),
});

rcRegister(AiringCard, AiringCardEditor, "Airing Card", "Whether to air the home now: the rooms' CO₂ and humidity against the outdoor air, rain and pollen, with the advised time");

// ── Mini card ────────────────────────────────────────────────────────────────
// The answer on two lines: the title and the answer, then the advised time and the main reason, and the window at the
// right of the banner; the zoom button opens the full card in place.
class AiringMiniCard extends rcMini(
  AiringCard,
  "airing-mini-card",
  `
    /* \`illustration: false\`: the line under the title, written like a chip of the plain mini card. */
    .mini .rs > .subt { min-width: 0; max-width: 100%; box-sizing: border-box; padding: 0 5px 0 4px; font-size: 12px; font-weight: 500; line-height: 24px;
                        color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  `,
) {
  getCardSize() {
    return this._zoomed ? super.getCardSize() : 1;
  }

  _drawMini(m) {
    const night = this._night();
    const dark = this._dark();
    if (!this._changed(["mini", m.state, m.minutes, m.timer?.left, m.reasons, night, dark])) return;
    const main = m.reasons.find((r) => r.level !== "ok" && r.level !== "info") || m.reasons[0];
    const text = [this._sub(m), main ? this._reason(main) : ""].filter(Boolean).join(" · ");
    const line = `<div class="subt" title="${rcEsc(text)}">${rcEsc(text)}</div>`;
    const c = this._config;
    // `illustration: false`: the plain mini card, like the full card's plain header.
    if (c.illustration === false) {
      this._paintMini({ level: m.state, icon: AR_ICONS[m.state], status: this._t(`st_${m.state}`), chips: line, cls: dark ? " dk" : "" });
      return;
    }
    rcMorph(this.shadowRoot, `<style>${RC_BASE_STYLES}${this.constructor.styles}</style>
      <ha-card class="lvl-${m.state} bn${dark ? " dk" : ""}">${this._banner(m, line, this._scene(m), this._t(`st_${m.state}`))}</ha-card>`);
    this._rewire();
    if (c.navigation_path) rcBindNav(this.shadowRoot.querySelector(".head"), c.navigation_path, this._on);
    this._fitPill();
  }
}

const AiringMiniCardEditor = rcEditor({
  card: AiringMiniCard,
  helpers: AR_HELPERS,
  schema: arSchema(["show_title", "show_subtitle", "show_table", "show_rooms", "show_details", "illustration", "animations", "zoom"]),
});

rcRegister(AiringMiniCard, AiringMiniCardEditor, "Airing Mini Card", "Whether to air the home now on two lines, with a zoom to the full card");
