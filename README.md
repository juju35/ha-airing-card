# ha-airing-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-airing-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-airing-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-airing-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-airing-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-airing-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-airing-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-airing-card)](https://github.com/juju35/ha-airing-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-airing-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/images/icon.svg" alt="Airing Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-airing-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://github.com/sebcaps/atmofrance"><img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/images/atmofrance.png" alt="Atmo France" height="36"></a>&nbsp;&nbsp;
  <a href="https://www.home-assistant.io/integrations/waqi/"><img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/images/waqi.png" alt="WAQI" height="36"></a>&nbsp;&nbsp;
  <a href="https://www.home-assistant.io/integrations/meteo_france/"><img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/images/meteo_france.png" alt="Météo-France" height="36"></a>&nbsp;&nbsp;
  <a href="https://github.com/juju35/ha-smart-comfort"><img src="https://raw.githubusercontent.com/juju35/ha-smart-comfort/main/custom_components/smart_comfort/brand/icon.png" alt="Smart Comfort" height="36"></a>
</p>

A Lovelace card that tells you **whether to air your home right now**: the rooms' CO₂ and humidity against the outdoor air quality, pollen, rain and temperature, with the advised airing time.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-airing-card&category=plugin)

| Card | Type | What it shows |
|---|---|---|
| [Airing](#screenshots) | `custom:airing-card` | The answer and the advised time, the reasons, an indoor / outdoor table, each room's state and a button that times the airing. |
| [Airing mini](#airing-mini) | `custom:airing-mini-card` | The answer, the time and the main reason on two lines, with a zoom to the full card. |

| Yes | Not now |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-yes.png" alt="Yes" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-no.png" alt="Not now" width="400"> |

## Features

- **One answer**: *Good time* (green), *Not ideal* (amber: air briefly), *Not now* (red: keep the windows closed) or *No need* (grey: the air is fine)
- **Reasons to open**: a room's CO₂ over its threshold, or its humidity when the air outside would dry it (the absolute humidity is compared, not the relative one); formaldehyde, TVOC, VOC / NOx index or IAQ over theirs; particles (PM1 to PM10) when the air outside holds fewer; or a binary sensor of your own
- **Reasons to wait**: moderate or poor outdoor air (an Atmo-style index 1–6 or a US-style AQI 0–500, found from the value), outdoor particles, pollen (a level or a word), rain now or within the next half hour, a storm or recent lightning, wind and gusts, warmer or much hotter air outside, or a binary sensor of your own
- **Advised time**: 10 min by default, +5 min when CO₂ is very high, 5 min at most when it is cold outside or not ideal — or a time of your own per reason
- **Missing data is not good air**: a sensor set but unavailable is listed in a *No data* chip, and rooms with no reading at all give *No data* instead of *No need*
- **Indoor / outdoor table** (absolute humidity, particles, chemical readings and wind included when known), the reasons as chips and a calm tile per room (its CO₂, humidity, temperature and other readings, and what it needs; tap for its details), in as many columns as you choose
- **Timed airing**: a button starts a `timer` helper (or, without one, the card's own countdown); the header then shows the minutes left and the open windows
- **Smart Comfort**: without rooms in the config, the card reads the rooms and the outdoor readings of the [Smart Comfort](https://github.com/juju35/ha-smart-comfort) integration
- **Illustrated header**: a window whose curtains draw back with the answer, a breeze while it is open, rain and a haze outside; the dark theme turns it to night
- **Mini card**: two lines — the title with the answer, then the time and the main reason — and its zoom button opens the full card in place
- Visual editor for both cards, light and dark themes, 22 languages, no external dependency

## Supported integrations

The card reads any sensor; these integrations give what it needs:

| | Integration | What the cards use |
|:---:|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/images/atmofrance.png" alt="Atmo France" height="16"> | [Atmo France](https://github.com/sebcaps/atmofrance) (Marketplace) | The outdoor air quality index (1 to 6) and the pollen levels |
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/images/waqi.png" alt="WAQI" height="16"> | [World Air Quality Index](https://www.home-assistant.io/integrations/waqi/) (built in) | The outdoor AQI (0 to 500) |
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/images/meteo_france.png" alt="Météo-France" height="16"> | [Météo-France](https://www.home-assistant.io/integrations/meteo_france/) (built in) | The weather (rain, storms) and the next rain within the hour |
| <img src="https://raw.githubusercontent.com/juju35/ha-smart-comfort/main/custom_components/smart_comfort/brand/icon.png" alt="Smart Comfort" height="16"> | [Smart Comfort](https://github.com/juju35/ha-smart-comfort) (Marketplace) | The rooms (CO₂, humidity, temperature, TVOC, formaldehyde, open windows) and the outdoor readings |
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/images/home_assistant.png" alt="" height="16"> | [Timer](https://www.home-assistant.io/integrations/timer/) (built in) | The airing countdown, shared by every dashboard |

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-airing-card&category=plugin)

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-airing-card` — Type: **Dashboard**
3. Open **Airing Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace registers the dashboard resource for you.

### Manual

1. Download `ha-airing-card.js` and the `ha-airing-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-airing-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → Resources** → Add resource:
   - URL: `/local/ha-airing-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

Every option but `excluded_areas` (YAML only) is in the visual editor; `rooms` and `thresholds` are written as YAML in its advanced section. In YAML:

```yaml
type: custom:airing-card
rooms:
  - name: Living room
    co2: sensor.living_room_co2
    humidity: sensor.living_room_humidity
    temperature: sensor.living_room_temperature
    window: binary_sensor.living_room_window
  - name: Bedroom
    co2: sensor.bedroom_co2
    humidity: sensor.bedroom_humidity
  - name: Office
    co2: sensor.office_co2
    hcho: sensor.office_formaldehyde # ppb, ppm, mg/m³ or µg/m³
    tvoc: sensor.office_tvoc # ppb, ppm, mg/m³ or µg/m³
    voc: sensor.office_voc_index
    nox: sensor.office_nox_index
    iaq: sensor.office_iaq
    pm25: sensor.office_pm25
    needs_air: binary_sensor.office_needs_air # your own template — on: the room needs air
    thresholds:
      voc: 200
outdoor_temperature: sensor.outdoor_temperature
outdoor_humidity: sensor.outdoor_humidity
air_quality: sensor.atmo_index
indoor_air_quality: sensor.office_air_quality # display only, in the table
weather: weather.home
rain: sensor.home_next_rain
pollen: sensor.pollen_level
outdoor_pm25: sensor.outdoor_pm25
wind: sensor.wind_speed
wind_gust: sensor.wind_gust
lightning: binary_sensor.lightning_nearby
outdoor_unsuitable: binary_sensor.outdoor_unsuitable # your own template — on: keep closed
timer: timer.airing
columns: 3

# With the Smart Comfort integration: its rooms and outdoor readings, nothing else to set
type: custom:airing-card

# Smart Comfort's rooms, less a few with nothing to air (area ids or names)
type: custom:airing-card
excluded_areas:
  - staircase
  - Garage

# Stricter thresholds, a longer airing for chemical readings
type: custom:airing-card
thresholds:
  co2: 900
  humidity: 60
durations:
  chemical: 20

# Two lines on a phone dashboard
type: custom:airing-mini-card
```

| Option | Type | Default | Description |
|---|---|---|---|
| `title` | string | `Air now?` | Both: card title |
| `show_title` | boolean | `true` | Both: show the title |
| `show_subtitle` | boolean | `true` | Both: what to do now under the title (*Yes · 10 min advised*, *7 min left*…) |
| `navigation_path` | string | | Both: a tap on the header opens this dashboard path |
| `rooms` | list | | Both, as YAML, per room: `name`, `co2`, `humidity`, `temperature`, `window` (one binary sensor or a list), `hcho` (formaldehyde), `tvoc` (total VOC, compared in µg/m³), `voc` / `nox` (Sensirion indexes), `iaq` (Bosch IAQ or static IAQ), `pm1`, `pm25`, `pm4`, `pm10`, `needs_air` (a binary sensor of your own: on, the room needs air) and `thresholds` (its own, over the card's) |
| `smart_comfort` | string | `auto` | Both: `auto` (Smart Comfort's rooms when `rooms` is empty), `on` (added to `rooms`) or `off` |
| `excluded_areas` | list | | Both, YAML only: rooms left out of the card and of the verdict — area ids or names (any case), matched against a room's name, its Smart Comfort room id and the area of its entity or device |
| `outdoor_temperature` | entity | Smart Comfort's | Both: outdoor temperature sensor |
| `outdoor_humidity` | entity | | Both: outdoor humidity sensor (to know whether airing would dry a room) |
| `air_quality` | entity | Smart Comfort's | Both: outdoor air quality index (1–6 or 0–500; a 0–500 value is shown as *AQI*, apart from the rooms' Bosch *IAQ*) |
| `indoor_air_quality` | entity | | Both: an indoor descriptive air quality sensor (a BME680's *Slightly polluted*…), shown as is in the table's *Air quality* row next to the outdoor index — display only, the verdict still uses the rooms' `iaq` |
| `weather` | entity | | Both: weather entity — `rainy`, `snowy` make it *Not ideal*, `pouring`, `lightning`, `hail` *Not now* |
| `rain` | entity | | Both: the next rain time (a forecast, Météo-France: *Rain in 12 min*), a rain rate (what falls now, > 0: *Raining (0.4 mm/h)*) or a rain binary sensor |
| `pollen` | entity or list | | Both: pollen level — a number (0–6, Atmo scale), a word (`none`, `very_low`, `low`, `medium`, `high` = 4, `very_high` = 5, `extreme` = 6) or a `level` attribute; a list (the highest wins) is YAML only |
| `outdoor_pm25` / `outdoor_pm10` | entity | | Both: outdoor particles (µg/m³) — compared with the rooms', rated in the outdoor air quality assessment, and a reason to wait from `out_pm25_meh` / `out_pm10_meh` |
| `combined_outdoor_air_quality` | boolean | `true` | Both: rate outdoor air quality from the worst severity among `air_quality`, `outdoor_pm25` and `outdoor_pm10` (keeping the numeric index in the table); `false` evaluates `air_quality` alone |
| `wind` / `wind_gust` | entity | | Both: wind speed and gusts (km/h, m/s, mph or knots) |
| `lightning` | entity | | Both: a binary sensor (on: lightning) or the time of the last strike — recent within `lightning_recent` minutes: *Not now*. A numeric lightning sensor (AS3935 distance or count) also works, from its last update with a value above 0, but Home Assistant does not record a new strike that repeats the same value: prefer a binary sensor or a timestamp |
| `outdoor_unsuitable` | entity | | Both: a binary sensor of your own — on, it is *Not now* |
| `timer` | entity | | Both: `timer` helper started for the airing time; without one, the card counts down by itself (on that dashboard only) |
| `duration` | number | `10` | Both: airing time in minutes |
| `durations` | object | | Both, as YAML: minutes by reason — `co2`, `co2_high` (`duration` + 5), `humid`, `chemical`, `particles`, `custom` (each `duration` by default; the longest of the reasons wins) and `short` (`5`: the most when not ideal or cold) |
| `thresholds` | object | | Both, as YAML: any of the thresholds below |
| `show_table` | boolean | `true` | Both: the indoor / outdoor table |
| `show_rooms` | boolean | `true` | Both: the room tiles |
| `show_details` | boolean | `true` | Both: the rooms' other readings (formaldehyde, TVOC, VOC, NOx, IAQ, particles) on a line of their tile |
| `columns` | number | | Both: room tiles per row (1 to 6; empty: as many as fit) |
| `illustration` | boolean | `true` | Both: the illustrated header (`false`: the classic header) |
| `illustration_theme` | string | `auto` | Both: `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `animations` | boolean | `true` | Both: the curtains, the breeze and the rain. `false` stops everything that moves in this card, its transitions too |
| `zoom` | boolean | `true` | Mini card: the zoom button |
| `language` | string | Home Assistant's | Advanced: one of the [languages](#translations) |

### Thresholds

| Threshold | Default | Meaning |
|---|---|---|
| `co2` | `1000` | ppm from which a room needs air |
| `co2_high` | `1400` | ppm from which the airing time gets 5 more minutes |
| `humidity` | `65` | % from which a room needs air (when the air outside would dry it) |
| `aqi_meh` / `aqi_no` | `3` / `4` (index), `101` / `151` (AQI) | Air quality index from which it is *Not ideal* / *Not now* |
| `pollen_meh` / `pollen_no` | `3` / `5` | Pollen level from which it is *Not ideal* / *Not now* |
| `heat` | `30` | °C outside, warmer than inside, from which it is *Not now* |
| `warm_indoor` | `25` | °C inside from which warmer air outside makes it *Not ideal* |
| `cold` | `5` | °C outside under which the airing is 5 minutes at most |
| `rain_soon` | `30` | Minutes before the next rain under which it is *Not ideal* |
| `hcho` | `100` | Formaldehyde in µg/m³ (WHO guideline) from which a room needs air — a sensor in ppb, ppm or mg/m³ is converted for the comparison (1 ppb = 1.23 µg/m³) and still shown in its own unit |
| `tvoc` | `1000` | Total VOC in µg/m³ (the German UBA's precautionary long-term value, RW I) from which a room needs air — a sensor in ppb or ppm is read as toluene (1 ppb = 3.76 µg/m³, 1 ppm = 3760 µg/m³) and one in mg/m³ multiplied by 1000 for the comparison, still shown in its own unit. Not the Sensirion VOC *index*, which stays `voc` |
| `voc` / `nox` | `250` / `20` | Sensirion VOC / NOx index (100 / 1 on average) from which a room needs air |
| `iaq` | `150` | Bosch IAQ from which a room needs air |
| `pm25` / `pm10` | `15` / `45` | µg/m³ indoors (WHO 24 h) from which a room needs air, when the air outside holds fewer |
| `pm1` / `pm4` | | µg/m³ indoors, only counted when set |
| `out_pm25_meh` / `out_pm25_no` | `20` / `25` | Outdoor PM2.5 (µg/m³) from which it is *Not ideal* / *Not now* (Atmo / EAQI levels 3 and 4) |
| `out_pm10_meh` / `out_pm10_no` | `40` / `50` | Outdoor PM10 (µg/m³) from which it is *Not ideal* / *Not now* (Atmo / EAQI levels 3 and 4) |
| `wind_meh` / `wind_no` | `40` / `60` | km/h of wind from which it is *Not ideal* / *Not now* |
| `gust_meh` / `gust_no` | `60` / `80` | km/h of gusts from which it is *Not ideal* / *Not now* |
| `lightning_recent` | `30` | Minutes a lightning strike stays recent |

Every room can set its own `thresholds` (any of the indoor ones), over the card's.

## Screenshots

| Yes | Not ideal | Not now |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-yes.png" alt="Yes" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-meh.png" alt="Not ideal" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-no.png" alt="Not now" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-yes-dark.png" alt="Yes, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-meh-dark.png" alt="Not ideal, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-no-dark.png" alt="Not now, dark" width="400"> |

| No need | Airing | Narrow |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-none.png" alt="No need" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-airing.png" alt="Airing" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-narrow.png" alt="Narrow" width="300"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-none-dark.png" alt="No need, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-airing-dark.png" alt="Airing, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-narrow-dark.png" alt="Narrow, dark" width="300"> |

**Open window animation**: the curtains drawn back sway and a breeze crosses the open window (still with `animations: false`, or when the system asks for reduced motion).

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-yes.gif" alt="Open window animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-yes-dark.gif" alt="Open window animation, dark" width="400"> |

**Rain animation**: *Not ideal* with rain outside — the curtains half drawn back, the rain falls past the window.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-meh.gif" alt="Rain animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-meh-dark.gif" alt="Rain animation, dark" width="400"> |

**Closed window**: *Not now* — the curtains drawn, a haze outside when the air is poor; nothing moves.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-no.gif" alt="Closed window" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-no-dark.gif" alt="Closed window, dark" width="400"> |

### Airing mini

| Yes | Not now | Zoomed in |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-mini-yes.png" alt="Mini, yes" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-mini-no.png" alt="Mini, not now" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-mini-zoom.png" alt="Mini, zoomed in" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-mini-yes-dark.png" alt="Mini, yes, dark" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-mini-no-dark.png" alt="Mini, not now, dark" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-airing-card/main/screenshots/ar-mini-zoom-dark.png" alt="Mini, zoomed in, dark" width="400"> |

## How it works

- **Rooms**: from `rooms`, or from Smart Comfort's room sensors when `rooms` is not set, less those of `excluded_areas`; a room needs air when its CO₂ reaches `co2` (1000 ppm) or its humidity reaches `humidity` (65 %), and drying it only counts when the air outside holds less water (absolute humidity, Magnus formula)
- **Answer**: *No need* (grey) when no room needs air; *Not now* (red) when a room needs air but the outdoors forbids it (poor air, pollen at `pollen_no`, a storm, a heat wave from `heat`); *Not ideal* (amber, a short airing) when the outdoors only gets in the way (moderate air, pollen at `pollen_meh`, rain now or within `rain_soon` minutes, warmer outside); *Good time* (accent) otherwise
- **Air quality**: a European-style index (1 to 6, Atmo France) or a US-style AQI (0 to 500, WAQI), told apart by its value; *Not ideal* from 3 / 101 and *Not now* from 4 / 151 unless `thresholds` says otherwise. By default (`combined_outdoor_air_quality: true`), the outdoor air quality assessment takes the worst severity among the index, `outdoor_pm25` and `outdoor_pm10` (evaluated at Atmo / EAQI levels 3 and 4: 20 / 25 µg/m³ and 40 / 50 µg/m³) while keeping the numeric AQI in the table; set `combined_outdoor_air_quality: false` to keep the index separate
- **Other indoor readings**: formaldehyde, TVOC, the VOC / NOx indexes and IAQ need air from their thresholds, even with CO₂ low; particles only when the air outside holds fewer of the same size (PM1 and PM2.5 against `outdoor_pm25`, PM4 and PM10 against `outdoor_pm10`) — else *More particles outside*
- **Your own rules**: a room's `needs_air` binary sensor is a reason to open, `outdoor_unsuitable` a reason not to — any template of yours, with no native support needed
- **Rain**: the weather's condition, or `rain` as a binary sensor, a rain rate (what falls now) or a next-rain timestamp (a forecast, Météo-France)
- **No data**: a sensor set but unavailable is named in a *No data* chip (its room, or *Outdoors*); when no room gives any reading, the answer is *No data*, not *No need*
- **Time**: `duration` (10 min), 5 more when a room reaches `co2_high` (1400 ppm), at most 5 when *Not ideal* or when it is cold outside (under `cold`)
- **Timer**: with a `timer` helper the button starts and cancels it, so every dashboard sees the same countdown; without one the card counts down by itself
- **Refresh**: the card redraws on each change of its entities and every 30 seconds while a timer runs
- **Actions**: only `timer.start` and `timer.cancel`, on the helper you give

## Development

```bash
npm install
npm run build        # stamps the version of package.json into dist/ha-airing-card.js
npm run check        # builds and checks the bundle (run in CI)
npm test             # unit tests
npm run screenshots  # renders the cards with mock readings into screenshots/ (and the GIFs, needs ffmpeg)
```

The source is split into ES modules under `src/shared/` (entry `src/shared/index.js`); `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built files to the release, which is where the Marketplace installs them from.

### Releasing

1. Bump `version` in `package.json`
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-airing-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog section as notes, and attaches `ha-airing-card.js` and its translation files

## Translations

English, French, German, Spanish, Italian, Dutch, Portuguese (Portugal), Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian, Greek, Serbian (Cyrillic and Latin). The card follows the Home Assistant language, or `language`.

## License

MIT — see [LICENSE](LICENSE).

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
