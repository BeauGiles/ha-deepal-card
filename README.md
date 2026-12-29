# Deepal Vehicle Card

Lovelace card that mirrors the official Deepal app **home** screen for use with [ha-deepal-cloud](https://github.com/BeauGiles/ha-deepal-cloud).

Shows state of charge + estimated range up top (tap either for more-info / history), a vehicle status line (Locked / Unlocked / open doors, etc.), Cosmic Yellow cutouts, vehicle controls, and optional bottom tiles (temperature, charge, location, or action shortcuts).

It also has a [car status view](#car-status-view), [charging and climate pages](#charging-and-climate), the [parked address](#parked-location) and a [compact layout](#compact-layout).

Examples use a car named **Cosmic**. Entity ids use `cosmic_s07` (Home Assistant’s slug for `cosmic-s07`).

![Cosmic charging](docs/images/charging.jpg)

![Cosmic wide layout](docs/images/wide.jpg)

## Requirements

- Home Assistant with [HACS](https://hacs.xyz)
- [Changan Deepal Cloud](https://github.com/BeauGiles/ha-deepal-cloud) (`deepal`) integration set up for your car

## Install (HACS)

1. HACS → **Frontend** → ⋮ → **Custom repositories**
2. Add `https://github.com/BeauGiles/ha-deepal-card` as a **Lovelace** repository
3. Download **Deepal Vehicle Card**
4. Restart Home Assistant (or clear frontend cache / hard-refresh)

## Add the card

```yaml
type: custom:deepal-vehicle-card
device: 0123456789abcdef0123456789abcdef   # pick the car in the visual editor; entity: still works
show_title: true       # false hides the title completely
name: Cosmic           # optional title text; blank uses the HA device name
layout: wide           # standard | wide (side by side; stacks on phones) | compact | status
density: compact       # compact | comfortable (tighter padding / shorter card)
font: modern           # dashboard (default) | system | rounded | condensed | modern | changan (or font_family: "…")
controls:              # optional; up to 4 of the actions below
  - lock
  - windows
  - boot
  - lights
show_controls_title: true   # “Vehicle control” heading above the buttons
show_control_labels: false  # next-action labels under buttons (Unlock, ⬇️ Windows, …)
confirm_actions: true       # every command needs a second tap (− / + and times don't)
show_range: true            # estimated range under SOC
show_opening_status: true   # open doors / windows lines under the car
show_alerts: true           # door / window / boot / tyre alert chips
show_last_updated: true     # “Updated … ago” when telematics are >1h old (3h while Asleep)
tiles:                 # optional bottom tiles (max 2; 3rd shows in wide only). Use [] for none
  - temperature
  - location
  - schedule           # optional third tile on wide cards
map_path: /dashboard-garage/0   # optional; location tile navigates here on tap
garage_entity: cover.garage_door  # optional; when Home, map swaps to garage open/close
theme: auto            # follow HA light/dark (use dark only if you want a forced dark card)
paint: cosmic          # Cosmic Yellow cutouts (+ matching wash when background: auto)
angle: sidefront       # sidefront | side | sideback
cycle_angle: true      # false locks the camera angle (no tap-to-cycle)
background: auto       # auto = paint wash; soft = cool app gradient; or a studio colour
show_charge_bar: true   # bar under the status while plugged in
charge_animation: off   # behind the car: sweep | pulse | off (default off; sweep if the bar is off)
drive_animation: side   # while In use: side (needs a side picture, e.g. paint: cosmic) | top | off
body_color: "#9bbb2f"   # that car's colour; defaults to the paint, else silver
# images: { top: /local/car-top.png }  # your own nose-up cutout for drive_animation: top
```

The visual editor saves `device:`. `entity:` also still works and can be **any** entity on your Deepal device. The card resolves siblings from the device registry, and hides whatever your car doesn’t report. With `show_title: true` (default), the top-left title uses `name:` if set, otherwise the Home Assistant device name (e.g. Cosmic). Set `show_title: false` to hide it entirely.

When plugged in / charging, a [charge bar](#charge-bar) shows the target (with it off, the header shows `73% → 90%` instead), and the status under the car shows **Charging · 9.9 kW** when power is available.

In a **sections** dashboard the card fills the whole section (`grid_options.columns: full`), including double-width sections (`column_span: 2`). A plain `columns: 12` only fills half of those. `layout: wide` uses a side-by-side layout (car left, controls + tiles right) when the card is wide enough; on phones or narrow columns it automatically stacks like **standard**.

```yaml
type: custom:deepal-vehicle-card
entity: number.cosmic_s07_charge_limit
layout: wide   # optional — controls beside the car
grid_options:
  columns: full
```

**Location tile** uses `device_tracker.*_location` (Home / Away / zone) and shows a zoomed OpenStreetMap preview with a pin when GPS is available. If the car’s location sharing is off (`location_switch: false`), the map is replaced with a clear **Location off** state instead of a vague Unknown. Tap opens tracker more-info by default, or set `map_path: /dashboard-garage/0` (path or full HA URL) to navigate to a dashboard/view instead.

Set `garage_entity: cover.your_door` (or `entities.garage`) to swap that map for garage open/close controls while the car is **Home**. Plugged / charging still prefers the charge tile over both.

### Paint & image

| Option | Meaning |
| --- | --- |
| `paint: cosmic` | Cosmic Yellow transparent cutouts (side / sidefront / sideback) + cosmic wash |
| `paint: sunset` / `lunar` / `eclipse` / `comet` / `celestial` | Other S07 colours (sideback cutout where known) |
| `angle:` | Starting view when the paint has multiple angles |
| `image:` | Single URL override (`https://…` or `/local/…`) |
| `images:` | Optional per-angle URL overrides |
| `paints_url:` | Optional remote catalog URL (defaults to this repo’s `paints.json`) |

Paint cutouts are listed in [`paints.json`](./paints.json). The card ships with the same URLs bundled, then overlays the remote catalog at load so you can add angles / refresh Wix links on `main` without a HACS card bump. Cosmic Yellow has all three angles; other colours currently have sideback — fill those in via `paints.json` when you have more cutouts.

Wix `/v1/fill/…` links are fine — the card strips them back to the raw transparent PNG.

### Theme & background

| Option | Meaning |
| --- | --- |
| `theme: auto` | Follow Home Assistant dark mode |
| `theme: light` / `dark` | Force chrome colours |
| `background: auto` | Follow paint studio wash when paint is set, otherwise soft (default) |
| `background: plain` | Your theme’s own card background, to match the cards around it. Always follows the theme, even with `theme: light` or `dark` |
| `background: soft` | Cool app-like gradient (always — even with paint) |
| `background: flat` | Solid fill |
| `background: garage` / `nebula` / `celestial` / `eclipse` / `lunar` / `sunset` / `cosmic` / `comet` | Paint studio washes |
| `cycle_angle: false` | Keep **Camera angle** fixed; disable tap-to-cycle on the car image |

The card’s border, corners and shadow come from your Home Assistant theme, with every background.

Paint washes adapt to theme: in **dark** mode the whole card is the studio showroom; in **light** mode the shell is HA-card-like with a soft centre tint, plus a light hero stage behind the cutout.

With `theme: auto` (recommended), the card reads the Home Assistant shell background so a light dashboard gets the light wash even if `themes.darkMode` is wrong. Use `theme: dark` only when you want a forced dark card on a light dashboard.

`layout: wide` and `density: compact` are the defaults (stacks on phones; comfortable is available if you want more padding). A configured **location** tile swaps while useful: plugged/charging → **charge**, or at Home with `garage_entity` → **garage**. The location tile is otherwise map-first (zone badge only); the climate / cabin tile is headed by the cabin temperature, with the climate state under it. Wide cards can show a **third tile**; stacked/phone layouts keep two. Cabin ≥34°C with climate off warms the temperature tile. Locked + power off shows **Asleep**. `show_last_updated` (default on) prints “Updated … ago” under the car when telematics are older than **1 hour**, or **3 hours** while Asleep. Alert chips also cover **12 V**, tyre/TPMS, and other dash warning lights. Windows controls are visually quiet when the windows are already closed.

### Optional entity overrides

```yaml
type: custom:deepal-vehicle-card
entity: sensor.cosmic_s07_estimated_range
entities:
  range: sensor.cosmic_s07_estimated_range
  soc: sensor.cosmic_s07_state_of_charge
  charge_status: sensor.cosmic_s07_charging_status
  charging: binary_sensor.cosmic_s07_charging
  image: image.cosmic_s07_vehicle_image
  lock: lock.cosmic_s07_doors
  windows_lower: button.cosmic_s07_lower_windows
  windows_raise: button.cosmic_s07_raise_windows
  boot_open: button.cosmic_s07_open_boot
  boot_close: button.cosmic_s07_close_boot
  flash_lights: button.cosmic_s07_flash_lights
  honk_horn: button.cosmic_s07_honk_horn
  inside_temp: sensor.cosmic_s07_inside_temperature
  climate: climate.cosmic_s07_cabin_climate
  steering_wheel_heating_control: switch.cosmic_s07_steering_wheel_heating
  driver_seat_heating_control: number.cosmic_s07_driver_seat_heating
  remain_charge_time_hhmm: sensor.cosmic_s07_remaining_charge_time_h_mm
  charging_power: sensor.cosmic_s07_charging_power
  charge_limit_control: number.cosmic_s07_charge_limit
  charge_schedule_control: switch.cosmic_s07_charging_schedule
  any_window_open: binary_sensor.cosmic_s07_any_window
  any_door_open: binary_sensor.cosmic_s07_any_door
  trunk: binary_sensor.cosmic_s07_boot
  hood: binary_sensor.cosmic_s07_hood
  charge_con_status: binary_sensor.cosmic_s07_charging_cable
  tire_low_pressure: binary_sensor.cosmic_s07_low_tyre_pressure
  warning_tpms: binary_sensor.cosmic_s07_tyre_pressure_warning_light
  warning_12v_battery: binary_sensor.cosmic_s07_12_v_battery_warning_light
  connect_status: binary_sensor.cosmic_s07_vehicle_connected
  vehicle_status: sensor.cosmic_s07_vehicle_status
  power_status: sensor.cosmic_s07_power_status
  location: device_tracker.cosmic_s07_location
```

## Parked location

With the integration's **Vehicle location** and **Look up parked address** options on, the card shows the street address with **Parked since …** under the tiles, including while the car is charging. The row is hidden while the card says **In use**, and after a drive until the car is switched off and the new parking spot is known. The location tile names the street when the car is away from your zones. Tap the address to open `map_path`, or the tracker.

| Option | Meaning |
| --- | --- |
| `keep_map: true` | The location tile stays a map while plugged in or at Home, instead of swapping to charge or garage |
| `show_address: false` | Hide the address row |
| `location_zones_only: true` | Show places only in your known zones; no map or street elsewhere |
| `map_style: ha` | Home Assistant's own map in the location tile, in place of the OpenStreetMap picture |

## Car status view

`layout: status` is a card of the car from above (it can also be a button or a bottom tile: add `status` to `controls:` or `tiles:`): tyre pressures with low-tyre marks, open doors, windows, boot and bonnet, a padlock (tap twice to lock or unlock), the odometer, and whatever else your car reports (humidity, firmware, awake or asleep, when it was last seen if offline, refresh). A small button on the main card's picture also opens it. That button hides itself when status is already a control or tile; `show_status_button: true` or `false` overrides this.

`status_details: false` leaves only the car, with the odometer under it.

It draws a car in `body_color`. To use your own nose-up photo with a transparent background, set `images: { top: /local/car-top.png }`.

## Charge bar

While plugged in, a bar under the status shows the charge now, the target, the finish time and about how far the target will take you (worked out from the current range, so an estimate). Only the part still to charge moves, and only while charging. It also says when a charge timer is waiting to start, or that the car is ready to unplug. Tap it for the charging page. While it shows, the header drops its `→ 90%`. `show_charge_bar: false` turns it off.

## Charging and climate

On the temperature tile, the power button starts or stops climate (tap twice) and the rest of the tile opens the climate page. Press and hold the tile, or a `climate` button or tile, to open the page too. Tapping the charge tile opens the charging page.

- **Charging:** finish time, AC or DC and power, charge limit, the charging schedule and its start and end times
- **Climate:** on / off (tap twice), set temperature, driver and passenger seat heating and ventilation, steering wheel heating

Each command shows whether it was sent or failed. Climate, limit, schedule and seat controls need remote commands set up in the integration.

## Compact layout

`layout: compact` is a short card: the name with charge and range beside it, the side picture, a charge bar with the limit marked and one status line (for example “Unlocked, 3 doors and 1 window open”). `tap_action` sets what a tap does (default: more-info for the charge level).

## The editor

The visual editor shows the car, layout, title and paint, then only the options the chosen layout uses, in closed sections. Anything else set in YAML is kept.

## Make it yours

```yaml
type: custom:deepal-vehicle-card
device: 0123456789abcdef0123456789abcdef
custom_buttons:          # under the tiles; scripts and scenes ask for a second tap
  - script.open_the_gate
  - entity: switch.garage_light
    name: Light
    icon: mdi:lightbulb
custom_readings:
  - sensor.cosmic_s07_cabin_humidity
low_battery_warning: 20  # alert chip at or below this % while unplugged; 0 = off
accent_color: "#ff8800"
background_color: "#101418"
labels:                  # change any wording: "what the card says": "what you want"
  Locked: All locked up
  Vehicle control: Controls
```

## Controls

| Control | Behaviour |
| --- | --- |
| Lock / doors | Tap twice to confirm lock / unlock |
| Windows | One button toggles from state: open → raise, closed → lower (confirm) |
| Boot | One button toggles open / close from boot state (confirm) |
| Flash lights | Tap twice to flash |
| Honk horn | Tap twice to honk |
| Climate | Tap twice to toggle cabin climate |
| Steering wheel heating | Tap twice to toggle wheel heat |
| Driver seat heat | Optional control; tap twice to toggle seat heat level 0 ↔ 2 |
| Hero image | Tap to cycle paint angles when more than one is available |
| Status under car | Primary: Unlocked (unless it is In use and moving) → **In use** → `Charging · 9.9 kW` → Plugged in → Climate on → **Asleep** (locked, and switched off for 15 minutes) → Locked. The In use animation also stops while a door, the boot or the bonnet is open, or the car is unlocked without a speed above 0 km/h, because the car can report In use for a while after stopping. With a Charge tile showing, the status doesn't repeat Plugged in; without one, it shows underneath when Unlocked/In use/Climate wins. With the charge bar off, the header shows `73% → 90%` while plugged/charging, until the limit is reached. Then separate lines for doors/boot and windows. Plugged/charging run `charge_animation` behind the car: **sweep** (left to right up to the current charge; the default only with the charge bar off), **pulse** (the older glow), or **off**. It stops once charging is done. |
| Alert icons | Door / boot / tyre·TPMS / 12 V / other dash warnings (and windows after ~10 min open); door/boot alert immediately if the car is locked |
| SOC / range (top left) | Tap to open the entity more-info dialog (history, etc.) |
| Controls | Card editor (grouped) or `controls:` — `lock`, `windows`, `boot`, `lights`, `horn`, `climate`, `wheel`, `seat`, `status` (max 4) |
| Bottom tiles | Card editor left/right/third dropdowns, or `tiles:` — info (`temperature`, `charge`, `location`, `garage`, `schedule`) or the same actions as controls. Max 2 when stacked; 3rd tile on wide only. Use `tiles: []` (or all **None**) for car + controls only |
| Temperature tile | Cabin temp, with Climate on / off / Hot under it; power ring shows climate running; warm pulse when ≥34°C and off |
| Charge tile | **Charging:** line reads **Finish at 1:49 pm**; the ring shows that clock time with caption **finish**. kW stays on the status under the car · **Plugged:** Plugged in / Scheduled / **Done** (at the charge limit, or when the car says it’s complete) + limit in ring · **Unplugged:** Unplugged + charge limit (or plug icon) |
| Charge timer tile (`schedule`) | Shows the charging times; tap twice to turn the timer on / off |
| Location tile | Full-bleed map preview + pin; tap opens tracker more-info or `map_path` |
| Garage tile | Open/close a `cover.*` door (tap twice to confirm); auto-swaps in for the map when Home if `garage_entity` is set |
| Action tiles | Same as vehicle controls (state-aware icons / labels) |
| Font | Under **Appearance**. **Match dashboard** (`font: dashboard`, the default) follows your theme's font; or `system\|rounded\|condensed\|modern\|changan`, or `font_family:` for a custom stack. `changan` needs [your own font files](#changan-uni-font) |

The visual editor groups options into **Appearance**, **Layout**, **Vehicle controls**, **Bottom tiles**, **Parked location** and **Extras**. Your own buttons can be given names and icons there; `labels:` and names or icons for your own readings are YAML only. Map and charging animation settings only show when they can do something.

## Development

The card is written in `src/` and joined into `deepal-vehicle-card.js` (and its copy in `dist/`):

```bash
node scripts/build.mjs
```

```bash
node --test test/
```

To see every view with a pretend car, serve this folder (`python3 -m http.server`) and open `/gallery/index.html`.

## Changan Uni font

`font: changan` (**Changan Uni** in the visual editor) uses Changan's typeface. The font is **not included** with this card; supply your own copy that you are licensed to use.

Put these three files in `config/www/fonts/changan/` (names are case-sensitive):

- `CHANGANUNITYPE-LIGHT.TTF`
- `CHANGANUNITYPE-REGULAR.TTF`
- `CHANGANUNITYPE-BOLD.TTF`

No dashboard resource or CSS is needed. Reload the page after adding them. If you have only just created `config/www/`, restart Home Assistant first. Without the files the card uses the system font.

## Manual install

Copy `deepal-vehicle-card.js` into `config/www/`, then add a Lovelace resource:

- URL: `/local/deepal-vehicle-card.js`
- Type: JavaScript Module

## Notes

- Not affiliated with Changan or Deepal
- Uses Material Design icons; vehicle art comes from paint presets, an optional `image` URL, or your integration image entity
- Companion to [ha-deepal-cloud](https://github.com/BeauGiles/ha-deepal-cloud); keep that integration for telemetry and commands
- After upgrading the card in HACS, hard-refresh the browser (or clear the Companion app cache) so the new JS loads
