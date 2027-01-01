# Changelog

## 1.6.2 - 2027-01-01

### Fixes
- **`animations: false`** stops everything that moves in the card: its transitions too, and what still moved outside the illustrated header. Its states and its buttons stay.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.6.1 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.

## 1.6.0 - 2026-12-22

### Features
- The illustrated header is redrawn as a room around its window: open, its two leaves swing in, the curtains blow and a breeze comes in; closed, the curtains are nearly drawn. Outside, a garden with the sun or the moon, rain clouds, and a veil when the air is poor.
- A red cross on the window says to keep it closed, an amber sign that a short airing is enough.
- The picture fades in right of the text, whatever the length of the title and the width of the card.

## 1.5.0 - 2026-12-17

### Features
- Outdoor air quality: by default (`combined_outdoor_air_quality: true`, overridable in YAML and the visual editor), the overall outdoor air quality level now takes the worst severity among `air_quality`, `outdoor_pm25` (`pm2_5`) and `outdoor_pm10` (`pm10`), keeping the numeric AQI in the table and aligning the *Air quality* row, chip, window haze and recommendation (#24). Set `combined_outdoor_air_quality: false` to keep the index alone.
- Outdoor particle thresholds: `out_pm25_meh` / `out_pm25_no` now default to `20` / `25` µg/m³ (formerly `25` / `50`) and `out_pm10_meh` / `out_pm10_no` to `40` / `50` µg/m³ (formerly `50` / `100`), matching the Atmo / European Air Quality Index levels 3 (*Moderate*) and 4 (*Poor*) used alongside `air_quality`.

## 1.4.2 - 2026-12-16

### Fixes
- The outdoor PM2.5 and PM10 pickers now list sensors without a `device_class`, including World Air Quality Index (WAQI) sensors (#22).

## 1.4.1 - 2026-12-16

### Fixes
- Accept `pm2_5` and `pm10` as aliases for outdoor particle sensors. The existing `outdoor_pm25` and `outdoor_pm10` settings take precedence. Unavailable sensors are reported with either spelling (#21).

## 1.4.0 - 2026-12-15

### Features
- `excluded_areas` (YAML only): a list of area ids or names (any case) whose rooms are left out of the card and of the verdict — handy for Smart Comfort rooms with nothing to air (staircase, garage, hallway). A room is matched by its name, its Smart Comfort room id or the area of its entity (or of its entity's device). Unset or empty, every room shows as before.

## 1.3.1 - 2026-12-13

### Fixes
- Mini card: `illustration: false` now applies to the collapsed view too. Only the expanded view honoured it: the collapsed card kept the illustrated header. It now shows the plain compact header — the state badge, the title, the status and the line with the answer and its main reason — and the zoom button works as before.

## 1.3.0 - 2026-12-12

### Features
- `tvoc`: a room's total VOC *concentration* (a sensor in ppb, ppm, mg/m³ or µg/m³) as a reading of its own, kept apart from the Sensirion VOC *index* (`voc`). It is compared in µg/m³ — ppb and ppm read as toluene (MW 92.14, 25 °C: 1 ppb = 3.76 µg/m³), mg/m³ multiplied by 1000 — and shown in its sensor's unit, in a *TVOC* row and on the room tiles, raising the chemical reason as formaldehyde does when it reaches `thresholds.tvoc` (1000 µg/m³ by default, the German UBA's precautionary RW I).
- Smart Comfort rooms: their TVOC and formaldehyde (the `tvoc` and `hcho` attributes of its room sensors, already in µg/m³) are read along with CO₂, humidity and temperature, with the same thresholds.

### Fixes
- Room tiles: the readings under a room carry the same labels as the rows of the table, in the card's language (formerly fixed English acronyms).
- Concentration units: µg/m³ written with the Greek mu (μ), `ug/m³` and the `m3` spellings are understood.

## 1.2.2 - 2026-12-12

### Fixes
- Translations: a card built before its language file had loaded (masonry view, cached view, cold start of the companion app) is now redrawn in its language too, attached to the page or not. A language file that fails to load is fetched again (after 1, 2, 4, 8 then 16 s), and the language picked in Home Assistant is preloaded along with the page's. The visual editors relabel their fields once the translations are in.
- Airing button: the outline and text of the ha-* charter (60 % / 40 % of the answer's colour, see-through face, 18 px radius, 13 px medium text, same height); the room tiles and the summary box use the 10 px tile radius.

## 1.2.1 - 2026-12-10

### Fixes
- Status pill: placed again whenever the card's width changes, even by a fraction of a pixel. The width was rounded, so a card crossing a CSS breakpoint by a quarter of a pixel kept the old placement, the title cut beside the label.
- Status pill: a title or a label cut by less than a pixel is now seen — their whole widths are measured from their text (fractional), not from the whole-pixel scroll and client widths.

## 1.2.0 - 2026-11-30

### Features
- `indoor_air_quality`: an indoor descriptive air quality sensor (a BME680's *Slightly polluted*…) shown as Home Assistant words it in the table's *Air quality* row, next to the outdoor index — display only, the verdict still uses the rooms' `iaq` (#7).
- The outdoor index reads *Good · AQI 46* when it is on the 0–500 scale, so that it is not taken for the rooms' Bosch IAQ.

## 1.1.1 - 2026-11-29

### Fixes
- Updates of Home Assistant no longer rewrite the whole card: it is brought up to date in place, so the dashboard no longer jumps and the card editor's preview no longer scrolls back to the top when a sensor changes, and the card keeps its height through an update (#5). The animations of the window no longer start over either.
- Mini card: the zoom button follows the view without being redrawn.

## 1.1.0 - 2026-11-29

### Features
- Rooms: formaldehyde (`hcho`, compared in µg/m³ — ppb / ppm / mg/m³ converted — and shown in its sensor's unit), VOC and NOx indexes (`voc`, `nox`), IAQ (`iaq`) and particles (`pm1`, `pm25`, `pm4`, `pm10`) — reasons to air from their thresholds, particles only when the air outside holds fewer; shown on a line of their tile (`show_details`) and in the table.
- Your own rules: a room's `needs_air` binary sensor (on: it needs air) and an `outdoor_unsuitable` binary sensor (on: keep closed).
- Outdoors: wind and gusts (`wind`, `wind_gust`, any speed unit), particles (`outdoor_pm25`, `outdoor_pm10`), lightning (`lightning`: a binary sensor, the last strike's time or an AS3935 sensor), pollen as words (on the Atmo 0–6 scale: `high` = 4) or a `level` attribute, or a list of pollen sensors.
- Per-room `thresholds`, airing times by reason (`durations`), a number of room `columns`.
- The rooms' tiles show their temperature; the table shows the indoor and outdoor absolute humidity.
- Missing data is no longer good air: a sensor set but unavailable is named in a *No data* chip, and rooms without any reading give *No data*.
- A rain rate reads *Raining (0.4 mm/h)*, apart from the next-rain forecast (*Rain in 12 min*).

## 1.0.0 - 2026-11-27

### Features
- First version: `custom:airing-card` and `custom:airing-mini-card` tell whether to air the home now — **Yes**, **Meh** (a short airing), **No** or **No need** — from the rooms' CO₂ and humidity against the outdoor air quality, pollen, rain and temperature.
- Advised airing time (+5 min when CO₂ is very high, 5 min at most when it is cold or not ideal), the reasons as chips, an indoor / outdoor table and a calm tile per room.
- A button times the airing: a `timer` helper when set, else the card counts down by itself.
- Rooms from the config, or from the Smart Comfort integration's room sensors; outdoor readings from any sensors (Atmo France, WAQI, Météo-France…) or from Smart Comfort.
- Illustrated header: a window whose curtains open with the answer, a breeze while it is open, rain and a haze outside; night with the dark theme.
- Visual editor for both cards, light and dark themes, 22 languages.
