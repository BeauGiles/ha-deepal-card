/**
 * Deepal Vehicle Card — home screen inspired by the official Deepal app.
 *
 * Config:
 *   type: custom:deepal-vehicle-card
 *   device: <device id>                     # or entity: any Deepal entity
 *   show_title: true|false                   # show the card title (default true)
 *   name: Cosmic                           # optional title text (blank = HA device name)
 *   layout: standard | wide | compact | status  # default wide = side-by-side; stacks when narrow
 *   status_details: true|false               # status layout: links, readings and refresh under the car
 *   density: comfortable | compact         # default compact = tighter padding / shorter card
 *   font: dashboard (default, match the dashboard) | system | rounded | condensed | modern | changan
 *     changan needs your own font files in /config/www/fonts/changan/ (see README)
 *   controls: [lock, windows, boot, lights]  # up to 4 of: lock|windows|boot|lights|horn|climate|wheel|seat|status
 *   show_controls_title: true|false          # "Vehicle control" heading above the buttons
 *   show_control_labels: true|false          # short labels under each control button
 *   confirm_actions: true|false              # every command needs a second tap (−/+ and times don't)
 *   show_range: true|false                   # estimated range under SOC (default true)
 *   show_opening_status: true|false          # open door/window lines under the car
 *   show_alerts: true|false                  # door/window/boot/tyre alert chips
 *   show_last_updated: true|false            # “Updated …” when data is >1h old (3h while Asleep)
 *   tiles: [temperature, charge]             # info: temperature|charge|location|garage|schedule
 *                                            # or action tiles: lock|windows|boot|lights|horn|climate|wheel|seat|status
 *                                            # up to 2 normally; 3rd tile shows in wide layout only
 *                                            # use [] / all None for car + controls only
 *   map_path: /dashboard-garage/0            # optional: location tile tap navigates here
 *   keep_map: true|false                     # the map tile never swaps to charge or garage
 *   show_address: true|false                 # parked address and time under the tiles
 *   location_zones_only: true|false          # no map or street away from your zones
 *   map_style: osm | ha                      # picture, or Home Assistant's own map
 *   show_status_button: true|false           # status button on the picture; hidden by default if status is a control or tile
 *   low_battery_warning: 0                   # alert at or below this % (0 = off)
 *   custom_buttons: [script.x, {entity, name, icon}]
 *   custom_readings: [sensor.x]
 *   accent_color / background_color: "#rrggbb"
 *   labels: { "Locked": "All locked up" }    # change any wording
 *   tap_action: { action: more-info }        # compact layout
 *   garage_entity: cover.garage_door         # optional: when home, map swaps to this cover
 *   theme: light | dark | auto             # default: auto (follows HA dark mode)
 *   paints_url: https://…/paints.json      # optional remote paint catalog (defaults to repo)
 *   paint: cosmic | sunset | lunar | eclipse | comet | celestial
 *     optional S07 exterior colour — sets studio wash + transparent cutout(s)
 *   charge_animation: sweep | pulse | off   # behind the car while plugged/charging (default off; sweep if the bar is off)
 *   show_charge_bar: true|false             # bar under the status: now, target, finish time
 *   background: auto | plain | soft | flat | garage | nebula | celestial | eclipse | lunar | sunset | cosmic | comet
 *     auto (default) = paint studio wash when paint is set, otherwise soft
 *     soft = cool app-like gradient (always, even with paint)
 *     flat = solid colour
 *     garage / paint names = S07 studio washes (full dark in dark theme;
 *       light theme = tinted shell + dark hero stage so the card isn’t a black slab)
 *   drive_animation: side | top | off   # while In use: side-on (needs a side picture) or from above
 *   images: { top: /local/car-top.png } # your own nose-up cutout for the overhead view
 *   body_color: "#9bbb2f"               # that car's colour; default follows paint
 *   angle: sidefront | side | sideback     # which cutout when paint/images has multiple
 *   cycle_angle: true|false                # tap car to cycle angles (default true)
 *   image: https://... or /local/...png    # single cutout (overrides paint + entity image)
 *   images:                                # optional per-angle overrides
 *     sidefront: https://...
 *     side: https://...
 *     sideback: https://...
 *   entities:                              # optional entity overrides
 *     range: sensor.xxx
 *     soc: sensor.xxx
 *     garage: cover.xxx
 *     ...
 */
(() => {
  const CARD_TYPE = "deepal-vehicle-card";
  const CARD_VERSION = "1.26.2";

  /** Below this card width, layout: wide stacks like standard (phones / tight columns). */
  const WIDE_MIN_WIDTH = 720;
  /** Cabin at/above this (°C) with climate off → hot-cabin emphasis. */
  const HOT_CABIN_C = 34;
  /** Seat heat level when toggling on from the card (0–3). */
  const SEAT_HEAT_ON_LEVEL = 2;
  const MAX_TILES_STACKED = 2;
  const MAX_TILES_WIDE = 3;

  /** Only show “Updated …” when telematics are at least this old. */
  const LAST_UPDATED_STALE_MS = 60 * 60 * 1000;
  /** While Asleep, wait longer before the stamp — Asleep already signals quiet. */
  const LAST_UPDATED_ASLEEP_STALE_MS = 3 * 60 * 60 * 1000;

  /** Sections: "full" spans the whole section even when column_span > 1 (24-col grid). */
  const FULL_GRID_OPTIONS = {
    columns: "full",
    rows: "auto",
  };

  function withFullGridOptions(config) {
    const existing =
      config && config.grid_options && typeof config.grid_options === "object"
        ? config.grid_options
        : {};
    // Keep rows/min/max the user set in the layout editor, but always fill width.
    return {
      ...config,
      grid_options: {
        ...FULL_GRID_OPTIONS,
        ...existing,
        columns: "full",
      },
    };
  }

  function controlsToSlots(controls) {
    const slots = [...(controls || [])];
    while (slots.length < 4) slots.push("");
    return slots.slice(0, 4);
  }

  function slotsToControls(slots) {
    const out = [];
    for (const slot of slots || []) {
      if (!slot) continue;
      if (CONTROL_KEYS.includes(slot) && !out.includes(slot)) out.push(slot);
    }
    return out;
  }

  /** Newer options: what they are when left out of the config. */
  const EDITOR_DEFAULTS = {
    font: "dashboard",
    keep_map: false,
    show_charge_bar: true,
    show_address: true,
    status_details: true,
    location_zones_only: false,
    map_style: "osm",
    low_battery_warning: 0,
    custom_buttons: [],
    custom_readings: [],
    accent_color: "",
    background_color: "",
    tap_action: null,
  };

  /**
   * The editor's form for one layout, made from all the fields that can do something: only what
   * that layout uses, with the car, layout, title and paint on top and the rest in closed sections.
   */
  function editorSchema(full, layout) {
    const fields = {};
    const buttonNames = [];
    const collect = (list) => {
      for (const item of list) {
        if (item.name.startsWith("section_button_")) buttonNames.push(item);
        else if (item.schema) collect(item.schema);
        else fields[item.name] = item;
      }
    };
    collect(full);
    const pick = (names) => names.map((name) => fields[name]).filter(Boolean);
    const section = (name, title, icon, schema) => ({ type: "expandable", name, flatten: true, title, icon, schema });
    const grid = (name, names) => ({ type: "grid", name, flatten: true, schema: pick(names) });
    const look = (more) =>
      section("section_appearance", "Look", "mdi:palette-outline",
        pick(["show_title", "theme", "font", "background", "accent_color", "background_color", ...more]));
    const top = pick(["device", "layout", "name", "paint"]);

    if (layout === "status") return [...top, ...pick(["status_details"]), look(["top_image"])];
    if (layout === "compact") {
      return [...top, look(["image"]),
        section("section_extras", "Extras", "mdi:puzzle-outline",
          pick(["low_battery_warning", "location_zones_only", "tap_action"]))];
    }
    const tiles = layout === "wide" ? ["tile_left", "tile_right", "tile_extra"] : ["tile_left", "tile_right"];
    return [...top,
      look(["density", "angle", "cycle_angle", "image", "top_image"]),
      section("section_layout", "Under the car", "mdi:car-info",
        pick(["show_range", "show_opening_status", "show_alerts", "show_last_updated", "show_charge_bar",
          "charge_animation", "drive_animation", "low_battery_warning", "custom_readings"])),
      section("section_controls", "Buttons", "mdi:car-key", [
        grid("controls_grid", ["control_1", "control_2", "control_3", "control_4"]),
        ...pick(["show_controls_title", "show_control_labels", "confirm_actions", "show_status_button",
          "custom_buttons"]),
        ...buttonNames,
      ]),
      section("section_tiles", "Bottom tiles", "mdi:view-grid-outline",
        [grid("tiles_grid", tiles), ...pick(["garage_entity"])]),
      section("section_location", "Parked location", "mdi:map-marker",
        pick(["keep_map", "show_address", "location_zones_only", "map_style", "map_path"]))];
  }

  function editorLabel(schema) {
    const labels = {
      entity: "Deepal entity (anchor)",
      device: "Car",
      keep_map: "Keep the map tile (no swap to charge or garage)",
      show_address: "Show the parked address",
      status_details: "Show links and readings (car status layout)",
      location_zones_only: "Only show the location in known zones",
      map_style: "Map",
      show_status_button: "Show the car status button",
      low_battery_warning: "Low battery warning at (0 = off)",
      custom_buttons: "Your own buttons",
      custom_readings: "Your own readings",
      accent_color: "Accent colour (e.g. #ff8800)",
      background_color: "Background colour",
      tap_action: "Tap action (compact layout)",
      show_title: "Show title",
      name: "Title text",
      layout: "Layout",
      density: "Density",
      font: "Font",
      tile_left: "Left tile",
      tile_right: "Right tile",
      tile_extra: "Third tile (wide only)",
      control_1: "Control 1",
      control_2: "Control 2",
      control_3: "Control 3",
      control_4: "Control 4",
      show_controls_title: "Show “Vehicle control” heading",
      show_control_labels: "Show labels under buttons",
      confirm_actions: "Tap twice to send commands",
      show_range: "Show estimated range",
      show_opening_status: "Show open doors / windows lines",
      show_alerts: "Show alert icons",
      show_last_updated: "Show last updated",
      theme: "Theme",
      paint: "Paint (cutout colour)",
      angle: "Camera angle",
      cycle_angle: "Tap car to change angle",
      background: "Background",
      charge_animation: "Charging animation",
      show_charge_bar: "Show the charge bar",
      drive_animation: "In use animation",
      image: "Custom image URL (optional)",
      top_image: "Overhead picture URL (optional)",
      map_path: "Location tap path (optional dashboard)",
      garage_entity: "Garage door (when home)",
    };
    if (schema.name.startsWith("button_name|")) return "Name";
    if (schema.name.startsWith("button_icon|")) return "Icon";
    return labels[schema.name] || schema.name;
  }

  function editorHelper(schema) {
    if (schema.name === "top_image") {
      return "A nose-up cutout of your car, used in the view from above.";
    }
    if (schema.name === "status_details") {
      return "Turn off to show only the car, with the odometer underneath.";
    }
    if (schema.name === "show_title") {
      return "Turn off to hide the card title completely.";
    }
    if (schema.name === "garage_entity") {
      return "When the car is Home and a location tile is shown, swap the map for open/close controls for this cover.";
    }
    if (schema.name === "map_path") {
      return "Optional. Tap the location map to open this dashboard path instead of tracker more-info.";
    }
    if (schema.name === "name") {
      return "Optional. Leave blank to use the Home Assistant device name (e.g. Cosmic).";
    }
    if (schema.name === "show_controls_title") {
      return "Heading above the control buttons.";
    }
    if (schema.name === "show_control_labels") {
      return "Shows the next action under each button (e.g. Unlock, Close).";
    }
    if (schema.name === "density") {
      return "Compact tightens padding and the hero so the card sits closer to neighbouring cards.";
    }
    if (schema.name === "angle") {
      return "Starting / locked view when multiple cutouts are available.";
    }
    if (schema.name === "cycle_angle") {
      return "Turn off to keep the camera angle fixed (use Camera angle above).";
    }
    if (schema.name === "theme") {
      return "Auto follows Home Assistant. Paint washes stay full studio in dark; light mode uses a tinted shell + dark stage behind the car.";
    }
    if (schema.name === "background") {
      return "Auto follows the paint wash. Soft is the cool app-style gradient. Paint washes adapt to light/dark theme.";
    }
    if (schema.name === "charge_animation") {
      return "Extra movement behind the car. Off by default while the charge bar is shown. Sweep moves left to right; Pulse is a soft glow.";
    }
    if (schema.name === "drive_animation") {
      return "Shown while the car is In use. Side-on keeps the car's profile with the road moving under it.";
    }
    if (schema.name === "confirm_actions") {
      return "Require a second tap within a few seconds for every command to the car or garage.";
    }
    if (schema.name === "tile_extra") {
      return "Shown only in wide layout on a wide card. Hidden when the card stacks on a phone.";
    }
    if (schema.name === "show_range") {
      return "Range line under the state of charge.";
    }
    if (schema.name === "show_opening_status") {
      return "Lists open doors / boot / windows under the car.";
    }
    if (schema.name === "show_alerts") {
      return "Corner chips for open doors, windows, boot, tyre/TPMS, 12 V, or other dash warnings.";
    }
    if (schema.name === "show_last_updated") {
      return "Shows “Updated … ago” under the car when telematics are older than 1 hour (3 hours while Asleep).";
    }
    return undefined;
  }

  function cycleAngleEnabled(config) {
    if (!config) return true;
    if (config.cycle_angle != null) return !!config.cycle_angle;
    if (config.lock_angle != null) return !config.lock_angle;
    if (config.tap_cycle_angle != null) return !!config.tap_cycle_angle;
    return true;
  }

  function configFlag(config, key, defaultValue) {
    if (!config || config[key] == null) return defaultValue;
    return !!config[key];
  }

  function showTitle(config) {
    return configFlag(config, "show_title", true);
  }

  function showControlsTitle(config) {
    return configFlag(config, "show_controls_title", true);
  }

  function showControlLabels(config) {
    return configFlag(config, "show_control_labels", false);
  }

  function confirmActions(config) {
    return configFlag(config, "confirm_actions", true);
  }

  function showRange(config) {
    return configFlag(config, "show_range", true);
  }

  function showOpeningStatus(config) {
    return configFlag(config, "show_opening_status", true);
  }

  function showAlerts(config) {
    return configFlag(config, "show_alerts", true);
  }

  function showLastUpdated(config) {
    return configFlag(config, "show_last_updated", true);
  }

  /** The bar under the status while plugged in (default on). */
  function chargeBarShown(config) {
    return configFlag(config, "show_charge_bar", true);
  }

  /** sweep | pulse | off behind the car. Off by default while the bar shows: one moving thing is enough. */
  function chargeAnimation(config) {
    const raw = config && config.charge_animation;
    if (raw === false) return "off";
    const fallback = chargeBarShown(config) ? "off" : "sweep";
    const value = (raw == null ? fallback : String(raw)).toLowerCase().trim();
    if (value === "pulse" || value === "glow" || value === "ambient") return "pulse";
    if (
      value === "off" ||
      value === "none" ||
      value === "false" ||
      value === "no"
    ) {
      return "off";
    }
    return "sweep";
  }

  function densityMode(config) {
    const raw = ((config && config.density) || "compact")
      .toString()
      .toLowerCase()
      .trim();
    return raw === "comfortable" ? "comfortable" : "compact";
  }

  const LAST_UPDATED_MIN_MS = Date.UTC(2000, 0, 1);

  function sanitizeTimestampMs(ms) {
    if (!Number.isFinite(ms)) return NaN;
    if (ms < LAST_UPDATED_MIN_MS || ms > Date.now() + 86400000) return NaN;
    return ms;
  }

  /**
   * Parse a sensor state that is itself a timestamp (ISO or unix).
   * Never Date.parse bare numbers like range "420" — that becomes year 420.
   */
  function parseTimestampValue(raw) {
    if (raw == null || raw === "") return NaN;
    const str = String(raw).trim();
    if (!str || str === "unknown" || str === "unavailable") return NaN;
    const asNum = Number(str);
    if (Number.isFinite(asNum)) {
      if (asNum > 1e12) return sanitizeTimestampMs(asNum); // ms
      if (asNum > 1e9) return sanitizeTimestampMs(asNum * 1000); // seconds
      return NaN; // SOC / range / etc.
    }
    if (/^\d+(\.\d+)?$/.test(str)) return NaN;
    return sanitizeTimestampMs(Date.parse(str));
  }

  /** Epoch ms for a last-updated sensor/state, or NaN. */
  function lastUpdatedMs(isoOrState) {
    if (typeof isoOrState === "string") return parseTimestampValue(isoOrState);
    if (!isoOrState || typeof isoOrState !== "object") return NaN;
    const fromState = parseTimestampValue(isoOrState.state);
    if (Number.isFinite(fromState)) return fromState;
    const fromUpdated = sanitizeTimestampMs(
      Date.parse(isoOrState.last_updated || "")
    );
    if (Number.isFinite(fromUpdated)) return fromUpdated;
    return sanitizeTimestampMs(Date.parse(isoOrState.last_changed || ""));
  }

  /** Relative luminance 0–1 from a CSS colour, or null if unparsable. */
  function cssColorLuminance(value) {
    if (!value) return null;
    const raw = value.trim().toLowerCase();
    let r;
    let g;
    let b;
    const hex = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex) {
      let h = hex[1];
      if (h.length === 3) h = h.split("").map((c) => c + c).join("");
      r = parseInt(h.slice(0, 2), 16);
      g = parseInt(h.slice(2, 4), 16);
      b = parseInt(h.slice(4, 6), 16);
    } else {
      const rgb = raw.match(
        /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/
      );
      if (!rgb) return null;
      r = Number(rgb[1]);
      g = Number(rgb[2]);
      b = Number(rgb[3]);
    }
    if (![r, g, b].every((n) => Number.isFinite(n))) return null;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  /** Infer light/dark from HA shell CSS vars (more reliable than darkMode alone). */
  function haShellThemeMode(cardFirst = false) {
    const props = cardFirst
      ? ["--ha-card-background", "--card-background-color"]
      : [];
    props.push(
      "--primary-background-color",
      "--ha-card-background",
      "--card-background-color",
      "background-color"
    );
    const roots = [document.body, document.documentElement];
    const ha = document.querySelector("home-assistant");
    if (ha) roots.unshift(ha);
    for (const el of roots) {
      if (!el) continue;
      try {
        const styles = getComputedStyle(el);
        for (const prop of props) {
          const lum = cssColorLuminance(styles.getPropertyValue(prop));
          if (lum == null) continue;
          return lum >= 0.45 ? "light" : "dark";
        }
      } catch (_err) {
        /* ignore */
      }
    }
    return null;
  }

  function formatRelativeUpdated(
    isoOrState,
    { staleMs = LAST_UPDATED_STALE_MS } = {}
  ) {
    const ms = lastUpdatedMs(isoOrState);
    if (!Number.isFinite(ms)) return "";
    const ago = Math.max(0, Date.now() - ms);
    if (ago < staleMs) return "";
    const min = Math.floor(ago / 60000);
    const hr = Math.floor(min / 60);
    if (hr < 48) return `Updated ${hr} h ago`;
    const day = Math.floor(hr / 24);
    if (day > 365) return "Updated over a year ago";
    return `Updated ${day} d ago`;
  }
  const DEFAULT_CONTROLS = ["lock", "windows", "boot", "lights"];
  const DEFAULT_TILES = ["temperature", "charge"];
  const ACTION_KEYS = [
    "lock",
    "windows",
    "boot",
    "lights",
    "horn",
    "climate",
    "wheel",
    "seat",
    "status",
  ];
  const CONTROL_KEYS = ACTION_KEYS;
  const ACTION_OPTIONS = [
    { value: "lock", label: "Doors lock / unlock" },
    { value: "windows", label: "Windows up / down" },
    { value: "boot", label: "Boot open / close" },
    { value: "lights", label: "Flash lights" },
    { value: "horn", label: "Honk horn" },
    { value: "climate", label: "Climate on / off" },
    { value: "wheel", label: "Steering wheel heating" },
    { value: "seat", label: "Driver seat heat" },
    { value: "status", label: "Car status view" },
    { value: "", label: "None" },
  ];
  const CONTROL_OPTIONS = ACTION_OPTIONS;
  const INFO_TILE_TYPES = [
    "temperature",
    "charge",
    "location",
    "garage",
    "schedule",
  ];
  const TILE_TYPES = [...INFO_TILE_TYPES, ...ACTION_KEYS];
  const TILE_OPTIONS = [
    { value: "", label: "None" },
    { value: "temperature", label: "Temperature (cabin)" },
    { value: "charge", label: "Charge (power, ETA, limit)" },
    { value: "location", label: "Location / map" },
    { value: "garage", label: "Garage door" },
    { value: "schedule", label: "Charge schedule" },
    { value: "lock", label: "Doors lock / unlock" },
    { value: "windows", label: "Windows up / down" },
    { value: "boot", label: "Boot open / close" },
    { value: "lights", label: "Flash lights" },
    { value: "horn", label: "Honk horn" },
    { value: "climate", label: "Climate on / off" },
    { value: "wheel", label: "Steering wheel heating" },
    { value: "seat", label: "Driver seat heat" },
    { value: "status", label: "Car status view" },
  ];
  const ACTION_META = {
    lock: {
      title: "Doors",
      short: "Lock",
      icon: "mdi:lock",
    },
    windows: {
      title: "Windows",
      short: "Windows",
      icon: "mdi:car-door",
    },
    boot: {
      title: "Boot",
      short: "Boot",
      icon: "mdi:car-back",
    },
    lights: { title: "Lights", short: "Flash", icon: "mdi:car-parking-lights" },
    horn: { title: "Horn", short: "Horn", icon: "mdi:bullhorn" },
    climate: {
      title: "Climate",
      short: "Climate",
      icon: "mdi:fan",
    },
    wheel: { title: "Wheel heat", short: "Wheel", icon: "mdi:steering" },
    seat: {
      title: "Seat heat",
      short: "Seat",
      icon: "mdi:car-seat-heater",
    },
    status: { title: "Car status", short: "Status", icon: "mdi:car-info" },
  };
  const FONT_PRESETS = {
    // The default: whatever font the dashboard around the card uses.
    dashboard: "inherit",
    system:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    rounded:
      'ui-rounded, "Nunito Sans", "Avenir Next Rounded", "Segoe UI", sans-serif',
    condensed:
      '"Avenir Next Condensed", "Helvetica Neue Condensed", "Arial Narrow", sans-serif',
    modern: '"SF Pro Display", Inter, "Segoe UI", Roboto, Helvetica, sans-serif',
    changan:
      '"DeepalChanganUni", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  };
  /** The card ships no Changan font files: users copy their own to this folder. */
  const CHANGAN_FONT_PATH = "/local/fonts/changan/";
  const CHANGAN_FONT_FILES = [
    ["CHANGANUNITYPE-LIGHT.TTF", "100 300"],
    ["CHANGANUNITYPE-REGULAR.TTF", "400 500"],
    ["CHANGANUNITYPE-BOLD.TTF", "600 900"],
  ];
  /**
   * The font draws °, ·, quotes, bullets and arrows a full character wide, as in
   * Chinese text, so those come from the system font instead.
   */
  const CHANGAN_FONT_RANGE =
    "U+0000-009F, U+00C0-00D6, U+00D8-00F6, U+00F8-02AF, U+0300-1FFF, U+2C00-10FFFF";
  let changanFontRequested = false;

  /** Register once per page; a missing file leaves the system font in place. */
  function loadChanganFont() {
    if (changanFontRequested || typeof FontFace !== "function") return;
    changanFontRequested = true;
    for (const [file, weight] of CHANGAN_FONT_FILES) {
      const url = CHANGAN_FONT_PATH + file;
      const face = new FontFace("DeepalChanganUni", `url("${url}")`, {
        weight,
        display: "swap",
        unicodeRange: CHANGAN_FONT_RANGE,
      });
      document.fonts.add(face);
      face.load().catch(() => {
        console.warn(`${CARD_TYPE}: font: changan could not load ${url}`);
      });
    }
  }
  /** Remote paint catalog — edit paints.json on main to refresh cutouts without a card bump. */
  const DEFAULT_PAINTS_URL =
    "https://cdn.jsdelivr.net/gh/BeauGiles/ha-deepal-card@main/paints.json";
  const DEFAULT_PAINTS_URL_FALLBACK =
    "https://raw.githubusercontent.com/BeauGiles/ha-deepal-card/main/paints.json";
  /** Second tap must land within this window (same idea as ha-volvo-card). */
  const CONFIRM_MS = 4000;
  /** Retry waits after a failed registry lookup or car picture: doubling, up to a minute. */
  const REGISTRY_RETRY_MS = 5000;
  const HERO_RETRY_MS = 1500;
  const MAX_RETRY_MS = 60000;
  /** Door/window/boot open this long before it becomes an alert chip. */
  const OPEN_WARN_MS = 10 * 60 * 1000;
  /** The car stays awake for a while after it's switched off, so wait before “Asleep”. */
  const ASLEEP_AFTER_MS = 15 * 60 * 1000;

  const BACKGROUNDS = [
    "auto",
    "plain",
    "soft",
    "flat",
    "garage",
    "nebula",
    "celestial",
    "eclipse",
    "lunar",
    "sunset",
    "cosmic",
    "comet",
  ];

  const ANGLES = ["sidefront", "side", "sideback"];

  const wixMedia = (id) => `https://static.wixstatic.com/media/${id}`;

  /** Transparent Deepal HK cutouts (raw PNG, not the /v1/fill AVIF transforms). */
  const PAINTS = {
    cosmic: {
      label: "Cosmic Yellow",
      background: "cosmic",
      images: {
        side: wixMedia("94846b_b4fb9cf0fdc242a5897125d4008f341d~mv2.png"),
        sidefront: wixMedia("94846b_444b0443885b4aa9ab1a4d3d759a242b~mv2.png"),
        sideback: wixMedia("94846b_3c7db36140e946c8a78f639c4fe6442a~mv2.png"),
      },
    },
    sunset: {
      label: "Sunset Orange",
      background: "sunset",
      images: {
        sideback: wixMedia("94846b_d502c63412e0411f87acd85978dd2bbc~mv2.png"),
      },
    },
    lunar: {
      label: "Lunar Grey",
      background: "lunar",
      images: {
        sideback: wixMedia("94846b_1d76b2ce5c934255a1faa838f0049a3f~mv2.png"),
      },
    },
    eclipse: {
      label: "Eclipse Black",
      background: "eclipse",
      images: {
        sideback: wixMedia("94846b_bdc3ba0043bd4853bf4fa6be8d14c9a3~mv2.png"),
      },
    },
    comet: {
      label: "Comet White",
      background: "comet",
      images: {
        sideback: wixMedia("94846b_e762ccdf622e48a587aff35e07920c02~mv2.png"),
      },
    },
    celestial: {
      label: "Celestial Blue",
      background: "celestial",
      images: {
        sideback: wixMedia("94846b_86b0de3d254a425ea1a970f34e54389c~mv2.png"),
      },
    },
  };

  const PAINT_ALIASES = {
    yellow: "cosmic",
    green: "cosmic",
    orange: "sunset",
    grey: "lunar",
    gray: "lunar",
    black: "eclipse",
    white: "comet",
    blue: "celestial",
  };

  /** @type {Map<string, Promise<boolean>>} */
  const paintsCatalogFetches = new Map();

  /** @type {Array<{key: string, domain: string, slot: string}>} */
  const ENTITY_SLOTS = [
    { key: "drv_mileage", domain: "sensor", slot: "range" },
    { key: "soc", domain: "sensor", slot: "soc" },
    { key: "charge_status", domain: "sensor", slot: "chargeStatus" },
    { key: "charge_status", domain: "binary_sensor", slot: "charging" },
    { key: "last_updated_at", domain: "sensor", slot: "lastUpdated" },
    { key: "vehicle_image", domain: "image", slot: "image" },
    { key: "doors_lock", domain: "lock", slot: "lock" },
    { key: "windows_lower", domain: "button", slot: "windowsLower" },
    { key: "windows_raise", domain: "button", slot: "windowsRaise" },
    { key: "boot_open", domain: "button", slot: "bootOpen" },
    { key: "boot_close", domain: "button", slot: "bootClose" },
    { key: "flash_lights", domain: "button", slot: "flashLights" },
    { key: "honk_horn", domain: "button", slot: "honkHorn" },
    { key: "inside_temp", domain: "sensor", slot: "insideTemp" },
    { key: "cabin_climate", domain: "climate", slot: "climate" },
    {
      key: "steering_wheel_heating_control",
      domain: "switch",
      slot: "wheelHeat",
    },
    {
      key: "driver_seat_heating_control",
      domain: "number",
      slot: "seatHeat",
    },
    { key: "remain_charge_time_hhmm", domain: "sensor", slot: "remainChargeTime" },
    { key: "charging_power", domain: "sensor", slot: "chargePower" },
    { key: "charge_limit_control", domain: "number", slot: "chargeLimit" },
    { key: "charge_schedule_control", domain: "switch", slot: "chargeSchedule" },
    { key: "power_status", domain: "sensor", slot: "powerStatus" },
    { key: "any_window_open", domain: "binary_sensor", slot: "anyWindow" },
    { key: "any_door_open", domain: "binary_sensor", slot: "anyDoor" },
    { key: "front_left_door_open", domain: "binary_sensor", slot: "doorFl" },
    { key: "front_right_door_open", domain: "binary_sensor", slot: "doorFr" },
    { key: "rear_left_door_open", domain: "binary_sensor", slot: "doorRl" },
    { key: "rear_right_door_open", domain: "binary_sensor", slot: "doorRr" },
    { key: "front_left_window_open", domain: "binary_sensor", slot: "winFl" },
    { key: "front_right_window_open", domain: "binary_sensor", slot: "winFr" },
    { key: "rear_left_window_open", domain: "binary_sensor", slot: "winRl" },
    { key: "rear_right_window_open", domain: "binary_sensor", slot: "winRr" },
    { key: "trunk", domain: "binary_sensor", slot: "bootOpenState" },
    { key: "hood", domain: "binary_sensor", slot: "hood" },
    { key: "charge_con_status", domain: "binary_sensor", slot: "pluggedAc" },
    { key: "dc_charge_gun_connect_status", domain: "binary_sensor", slot: "pluggedDc" },
    { key: "tire_low_pressure", domain: "binary_sensor", slot: "tireWarn" },
    { key: "warning_tpms", domain: "binary_sensor", slot: "warnTpms" },
    { key: "warning_12v_battery", domain: "binary_sensor", slot: "warn12v" },
    { key: "warning_brake_fluid", domain: "binary_sensor", slot: "warnBrakeFluid" },
    { key: "warning_brake", domain: "binary_sensor", slot: "warnBrake" },
    { key: "warning_power_limit", domain: "binary_sensor", slot: "warnPowerLimit" },
    { key: "warning_power_system", domain: "binary_sensor", slot: "warnPowerSystem" },
    {
      key: "warning_traction_battery_low",
      domain: "binary_sensor",
      slot: "warnTractionLow",
    },
    {
      key: "warning_coolant_temperature",
      domain: "binary_sensor",
      slot: "warnCoolant",
    },
    { key: "warning_airbag", domain: "binary_sensor", slot: "warnAirbag" },
    { key: "warning_abs", domain: "binary_sensor", slot: "warnAbs" },
    { key: "warning_eps", domain: "binary_sensor", slot: "warnEps" },
    { key: "connect_status", domain: "binary_sensor", slot: "online" },
    { key: "vehicle_status", domain: "sensor", slot: "vehicleStatus" },
    { key: "speed", domain: "sensor", slot: "speed" },
    { key: "location", domain: "device_tracker", slot: "location" },
    { key: "parked_address", domain: "sensor", slot: "parkedAddress" },
    { key: "charge_finish_time", domain: "sensor", slot: "finishTime" },
    { key: "charging_type", domain: "sensor", slot: "chargingType" },
    { key: "charge_schedule_start_time", domain: "time", slot: "scheduleStart" },
    { key: "charge_schedule_end_time", domain: "time", slot: "scheduleEnd" },
    { key: "awake", domain: "binary_sensor", slot: "awake" },
    { key: "refresh", domain: "button", slot: "refresh" },
    { key: "firmware_update", domain: "update", slot: "firmware" },
    { key: "inside_humidity", domain: "sensor", slot: "humidity" },
    { key: "outside_temp", domain: "sensor", slot: "outsideTemp" },
    { key: "total_mileage", domain: "sensor", slot: "odometer" },
    { key: "fuel_level", domain: "sensor", slot: "fuelLevel" },
    { key: "fuel_range", domain: "sensor", slot: "fuelRange" },
    { key: "driver_seat_ventilation_control", domain: "number", slot: "seatVent" },
    { key: "front_passenger_seat_heating_control", domain: "number", slot: "passHeat" },
    { key: "front_passenger_seat_ventilation_control", domain: "number", slot: "passVent" },
    { key: "tire_front_left_pressure", domain: "sensor", slot: "tyreFl" },
    { key: "tire_front_right_pressure", domain: "sensor", slot: "tyreFr" },
    { key: "tire_rear_left_pressure", domain: "sensor", slot: "tyreRl" },
    { key: "tire_rear_right_pressure", domain: "sensor", slot: "tyreRr" },
    { key: "tire_front_left_warning", domain: "binary_sensor", slot: "tyreWarnFl" },
    { key: "tire_front_right_warning", domain: "binary_sensor", slot: "tyreWarnFr" },
    { key: "tire_rear_left_warning", domain: "binary_sensor", slot: "tyreWarnRl" },
    { key: "tire_rear_right_warning", domain: "binary_sensor", slot: "tyreWarnRr" },
  ];

  /** Dash-light warnings rolled into one alert chip (12V / tyre are separate). */
  const DASH_WARN_SLOTS = [
    { slot: "warnBrakeFluid", title: "Brake fluid warning" },
    { slot: "warnBrake", title: "Brake warning" },
    { slot: "warnPowerLimit", title: "Power limit warning" },
    { slot: "warnPowerSystem", title: "Power system warning" },
    { slot: "warnTractionLow", title: "Low traction battery warning" },
    { slot: "warnCoolant", title: "Coolant temperature warning" },
    { slot: "warnAirbag", title: "Airbag warning" },
    { slot: "warnAbs", title: "ABS warning" },
    { slot: "warnEps", title: "Power steering warning" },
  ];

  /** Display order for the secondary openings line. */
  const OPENING_LINES = [
    { slot: "doorFl", label: "Front Left Door Open", kind: "door" },
    { slot: "doorFr", label: "Front Right Door Open", kind: "door" },
    { slot: "doorRl", label: "Rear Left Door Open", kind: "door" },
    { slot: "doorRr", label: "Rear Right Door Open", kind: "door" },
    { slot: "bootOpenState", label: "Boot Open", kind: "door" },
    { slot: "hood", label: "Bonnet Open", kind: "door" },
    { slot: "winFl", label: "Front Left Window Open", kind: "window" },
    { slot: "winFr", label: "Front Right Window Open", kind: "window" },
    { slot: "winRl", label: "Rear Left Window Open", kind: "window" },
    { slot: "winRr", label: "Rear Right Window Open", kind: "window" },
  ];

  const SLOT_OVERRIDE_KEYS = {
    range: "range",
    soc: "soc",
    charge_status: "chargeStatus",
    charging: "charging",
    last_updated: "lastUpdated",
    last_updated_at: "lastUpdated",
    image: "image",
    vehicle_image: "image",
    lock: "lock",
    doors: "lock",
    windows_lower: "windowsLower",
    windows_raise: "windowsRaise",
    boot_open: "bootOpen",
    boot_close: "bootClose",
    flash_lights: "flashLights",
    honk_horn: "honkHorn",
    inside_temp: "insideTemp",
    climate: "climate",
    cabin_climate: "climate",
    steering_wheel_heating: "wheelHeat",
    steering_wheel_heating_control: "wheelHeat",
    wheel_heat: "wheelHeat",
    wheel: "wheelHeat",
    driver_seat_heating: "seatHeat",
    driver_seat_heating_control: "seatHeat",
    seat_heat: "seatHeat",
    seat: "seatHeat",
    remain_charge_time: "remainChargeTime",
    remain_charge_time_hhmm: "remainChargeTime",
    charge_power: "chargePower",
    charging_power: "chargePower",
    charge_limit: "chargeLimit",
    charge_limit_control: "chargeLimit",
    max_soc_percent: "chargeLimit",
    charge_schedule: "chargeSchedule",
    charge_schedule_control: "chargeSchedule",
    schedule: "chargeSchedule",
    power_status: "powerStatus",
    power: "powerStatus",
    any_window: "anyWindow",
    any_window_open: "anyWindow",
    any_door: "anyDoor",
    any_door_open: "anyDoor",
    front_left_door_open: "doorFl",
    front_right_door_open: "doorFr",
    rear_left_door_open: "doorRl",
    rear_right_door_open: "doorRr",
    front_left_window_open: "winFl",
    front_right_window_open: "winFr",
    rear_left_window_open: "winRl",
    rear_right_window_open: "winRr",
    boot: "bootOpenState",
    trunk: "bootOpenState",
    hood: "hood",
    plugged: "pluggedAc",
    plugged_ac: "pluggedAc",
    charge_con_status: "pluggedAc",
    plugged_dc: "pluggedDc",
    dc_charge_gun_connect_status: "pluggedDc",
    tire_warn: "tireWarn",
    tire_low_pressure: "tireWarn",
    warning_tpms: "warnTpms",
    warn_tpms: "warnTpms",
    warning_12v_battery: "warn12v",
    warn_12v: "warn12v",
    warning_brake_fluid: "warnBrakeFluid",
    warning_brake: "warnBrake",
    warning_power_limit: "warnPowerLimit",
    warning_power_system: "warnPowerSystem",
    warning_traction_battery_low: "warnTractionLow",
    warning_coolant_temperature: "warnCoolant",
    warning_airbag: "warnAirbag",
    warning_abs: "warnAbs",
    warning_eps: "warnEps",
    online: "online",
    connect_status: "online",
    vehicle_status: "vehicleStatus",
    speed: "speed",
    location: "location",
    device_tracker: "location",
    garage: "garage",
    garage_door: "garage",
    garage_entity: "garage",
  };

  const SOC_RADIUS = 34;
  const SOC_CIRCUMFERENCE = 2 * Math.PI * SOC_RADIUS;

  const STYLE = `
    :host {
      display: block;
      width: 100%;
      position: relative;
      --deepal-bg: #f0f2f5;
      --deepal-bg-top: #eef5fb;
      --deepal-bg-mid: #f5f7fa;
      --deepal-bg-bottom: #e6ebf1;
      --deepal-card: #ffffff;
      --deepal-text: #111111;
      --deepal-subtext: #5a5a5c;
      --deepal-muted: #999999;
      --deepal-accent: #3c44ed;
      --deepal-battery: #4ed9c2;
      --deepal-border: #e5e7eb;
      --deepal-btn-bg: #ffffff;
      --deepal-btn-hover: #cfd4dc;
      --deepal-btn-active: #f8fafc;
      --deepal-ring-track: #e8ecef;
      --deepal-power-ring: #eceff3;
      --deepal-power-outer: #f1f3f6;
      --deepal-hero-placeholder: rgba(255, 255, 255, 0.55);
      --deepal-toast-bg: rgba(17, 17, 17, 0.88);
      --deepal-radius: 22px;
      --deepal-shadow: 0 2px 12px rgba(15, 23, 42, 0.06);
      --deepal-hero-shadow: drop-shadow(0 10px 18px rgba(15, 23, 42, 0.12));
      --deepal-hero-stage: transparent;
      --deepal-wrap-bg: linear-gradient(
        165deg,
        var(--deepal-bg-top) 0%,
        var(--deepal-bg-mid) 42%,
        var(--deepal-bg-bottom) 100%
      );
      --deepal-font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      --deepal-font-metrics: var(--deepal-font);
      font-family: var(--deepal-font);
      color: var(--deepal-text);
    }

    /* Buttons don't take the card's font unless told to. */
    button {
      font-family: inherit;
    }

    :host([data-theme="dark"]) {
      --deepal-bg: #14171c;
      --deepal-bg-top: #1c2330;
      --deepal-bg-mid: #151a22;
      --deepal-bg-bottom: #0b0d11;
      --deepal-card: #22262e;
      --deepal-text: #f2f4f7;
      --deepal-subtext: #9aa3ad;
      --deepal-muted: #7a8490;
      --deepal-accent: #6b8cff;
      --deepal-battery: #4ed9c2;
      --deepal-border: #343b46;
      --deepal-btn-bg: #2a303a;
      --deepal-btn-hover: #3a4250;
      --deepal-btn-active: #1c2027;
      --deepal-ring-track: #343b46;
      --deepal-power-ring: #343b46;
      --deepal-power-outer: #2a303a;
      --deepal-hero-placeholder: rgba(34, 38, 46, 0.85);
      --deepal-toast-bg: rgba(0, 0, 0, 0.82);
      --deepal-shadow: 0 2px 14px rgba(0, 0, 0, 0.35);
      --deepal-hero-shadow: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.45));
      --deepal-wrap-bg: linear-gradient(
        165deg,
        var(--deepal-bg-top) 0%,
        var(--deepal-bg-mid) 48%,
        var(--deepal-bg-bottom) 100%
      );
    }

    /* Soft = cool Deepal-app chrome (always distinct from paint studio washes). */
    :host([data-background="soft"]) {
      --deepal-wrap-bg:
        radial-gradient(
          95% 60% at 50% 12%,
          rgba(255, 255, 255, 0.72) 0%,
          rgba(255, 255, 255, 0) 62%
        ),
        linear-gradient(180deg, #e7eef6 0%, #f2f4f7 42%, #dbe3ec 100%);
    }

    :host([data-theme="dark"][data-background="soft"]) {
      --deepal-card: #22262e;
      --deepal-text: #f2f4f7;
      --deepal-subtext: #9aa3ad;
      --deepal-muted: #7a8490;
      --deepal-border: #343b46;
      --deepal-btn-bg: #2a303a;
      --deepal-btn-hover: #3a4250;
      --deepal-btn-active: #1c2027;
      --deepal-ring-track: #343b46;
      --deepal-power-ring: #343b46;
      --deepal-power-outer: #2a303a;
      --deepal-hero-placeholder: rgba(34, 38, 46, 0.85);
      --deepal-shadow: 0 2px 14px rgba(0, 0, 0, 0.35);
      --deepal-hero-shadow: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.45));
      --deepal-wrap-bg:
        radial-gradient(
          90% 55% at 50% 16%,
          rgba(110, 150, 190, 0.22) 0%,
          rgba(110, 150, 190, 0) 68%
        ),
        linear-gradient(180deg, #1a232e 0%, #12171f 48%, #0a0d12 100%);
    }

    /* Flat solid fill instead of gradient */
    :host([data-background="flat"]) {
      --deepal-wrap-bg: var(--deepal-bg);
    }

    :host([data-theme="dark"][data-background="flat"]) {
      --deepal-wrap-bg: var(--deepal-bg);
    }

    /* Plain = the theme's own card background, like the cards around it. */
    :host([data-background="plain"]) {
      --deepal-wrap-bg: var(
        --ha-card-background,
        var(--card-background-color, #ffffff)
      );
      --deepal-card: rgba(15, 23, 42, 0.045);
      --deepal-hero-placeholder: rgba(15, 23, 42, 0.045);
      --deepal-shadow: none;
    }

    :host([data-theme="dark"][data-background="plain"]) {
      --deepal-wrap-bg: var(
        --ha-card-background,
        var(--card-background-color, #1c1c1c)
      );
      --deepal-card: rgba(255, 255, 255, 0.05);
      --deepal-hero-placeholder: rgba(255, 255, 255, 0.05);
      --deepal-btn-bg: rgba(255, 255, 255, 0.07);
      --deepal-border: rgba(255, 255, 255, 0.1);
      --deepal-shadow: none;
    }

    /* Dark theme + paint wash: full dark-studio chrome (app / showroom). */
    :host([data-theme="dark"][data-background="garage"]),
    :host([data-theme="dark"][data-background="nebula"]),
    :host([data-theme="dark"][data-background="celestial"]),
    :host([data-theme="dark"][data-background="eclipse"]),
    :host([data-theme="dark"][data-background="lunar"]),
    :host([data-theme="dark"][data-background="sunset"]),
    :host([data-theme="dark"][data-background="cosmic"]),
    :host([data-theme="dark"][data-background="comet"]) {
      --deepal-card: rgba(18, 22, 20, 0.72);
      --deepal-text: #f4f6f4;
      --deepal-subtext: #b7c0b8;
      --deepal-muted: #8d978e;
      --deepal-border: rgba(255, 255, 255, 0.12);
      --deepal-btn-bg: rgba(255, 255, 255, 0.08);
      --deepal-btn-hover: rgba(255, 255, 255, 0.16);
      --deepal-btn-active: rgba(0, 0, 0, 0.2);
      --deepal-ring-track: rgba(255, 255, 255, 0.14);
      --deepal-power-ring: rgba(255, 255, 255, 0.16);
      --deepal-power-outer: rgba(255, 255, 255, 0.08);
      --deepal-hero-placeholder: rgba(255, 255, 255, 0.08);
      --deepal-toast-bg: rgba(0, 0, 0, 0.78);
      --deepal-shadow: 0 2px 16px rgba(0, 0, 0, 0.35);
      --deepal-hero-shadow: drop-shadow(0 12px 22px rgba(0, 0, 0, 0.4));
      --deepal-hero-stage: transparent;
    }

    /* Dark theme only — full studio washes (never apply these on a light shell). */
    :host([data-theme="dark"][data-background="garage"]),
    :host([data-theme="dark"][data-background="nebula"]) {
      --deepal-bg: #2f3a32;
      --deepal-accent: #9dce6a;
      --deepal-battery: #b6e05a;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 28%,
          #4a5a4c 0%,
          #323e34 42%,
          #1e2720 78%,
          #141a16 100%
        ),
        linear-gradient(180deg, #3a483c 0%, #243028 100%);
    }

    :host([data-theme="dark"][data-background="celestial"]) {
      --deepal-bg: #1a2740;
      --deepal-accent: #6ea8ff;
      --deepal-battery: #4ed9c2;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 26%,
          #3a5f9a 0%,
          #243a66 40%,
          #152238 76%,
          #0c1422 100%
        ),
        linear-gradient(180deg, #2a4570 0%, #121c30 100%);
    }

    :host([data-theme="dark"][data-background="eclipse"]) {
      --deepal-bg: #121214;
      --deepal-accent: #c8cdd6;
      --deepal-battery: #4ed9c2;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 24%,
          #3a3c42 0%,
          #1e2026 45%,
          #101114 78%,
          #070809 100%
        ),
        linear-gradient(180deg, #25272d 0%, #0c0d10 100%);
    }

    :host([data-theme="dark"][data-background="lunar"]) {
      --deepal-bg: #2a2e34;
      --deepal-accent: #aeb6c2;
      --deepal-battery: #4ed9c2;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 26%,
          #6a717c 0%,
          #3e444e 42%,
          #232830 76%,
          #14171c 100%
        ),
        linear-gradient(180deg, #4a505a 0%, #1a1e24 100%);
    }

    :host([data-theme="dark"][data-background="sunset"]) {
      --deepal-bg: #2c1c16;
      --deepal-accent: #ff8a4c;
      --deepal-battery: #ffb454;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 28%,
          #8a4a2e 0%,
          #4a281c 44%,
          #241510 76%,
          #120c09 100%
        ),
        linear-gradient(180deg, #5a3020 0%, #1a100c 100%);
    }

    :host([data-theme="dark"][data-background="cosmic"]) {
      --deepal-bg: #22260f;
      --deepal-accent: #bccb72;
      --deepal-battery: #b2cc78;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 28%,
          #6a7028 0%,
          #3a4018 44%,
          #1e2210 76%,
          #101208 100%
        ),
        linear-gradient(180deg, #4a5020 0%, #16180c 100%);
    }

    :host([data-theme="dark"][data-background="comet"]) {
      --deepal-bg: #2a3038;
      --deepal-accent: #e8ecf2;
      --deepal-battery: #4ed9c2;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 26%,
          #8a929c 0%,
          #4a5460 42%,
          #2a323c 76%,
          #161a20 100%
        ),
        linear-gradient(180deg, #5a646e 0%, #1c2228 100%);
    }

    /*
     * Light theme + paint wash: HA-card-like shell (Sigenergy villa style) with
     * a soft centre tint. Chrome stays light; hero stage is subtle.
     */
    :host([data-theme="light"][data-background="garage"]),
    :host([data-theme="light"][data-background="nebula"]),
    :host([data-theme="light"][data-background="celestial"]),
    :host([data-theme="light"][data-background="eclipse"]),
    :host([data-theme="light"][data-background="lunar"]),
    :host([data-theme="light"][data-background="sunset"]),
    :host([data-theme="light"][data-background="cosmic"]),
    :host([data-theme="light"][data-background="comet"]) {
      --deepal-card: #ffffff;
      --deepal-text: #111111;
      --deepal-subtext: #5a5a5c;
      --deepal-muted: #8a8f96;
      --deepal-border: #e5e7eb;
      --deepal-btn-bg: #ffffff;
      --deepal-btn-hover: #cfd4dc;
      --deepal-btn-active: #f8fafc;
      --deepal-ring-track: #e8ecef;
      --deepal-power-ring: #eceff3;
      --deepal-power-outer: #f1f3f6;
      --deepal-hero-placeholder: rgba(15, 23, 42, 0.06);
      --deepal-toast-bg: rgba(17, 17, 17, 0.88);
      --deepal-shadow: 0 1px 2px rgba(15, 23, 42, 0.04),
        0 8px 28px rgba(15, 23, 42, 0.06);
      --deepal-hero-shadow: drop-shadow(0 12px 20px rgba(15, 23, 42, 0.18));
    }

    :host([data-theme="light"][data-background="garage"]),
    :host([data-theme="light"][data-background="nebula"]) {
      --deepal-bg: #f3f5f3;
      --deepal-accent: #5f8f3a;
      --deepal-battery: #6fad3f;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(120, 150, 110, 0.16) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f6f7f6 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(60, 78, 58, 0.22) 0%,
        rgba(60, 78, 58, 0.08) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="celestial"]) {
      --deepal-bg: #f2f5f9;
      --deepal-accent: #3c6fd0;
      --deepal-battery: #2eb8a4;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(90, 140, 200, 0.16) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f4f7fb 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(40, 70, 120, 0.2) 0%,
        rgba(40, 70, 120, 0.07) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="eclipse"]) {
      --deepal-bg: #f3f4f6;
      --deepal-accent: #5a616c;
      --deepal-battery: #2eb8a4;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(90, 95, 105, 0.12) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f5f6f7 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(40, 44, 50, 0.2) 0%,
        rgba(40, 44, 50, 0.07) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="lunar"]) {
      --deepal-bg: #f3f5f7;
      --deepal-accent: #6a7380;
      --deepal-battery: #2eb8a4;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(120, 130, 145, 0.14) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f5f6f8 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(55, 65, 75, 0.18) 0%,
        rgba(55, 65, 75, 0.06) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="sunset"]) {
      --deepal-bg: #f7f3f0;
      --deepal-accent: #d4652a;
      --deepal-battery: #e08a30;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(210, 130, 90, 0.16) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f8f5f2 0%, #f4f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(120, 60, 40, 0.18) 0%,
        rgba(120, 60, 40, 0.06) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="cosmic"]) {
      --deepal-bg: #f5f6f2;
      --deepal-accent: #8a9428;
      --deepal-battery: #7aad36;
      --deepal-wrap-bg:
        radial-gradient(
          52% 40% at 50% 40%,
          rgba(200, 210, 90, 0.18) 0%,
          transparent 68%
        ),
        linear-gradient(180deg, #f7f8f4 0%, #f4f5f7 48%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        46% 40% at 50% 58%,
        rgba(90, 100, 35, 0.2) 0%,
        rgba(90, 100, 35, 0.07) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="comet"]) {
      --deepal-bg: #f3f5f7;
      --deepal-accent: #5a6570;
      --deepal-battery: #2eb8a4;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(140, 155, 170, 0.14) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f5f7f9 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(55, 65, 80, 0.18) 0%,
        rgba(55, 65, 80, 0.06) 48%,
        transparent 74%
      );
    }

    /* An ha-card, so the border, corners and shadow come from the theme. */
    .wrap {
      background: var(--deepal-wrap-bg);
      /* Size the wash to the border too, or it repeats under it. */
      background-origin: border-box;
      color: var(--deepal-text);
      padding: 18px 16px 16px;
      box-sizing: border-box;
      position: relative;
      overflow: hidden;
      min-height: 500px;
      display: flex;
      flex-direction: column;
    }

    :host([data-density="compact"]) .wrap {
      padding: 12px 12px 10px;
      min-height: 420px;
    }

    .visual-pane,
    .action-pane {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    :host([data-layout="wide"]) .wrap {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      gap: 4px 20px;
      align-items: stretch;
      min-height: 0;
      padding: 16px 18px 16px;
    }

    :host([data-layout="wide"]) .visual-pane {
      justify-content: flex-start;
    }

    :host([data-layout="wide"]) .action-pane {
      justify-content: center;
      gap: 12px;
    }

    :host([data-layout="wide"]) .hero {
      margin-left: -12px;
      margin-right: -12px;
    }

    :host([data-layout="wide"]) .hero > img {
      width: 124%;
      max-height: 300px;
    }

    :host([data-layout="wide"]) .controls {
      margin-bottom: 0;
    }

    :host([data-layout="wide"]) .tiles {
      flex: 0 0 auto;
    }

    :host([data-layout="wide"]) .status-stack {
      margin-bottom: 4px;
    }

    /* Wide → stacked when the card itself is narrow (phone / tight column). */
    :host([data-layout="wide"][data-narrow]) .wrap {
      display: flex;
      flex-direction: column;
      gap: 0;
      align-items: stretch;
      min-height: 500px;
      padding: 18px 16px 16px;
    }

    :host([data-layout="wide"][data-narrow]) .visual-pane {
      justify-content: flex-start;
    }

    :host([data-layout="wide"][data-narrow]) .action-pane {
      justify-content: flex-start;
      gap: 0;
    }

    :host([data-layout="wide"][data-narrow]) .hero {
      margin-left: 0;
      margin-right: 0;
    }

    :host([data-layout="wide"][data-narrow]) .hero > img {
      width: 118%;
      max-height: 280px;
    }

    :host([data-layout="wide"][data-narrow]) .controls {
      margin-bottom: 12px;
    }

    :host([data-layout="wide"][data-narrow]) .tiles {
      flex: 0 1 auto;
    }

    :host([data-layout="wide"][data-narrow]) .status-stack {
      margin-bottom: 10px;
    }

    .wrap::before {
      content: "";
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(
        90% 55% at 50% 18%,
        rgba(255, 255, 255, 0.35) 0%,
        rgba(255, 255, 255, 0) 70%
      );
      opacity: 0.55;
    }

    :host([data-theme="dark"]) .wrap::before {
      background: radial-gradient(
        90% 55% at 50% 12%,
        rgba(255, 255, 255, 0.08) 0%,
        rgba(255, 255, 255, 0) 68%
      );
      opacity: 1;
    }

    :host([data-background="flat"]) .wrap::before,
    :host([data-background="plain"]) .wrap::before,
    :host([data-background="plain"]) .hero-ambient::after {
      display: none;
    }

    .wrap > * {
      position: relative;
      z-index: 1;
    }

    .metrics {
      position: relative;
      z-index: 2;
      padding: 0 4px 0;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      font-family: var(--deepal-font-metrics);
    }

    .ctrl-btn[hidden] {
      display: none !important;
    }

    .tile[hidden] {
      display: none !important;
    }

    .tiles.single {
      grid-template-columns: 1fr;
    }

    .tiles.triple {
      grid-template-columns: 1fr 1fr 1fr;
    }

    .tile.tile-location {
      padding: 0;
      overflow: hidden;
      min-height: 168px;
      position: relative;
    }

    /* Map-first: zone lives on the map badge only (no Location / Home overlay). */
    .tile.tile-location .tile-title,
    .tile.tile-location .tile-sub {
      display: none !important;
    }

    /* Heat cue only — do not style the power ring (that means climate On). */
    .tile.tile-hot {
      background:
        radial-gradient(
          120% 80% at 12% 0%,
          rgba(255, 132, 48, 0.22),
          transparent 55%
        ),
        var(--deepal-card);
    }

    .tile.tile-hot .tile-sub {
      color: #ffb070;
    }

    .tile.tile-location .tile-body {
      position: absolute;
      inset: 0;
      padding: 0;
      align-items: stretch;
      justify-content: stretch;
    }

    .map-thumb {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: rgba(0, 0, 0, 0.28);
    }

    .map-stage {
      position: absolute;
      width: 200%;
      height: 200%;
      left: 0;
      top: 0;
      display: grid;
      grid-template-columns: 1fr 1fr;
      grid-template-rows: 1fr 1fr;
      pointer-events: none;
      filter: saturate(1.05) contrast(1.04) brightness(0.92);
    }

    .map-stage img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      border: 0;
    }

    .map-stage img[hidden] {
      display: none !important;
    }

    .map-fallback {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      color: rgba(255, 255, 255, 0.75);
      background:
        radial-gradient(
          60% 70% at 50% 45%,
          rgba(255, 255, 255, 0.1),
          transparent 70%
        ),
        linear-gradient(160deg, #1b2430, #0f141b 70%);
    }

    .map-fallback[hidden] {
      display: none !important;
    }

    .map-fallback ha-icon {
      --mdc-icon-size: 36px;
      width: 36px;
      height: 36px;
    }

    .map-fallback-hint {
      max-width: 11em;
      padding: 0 12px;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.01em;
      line-height: 1.25;
      text-align: center;
      color: rgba(255, 255, 255, 0.78);
    }

    .map-fallback-hint[hidden] {
      display: none !important;
    }

    .map-scrim {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background:
        linear-gradient(
          180deg,
          rgba(8, 10, 14, 0.62) 0%,
          rgba(8, 10, 14, 0.12) 42%,
          rgba(8, 10, 14, 0.08) 70%,
          rgba(8, 10, 14, 0.45) 100%
        );
    }

    .map-pin {
      position: absolute;
      left: 50%;
      top: 50%;
      z-index: 2;
      width: 18px;
      height: 18px;
      margin: -16px 0 0 -9px;
      pointer-events: none;
    }

    .map-pin::before {
      content: "";
      position: absolute;
      left: 50%;
      top: 0;
      width: 16px;
      height: 16px;
      margin-left: -8px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      background: #ef4444;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
    }

    .map-pin::after {
      content: "";
      position: absolute;
      left: 50%;
      top: 4px;
      width: 6px;
      height: 6px;
      margin-left: -3px;
      border-radius: 50%;
      background: #fff;
    }

    .map-badge {
      position: absolute;
      left: 12px;
      bottom: 12px;
      z-index: 2;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(12, 14, 18, 0.72);
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.01em;
    }

    .tiles[hidden] {
      display: none !important;
    }

    .card-title {
      font-size: 20px;
      font-weight: 600;
      letter-spacing: -0.02em;
      line-height: 1.15;
      color: var(--deepal-text);
      opacity: 0.95;
      margin: 0 0 6px;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .card-title[hidden] {
      display: none !important;
    }

    .metric-btn {
      appearance: none;
      background: transparent;
      border: 0;
      padding: 0;
      margin: 0;
      text-align: left;
      cursor: pointer;
      color: inherit;
      font: inherit;
      border-radius: 8px;
      transition: opacity 0.15s ease;
    }

    .metric-btn:focus-visible {
      outline: 2px solid var(--deepal-accent);
      outline-offset: 3px;
    }

    .metric-btn:active {
      opacity: 0.72;
    }

    .metric-btn[disabled] {
      cursor: default;
      opacity: 1;
    }

    .soc-hero {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0 6px;
      font-size: 48px;
      font-weight: 300;
      letter-spacing: -0.04em;
      line-height: 1;
      color: var(--deepal-text);
    }

    :host([data-density="compact"]) .soc-hero-unit { font-size: 18px; }

    .soc-hero-unit {
      font-size: 0.45em;
      font-weight: 500;
      margin-left: 2px;
      opacity: 0.85;
    }

    .soc-target {
      display: inline-flex;
      align-items: baseline;
      gap: 4px;
      margin-left: 2px;
      font-size: 0.42em;
      font-weight: 400;
      letter-spacing: -0.02em;
      color: var(--deepal-subtext);
      opacity: 0.9;
    }

    .soc-target[hidden] {
      display: none !important;
    }

    .soc-target-arrow {
      font-weight: 500;
      opacity: 0.85;
    }

    .soc-target-unit {
      font-size: 0.85em;
      margin-left: 1px;
      opacity: 0.85;
    }

    .range-line {
      margin-top: 2px;
      font-size: 18px;
      font-weight: 500;
      color: var(--deepal-subtext);
      display: flex;
      align-items: baseline;
      gap: 4px;
    }

    .range-bolt {
      font-size: 1em;
      opacity: 0.9;
    }

    .range-unit {
      font-size: 1em;
      font-weight: 500;
    }

    .hero {
      display: flex;
      justify-content: center;
      align-items: flex-end;
      min-height: 160px;
      /* Cutouts have transparent padding above the roof — tuck under range. */
      margin: -24px -8px 0;
      position: relative;
      z-index: 1;
      overflow: visible;
    }

    /* Dark pocket behind the cutout in light + paint (shell stays light). */
    .hero::before {
      content: "";
      position: absolute;
      left: 50%;
      top: 52%;
      width: 118%;
      height: 108%;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      pointer-events: none;
      z-index: 0;
      background: var(--deepal-hero-stage, transparent);
      filter: blur(1px);
    }

    .hero.cycle {
      cursor: pointer;
    }

    /* Soft energy wash behind the cutout when plugged / charging.
       --deepal-charge-progress (0–1) grows the glow as SOC nears the limit. */
    .hero-ambient {
      --deepal-ambient-size: calc(
        0.55 + (var(--deepal-charge-progress, 0.45) * 0.7)
      );
      --deepal-ambient-strength: calc(
        0.35 + (var(--deepal-charge-progress, 0.45) * 0.65)
      );
      position: absolute;
      left: 50%;
      top: 52%;
      width: calc(52% + (var(--deepal-charge-progress, 0.45) * 48%));
      height: calc(42% + (var(--deepal-charge-progress, 0.45) * 42%));
      transform: translate(-50%, -50%) scale(var(--deepal-ambient-size));
      border-radius: 50%;
      pointer-events: none;
      z-index: 0;
      opacity: 0;
      background:
        radial-gradient(
          55% 50% at 50% 55%,
          color-mix(in srgb, var(--deepal-battery) 55%, transparent) 0%,
          transparent 72%
        ),
        radial-gradient(
          70% 60% at 35% 40%,
          color-mix(in srgb, var(--deepal-accent) 28%, transparent) 0%,
          transparent 68%
        );
      filter: blur(calc(6px + (var(--deepal-charge-progress, 0.45) * 10px)));
      transition:
        opacity 0.45s ease,
        width 0.6s ease,
        height 0.6s ease,
        filter 0.6s ease;
    }

    .hero-ambient::after {
      content: "";
      position: absolute;
      inset: calc(-12% - (var(--deepal-charge-progress, 0.45) * 16%));
      border-radius: 50%;
      background: conic-gradient(
        from 180deg,
        transparent 0%,
        color-mix(in srgb, var(--deepal-battery) 35%, transparent) 18%,
        transparent 36%,
        color-mix(in srgb, var(--deepal-accent) 22%, transparent) 58%,
        transparent 78%,
        color-mix(in srgb, var(--deepal-battery) 28%, transparent) 100%
      );
      opacity: 0;
      filter: blur(18px);
    }

    :host([data-charge-animation="pulse"][data-charge="plugged"]) .hero-ambient {
      opacity: calc(0.45 + (var(--deepal-charge-progress, 0.45) * 0.4));
      animation: deepal-ambient-pulse 3.6s ease-in-out infinite;
    }

    :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient {
      opacity: calc(0.55 + (var(--deepal-charge-progress, 0.45) * 0.45));
      animation: deepal-ambient-pulse 2.2s ease-in-out infinite;
    }

    :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient::after {
      opacity: calc(0.45 + (var(--deepal-charge-progress, 0.45) * 0.5));
      animation: deepal-ambient-flow 4.8s linear infinite;
    }

    :host([data-charge-animation="pulse"][data-charge="plugged"]) .wrap::before {
      animation: deepal-wash-breathe 4.5s ease-in-out infinite;
    }

    :host([data-charge-animation="pulse"][data-charge="charging"]) .wrap::before {
      animation: deepal-wash-breathe 2.8s ease-in-out infinite;
    }

    /* Left-to-right charge wash behind the cutout. A soft fill holds at SOC;
       while charging, light sweeps across the unfilled side toward the right. */
    .hero-sweep {
      position: absolute;
      left: -8%;
      right: -8%;
      top: 8%;
      bottom: -6%;
      overflow: hidden;
      pointer-events: none;
      z-index: 0;
      opacity: 0;
      filter: blur(10px);
      -webkit-mask-image: linear-gradient(
        to bottom,
        transparent 0%,
        #000 28%,
        #000 72%,
        transparent 100%
      );
      mask-image: linear-gradient(
        to bottom,
        transparent 0%,
        #000 28%,
        #000 72%,
        transparent 100%
      );
    }

    .hero-sweep-fill {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to right,
        color-mix(in srgb, var(--deepal-battery) 82%, transparent) 0%,
        color-mix(in srgb, var(--deepal-battery) 55%, transparent)
          calc(var(--deepal-soc, var(--deepal-charge-progress, 0.45)) * 70%),
        transparent
          calc(var(--deepal-soc, var(--deepal-charge-progress, 0.45)) * 100% + 8%)
      );
    }

    .hero-sweep::after {
      content: "";
      position: absolute;
      top: 0;
      bottom: 0;
      left: calc(var(--deepal-soc, var(--deepal-charge-progress, 0.45)) * 100%);
      width: calc(
        100% - (var(--deepal-soc, var(--deepal-charge-progress, 0.45)) * 100%)
      );
      background: linear-gradient(
        to right,
        color-mix(in srgb, var(--deepal-battery) 88%, white) 0%,
        color-mix(in srgb, var(--deepal-battery) 36%, transparent) 34%,
        transparent 68%
      );
      opacity: 0;
      transform: translateX(-100%);
    }

    :host([data-charge-animation="sweep"][data-charge="charging"]) .hero-sweep,
    :host([data-charge-animation="sweep"][data-charge="plugged"]) .hero-sweep {
      opacity: 1;
    }

    :host([data-charge-animation="sweep"][data-charge="charging"]) .hero-sweep::after {
      animation: deepal-sweep-right 3.2s ease-in-out infinite;
    }

    @keyframes deepal-ambient-pulse {
      0%,
      100% {
        transform: translate(-50%, -50%)
          scale(calc(var(--deepal-ambient-size, 1) * 0.94));
        opacity: calc(var(--deepal-ambient-strength, 0.55) * 0.72);
      }
      50% {
        transform: translate(-50%, -50%)
          scale(calc(var(--deepal-ambient-size, 1) * 1.08));
        opacity: calc(var(--deepal-ambient-strength, 0.55) * 1.15);
      }
    }

    @keyframes deepal-ambient-flow {
      0% {
        transform: rotate(0deg)
          scale(calc(0.92 + (var(--deepal-charge-progress, 0.45) * 0.2)));
      }
      50% {
        transform: rotate(180deg)
          scale(calc(1.02 + (var(--deepal-charge-progress, 0.45) * 0.22)));
      }
      100% {
        transform: rotate(360deg)
          scale(calc(0.92 + (var(--deepal-charge-progress, 0.45) * 0.2)));
      }
    }

    @keyframes deepal-wash-breathe {
      0%,
      100% {
        opacity: calc(0.55 + (var(--deepal-charge-progress, 0.45) * 0.25));
      }
      50% {
        opacity: calc(0.75 + (var(--deepal-charge-progress, 0.45) * 0.25));
      }
    }

    @keyframes deepal-sweep-right {
      0% {
        transform: translateX(-100%);
        opacity: 0;
      }
      18% {
        transform: translateX(-100%);
        opacity: 0.95;
      }
      82% {
        transform: translateX(0%);
        opacity: 0.8;
      }
      100% {
        transform: translateX(0%);
        opacity: 0;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      :host([data-charge-animation="pulse"][data-charge="plugged"]) .hero-ambient,
      :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient,
      :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient::after,
      :host([data-charge-animation="pulse"][data-charge="plugged"]) .wrap::before,
      :host([data-charge-animation="pulse"][data-charge="charging"]) .wrap::before,
      :host([data-charge-animation="sweep"][data-charge="charging"]) .hero-sweep::after {
        animation: none;
      }

      :host([data-charge-animation="pulse"][data-charge="plugged"]) .hero-ambient,
      :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient {
        opacity: calc(0.4 + (var(--deepal-charge-progress, 0.45) * 0.45));
        transform: translate(-50%, -50%) scale(var(--deepal-ambient-size, 1));
      }

      :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient::after {
        opacity: calc(0.3 + (var(--deepal-charge-progress, 0.45) * 0.35));
      }

      :host([data-charge-animation="sweep"][data-charge="charging"]) .hero-sweep::after {
        opacity: 0.45;
        transform: translateX(-35%);
      }
    }

    .hero > img {
      position: relative;
      z-index: 1;
      width: 118%;
      max-width: none;
      max-height: 280px;
      object-fit: contain;
      /* Extra lift: transparent padding in the PNG sits above the roof. */
      margin-top: -12px;
      filter: var(--deepal-hero-shadow);
      user-select: none;
      pointer-events: none;
      transition: opacity 0.18s ease;
    }

    .hero > img.loading {
      opacity: 0;
    }

    .hero > img[hidden],
    .hero-placeholder[hidden] {
      display: none !important;
    }

    /* In use: the car drives up a road, nose first, the lane markings sliding down past it. The picture
       stays in place, unseen, so the card keeps its height. */
    .hero.driving > img,
    .hero.driving .hero-placeholder,
    .hero.driving::before {
      visibility: hidden;
    }
    .metrics {
      position: relative;
      z-index: 2;
    }
    .road {
      --car-x: 72%;
      --lane-w: 36%;
      position: absolute;
      z-index: 1;
      top: -96px;
      bottom: 0;
      left: 0;
      right: 0;
      background: rgba(0, 0, 0, 0.2);
      -webkit-mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 84%, transparent),
        linear-gradient(to right, transparent 8%, #000 48%);
      -webkit-mask-composite: source-in;
      mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 84%, transparent),
        linear-gradient(to right, transparent 8%, #000 48%);
      mask-composite: intersect;
      pointer-events: none;
    }
    .road[hidden] {
      display: none;
    }
    /* Side by side, the header isn't above the picture, so the car takes the middle. */
    :host([data-layout="wide"]:not([data-narrow])) .road {
      --car-x: 50%;
      --lane-w: 44%;
      top: 0;
      -webkit-mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 84%, transparent);
      mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 84%, transparent);
    }
    .lane {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 3px;
      margin-left: -1.5px;
      left: calc(var(--car-x) + var(--at) * var(--lane-w));
      background: repeating-linear-gradient(to bottom, rgba(255, 255, 255, 0.45) 0 34px, transparent 34px 80px);
      background-size: 3px 80px;
      animation: deepal-lane-slide 0.9s linear infinite;
    }
    .lane.outer {
      top: 36%;
      -webkit-mask-image: linear-gradient(to bottom, transparent, #000 25%);
      mask-image: linear-gradient(to bottom, transparent, #000 25%);
    }
    :host([data-theme="light"]) .road {
      background: rgba(0, 0, 0, 0.07);
    }
    :host([data-theme="light"]) .lane {
      background-image: repeating-linear-gradient(to bottom, rgba(0, 0, 0, 0.25) 0 34px, transparent 34px 80px);
    }
    .road-car {
      position: absolute;
      left: var(--car-x);
      top: 12%;
      height: 76%;
      aspect-ratio: 120 / 252;
      transform: translateX(-50%);
    }
    .road-car svg {
      display: block;
      width: 100%;
      height: 100%;
      filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.45));
    }
    .road-car > img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
      filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.45));
    }
    .road-car [hidden] {
      display: none;
    }
    .road-car .top-body {
      fill: var(--top-body);
    }
    @keyframes deepal-lane-slide {
      from {
        background-position: 0 0;
      }
      to {
        background-position: 0 80px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .lane {
        animation: none;
      }
    }

    /* Side-on: the car holds still, facing left, while the road slides back under it. */
    .side-drive {
      position: absolute;
      inset: 0;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }
    .side-drive[hidden] {
      display: none;
    }
    .side-car {
      position: relative;
      flex: none;
      width: 112%;
    }
    .side-car > img {
      display: block;
      width: 100%;
      filter: var(--deepal-hero-shadow);
    }
    .side-car .wheel {
      position: absolute;
      aspect-ratio: 1;
      border-radius: 50%;
      overflow: hidden;
      animation: deepal-wheel 0.8s linear infinite;
    }
    .side-car .wheel img {
      position: absolute;
      max-width: none;
    }
    /* Just under the tyres of the side cutout. */
    .side-road {
      position: absolute;
      left: 0;
      right: 0;
      top: 81%;
      height: 3px;
      background: repeating-linear-gradient(to right, rgba(255, 255, 255, 0.45) 0 34px, transparent 34px 80px);
      /* One tile is exactly one dash and gap, so the loop has no seam. */
      background-size: 80px 100%;
      -webkit-mask-image: linear-gradient(to right, transparent, #000 20%, #000 80%, transparent);
      mask-image: linear-gradient(to right, transparent, #000 20%, #000 80%, transparent);
      animation: deepal-road-back 0.45s linear infinite;
    }
    :host([data-theme="light"]) .side-road {
      background-image: repeating-linear-gradient(to right, rgba(0, 0, 0, 0.25) 0 34px, transparent 34px 80px);
    }
    @keyframes deepal-wheel {
      to {
        transform: rotate(-360deg);
      }
    }
    @keyframes deepal-road-back {
      from {
        background-position: 0 0;
      }
      to {
        background-position: 80px 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .side-car .wheel,
      .side-road {
        animation: none;
      }
    }

    .hero-placeholder {
      position: relative;
      z-index: 1;
      width: 72%;
      height: 120px;
      border-radius: 16px;
      background: var(--deepal-hero-placeholder);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--deepal-muted);
      font-size: 13px;
    }

    .status-stack {
      text-align: center;
      margin: 0 0 10px;
      min-height: 1.2em;
    }

    .charge-hint {
      font-size: 14px;
      font-weight: 500;
      color: var(--deepal-battery);
      letter-spacing: 0.01em;
      margin-top: 2px;
      opacity: 0.92;
    }

    .charge-hint[hidden] {
      display: none !important;
    }

    .vehicle-status {
      margin-top: -10px;
      font-size: 17px;
      font-weight: 500;
      letter-spacing: -0.02em;
      color: var(--deepal-subtext);
      line-height: 1.25;
    }

    /* The charge bar carries the detail, so its label steps back. */
    .vehicle-status.beside-bar {
      font-size: 15px;
    }

    .vehicle-status:empty {
      display: none;
    }

    .vehicle-status.attention {
      color: var(--deepal-accent);
    }

    .last-updated {
      margin-top: 4px;
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0.01em;
      color: var(--deepal-muted);
      line-height: 1.3;
    }

    .last-updated[hidden] {
      display: none !important;
    }

    .range-metric[hidden] {
      display: none !important;
    }

    .opening-status {
      margin-top: 4px;
      font-size: 14px;
      font-weight: 500;
      letter-spacing: -0.01em;
      color: var(--deepal-subtext);
      opacity: 0.92;
      line-height: 1.3;
    }

    .opening-status:empty,
    .opening-status[hidden] {
      display: none !important;
    }

    .opening-status.attention {
      color: var(--deepal-accent);
      opacity: 1;
    }

    .alert-icons {
      display: none;
      justify-content: flex-end;
      gap: 8px;
      margin: 0 2px 8px;
    }

    .alert-icons.show {
      display: flex;
    }

    .alert-icon {
      appearance: none;
      border: none;
      background: transparent;
      color: #ff8a4c;
      padding: 4px;
      cursor: pointer;
      filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
    }

    .alert-icon[data-alert="tire"],
    .alert-icon[data-alert="12v"],
    .alert-icon[data-alert="warn"] {
      color: #ff5a5a;
    }

    .alert-icon ha-icon {
      --mdc-icon-size: 22px;
      width: 22px;
      height: 22px;
    }

    .controls {
      background: var(--deepal-card);
      border-radius: var(--deepal-radius);
      box-shadow: var(--deepal-shadow);
      padding: 14px 14px 12px;
      margin-bottom: 12px;
    }

    .controls-head {
      display: flex;
      align-items: center;
      margin-bottom: 14px;
      padding: 0 2px;
    }

    .controls-head[hidden] {
      display: none !important;
    }

    .controls-title {
      font-size: 15px;
      font-weight: 600;
    }

    .btn-row {
      display: flex;
      flex-wrap: nowrap;
      justify-content: space-evenly;
      gap: 10px;
    }

    .ctrl-btn {
      appearance: none;
      border: 1px solid var(--deepal-border);
      background: var(--deepal-btn-bg);
      border-radius: 999px;
      flex: 1 1 0;
      max-width: 72px;
      aspect-ratio: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0;
      cursor: pointer;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      transition: transform 0.12s ease, background 0.12s ease, border-color 0.12s ease;
      color: var(--deepal-text);
      padding: 0;
      position: relative;
    }

    .ctrl-label {
      display: none;
      font-size: 13px;
      font-weight: 600;
      line-height: 1.15;
      letter-spacing: 0.01em;
      text-align: center;
      max-width: 100%;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      white-space: normal;
      padding: 0 2px;
    }

    :host([data-control-labels="true"]) .ctrl-btn {
      aspect-ratio: auto;
      min-height: 64px;
      max-width: 84px;
      border-radius: 18px;
      padding: 10px 4px 8px;
      gap: 5px;
    }

    :host([data-control-labels="true"]) .ctrl-label {
      display: -webkit-box;
    }

    .ctrl-btn.on {
      background: var(--deepal-btn-bg);
      border-color: var(--deepal-accent);
      box-shadow: inset 0 0 0 1px var(--deepal-accent);
      color: var(--deepal-accent);
    }

    .action-glyph {
      width: 72px;
      height: 72px;
      border-radius: 999px;
      border: 1px solid var(--deepal-border);
      background: var(--deepal-btn-bg);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-top: auto;
    }

    .action-glyph.on {
      background: var(--deepal-btn-bg);
      border-color: var(--deepal-accent);
      box-shadow: inset 0 0 0 1px var(--deepal-accent);
      color: var(--deepal-accent);
    }

    .action-glyph ha-icon {
      --mdc-icon-size: 32px;
      width: 32px;
      height: 32px;
    }

    .ctrl-btn:hover {
      border-color: var(--deepal-btn-hover);
    }

    .ctrl-btn:active {
      transform: scale(0.94);
      background: var(--deepal-btn-active);
    }

    .ctrl-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
      transform: none;
    }

    .ctrl-btn.busy {
      border-color: var(--deepal-accent);
    }

    .ctrl-btn.attention {
      background: var(--deepal-btn-bg);
      border-color: var(--deepal-accent);
      box-shadow: inset 0 0 0 1px var(--deepal-accent);
      color: var(--deepal-accent);
    }

    .ctrl-btn.muted {
      opacity: 0.55;
    }

    .ctrl-btn.muted:hover {
      opacity: 0.8;
    }

    .garage-btn.armed,
    .power-ring.armed,
    .tile.armed,
    .ctrl-btn.armed {
      border-color: var(--deepal-accent);
      box-shadow: 0 0 0 2px rgba(78, 217, 194, 0.35);
    }

    .ctrl-btn.busy::after {
      content: "";
      position: absolute;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: 2px solid var(--deepal-border);
      border-top-color: var(--deepal-accent);
      animation: spin 0.8s linear infinite;
    }

    .ctrl-btn.busy ha-icon {
      opacity: 0;
    }

    .ctrl-btn ha-icon {
      --mdc-icon-size: 26px;
      width: 26px;
      height: 26px;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .tiles {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }

    .tile {
      background: var(--deepal-card);
      border-radius: var(--deepal-radius);
      box-shadow: var(--deepal-shadow);
      padding: 16px 16px 14px;
      min-height: 148px;
      box-sizing: border-box;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      transition: transform 0.12s ease;
      border: none;
      text-align: left;
      width: 100%;
      color: inherit;
      font: inherit;
    }

    :host([data-density="compact"]) .tile {
      padding: 12px 12px 10px;
      min-height: 120px;
    }

    :host([data-density="compact"]) .soc-hero {
      font-size: 44px;
    }

    :host([data-density="compact"]) .hero > img {
      max-height: 220px;
    }

    :host([data-density="compact"]) .controls {
      padding: 10px 10px 8px;
      margin-bottom: 8px;
    }

    :host([data-density="compact"][data-layout="wide"]) .wrap {
      padding: 12px 14px 10px;
      min-height: 0;
    }

    :host([data-density="compact"][data-layout="wide"]) .hero > img {
      max-height: 240px;
    }

    .tile:active {
      transform: scale(0.985);
    }

    .tile-title {
      font-size: 16px;
      font-weight: 600;
    }

    .tile-sub {
      margin-top: 4px;
      font-size: 14px;
      color: var(--deepal-subtext);
    }

    .tile-body {
      flex: 1;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding-top: 8px;
    }

    .garage-actions {
      display: flex;
      gap: 10px;
      width: 100%;
      justify-content: center;
    }

    .garage-btn {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      border: 1px solid var(--deepal-border);
      background: var(--deepal-btn-bg);
      color: var(--deepal-text);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      font: inherit;
    }

    .garage-btn ha-icon {
      --mdc-icon-size: 26px;
      width: 26px;
      height: 26px;
    }

    .garage-btn:hover {
      background: var(--deepal-btn-hover);
    }

    .garage-btn:active {
      transform: scale(0.94);
    }

    .garage-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
      transform: none;
    }

    .garage-btn.busy {
      border-color: var(--deepal-accent);
    }

    .garage-btn.on {
      background: var(--deepal-accent);
      border-color: var(--deepal-accent);
      color: #fff;
    }

    .power-ring {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      border: 3px solid var(--deepal-power-ring);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--deepal-text);
      position: relative;
    }

    .power-ring::before {
      content: "";
      position: absolute;
      inset: -7px;
      border-radius: 50%;
      border: 2px solid var(--deepal-power-outer);
    }

    .power-ring ha-icon {
      --mdc-icon-size: 28px;
      width: 28px;
      height: 28px;
    }

    .power-ring.on {
      border-color: var(--deepal-accent);
      color: var(--deepal-accent);
    }

    .soc-wrap {
      position: relative;
      width: 84px;
      height: 84px;
    }

    .soc-wrap svg {
      width: 84px;
      height: 84px;
      transform: rotate(-90deg);
    }

    .soc-track {
      fill: none;
      stroke: var(--deepal-ring-track);
      stroke-width: 7;
    }

    .soc-fill {
      fill: none;
      stroke: var(--deepal-battery);
      stroke-width: 7;
      stroke-linecap: round;
      transition: stroke-dashoffset 0.4s ease;
    }

    .soc-center {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0;
      line-height: 1.1;
    }

    .soc-bolt {
      --mdc-icon-size: 14px;
      width: 14px;
      height: 14px;
      color: var(--deepal-battery);
      margin-bottom: 2px;
    }

    .soc-bolt[hidden],
    .soc-center-icon[hidden],
    .soc-pct[hidden],
    .soc-caption[hidden] {
      display: none !important;
    }

    .soc-center-icon {
      --mdc-icon-size: 28px;
      width: 28px;
      height: 28px;
      color: var(--deepal-subtext);
      opacity: 0.85;
    }

    .soc-pct {
      font-size: 16px;
      font-weight: 700;
      text-align: center;
      max-width: 64px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .soc-pct.compact {
      font-size: 13px;
      font-weight: 600;
    }

    .soc-caption {
      font-size: 10px;
      font-weight: 500;
      letter-spacing: 0.02em;
      opacity: 0.7;
      margin-top: 1px;
      text-transform: lowercase;
    }

    .toast {
      position: absolute;
      left: 50%;
      top: 42%;
      bottom: auto;
      transform: translate(-50%, -50%) translateY(8px);
      background: var(--deepal-toast-bg);
      color: #fff;
      padding: 10px 16px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 500;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.2s ease, transform 0.2s ease;
      z-index: 5;
      white-space: normal;
      text-align: center;
      max-width: calc(100% - 48px);
      line-height: 1.35;
    }


    .toast.show {
      opacity: 1;
      transform: translate(-50%, -50%) translateY(0);
    }

    .toast.confirm {
      border: 1px solid rgba(255, 184, 84, 0.75);
      color: #ffd89a;
    }

    .error {
      padding: 16px;
      color: var(--deepal-subtext);
      font-size: 14px;
    }
  `;

  const PAGE_STYLE = `
    :host([data-view="page"]) ha-card.wrap { display: none; }
    .link { background: none; border: 0; padding: 0; color: inherit; font: inherit; cursor: pointer; text-align: inherit; }
    .address-row { display: flex; gap: 10px; align-items: center; width: 100%; margin-top: 10px; padding: 10px 14px;
      border: 1px solid var(--deepal-border); border-radius: 16px; background: var(--deepal-card); color: var(--deepal-text);
      text-align: left; cursor: pointer; box-sizing: border-box; }
    .address-row[hidden], .extras[hidden] { display: none; }
    .address-row ha-icon { flex: none; color: var(--deepal-subtext); }
    .address-row .place { font-weight: 600; font-size: 15px; }
    .address-row .since, .sub { font-size: 12px; color: var(--deepal-subtext); }
    .row .sub, .nav .sub, .reading .sub { font-size: 14px; }
    .extras { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .chip { display: inline-flex; gap: 6px; align-items: center; padding: 8px 12px; border: 1px solid var(--deepal-border);
      border-radius: 999px; background: var(--deepal-btn-bg); color: var(--deepal-text); font: inherit; font-size: 13px; cursor: pointer; }
    .chip ha-icon { --mdc-icon-size: 18px; }
    .chip.on { border-color: var(--deepal-accent); color: var(--deepal-accent); }
    .chip.armed, .round.armed, .levels button.armed { outline: 2px solid var(--deepal-accent); }
    .chip:disabled { opacity: 0.45; cursor: default; }
    .chip.stat { border-color: transparent; background: none; padding: 4px 6px; color: var(--deepal-subtext); }
    .chip.stat b { color: var(--deepal-text); font-weight: 600; }
    .tile.tile-schedule .tile-sub { white-space: pre-line; }
    .status-button { position: absolute; right: 0; top: 0; z-index: 3; width: 34px; height: 34px; border-radius: 50%;
      border: 1px solid var(--deepal-border); background: var(--deepal-btn-bg); color: var(--deepal-text); cursor: pointer; padding: 0; }
    .status-button[hidden] { display: none; }
    .map-credit { position: absolute; right: 4px; top: 2px; z-index: 3; font-size: 7px; line-height: 1.4; padding: 0 3px;
      border-radius: 3px; background: rgba(255,255,255,0.75); color: #222; white-space: nowrap; }
    .ha-map { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 2; }
    .mini-status { width: 100%; }
    .mini-status svg { display: block; width: 100%; max-height: 80px; color: var(--deepal-text); }
    .charge-bar { width: 100%; box-sizing: border-box; padding: 8px 4px 0; cursor: pointer; }
    .charge-bar[hidden] { display: none; }
    .charge-bar .track { display: block; position: relative; height: 10px; border-radius: 5px; background: var(--deepal-ring-track); }
    .charge-bar .fill { position: absolute; inset: 0 auto 0 0; border-radius: 5px; background: var(--deepal-battery); }
    .charge-bar .ahead { position: absolute; top: 0; bottom: 0; overflow: hidden;
      background: color-mix(in srgb, var(--deepal-battery) 25%, transparent); }
    /* The fill grows out from its own edge to the target, fades, and starts again. */
    .charge-bar .fill:has(+ .moving) { border-radius: 5px 0 0 5px; }
    .charge-bar .moving::after { content: ""; position: absolute; inset: 0; border-radius: 0 5px 5px 0;
      background: var(--deepal-battery); animation: deepal-toward 3s ease-in-out infinite; }
    @keyframes deepal-toward {
      0% { transform: translateX(-100%); opacity: 0; }
      16.67% { transform: translateX(-100%); opacity: 1; }
      83.33% { transform: translateX(0); opacity: 1; }
      100% { transform: translateX(0); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) { .charge-bar .moving::after { display: none; } }
    .charge-bar .mark { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -2px; background: var(--deepal-text); }
    .charge-bar .ends { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 10px; margin-top: 6px;
      font-size: 14px; color: var(--deepal-subtext); }
    .tile, .ctrl-btn { -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; }
    .power-ring.armed { outline: 2px solid var(--deepal-accent); outline-offset: 2px; }
    .fuel-line { font-size: 14px; color: var(--deepal-subtext); }
    dialog.page { border: 0; padding: 0; width: min(440px, 94vw); max-height: 90vh; border-radius: 22px;
      background: var(--deepal-bg); color: var(--deepal-text); font-family: var(--deepal-font); }
    dialog.page::backdrop { background: rgba(0,0,0,0.55); }
    .sheet { padding: 16px; }
    .closer { display: flex; justify-content: flex-end; margin: -6px -6px 2px 0; }
    .page-host > ha-card { display: block; padding: 16px; color: var(--deepal-text); background: var(--deepal-wrap-bg); overflow: hidden; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
    .title { font-size: 20px; font-weight: 600; }
    .pill { font-size: 15px; padding: 3px 10px; border-radius: 12px; text-align: right; }
    .pill.ok { color: #6f9b16; background: rgba(139,184,45,0.16); }
    .pill.warn { color: #ef8d00; background: rgba(255,167,38,0.16); }
    .pill.none { color: var(--deepal-subtext); background: var(--deepal-btn-bg); }
    svg.status { width: 100%; max-width: 380px; display: block; margin: 0 auto; }
    svg.status text { fill: currentColor; }
    svg.status .tap { cursor: pointer; }
    .odometer { text-align: center; font-size: 14px; color: var(--deepal-subtext); margin-top: 4px; cursor: pointer; }
    .big { font-size: 48px; font-weight: 500; line-height: 1.1; }
    .row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--deepal-border);
      min-height: 36px; flex-wrap: wrap; font-size: 16px; }
    .row > ha-icon, .nav > ha-icon, .fact > ha-icon { flex: none; color: var(--deepal-subtext); --mdc-icon-size: 22px; }
    .grow { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .nav, .fact { display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box; margin-top: 8px;
      padding: 10px 12px; border: 1px solid var(--deepal-border); border-radius: 14px; background: var(--deepal-btn-bg);
      color: var(--deepal-text); font: inherit; font-size: 17px; text-align: left; cursor: pointer; }
    .nav .arrow { --mdc-icon-size: 22px; }
    .fact { margin: 0; gap: 8px; padding: 8px 10px; font-size: 15px; }
    .fact .sub { font-size: 13px; }
    .fact b { font-size: 15px; overflow-wrap: anywhere; }
    .fact > .arrow { --mdc-icon-size: 14px; }
    .facts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .section { margin: 14px 2px 8px; font-size: 14px; color: var(--deepal-subtext); }
    .chip.wide, .row .chip { font-size: 15px; }
    .chip.wide { width: 100%; justify-content: center; margin-top: 10px; min-height: 44px; }
    .reading { display: block; margin-bottom: 8px; }
    .reading > span { display: block; }
    .reading ha-icon { --mdc-icon-size: 14px; vertical-align: middle; }
    .switch-wrap { display: inline-flex; align-items: center; gap: 8px; }
    .switch { width: 50px; height: 30px; border-radius: 15px; border: 1px solid var(--deepal-border); padding: 0;
      background: var(--deepal-btn-bg); position: relative; cursor: pointer; }
    .switch i { position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%;
      background: var(--deepal-subtext); transition: left 0.15s; }
    .switch[aria-checked="true"] { background: var(--deepal-accent); }
    .switch[aria-checked="true"] i { left: 23px; background: #fff; }
    .switch.armed { outline: 2px solid var(--deepal-accent); }
    .levels { display: inline-flex; border: 1px solid var(--deepal-border); border-radius: 20px; overflow: hidden;
      background: var(--deepal-btn-bg); }
    .levels button { min-width: 36px; height: 38px; padding: 0 8px; border: 0; background: none; color: var(--deepal-text);
      font: inherit; font-size: 15px; cursor: pointer; }
    .levels button[aria-pressed="true"] { background: var(--deepal-accent); color: var(--deepal-bg); font-weight: 700; }
    .row:has(.stepper) { gap: 8px; }
    .stepper { display: inline-flex; align-items: center; gap: 2px; }
    .stepper b { min-width: 46px; text-align: center; font-size: 17px; }
    .round { width: 42px; height: 42px; border-radius: 50%; border: 1px solid var(--deepal-border);
      background: var(--deepal-btn-bg); color: var(--deepal-text); font-size: 23px; cursor: pointer; }
    input[type="time"] { font: inherit; font-size: 16px; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--deepal-border);
      background: var(--deepal-btn-bg); color: var(--deepal-text); }
    .compact { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; cursor: pointer; }
    .compact .top { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
    .compact .figures { margin-left: auto; white-space: nowrap; font-size: 22px; font-weight: 600; }
    .compact img { width: 100%; max-height: 120px; object-fit: contain; }
    .compact .bar { position: relative; height: 6px; border-radius: 3px; background: var(--deepal-ring-track); }
    .compact .fill { position: absolute; inset: 0 auto 0 0; border-radius: 3px; background: var(--deepal-battery); }
    .compact .fill.low { background: #ef8d00; }
    .compact .mark { position: absolute; top: -3px; bottom: -3px; width: 2px; background: var(--deepal-text); }
    .compact .line { font-size: 15px; color: var(--deepal-subtext); }
  `;
  function stateObj(hass, entityId) {
    if (!hass || !entityId) return null;
    return hass.states[entityId] || null;
  }

  function isUnavailable(state) {
    return !state || state.state === "unavailable" || state.state === "unknown";
  }

  function formatTemp(state) {
    if (!state || isUnavailable(state)) return "Cabin —";
    const unit = state.attributes.unit_of_measurement || "°C";
    const num = Number(state.state);
    if (Number.isFinite(num)) {
      const shown = Number.isInteger(num) ? String(num) : num.toFixed(0);
      return `Cabin ${shown}${unit.includes("°") ? unit : ` ${unit}`}`;
    }
    return `Cabin ${state.state}${unit.includes("°") ? unit : ` ${unit}`}`;
  }

  function cabinTempCelsius(state) {
    if (!state || isUnavailable(state)) return null;
    const num = Number(state.state);
    if (!Number.isFinite(num)) return null;
    const unit = String(
      (state.attributes && state.attributes.unit_of_measurement) || "°C"
    ).toLowerCase();
    if (unit.includes("f")) return ((num - 32) * 5) / 9;
    return num;
  }

  function isHotCabin(state, climateOn) {
    if (climateOn) return false;
    const c = cabinTempCelsius(state);
    // Match the rounded °C shown on the tile (e.g. 33.6 displays as 34).
    return c != null && Math.round(c) >= HOT_CABIN_C;
  }

  /** Second line of the cabin tile; the temperature is its heading. */
  function formatClimateTileSub(insideTemp, climateOn) {
    if (climateOn) return "Climate on";
    return isHotCabin(insideTemp, false) ? "Hot · climate off" : "Climate off";
  }

  function isHttpUrl(value) {
    return (
      typeof value === "string" &&
      (/^https?:\/\//i.test(value) || value.startsWith("/"))
    );
  }

  /** Prefer raw Wix media PNGs — /v1/fill AVIF transforms flatten transparency. */
  function normalizeMediaUrl(value) {
    if (!isHttpUrl(value)) return null;
    const match = String(value).match(
      /^(https?:\/\/static\.wixstatic\.com\/media\/[^/?#]+)/i
    );
    return match ? match[1] : value;
  }

  function paintsCatalogUrl(config) {
    const custom =
      config && typeof config.paints_url === "string"
        ? config.paints_url.trim()
        : "";
    return custom || DEFAULT_PAINTS_URL;
  }

  function mergePaintsCatalog(catalog) {
    if (!catalog || typeof catalog !== "object") return false;
    const paints =
      catalog.paints && typeof catalog.paints === "object"
        ? catalog.paints
        : catalog;
    let changed = false;
    for (const [key, spec] of Object.entries(paints)) {
      if (!spec || typeof spec !== "object") continue;
      if (key === "version" || key === "updated" || key === "notes") continue;
      const images =
        spec.images && typeof spec.images === "object" ? spec.images : {};
      const existing = PAINTS[key] || {
        label: key,
        background: key,
        images: {},
      };
      /** @type {Record<string, string>} */
      const nextImages = { ...(existing.images || {}) };
      for (const [angle, url] of Object.entries(images)) {
        const normalized =
          normalizeMediaUrl(url) || (isHttpUrl(url) ? String(url) : null);
        if (!normalized) continue;
        if (nextImages[angle] !== normalized) {
          nextImages[angle] = normalized;
          changed = true;
        }
      }
      const label =
        typeof spec.label === "string" ? spec.label : existing.label;
      const background =
        typeof spec.background === "string"
          ? spec.background
          : existing.background;
      if (!PAINTS[key]) changed = true;
      if (PAINTS[key] && PAINTS[key].label !== label) changed = true;
      if (PAINTS[key] && PAINTS[key].background !== background) {
        changed = true;
      }
      PAINTS[key] = { label, background, images: nextImages };
    }
    return changed;
  }

  async function fetchPaintsJson(url) {
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) {
      throw new Error(`paints catalog HTTP ${response.status}`);
    }
    return response.json();
  }

  /**
   * Overlay remote paints.json onto bundled PAINTS. Shared across card instances.
   * Failures are ignored — bundled cutouts keep working.
   */
  function ensurePaintsCatalog(config) {
    const primary = paintsCatalogUrl(config);
    const cached = paintsCatalogFetches.get(primary);
    if (cached) return cached;

    const promise = (async () => {
      const urls =
        primary === DEFAULT_PAINTS_URL
          ? [DEFAULT_PAINTS_URL, DEFAULT_PAINTS_URL_FALLBACK]
          : [primary];
      for (const url of urls) {
        try {
          const catalog = await fetchPaintsJson(url);
          return mergePaintsCatalog(catalog);
        } catch (err) {
          // eslint-disable-next-line no-console
          console.warn(
            "deepal-vehicle-card: paints catalog fetch failed",
            url,
            err
          );
        }
      }
      return false;
    })();

    paintsCatalogFetches.set(primary, promise);
    return promise;
  }

  function paintKey(value) {
    if (!value || typeof value !== "string") return null;
    const key = value.trim().toLowerCase().replace(/\s+/g, "_");
    const aliased = PAINT_ALIASES[key] || key;
    return PAINTS[aliased] ? aliased : null;
  }

  function paintSpec(config) {
    const key = paintKey(config && config.paint);
    return key ? PAINTS[key] : null;
  }

  function mergedPaintImages(config) {
    const paint = paintSpec(config);
    const overrides =
      config && config.images && typeof config.images === "object"
        ? config.images
        : {};
    /** @type {Record<string, string>} */
    const merged = { ...(paint ? paint.images : {}), ...overrides };
    /** @type {Record<string, string>} */
    const out = {};
    for (const [angle, url] of Object.entries(merged)) {
      const normalized = normalizeMediaUrl(url);
      if (normalized) out[angle] = normalized;
    }
    return out;
  }

  function availableAngles(config) {
    const images = mergedPaintImages(config);
    return ANGLES.filter((angle) => !!images[angle]);
  }

  function resolveAngle(config, current) {
    const angles = availableAngles(config);
    if (!angles.length) return null;
    const preferred = (
      current ||
      (config && config.angle) ||
      "sidefront"
    )
      .toString()
      .trim()
      .toLowerCase();
    if (angles.includes(preferred)) return preferred;
    return angles[0];
  }

  function entityImageUrl(hass, entityId) {
    const state = stateObj(hass, entityId);
    if (!state || isUnavailable(state)) return null;
    const token = state.attributes.access_token;
    if (!token) return state.attributes.entity_picture || null;
    // Stable URL: omit timestamp so the browser can keep the cached image.
    return `/api/image_proxy/${entityId}?token=${token}`;
  }

  function resolveHeroImage(hass, config, entityId, angle) {
    const single = normalizeMediaUrl(config && config.image);
    if (single) return { url: single, angle: null, angles: [] };

    const images = mergedPaintImages(config);
    const angles = ANGLES.filter((name) => !!images[name]);
    if (angles.length) {
      const chosen = resolveAngle(config, angle);
      return { url: images[chosen], angle: chosen, angles };
    }

    return { url: entityImageUrl(hass, entityId), angle: null, angles: [] };
  }

  function isOn(state) {
    return !!(state && !isUnavailable(state) && state.state === "on");
  }

  function openAgeMs(state) {
    if (!isOn(state)) return 0;
    const changed = Date.parse(state.last_changed || "");
    return Number.isFinite(changed) ? Date.now() - changed : 0;
  }

  /**
   * Alert chips only after the opening looks mistaken — same idea as ha-volvo-card:
   * door/boot/bonnet open on a locked car, or anything open for OPEN_WARN_MS.
   */
  function openingWarns(state, { locked, doorLike }) {
    if (!isOn(state)) return false;
    if (doorLike && locked) return true;
    return openAgeMs(state) >= OPEN_WARN_MS;
  }

  /**
   * Primary status under the car — priority inspired by ha-volvo-card,
   * worded for Deepal entities (not a Volvo UI clone).
   */
  function isInUse(vehicleStatus) {
    if (!vehicleStatus || isUnavailable(vehicleStatus)) return false;
    return /^in\s*use$/i.test(String(vehicleStatus.state || "").trim());
  }

  /**
   * The car's status can stay "In use" for minutes after it stops. Anything open (bar a window),
   * or unlocked without a speed above 0, says it's parked. A locked car waiting at lights still counts.
   */
  function isClearlyParked(hass, entities, { unlocked }) {
    const open = OPENING_LINES.some(
      (spec) => spec.kind === "door" && isOn(stateObj(hass, entities[spec.slot]))
    );
    if (open || isOn(stateObj(hass, entities.anyDoor))) return true;
    const speed = stateObj(hass, entities.speed);
    return unlocked && !(!isUnavailable(speed) && Number(speed.state) > 0);
  }

  /** In use and not evidently parked. Drives the animation, and outranks Unlocked. */
  function isMoving(hass, entities, vehicleStatus, { unlocked, plugged, charging }) {
    return (
      isInUse(vehicleStatus) &&
      // A car on a cable isn't being driven, whatever its status says.
      !plugged &&
      !charging &&
      !isClearlyParked(hass, entities, { unlocked })
    );
  }

  /**
   * The address sensor keeps the last parking spot, with no time, until the car is next switched
   * off. No time on a car that is off means Home Assistant missed the parking, so it still shows.
   */
  function isOldAddress(address, powerStatus) {
    return !!address && !!address.attributes && address.attributes.parked_since === null && !isPowerOff(powerStatus);
  }

  /** side (default) | top | off. While the car's status is "In use". */
  function driveAnimation(config) {
    const raw = config && config.drive_animation;
    if (raw === false) return "off";
    const value = String(raw == null ? "side" : raw).toLowerCase().trim();
    if (["off", "none", "false", "no"].includes(value)) return "off";
    return value === "top" || value === "road" ? "top" : "side";
  }

  /** Wheel rims in the side cutouts we know, as shares of the picture, so they can turn. */
  const SIDE_WHEELS = {
    "94846b_b4fb9cf0fdc242a5897125d4008f341d~mv2.png": {
      ratio: 2200 / 1200,
      radius: 0.0508,
      centres: [[0.2410, 0.6672], [0.7420, 0.6695]],
    },
  };

  /** Body colour of the car seen from above: `body_color`, else the paint's, else silver. */
  function bodyColor(config) {
    const own = String((config && config.body_color) || "").trim();
    if (own && /^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%\/]+\))$/i.test(own)) return own;
    return TOP_COLORS[paintKey(config && config.paint)] || "#aab1ba";
  }

  const TOP_COLORS = {
    cosmic: "#9bbb2f",
    sunset: "#d8662b",
    lunar: "#7f868e",
    eclipse: "#2a2d32",
    comet: "#e8e9ea",
    celestial: "#3d6fb0",
  };

  /** An S07 seen from above, nose up. */
  const TOP_CAR_SVG = `
    <svg viewBox="0 0 120 252" xmlns="http://www.w3.org/2000/svg">
      <g fill="#15171a">
        <rect x="11" y="40" width="10" height="42" rx="5"/><rect x="99" y="40" width="10" height="42" rx="5"/>
        <rect x="11" y="182" width="10" height="42" rx="5"/><rect x="99" y="182" width="10" height="42" rx="5"/>
      </g>
      <path class="top-body" d="M60 5C78 5 91 9 98 18C105 28 108 44 108 60C108 74 104 86 104 100C104 130 103 150 105 170C109 188 109 208 105 224C102 240 92 247 60 247C28 247 18 240 15 224C11 208 11 188 15 170C17 150 16 130 16 100C16 86 12 74 12 60C12 44 15 28 22 18C29 9 42 5 60 5Z"/>
      <path class="top-body" d="M18 82L3 93Q1 98 6 98L18 95ZM102 82L117 93Q119 98 114 98L102 95Z"/>
      <path fill="none" stroke="rgba(0,0,0,0.2)" stroke-width="1" d="M36 14Q29 40 27 70M84 14Q91 40 93 70"/>
      <path fill="#0d0f12" d="M24 72Q60 57 96 72C101 100 101 130 98 160L98 208Q99 224 92 234Q60 240 28 234Q21 224 22 208L22 160C19 130 19 100 24 72Z"/>
      <path fill="#252b33" d="M27 74Q60 61 93 74L89 100Q60 94 31 100Z"/>
      <path fill="none" stroke="#3a414b" stroke-width="1.2" d="M31 101Q60 96 89 101"/>
      <path fill="#3b4048" d="M27 196Q60 199 93 196L93 216Q60 219 27 216Z"/>
      <path fill="none" stroke="#0d0f12" stroke-width="1.8" d="M54 199L53 214M60 200L60 215M66 199L67 214"/>
      <path class="top-body" d="M22 96L27 104L27 190L22 206ZM98 96L93 104L93 190L98 206Z"/>
      <path fill="#1b1f25" d="M18 17L31 9L33 11L22 22ZM102 17L89 9L87 11L98 22Z"/>
      <path fill="#e2322d" d="M20 237Q60 246 100 237L99 241Q60 251 21 241Z"/>
    </svg>`;

  function isPowerOff(powerStatus) {
    if (!powerStatus || isUnavailable(powerStatus)) return false;
    return /^off$/i.test(String(powerStatus.state || "").trim());
  }

  /** How long until a switched-off car counts as asleep; 0 once it does. */
  function msUntilAsleep(powerStatus) {
    const changed = Date.parse((powerStatus && powerStatus.last_changed) || "");
    if (!Number.isFinite(changed)) return 0;
    return Math.max(0, changed + ASLEEP_AFTER_MS - Date.now());
  }

  function formatChargingStatus(powerState, typeState) {
    const power = formatChargePower(powerState);
    const raw = String((typeState && typeState.state) || "").toLowerCase();
    const type = raw === "ac" || raw === "dc" ? raw.toUpperCase() : "";
    const detail = [type, power].filter(Boolean).join(" ");
    return detail ? `Charging · ${detail}` : "Charging";
  }

  function deriveVehicleStatus(ctx) {
    const {
      lock,
      charging,
      plugged,
      climateOn,
      vehicleStatus,
      power,
      powerStatus,
      moving,
    } = ctx;

    // Openings live on the secondary line so Unlocked + Door open can both show.
    // Intentionally no "Offline" from connect_status — that binary often reads
    // off while range/SOC are still fresh, so it only causes false alarms.
    // "Asleep" uses power_status Off for ASLEEP_AFTER_MS, not connect_status.
    // Not while it's moving: the car reports locking itself a little after it pulls away.
    if (!moving && lock && !isUnavailable(lock) && lock.state === "unlocked") {
      return { text: "Unlocked", kind: "unlocked", attention: true };
    }
    // Prefer vehicle_status "In use" over Locked / Charging / Climate — it's the
    // single best "someone's using the car" signal (stays on at lights).
    if (isInUse(vehicleStatus)) {
      return { text: "In use", kind: "in_use", attention: false };
    }
    if (isOn(charging)) {
      return {
        text: formatChargingStatus(power, ctx.chargingType),
        kind: "charging",
        attention: false,
      };
    }
    if (plugged) {
      return { text: "Plugged in", kind: "plugged", attention: false };
    }
    if (climateOn) {
      return { text: "Climate on", kind: "climate", attention: false };
    }
    const fromCar = awakeSaysAsleep(ctx.awake);
    const asleep =
      fromCar == null
        ? isPowerOff(powerStatus) && msUntilAsleep(powerStatus) === 0
        : fromCar && isPowerOff(powerStatus);
    if (lock && !isUnavailable(lock) && lock.state === "locked") {
      if (asleep) {
        return { text: "Asleep", kind: "asleep", attention: false };
      }
      return { text: "Locked", kind: "locked", attention: false };
    }
    if (asleep) {
      return { text: "Asleep", kind: "asleep", attention: false };
    }
    if (isPowerOff(powerStatus)) {
      return { text: "Parked", kind: "parked", attention: false };
    }
    return { text: "", kind: "", attention: false };
  }

  function formatOpeningGroup(items, { locked, doorLike }) {
    const labels = items.map((item) => item.label);
    if (!items.length) return { text: "", attention: false, labels };
    const first = items[0].label;
    const more = items.length - 1;
    const text = more > 0 ? `${first} + ${more} more` : first;
    const attention = items.some((item) =>
      openingWarns(item.state, { locked, doorLike })
    );
    return { text, attention, labels };
  }

  /** Everything open, in one phrase: a single opening by name, more by count. */
  function summariseOpenings(labels, t) {
    if (!labels.length) return "";
    if (labels.length === 1) return t(labels[0]);
    const parts = [];
    const count = (test, one, many) => {
      const found = labels.filter(test);
      if (!found.length) return;
      // The all-doors and all-windows sensors don't say how many.
      if (found[0] === "Door Open" || found[0] === "Window Open") parts.push(t(`a ${one}`));
      else parts.push(`${found.length} ${t(found.length > 1 ? many : one)}`);
    };
    count((label) => label.endsWith("Door Open"), "door", "doors");
    if (labels.includes("Boot Open")) parts.push(t("boot"));
    if (labels.includes("Bonnet Open")) parts.push(t("bonnet"));
    count((label) => label.endsWith("Window Open"), "window", "windows");
    const last = parts.pop();
    return `${parts.length ? `${parts.join(", ")} ${t("and")} ` : ""}${last} ${t("open")}`;
  }

  /**
   * Secondary lines: doors/boot/bonnet and windows separately (immediate).
   * e.g. "Front Left Door Open + 2 more" and "Front Left Window Open + 1 more".
   */
  function deriveOpeningStatus(hass, entities, { locked }) {
    /** @type {Array<{ label: string, state: any }>} */
    const doors = [];
    /** @type {Array<{ label: string, state: any }>} */
    const windows = [];

    for (const spec of OPENING_LINES) {
      const state = stateObj(hass, entities[spec.slot]);
      if (!isOn(state)) continue;
      const item = { label: spec.label, state };
      if (spec.kind === "window") windows.push(item);
      else doors.push(item);
    }

    // Fall back to aggregate binaries if no per-opening entities resolved.
    if (!doors.length) {
      const anyDoor = stateObj(hass, entities.anyDoor);
      const boot = stateObj(hass, entities.bootOpenState);
      const hood = stateObj(hass, entities.hood);
      if (isOn(anyDoor)) {
        doors.push({ label: "Door Open", state: anyDoor });
      }
      if (isOn(boot)) doors.push({ label: "Boot Open", state: boot });
      if (isOn(hood)) doors.push({ label: "Bonnet Open", state: hood });
    }
    if (!windows.length) {
      const anyWindow = stateObj(hass, entities.anyWindow);
      if (isOn(anyWindow)) {
        windows.push({ label: "Window Open", state: anyWindow });
      }
    }

    return {
      doors: formatOpeningGroup(doors, { locked, doorLike: true }),
      windows: formatOpeningGroup(windows, { locked, doorLike: false }),
    };
  }

  function formatChargePower(state) {
    if (!state || isUnavailable(state)) return null;
    let n = Number(state.state);
    if (!Number.isFinite(n) || n <= 0) return null;
    let unit = String(state.attributes.unit_of_measurement || "kW");
    // Integration reports Watts; show kW on the tile.
    if (/^w$/i.test(unit)) {
      n /= 1000;
      unit = "kW";
    }
    const shown =
      Number.isInteger(n) || Math.abs(n - Math.round(n)) < 0.05
        ? String(Math.round(n))
        : n.toFixed(1);
    return `${shown} ${unit}`;
  }

  function formatChargeLimit(state) {
    if (!state || isUnavailable(state)) return null;
    const n = Number(state.state);
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.round(n);
  }

  function remainEta(remain) {
    if (!remain || isUnavailable(remain) || !remain.state) return null;
    const raw = String(remain.state).trim();
    if (!raw || raw === "0" || raw === "0:00" || raw === "00:00") return null;
    return raw;
  }

  /** Remaining charge as whole minutes, from H:MM or a minute sensor. */
  function remainMinutes(remain) {
    if (!remain || isUnavailable(remain) || remain.state == null) return null;
    const raw = String(remain.state).trim();
    const hm = raw.match(/^(\d{1,3}):(\d{1,2})$/);
    if (hm) {
      const hours = Number(hm[1]);
      const mins = Number(hm[2]);
      if (!Number.isFinite(hours) || !Number.isFinite(mins)) return null;
      if (mins > 59) return null;
      const total = hours * 60 + mins;
      return total > 0 ? total : null;
    }
    const n = Number(raw.replace(/[^\d.]/g, ""));
    if (!Number.isFinite(n) || n <= 0) return null;
    const unit = String(
      (remain.attributes && remain.attributes.unit_of_measurement) || ""
    ).toLowerCase();
    if (unit.startsWith("h") && !unit.includes("min")) return Math.round(n * 60);
    return Math.round(n);
  }

  /**
   * Clock time charging should finish, from remaining duration anchored to
   * when that reading was reported (so it stays put between polls).
   */
  function formatFinishAt(remain, hass) {
    const mins = remainMinutes(remain);
    if (mins == null) return null;
    let anchor = Date.now();
    const stamp = remain && (remain.last_changed || remain.last_updated);
    const parsed = stamp ? Date.parse(stamp) : NaN;
    if (Number.isFinite(parsed)) anchor = parsed;
    let when = anchor + mins * 60000;
    if (when < Date.now() - 2 * 60000) when = Date.now() + mins * 60000;
    const locale =
      (hass && hass.locale && hass.locale.language) ||
      (hass && hass.language) ||
      undefined;
    const timeFormat = hass && hass.locale && hass.locale.time_format;
    let hour12;
    if (timeFormat === "am_pm") hour12 = true;
    else if (timeFormat === "twenty_four" || timeFormat === "24") hour12 = false;
    try {
      return new Intl.DateTimeFormat(locale, {
        hour: "numeric",
        minute: "2-digit",
        hour12,
      }).format(new Date(when));
    } catch (_err) {
      return new Date(when).toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      });
    }
  }

  /** SOC has reached the charge limit (both as shown, rounded). False if either is unknown. */
  function atChargeLimit(soc, limitState) {
    const limit = formatChargeLimit(limitState);
    return limit != null && Number.isFinite(soc) && Math.round(soc) >= limit;
  }

  /** Plugged in with nothing left to charge: at the limit, or the car says it's complete. */
  function isChargeDone({ charging, plugged, soc, limit, chargeStatus }) {
    if (!plugged || isOn(charging)) return false;
    if (atChargeLimit(soc, limit)) return true;
    return (
      !isUnavailable(chargeStatus) &&
      /complete/i.test(String(chargeStatus.state || ""))
    );
  }

  function deriveChargeTile(
    charging,
    plugged,
    remain,
    chargeStatus,
    schedule,
    finishAt,
    done
  ) {
    if (isOn(charging)) {
      // Power stays on the status line under the car (Charging · 9.9 kW).
      const eta = remainEta(remain);
      if (finishAt) return `Finish at ${finishAt}`;
      if (eta) return `${eta} left`;
      return "Charging";
    }
    if (plugged) {
      const raw =
        chargeStatus && !isUnavailable(chargeStatus)
          ? String(chargeStatus.state || "")
          : "";
      if (done) return "Done";
      if (isOn(schedule)) return "Scheduled";
      if (/not\s*charg/i.test(raw)) return "Plugged in";
      return raw && !/unknown/i.test(raw) ? raw : "Plugged in";
    }
    return "Unplugged";
  }

  /**
   * Ring fill stays SOC; center content depends on charge session state.
   * @returns {{ fill: number, text: string, caption: string, icon: string|null, bolt: boolean, compact: boolean }}
   */
  /** 0–1 how close SOC is to the charge limit (target). */
  function chargeProgressTowardLimit(soc, limitState) {
    const limitRaw =
      limitState && !isUnavailable(limitState)
        ? Number(limitState.state)
        : NaN;
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 100;
    if (!Number.isFinite(soc)) return 0.45;
    return Math.max(0, Math.min(1, soc / limit));
  }

  function deriveChargeRing({
    charging,
    plugged,
    soc,
    remain,
    power,
    limit,
    finishAt,
  }) {
    const socPct = Number.isFinite(soc) ? Math.max(0, Math.min(100, soc)) : null;
    const fill = socPct == null ? 0 : socPct;
    const limitPct = formatChargeLimit(limit);
    const kw = formatChargePower(power);

    if (isOn(charging)) {
      const mins = remainMinutes(remain);
      if (mins != null) {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        const text = h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
        return {
          fill,
          text,
          caption: "left",
          icon: null,
          bolt: true,
          compact: text.length > 4,
        };
      }
      if (finishAt) {
        return {
          fill,
          text: finishAt,
          caption: "finish",
          icon: null,
          bolt: true,
          compact: finishAt.length > 5,
        };
      }
      if (kw) {
        return {
          fill,
          text: kw,
          caption: "",
          icon: null,
          bolt: true,
          compact: true,
        };
      }
      return {
        fill,
        text: socPct != null ? `${Math.round(socPct)}%` : "—",
        caption: "",
        icon: null,
        bolt: true,
        compact: false,
      };
    }

    // Idle: the number matches the ring, with the limit beneath.
    if (socPct != null && (plugged || limitPct != null)) {
      return {
        fill,
        text: `${Math.round(socPct)}%`,
        caption: limitPct != null ? `max ${limitPct}%` : "",
        icon: null,
        bolt: false,
        compact: false,
      };
    }
    return {
      fill,
      text: "",
      caption: "",
      icon: "mdi:power-plug-off",
      bolt: false,
      compact: false,
    };
  }

  function aliasActionKey(key) {
    if (
      key === "find" ||
      key === "flash" ||
      key === "flash_lights" ||
      key === "parking_lights"
    ) {
      return "lights";
    }
    if (key === "doors" || key === "door_lock") return "lock";
    if (key === "trunk") return "boot";
    if (key === "honk" || key === "honk_horn") return "horn";
    if (
      key === "wheel_heat" ||
      key === "steering" ||
      key === "steering_wheel" ||
      key === "steering_wheel_heating"
    ) {
      return "wheel";
    }
    if (
      key === "seat_heat" ||
      key === "seat_heater" ||
      key === "driver_seat" ||
      key === "driver_seat_heat" ||
      key === "driver_seat_heating"
    ) {
      return "seat";
    }
    if (
      key === "charge_schedule" ||
      key === "charging_schedule" ||
      key === "sched"
    ) {
      return "schedule";
    }
    if (key === "car_status") return "status";
    return key;
  }

  function parseControls(config) {
    const raw = config && config.controls;
    if (!Array.isArray(raw)) return [...DEFAULT_CONTROLS];
    const out = [];
    for (const item of raw) {
      const key = String(item || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "_");
      const aliased = aliasActionKey(key);
      if (CONTROL_KEYS.includes(aliased) && !out.includes(aliased)) {
        out.push(aliased);
      }
    }
    return out;
  }

  function parseTiles(config) {
    let raw = config && config.tiles;
    if (
      !Array.isArray(raw) &&
      config &&
      (config.tile_left != null ||
        config.tile_right != null ||
        config.tile_extra != null)
    ) {
      raw = [config.tile_left, config.tile_right, config.tile_extra];
    }
    if (!Array.isArray(raw)) return [...DEFAULT_TILES];
    const out = [];
    for (const item of raw) {
      if (item == null || item === "") continue;
      const key = String(item)
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "_");
      const aliased =
        key === "temp" || key === "cabin" || key === "cabin_temp"
          ? "temperature"
          : key === "battery" || key === "charging"
            ? "charge"
            : key === "map" || key === "gps" || key === "tracker"
              ? "location"
              : key === "garage_door" || key === "cover"
                ? "garage"
                : aliasActionKey(key);
      if (TILE_TYPES.includes(aliased) && !out.includes(aliased)) {
        out.push(aliased);
      }
      if (out.length >= MAX_TILES_WIDE) break;
    }
    return out;
  }

  /**
   * Location map swaps while useful:
   * plugged/charging → charge; else at home with a garage cover → garage.
   * Wide (non-narrow) cards can show a third tile; stacked layouts keep two.
   */
  function resolveActiveTiles(
    config,
    {
      plugged = false,
      charging = false,
      atHome = false,
      garageAvailable = false,
      wideLayout = false,
    } = {}
  ) {
    const limit = wideLayout ? MAX_TILES_WIDE : MAX_TILES_STACKED;
    const base = parseTiles(config);
    const out = [];
    for (const tile of base) {
      let next = tile;
      if (tile === "location" && !configFlag(config, "keep_map", false)) {
        if (plugged || charging) next = "charge";
        else if (atHome && garageAvailable) next = "garage";
      }
      if (!out.includes(next)) out.push(next);
      if (out.length >= limit) break;
    }
    return out;
  }

  /** The button on the picture: as set, otherwise only when nothing else opens the status view. */
  function statusButtonShown(config, tiles = parseTiles(config)) {
    if (config && config.show_status_button != null) {
      return configFlag(config, "show_status_button", true);
    }
    return !parseControls(config).includes("status") && !tiles.includes("status");
  }

  function resolveGarageEntity(config, entities) {
    if (config && typeof config.garage_entity === "string" && config.garage_entity.trim()) {
      return config.garage_entity.trim();
    }
    return (entities && entities.garage) || "";
  }

  function formatStateAge(state) {
    if (!state) return "";
    const changed = Date.parse(state.last_changed || "");
    if (!Number.isFinite(changed)) return "";
    const min = Math.max(0, Math.floor((Date.now() - changed) / 60000));
    if (min < 1) return "just now";
    if (min < 60) return `${min} minute${min === 1 ? "" : "s"} ago`;
    const hr = Math.floor(min / 60);
    if (hr < 48) return `${hr} hour${hr === 1 ? "" : "s"} ago`;
    const day = Math.floor(hr / 24);
    return `${day} day${day === 1 ? "" : "s"} ago`;
  }

  function formatGarageStatus(state) {
    if (!state || isUnavailable(state)) return "Unavailable";
    const raw = String(state.state || "").toLowerCase();
    if (raw === "open") {
      const age = formatStateAge(state);
      return age ? `Open ${age}` : "Open";
    }
    if (raw === "closed") return "Closed";
    if (raw === "opening") return "Opening…";
    if (raw === "closing") return "Closing…";
    if (raw === "stopped") return "Stopped";
    return raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "—";
  }

  function garageFriendlyName(hass, entityId) {
    const state = stateObj(hass, entityId);
    const fromAttr =
      state &&
      state.attributes &&
      (state.attributes.friendly_name || state.attributes.name);
    if (fromAttr) return String(fromAttr);
    if (!entityId) return "Garage";
    const leaf = entityId.split(".").pop() || "garage";
    return leaf.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function resolveFontFamily(config) {
    if (!config) return FONT_PRESETS.dashboard;
    if (typeof config.font_family === "string" && config.font_family.trim()) {
      return config.font_family.trim();
    }
    const key = String(config.font || "dashboard")
      .trim()
      .toLowerCase();
    return FONT_PRESETS[key] || FONT_PRESETS.dashboard;
  }

  /** Deepal tracker sets attributes.location_switch from the car's privacy switch. */
  function locationSharingOff(state) {
    if (!state || !state.attributes) return false;
    return state.attributes.location_switch === false;
  }

  function formatLocationLabel(state) {
    if (locationSharingOff(state)) return "Location off";
    if (!state || isUnavailable(state)) return "No location";
    const raw = String(state.state || "").trim();
    if (!raw || raw === "unknown") return "No location";
    if (raw === "home") return "Home";
    if (raw === "not_home") return "Away";
    return raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function locationUnavailableHint(state) {
    if (locationSharingOff(state)) return "Turn sharing on in the car";
    if (!state || isUnavailable(state)) return "Tracker unavailable";
    const raw = String(state.state || "").trim().toLowerCase();
    if (!raw || raw === "unknown") return "Waiting for a GPS fix";
    return "";
  }

  function locationCoords(state) {
    if (!state || isUnavailable(state)) return null;
    if (locationSharingOff(state)) return null;
    const lat = Number(state.attributes.latitude);
    const lon = Number(state.attributes.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (lat === 0 && lon === 0) return null;
    return { lat, lon };
  }

  /** Neighbourhood slippy-map tiles centered on the vehicle (no iframe chrome). */
  function osmTileGrid(coords, zoom = 16) {
    if (!coords) return null;
    const { lat, lon } = coords;
    const n = 2 ** zoom;
    const x = ((lon + 180) / 360) * n;
    const latRad = (lat * Math.PI) / 180;
    const y =
      ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) /
        2) *
      n;
    // 2×2 tiles with the GPS point near the middle of the stage.
    const originX = Math.floor(x - 0.5);
    const originY = Math.floor(y - 0.5);
    const urls = [];
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        const tx = originX + col;
        const ty = originY + row;
        if (tx < 0 || ty < 0 || tx >= n || ty >= n) {
          urls.push("");
          continue;
        }
        urls.push(`https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`);
      }
    }
    // Stage is 200%×200% of the thumb. Place it so GPS lands at 50%/50% (pin).
    const relX = x - originX;
    const relY = y - originY;
    const left = (0.5 - relX) * 100;
    const top = (0.5 - relY) * 100;
    return {
      zoom,
      urls,
      left: `${left.toFixed(3)}%`,
      top: `${top.toFixed(3)}%`,
      signature: `${zoom}:${originX}:${originY}:${urls.join("|")}`,
    };
  }

  /** `device:` takes a device id or any of the car's entities; `entity:` still works. */
  function carAnchor(config) {
    return String((config && (config.device || config.entity)) || "").trim();
  }

  function anchorDeviceId(hass, anchor) {
    if (!anchor) return "";
    if (!anchor.includes(".")) return anchor;
    const entry = hass && hass.entities && hass.entities[anchor];
    return (entry && entry.device_id) || "";
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
  }

  /** `labels:` rewords the card. Keys are the English text; " · " parts match on their own. */
  function translate(labels, text) {
    if (!labels || !text) return text;
    const has = (key) => Object.prototype.hasOwnProperty.call(labels, key);
    if (has(text)) return String(labels[text]);
    return String(text)
      .split(" · ")
      .map((part) => (has(part) ? String(labels[part]) : part))
      .join(" · ");
  }

  function clockOptions(hass) {
    const format = hass && hass.locale && hass.locale.time_format;
    return {
      hour: "numeric",
      minute: "2-digit",
      hour12:
        format === "am_pm" || format === "12"
          ? true
          : format === "twenty_four" || format === "24"
            ? false
            : undefined,
    };
  }

  function hassLanguage(hass) {
    return (hass && hass.locale && hass.locale.language) || (hass && hass.language) || undefined;
  }

  /** "2:14 pm" today, "yesterday 2:14 pm", else "27 Dec, 2:14 pm". */
  function formatWhen(stamp, hass, now = Date.now()) {
    const ms = Date.parse(stamp || "");
    if (!Number.isFinite(ms)) return "";
    const date = new Date(ms);
    const lang = hassLanguage(hass);
    const time = new Intl.DateTimeFormat(lang, clockOptions(hass)).format(date);
    const day = (value) => new Date(value).toDateString();
    if (day(ms) === day(now)) return time;
    if (day(ms) === day(new Date(now).setDate(new Date(now).getDate() - 1))) {
      return `yesterday ${time}`;
    }
    const dayText = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(date);
    return `${dayText}, ${time}`;
  }

  /**
   * What to say about where the car is, or null to say nothing.
   * With zonesOnly, only a known zone is ever named: no street address.
   */
  function parkedInfo({ tracker, address, zonesOnly, inUse, hass }) {
    const known = (state) =>
      state && !isUnavailable(state) && !["", "unknown"].includes(String(state.state).trim());
    if (locationSharingOff(tracker)) return { place: "Location off", since: "", zone: false };
    const attrs = (address && address.attributes) || {};
    const zone =
      (known(address) && attrs.zone) ||
      (known(tracker) && tracker.state !== "not_home" ? formatLocationLabel(tracker) : "");
    // A tracker that has moved on (Away) outranks a zone left over from the last park.
    const away = known(tracker) && tracker.state === "not_home";
    if (zonesOnly && (away || !zone)) return null;
    let place = "";
    if (zonesOnly) place = zone;
    else if (known(address)) place = address.state;
    else if (known(tracker)) place = formatLocationLabel(tracker);
    if (!place) return null;
    const when = known(address) ? formatWhen(attrs.parked_since, hass) : "";
    const since = when ? `${inUse ? "Last parked at" : "Parked since"} ${when}` : "";
    return { place, since, zone: !!attrs.zone };
  }

  /** off < low < … : the next heating or ventilation level, wrapping to off. */
  function nextLevel(state) {
    const max = Number(state && state.attributes && state.attributes.max) || 3;
    const now = Number(state && state.state) || 0;
    return now >= max ? 0 : now + 1;
  }

  function stepNumber(state, direction, fallback = {}) {
    const attrs = (state && state.attributes) || {};
    const step = Number(attrs.step) || fallback.step || 1;
    const min = Number(attrs.min ?? fallback.min ?? 0);
    const max = Number(attrs.max ?? fallback.max ?? 100);
    const now = Number(fallback.value ?? (state && state.state));
    if (!Number.isFinite(now)) return null;
    return Math.min(max, Math.max(min, now + direction * step));
  }

  /** Asleep from the car's own Awake sensor where it has one; null means "can't tell". */
  function awakeSaysAsleep(awake) {
    if (!awake || isUnavailable(awake) || awake.state === "unknown") return null;
    return awake.state === "off";
  }

  /** Offline only when the car says so AND nothing has arrived for an hour. */
  function offlineSince(online, stamp, now = Date.now()) {
    if (!online || online.state !== "off") return "";
    const ms = Date.parse((stamp && stamp.state) || "");
    if (!Number.isFinite(ms) || now - ms < LAST_UPDATED_STALE_MS) return "";
    const hours = Math.floor((now - ms) / 3600000);
    return hours < 48 ? `${hours} h ago` : `${Math.floor(hours / 24)} d ago`;
  }

  function customItems(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item) => (typeof item === "string" ? { entity: item } : item))
      .filter((item) => item && typeof item.entity === "string" && item.entity.includes("."));
  }

  /** How a tap on your own button acts: run it, or open it to choose. */
  function customService(entityId) {
    const domain = entityId.split(".")[0];
    if (["switch", "light", "fan", "input_boolean", "automation"].includes(domain)) {
      return [domain === "automation" ? "automation" : "homeassistant", domain === "automation" ? "trigger" : "toggle"];
    }
    if (["script", "scene"].includes(domain)) return [domain, "turn_on"];
    if (["button", "input_button"].includes(domain)) return [domain, "press"];
    return null;
  }

  function layoutMode(config) {
    const raw = String((config && config.layout) || "").toLowerCase().trim();
    return raw === "status" || raw === "compact" ? raw : "";
  }
  function fireEvent(node, type, detail = {}, bubbles = true, composed = true) {
    node.dispatchEvent(new CustomEvent(type, { detail, bubbles, composed }));
  }

  function navigatePath(node, path) {
    if (!path) return false;
    let next = String(path).trim();
    if (!next) return false;
    if (/^https?:\/\//i.test(next)) {
      try {
        const url = new URL(next);
        next = `${url.pathname}${url.search}${url.hash}`;
      } catch (_err) {
        return false;
      }
    }
    if (!next.startsWith("/")) next = `/${next}`;
    window.history.pushState(null, "", next);
    fireEvent(window, "location-changed", { replace: false });
    fireEvent(node, "location-changed", { replace: false });
    return true;
  }

  function setText(el, value) {
    if (!el) return;
    const root = el.getRootNode && el.getRootNode();
    const labels = root && root.host && root.host._config && root.host._config.labels;
    const next = translate(labels, value == null ? "" : String(value));
    if (el.textContent !== next) el.textContent = next;
  }

  function setIcon(el, icon) {
    if (!el) return;
    if (el.getAttribute("icon") !== icon) el.setAttribute("icon", icon);
  }

  function setBusy(btn, busy) {
    if (!btn) return;
    btn.classList.toggle("busy", !!busy);
  }

  function setDisabled(btn, disabled) {
    if (!btn) return;
    if (btn.disabled !== !!disabled) btn.disabled = !!disabled;
  }

  class DeepalVehicleCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      /** @type {any} */
      this._hass = null;
      /** @type {any} */
      this._config = null;
      /** @type {Record<string, string>} */
      this._entities = {};
      this._deviceId = null;
      this._deviceKey = "";
      this._resolvePending = false;
      this._bootstrapPending = false;
      this._entitiesReady = false;
      this._registryFailures = 0;
      this._registryRetryTimer = null;
      this._heroFailures = 0;
      this._heroRetryTimer = null;
      this._domReady = false;
      this._handlersBound = false;
      this._busy = null;
      this._toastTimer = null;
      this._holdTimer = null;
      this._holdFired = false;
      this._armed = null;
      this._armTimer = null;
      this._openWarnTimer = null;
      this._lastImgSrc = null;
      this._activeAngle = null;
      this._els = {};
      this._narrow = null;
      this._resizeObserver = null;
    }

    /** Home Assistant re-attaches the same card when you return to a view. */
    connectedCallback() {
      if (!this._domReady) return;
      this._applyTheme();
      this._observeWidth();
      if (!this._entitiesReady) this._bootstrap();
      if (this._heroFailures) this._loadHeroImage();
      // Restarts the timers that disconnectedCallback stopped.
      this._update();
    }

    disconnectedCallback() {
      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
        this._resizeObserver = null;
      }
      clearTimeout(this._asleepTimer);
      clearTimeout(this._garageAgeTimer);
      clearTimeout(this._lastUpdatedTimer);
      clearTimeout(this._openWarnTimer);
      clearTimeout(this._registryRetryTimer);
      this._registryRetryTimer = null;
      clearTimeout(this._heroRetryTimer);
      this._heroRetryTimer = null;
      this._disarm();
    }

    _observeWidth() {
      if (this._resizeObserver || typeof ResizeObserver === "undefined") {
        this._syncNarrow(this.clientWidth || 0);
        return;
      }
      this._resizeObserver = new ResizeObserver((entries) => {
        const entry = entries && entries[0];
        const width =
          (entry && entry.contentRect && entry.contentRect.width) ||
          this.clientWidth ||
          0;
        this._syncNarrow(width);
      });
      this._resizeObserver.observe(this);
      this._syncNarrow(this.clientWidth || 0);
    }

    _syncNarrow(width) {
      const narrow = width > 0 && width < WIDE_MIN_WIDTH;
      if (this._narrow === narrow) return;
      this._narrow = narrow;
      this.toggleAttribute("data-narrow", narrow);
      // Third tile only appears in wide+not-narrow; refresh when that flips.
      this._update();
    }

    _wideTileLayout() {
      return this._isWide() && !this._narrow;
    }

    static getStubConfig(hass) {
      const ids = Object.values((hass && hass.entities) || {})
        .filter((entry) => entry && entry.platform === "deepal")
        .map((entry) => entry.device_id);
      return {
        device: ids.find(Boolean) || "",
        name: "",
        layout: "wide",
        density: "compact",
        font: "dashboard",
        controls: [...DEFAULT_CONTROLS],
        tiles: [...DEFAULT_TILES],
        theme: "auto",
        background: "auto",
        paint: "",
        angle: "sidefront",
        cycle_angle: true,
        image: "",
        grid_options: { ...FULL_GRID_OPTIONS },
      };
    }

    static getConfigElement() {
      return document.createElement("deepal-vehicle-card-editor");
    }

    setConfig(config) {
      if (!config || typeof config !== "object") {
        throw new Error("Invalid configuration");
      }
      this._config = {
        name: "",
        layout: "wide",
        density: "compact",
        font: "dashboard",
        controls: [...DEFAULT_CONTROLS],
        tiles: [...DEFAULT_TILES],
        theme: "auto",
        background: "auto",
        paint: "",
        angle: "sidefront",
        cycle_angle: true,
        image: "",
        ...config,
      };
      this._entities = {};
      this._deviceId = null;
      this._deviceKey = "";
      this._entitiesReady = false;
      this._registryFailures = 0;
      clearTimeout(this._registryRetryTimer);
      this._registryRetryTimer = null;
      this._activeAngle = resolveAngle(this._config, this._config.angle);
      this._ensureDom();
      this._applyTheme();
      // Sections view re-reads getGridOptions when the card rebuilds.
      fireEvent(this, "ll-rebuild", {});
      if (this._hass) {
        this._bootstrap();
      }
    }

    set hass(hass) {
      const old = this._hass;
      this._hass = hass;
      if (!this._config) return;
      this._ensureDom();
      if (
        !old ||
        old.themes !== hass.themes ||
        old.selectedTheme !== hass.selectedTheme
      ) {
        this._applyTheme();
        // Home Assistant can set the theme's colours just after it updates hass.
        requestAnimationFrame(() => this._applyTheme());
      }
      if (
        old &&
        old.entities !== hass.entities &&
        this._deviceEntityKey(hass) !== this._deviceKey
      ) {
        this._entitiesReady = false;
        clearTimeout(this._registryRetryTimer);
        this._registryRetryTimer = null;
      }
      if (!this._entitiesReady && !this._registryRetryTimer) {
        this._bootstrap();
        return;
      }
      if (this._hassChanged(old, hass)) this._update();
    }

    /** Whether anything this card shows differs. Home Assistant sets hass on every change in the house. */
    _hassChanged(old, hass) {
      if (
        !old ||
        old.locale !== hass.locale ||
        old.language !== hass.language ||
        old.devices !== hass.devices
      ) {
        return true;
      }
      const own = [
        ...customItems(this._config.custom_buttons),
        ...customItems(this._config.custom_readings),
      ].map((item) => item.entity);
      return [...Object.values(this._entities), ...own].some(
        (id) => old.states[id] !== hass.states[id]
      );
    }

    async _bootstrap() {
      if (!this._config || !this._hass || this._bootstrapPending) return;
      this._bootstrapPending = true;
      const config = this._config;
      // Not awaited: the bundled paints are enough to draw the card, so a slow
      // or blocked CDN must not hold it up.
      ensurePaintsCatalog(config).then((changed) => {
        if (!changed || this._config !== config) return;
        this._applyTheme();
        this._update();
      });
      try {
        this._entitiesReady = await this._resolveEntities();
      } finally {
        this._bootstrapPending = false;
      }
      if (
        this._config !== config ||
        (this._entitiesReady &&
          this._deviceEntityKey(this._hass) !== this._deviceKey)
      ) {
        // The config or the car's entities changed while the lookup ran.
        this._entitiesReady = false;
        await this._bootstrap();
        return;
      }
      if (this._entitiesReady) this._registryFailures = 0;
      else this._scheduleRegistryRetry();
      this._activeAngle = resolveAngle(
        this._config,
        this._activeAngle || this._config.angle
      );
      this._update();
    }

    _scheduleRegistryRetry() {
      // Off the page there's nothing to update; connectedCallback starts again.
      if (this._registryRetryTimer || !this.isConnected) return;
      const wait = Math.min(
        MAX_RETRY_MS,
        REGISTRY_RETRY_MS * 2 ** this._registryFailures
      );
      this._registryFailures += 1;
      this._registryRetryTimer = setTimeout(() => {
        this._registryRetryTimer = null;
        this._bootstrap();
      }, wait);
    }

    get hass() {
      return this._hass;
    }

    getCardSize() {
      if (layoutMode(this._config) === "compact") return 3;
      return this._isWide() ? 6 : 8;
    }

    /**
     * Sections view: always fill the section (incl. column_span: 2 → 24-col grids).
     * Numeric 12 only fills half of a double-width section; "full" uses 1 / -1.
     * layout: wide only changes the internal side-by-side composition.
     */
    getGridOptions() {
      return {
        ...FULL_GRID_OPTIONS,
        min_columns: 6,
        min_rows: layoutMode(this._config) === "compact" ? 2 : this._isWide() ? 4 : 5,
      };
    }

    _isWide() {
      const raw = (
        (this._config && (this._config.layout || this._config.width)) ||
        ""
      )
        .toString()
        .trim()
        .toLowerCase();
      return (
        raw === "wide" ||
        raw === "double" ||
        raw === "2" ||
        !!(this._config && this._config.wide === true)
      );
    }

    _themeMode() {
      const raw = ((this._config && this._config.theme) || "auto")
        .toString()
        .toLowerCase()
        .trim();
      // A plain card has the theme's card background, so its text has to suit
      // that, whatever theme: says.
      const plain = this._backgroundMode() === "plain";
      if (!plain && (raw === "dark" || raw === "light")) return raw;
      // Auto: prefer the actual HA shell background (fixes light dashboards
      // where themes.darkMode can still report true, which left paint washes
      // as a black slab). Fall back to darkMode / colour-scheme.
      const shell = haShellThemeMode(plain);
      if (shell) return shell;
      if (
        this._hass &&
        this._hass.themes &&
        typeof this._hass.themes.darkMode === "boolean"
      ) {
        return this._hass.themes.darkMode ? "dark" : "light";
      }
      try {
        const scheme = getComputedStyle(document.body).colorScheme;
        if (scheme === "dark" || scheme === "light") return scheme;
      } catch (_err) {
        /* ignore */
      }
      return window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }

    _backgroundMode() {
      const raw = ((this._config && this._config.background) || "auto")
        .toString()
        .toLowerCase()
        .trim();
      const value = !raw || raw === "default" ? "auto" : raw;
      const paint = paintSpec(this._config);
      if (value === "auto") {
        return paint && paint.background ? paint.background : "soft";
      }
      if (value === "soft") return "soft";
      return BACKGROUNDS.includes(value) ? value : "soft";
    }

    _applyTheme() {
      this.setAttribute("data-theme", this._themeMode());
      this.setAttribute("data-view", layoutMode(this._config) ? "page" : "card");
      for (const [option, names] of [
        ["accent_color", ["--deepal-accent", "--deepal-battery"]],
        ["background_color", ["--deepal-wrap-bg", "--deepal-bg"]],
      ]) {
        const colour = String((this._config && this._config[option]) || "").trim();
        for (const name of names) {
          if (colour) this.style.setProperty(name, colour);
          else this.style.removeProperty(name);
        }
      }
      this.setAttribute("data-background", this._backgroundMode());
      this.setAttribute("data-layout", this._isWide() ? "wide" : "standard");
      this.setAttribute("data-density", densityMode(this._config));
      this.setAttribute("data-charge-animation", chargeAnimation(this._config));
      const font = resolveFontFamily(this._config);
      if (font === FONT_PRESETS.changan) loadChanganFont();
      this.style.setProperty("--deepal-font", font);
      this.style.setProperty("--deepal-font-metrics", font);
    }

    _ensureTileBody(tileEl, type) {
      if (!tileEl) return null;
      const body = tileEl.querySelector(".tile-body");
      if (!body) return null;
      const prev = tileEl.dataset.tileType;
      if (prev === type && body.childElementCount) {
        return this._tileEls[type] || null;
      }
      tileEl.dataset.tileType = type;
      body.innerHTML = "";
      if (type === "status") {
        body.innerHTML = `<div class="mini-status"></div>`;
        this._tileEls.status = { car: body.querySelector(".mini-status") };
        return this._tileEls.status;
      }
      if (type === "temperature") {
        body.innerHTML = `
          <div class="power-ring" data-confirm="climate">
            <ha-icon icon="mdi:power"></ha-icon>
          </div>`;
        this._tileEls.temperature = {
          powerRing: body.querySelector(".power-ring"),
        };
        return this._tileEls.temperature;
      }
      if (type === "charge") {
        body.innerHTML = `
          <div class="soc-wrap">
            <svg viewBox="0 0 84 84" aria-hidden="true">
              <circle class="soc-track" cx="42" cy="42" r="${SOC_RADIUS}"></circle>
              <circle class="soc-fill" cx="42" cy="42" r="${SOC_RADIUS}"
                stroke-dasharray="${SOC_CIRCUMFERENCE}"
                stroke-dashoffset="${SOC_CIRCUMFERENCE}"></circle>
            </svg>
            <div class="soc-center">
              <ha-icon class="soc-bolt" icon="mdi:lightning-bolt" hidden></ha-icon>
              <ha-icon class="soc-center-icon" icon="mdi:power-plug-off" hidden></ha-icon>
              <div class="soc-pct">—</div>
              <div class="soc-caption" hidden></div>
            </div>
          </div>`;
        this._tileEls.charge = {
          socFill: body.querySelector(".soc-fill"),
          socBolt: body.querySelector(".soc-bolt"),
          socCenterIcon: body.querySelector(".soc-center-icon"),
          socPct: body.querySelector(".soc-pct"),
          socCaption: body.querySelector(".soc-caption"),
        };
        return this._tileEls.charge;
      }
      if (type === "location") {
        body.innerHTML = `
          <div class="map-thumb">
            <div class="map-stage">
              <img alt="" hidden />
              <img alt="" hidden />
              <img alt="" hidden />
              <img alt="" hidden />
            </div>
            <div class="map-scrim"></div>
            <div class="map-pin" hidden></div>
            <div class="map-fallback">
              <ha-icon icon="mdi:map-marker"></ha-icon>
              <div class="map-fallback-hint" hidden></div>
            </div>
            <div class="map-badge">—</div>
            <span class="map-credit" hidden>© OpenStreetMap contributors</span>
          </div>`;
        const stage = body.querySelector(".map-stage");
        const imgs = [...body.querySelectorAll(".map-stage img")];
        const fallback = body.querySelector(".map-fallback");
        const fallbackIcon = body.querySelector(".map-fallback ha-icon");
        const fallbackHint = body.querySelector(".map-fallback-hint");
        const pin = body.querySelector(".map-pin");
        let loaded = 0;
        const markLoaded = () => {
          loaded += 1;
          if (loaded > 0 && fallback) fallback.hidden = true;
          if (pin) pin.hidden = false;
        };
        imgs.forEach((img) => {
          img.addEventListener("load", () => {
            if (!img.getAttribute("src")) return;
            img.hidden = false;
            markLoaded();
          });
          img.addEventListener("error", () => {
            img.hidden = true;
          });
        });
        this._tileEls.location = {
          mapStage: stage,
          mapImgs: imgs,
          mapFallback: fallback,
          mapFallbackIcon: fallbackIcon,
          mapFallbackHint: fallbackHint,
          mapPin: pin,
          mapBadge: body.querySelector(".map-badge"),
          mapCredit: body.querySelector(".map-credit"),
          thumb: body.querySelector(".map-thumb"),
          _loaded: () => loaded,
          _resetLoaded: () => {
            loaded = 0;
          },
        };
        return this._tileEls.location;
      }
      if (type === "garage") {
        body.innerHTML = `
          <div class="garage-actions">
            <button type="button" class="garage-btn" data-garage="open" data-confirm="garage_open" title="Open">
              <ha-icon icon="mdi:arrow-up-bold"></ha-icon>
            </button>
            <button type="button" class="garage-btn" data-garage="close" data-confirm="garage_close" title="Close">
              <ha-icon icon="mdi:arrow-down-bold"></ha-icon>
            </button>
          </div>`;
        const openBtn = body.querySelector('[data-garage="open"]');
        const closeBtn = body.querySelector('[data-garage="close"]');
        if (openBtn) {
          openBtn.onclick = (ev) => {
            ev.stopPropagation();
            this._runGarage("open");
          };
        }
        if (closeBtn) {
          closeBtn.onclick = (ev) => {
            ev.stopPropagation();
            this._runGarage("close");
          };
        }
        this._tileEls.garage = {
          openBtn,
          closeBtn,
        };
        return this._tileEls.garage;
      }
      if (type === "schedule") {
        body.innerHTML = `
          <div class="action-glyph">
            <ha-icon icon="mdi:calendar-clock"></ha-icon>
          </div>`;
        this._tileEls.schedule = {
          glyph: body.querySelector(".action-glyph"),
          icon: body.querySelector("ha-icon"),
        };
        return this._tileEls.schedule;
      }
      if (ACTION_KEYS.includes(type)) {
        const meta = ACTION_META[type] || { title: type, icon: "mdi:car" };
        body.innerHTML = `
          <div class="action-glyph">
            <ha-icon icon="${meta.icon}"></ha-icon>
          </div>`;
        this._tileEls[type] = {
          glyph: body.querySelector(".action-glyph"),
          icon: body.querySelector("ha-icon"),
        };
        return this._tileEls[type];
      }
      return null;
    }

    _renderTileShells({
      plugged = false,
      charging = false,
      atHome = false,
      garageAvailable = false,
    } = {}) {
      const types = resolveActiveTiles(this._config, {
        plugged,
        charging,
        atHome,
        garageAvailable,
        wideLayout: this._wideTileLayout(),
      });
      this._tileTypes = types;
      if (this._els.tilesRow) {
        this._els.tilesRow.hidden = types.length === 0;
        this._els.tilesRow.classList.toggle("single", types.length === 1);
        this._els.tilesRow.classList.toggle("triple", types.length >= 3);
      }
      const slots = [this._els.tile0, this._els.tile1, this._els.tile2];
      slots.forEach((tileEl, index) => {
        if (!tileEl) return;
        const type = types[index];
        if (!type) {
          tileEl.hidden = true;
          tileEl.classList.remove("tile-location", "tile-schedule", "tile-cabin", "tile-hot");
          return;
        }
        tileEl.hidden = false;
        tileEl.classList.toggle("tile-location", type === "location");
        tileEl.classList.toggle("tile-schedule", type === "schedule");
        tileEl.classList.toggle(
          "tile-cabin",
          type === "temperature" || type === "climate"
        );
        if (type !== "temperature" && type !== "climate") {
          tileEl.classList.remove("tile-hot");
        }
        // So a first tap can outline the tile that's waiting for the second.
        if (ACTION_KEYS.includes(type) || type === "schedule") tileEl.dataset.confirm = type;
        else delete tileEl.dataset.confirm;
        tileEl.classList.toggle("armed", this._armed === type);
        this._ensureTileBody(tileEl, type);
      });
    }

    /** map_style: ha draws Home Assistant's own map card inside the tile. */
    async _updateHaMap(bodyEls, entityId) {
      if (!entityId) {
        if (bodyEls.haMap) bodyEls.haMap.remove();
        bodyEls.haMap = null;
        return;
      }
      if (!bodyEls.haMap) {
        if (bodyEls.haMapLoading || !window.loadCardHelpers) return;
        bodyEls.haMapLoading = true;
        try {
          const helpers = await window.loadCardHelpers();
          const card = helpers.createCardElement({
            type: "map",
            entities: [entityId],
            default_zoom: 16,
            hours_to_show: 0,
            aspect_ratio: "100%",
          });
          const holder = document.createElement("div");
          holder.className = "ha-map";
          holder.append(card);
          bodyEls.thumb.append(holder);
          bodyEls.haMap = holder;
        } finally {
          bodyEls.haMapLoading = false;
        }
        this._update();
        return;
      }
      const card = bodyEls.haMap.firstElementChild;
      if (card) card.hass = this._hass;
    }

    _controlButton(key) {
      return this._els[`ctrl_${key}`] || null;
    }

    _controlIcon(key) {
      const btn = this._controlButton(key);
      return btn ? btn.querySelector("ha-icon") : null;
    }

    _applyControlVisibility() {
      const shown = parseControls(this._config);
      for (const key of CONTROL_KEYS) {
        const btn = this._controlButton(key);
        if (!btn) continue;
        btn.hidden = !shown.includes(key);
      }
      if (this._els.controlsHead) {
        this._els.controlsHead.hidden = !showControlsTitle(this._config);
      }
      this.setAttribute(
        "data-control-labels",
        showControlLabels(this._config) ? "true" : "false"
      );
    }

    _controlCaption(key, st) {
      // "Open boot" wraps onto two lines; the tap still confirms with it.
      if (st && st.action === "Open boot") return "Boot";
      if (st && st.action) return st.action;
      const meta = ACTION_META[key];
      return (meta && meta.short) || key;
    }

    _ensureDom() {
      if (this._domReady) return;
      const style = document.createElement("style");
      style.textContent = STYLE + PAGE_STYLE;
      this.shadowRoot.append(style);

      const root = document.createElement("div");
      root.className = "root";
      root.innerHTML = `
        <ha-card class="wrap">
          <div class="visual-pane">
            <button type="button" class="status-button" title="Car status" aria-label="Car status" hidden>
                <ha-icon icon="mdi:car-info"></ha-icon>
            </button>
            <div class="metrics">
              <div class="card-title" hidden></div>
              <button type="button" class="metric-btn soc-metric" title="State of charge">
                <div class="soc-hero">
                  <span class="soc-current">
                    <span class="soc-hero-value">—</span><span class="soc-hero-unit">%</span>
                  </span>
                  <span class="soc-target" hidden>
                    <span class="soc-target-arrow">→</span>
                    <span class="soc-target-value">—</span><span class="soc-target-unit">%</span>
                  </span>
                </div>
              </button>
              <button type="button" class="metric-btn range-metric" title="Estimated range">
                <div class="range-line">
                  <span class="range-bolt">⚡︎</span>
                  <span class="range-value">—</span>
                  <span class="range-unit">km</span>
                </div>
                <div class="fuel-line" hidden></div>
              </button>
            </div>

            <div class="hero">
              <div class="hero-ambient" aria-hidden="true"></div>
              <div class="hero-sweep" aria-hidden="true">
                <div class="hero-sweep-fill"></div>
              </div>
              <img class="hero-img" alt="Vehicle" hidden />
              <div class="road" aria-hidden="true" hidden>
                <span class="lane outer" style="--at: -1.5"></span>
                <span class="lane" style="--at: -0.5"></span>
                <span class="lane" style="--at: 0.5"></span>
                <div class="road-car">${TOP_CAR_SVG}<img alt="" hidden /></div>
              </div>
              <div class="side-drive" aria-hidden="true" hidden>
                <div class="side-road"></div>
                <div class="side-car"><img alt="" /></div>
              </div>
              <div class="hero-placeholder">Vehicle image</div>
            </div>
            <div class="status-stack">
              <div class="vehicle-status"></div>
              <div class="charge-hint" hidden></div>
              <div class="charge-bar" hidden></div>
              <div class="opening-status door-openings" hidden></div>
              <div class="opening-status window-openings" hidden></div>
              <div class="last-updated" hidden></div>
            </div>
            <div class="alert-icons">
              <button type="button" class="alert-icon" data-alert="door" hidden title="Door open">
                <ha-icon icon="mdi:car-door"></ha-icon>
              </button>
              <button type="button" class="alert-icon" data-alert="window" hidden title="Window open">
                <ha-icon icon="mdi:window-open-variant"></ha-icon>
              </button>
              <button type="button" class="alert-icon" data-alert="boot" hidden title="Boot open">
                <ha-icon icon="mdi:car-back"></ha-icon>
              </button>
              <button type="button" class="alert-icon" data-alert="tire" hidden title="Low tyre pressure">
                <ha-icon icon="mdi:car-tire-alert"></ha-icon>
              </button>
              <button type="button" class="alert-icon" data-alert="low" hidden title="Low battery">
                <ha-icon icon="mdi:battery-alert-variant-outline"></ha-icon>
              </button>
              <button type="button" class="alert-icon" data-alert="12v" hidden title="12 V battery warning">
                <ha-icon icon="mdi:car-battery"></ha-icon>
              </button>
              <button type="button" class="alert-icon" data-alert="warn" hidden title="Vehicle warning">
                <ha-icon icon="mdi:car-brake-alert"></ha-icon>
              </button>
            </div>
          </div>

          <div class="action-pane">
            <div class="controls">
              <div class="controls-head">
                <div class="controls-title">Vehicle control</div>
              </div>
              <div class="btn-row">
                <button class="ctrl-btn" data-action="lock" disabled title="Lock / unlock">
                  <ha-icon icon="mdi:lock"></ha-icon>
                  <span class="ctrl-label">Lock</span>
                </button>
                <button class="ctrl-btn" data-action="windows" disabled title="Windows up / down">
                  <ha-icon icon="mdi:car-door"></ha-icon>
                  <span class="ctrl-label">Windows</span>
                </button>
                <button class="ctrl-btn" data-action="boot" disabled title="Boot open / close">
                  <ha-icon icon="mdi:car-back"></ha-icon>
                  <span class="ctrl-label">Boot</span>
                </button>
                <button class="ctrl-btn" data-action="lights" disabled title="Flash lights">
                  <ha-icon icon="mdi:car-parking-lights"></ha-icon>
                  <span class="ctrl-label">Flash</span>
                </button>
                <button class="ctrl-btn" data-action="horn" disabled title="Honk horn" hidden>
                  <ha-icon icon="mdi:bullhorn"></ha-icon>
                  <span class="ctrl-label">Horn</span>
                </button>
                <button class="ctrl-btn" data-action="climate" disabled title="Climate on / off" hidden>
                  <ha-icon icon="mdi:fan"></ha-icon>
                  <span class="ctrl-label">Climate</span>
                </button>
                <button class="ctrl-btn" data-action="wheel" disabled title="Steering wheel heating" hidden>
                  <ha-icon icon="mdi:steering"></ha-icon>
                  <span class="ctrl-label">Wheel</span>
                </button>
                <button class="ctrl-btn" data-action="seat" disabled title="Driver seat heat" hidden>
                  <ha-icon icon="mdi:car-seat-heater"></ha-icon>
                  <span class="ctrl-label">Seat</span>
                </button>
                <button class="ctrl-btn" data-action="status" disabled title="Car status" hidden>
                  <ha-icon icon="mdi:car-info"></ha-icon>
                  <span class="ctrl-label">Status</span>
                </button>
              </div>
            </div>

            <div class="tiles">
              <button class="tile" data-tile="0" type="button">
                <div class="tile-title">Temperature</div>
                <div class="tile-sub">Cabin —</div>
                <div class="tile-body"></div>
              </button>
              <button class="tile" data-tile="1" type="button">
                <div class="tile-title">Charge</div>
                <div class="tile-sub">Ready</div>
                <div class="tile-body"></div>
              </button>
              <button class="tile" data-tile="2" type="button" hidden>
                <div class="tile-title">Extra</div>
                <div class="tile-sub">—</div>
                <div class="tile-body"></div>
              </button>
            </div>
            <button type="button" class="address-row" hidden>
              <ha-icon icon="mdi:map-marker"></ha-icon>
              <span><div class="place"></div><div class="since"></div></span>
            </button>
            <div class="extras" hidden></div>
          </div>
        </ha-card>
        <div class="page-host"></div>
        <dialog class="page"><div class="sheet"></div></dialog>
        <div class="toast"></div>
      `;
      this.shadowRoot.append(root);

      this._els = {
        root,
        cardTitle: root.querySelector(".card-title"),
        socMetric: root.querySelector(".soc-metric"),
        rangeMetric: root.querySelector(".range-metric"),
        socHeroValue: root.querySelector(".soc-hero-value"),
        socTarget: root.querySelector(".soc-target"),
        socTargetValue: root.querySelector(".soc-target-value"),
        rangeValue: root.querySelector(".range-value"),
        rangeUnit: root.querySelector(".range-unit"),
        hero: root.querySelector(".hero"),
        heroAmbient: root.querySelector(".hero-ambient"),
        heroImg: root.querySelector(".hero-img"),
        road: root.querySelector(".road"),
        sideDrive: root.querySelector(".side-drive"),
        heroPlaceholder: root.querySelector(".hero-placeholder"),
        vehicleStatus: root.querySelector(".vehicle-status"),
        chargeHint: root.querySelector(".charge-hint"),
        doorOpenings: root.querySelector(".door-openings"),
        windowOpenings: root.querySelector(".window-openings"),
        lastUpdated: root.querySelector(".last-updated"),
        alertDoor: root.querySelector('[data-alert="door"]'),
        alertWindow: root.querySelector('[data-alert="window"]'),
        alertBoot: root.querySelector('[data-alert="boot"]'),
        alertTire: root.querySelector('[data-alert="tire"]'),
        alert12v: root.querySelector('[data-alert="12v"]'),
        alertLow: root.querySelector('[data-alert="low"]'),
        alertWarn: root.querySelector('[data-alert="warn"]'),
        controlsHead: root.querySelector(".controls-head"),
        ctrl_lock: root.querySelector('[data-action="lock"]'),
        ctrl_windows: root.querySelector('[data-action="windows"]'),
        ctrl_boot: root.querySelector('[data-action="boot"]'),
        ctrl_lights: root.querySelector('[data-action="lights"]'),
        ctrl_horn: root.querySelector('[data-action="horn"]'),
        ctrl_climate: root.querySelector('[data-action="climate"]'),
        ctrl_wheel: root.querySelector('[data-action="wheel"]'),
        ctrl_seat: root.querySelector('[data-action="seat"]'),
        ctrl_status: root.querySelector('[data-action="status"]'),
        tilesRow: root.querySelector(".tiles"),
        tile0: root.querySelector('[data-tile="0"]'),
        tile1: root.querySelector('[data-tile="1"]'),
        tile2: root.querySelector('[data-tile="2"]'),
        toast: root.querySelector(".toast"),
        addressRow: root.querySelector(".address-row"),
        extras: root.querySelector(".extras"),
        chargeBar: root.querySelector(".charge-bar"),
        statusButton: root.querySelector(".status-button"),
        fuelLine: root.querySelector(".fuel-line"),
        pageHost: root.querySelector(".page-host"),
        dialog: root.querySelector("dialog.page"),
        sheet: root.querySelector(".sheet"),
      };
      // Back-compat aliases used by older helper paths during this refactor.
      this._tileTypes = [...DEFAULT_TILES];
      this._tileEls = {};

      this._bindControlHandlers();
      this._bindPageHandlers();
      this._bindHeroImage();
      this._renderTileShells();
      this._applyControlVisibility();
      this._observeWidth();
      this._domReady = true;
    }

    _bindHeroImage() {
      const img = this._els.heroImg;
      if (!img || img._deepalBound) return;
      img._deepalBound = true;
      img.decoding = "async";
      img.addEventListener("load", () => {
        this._heroFailures = 0;
        img.classList.remove("loading");
        img.hidden = false;
        if (this._els.heroPlaceholder) this._els.heroPlaceholder.hidden = true;
      });
      img.addEventListener("error", () => {
        if (!this._lastImgSrc) return;
        img.classList.remove("loading");
        img.hidden = true;
        if (this._els.heroPlaceholder) this._els.heroPlaceholder.hidden = false;
        const wait = Math.min(
          MAX_RETRY_MS,
          HERO_RETRY_MS * 2 ** this._heroFailures
        );
        this._heroFailures += 1;
        clearTimeout(this._heroRetryTimer);
        this._heroRetryTimer = null;
        if (!this.isConnected) return;
        this._heroRetryTimer = setTimeout(() => this._loadHeroImage(), wait);
      });
    }

    /** Shows the side picture driving along, its wheels turning where we know where they are. */
    _setSideDrive(url) {
      const box = this._els.sideDrive;
      if (!box) return;
      box.hidden = !url;
      if (!url || box.dataset.url === url) return;
      box.dataset.url = url;
      const car = box.querySelector(".side-car");
      const img = car.querySelector("img");
      img.src = url;
      car.querySelectorAll(".wheel").forEach((wheel) => wheel.remove());
      const spec = SIDE_WHEELS[url.split("/").pop()];
      if (!spec) return;
      for (const [x, y] of spec.centres) {
        const size = spec.radius * 2;
        const wheel = document.createElement("span");
        wheel.className = "wheel";
        wheel.style.width = `${size * 100}%`;
        wheel.style.left = `${(x - spec.radius) * 100}%`;
        wheel.style.top = `${(y - spec.radius * spec.ratio) * 100}%`;
        // The same picture again, shifted so only this rim shows through the circle.
        const copy = document.createElement("img");
        copy.alt = "";
        copy.src = url;
        copy.style.width = `${100 / size}%`;
        copy.style.left = `${(-(x - spec.radius) / size) * 100}%`;
        copy.style.top = `${(-(y - spec.radius * spec.ratio) / (size * spec.ratio)) * 100}%`;
        wheel.append(copy);
        car.append(wheel);
      }
    }

    /** `images.top`, a nose-up cutout of your own, stands in for the drawn car. */
    _setTopPicture(url) {
      const car = this._els.road.querySelector(".road-car");
      const img = car.querySelector("img");
      if ((img.getAttribute("src") || "") === url) return;
      if (url) img.src = url;
      else img.removeAttribute("src");
      img.hidden = !url;
      car.querySelector("svg").toggleAttribute("hidden", !!url);
    }

    _setHeroImage(url) {
      const img = this._els.heroImg;
      const next = url || null;
      // The same picture is already showing, loading or waiting for a retry.
      if (!img || (next && next === this._lastImgSrc)) return;
      clearTimeout(this._heroRetryTimer);
      this._heroRetryTimer = null;
      this._heroFailures = 0;
      this._lastImgSrc = next;
      if (next) {
        this._loadHeroImage();
        return;
      }
      img.removeAttribute("src");
      img.classList.remove("loading");
      img.hidden = true;
      if (this._els.heroPlaceholder) this._els.heroPlaceholder.hidden = false;
    }

    /** Loads (or, after a failure, reloads) the current picture behind the placeholder. */
    _loadHeroImage() {
      const img = this._els.heroImg;
      this._heroRetryTimer = null;
      if (!img || !this._lastImgSrc) return;
      img.classList.add("loading");
      img.hidden = true;
      if (this._els.heroPlaceholder) this._els.heroPlaceholder.hidden = false;
      img.src = this._lastImgSrc;
    }

    /** The ids of the car's entities, to notice when one is added, removed or renamed. */
    _deviceEntityKey(hass) {
      const entities = (hass && hass.entities) || {};
      const deviceId = anchorDeviceId(hass, carAnchor(this._config)) || this._deviceId;
      if (!deviceId) return "";
      return Object.values(entities)
        .filter((entry) => entry.device_id === deviceId)
        .map((entry) => entry.entity_id)
        .sort()
        .join(",");
    }

    /** Registry entries (with unique ids) of the anchor's device, and only those. */
    async _deviceEntries(anchor) {
      const hass = this._hass;
      const entities = hass.entities || {};
      const getEntries = async (ids) =>
        Object.values(
          await hass.callWS({
            type: "config/entity_registry/get_entries",
            entity_ids: ids,
          })
        ).filter(Boolean);
      let deviceId = anchorDeviceId(hass, anchor);
      if (!deviceId && anchor.includes(".")) {
        // hass.entities leaves out disabled entities, which can still be the anchor.
        const [entry] = await getEntries([anchor]);
        deviceId = entry && entry.device_id;
      }
      this._deviceId = deviceId || null;
      if (!deviceId) return [];
      const ids = Object.keys(entities).filter(
        (id) => entities[id].device_id === deviceId
      );
      return ids.length ? getEntries(ids) : [];
    }

    /** Finds the car's entities. False if a registry lookup failed and needs another try. */
    async _resolveEntities() {
      if (!this._hass || !this._config || this._resolvePending) return false;
      this._resolvePending = true;
      let complete = true;
      try {
        /** @type {Record<string, string>} */
        const resolved = {};
        const overrides = this._config.entities || {};
        for (const [rawKey, entityId] of Object.entries(overrides)) {
          const slot = SLOT_OVERRIDE_KEYS[rawKey] || rawKey;
          if (typeof entityId === "string" && entityId) {
            resolved[slot] = entityId;
          }
        }
        if (
          typeof this._config.garage_entity === "string" &&
          this._config.garage_entity.trim()
        ) {
          resolved.garage = this._config.garage_entity.trim();
        }

        const anchor = carAnchor(this._config);
        if (anchor) {
          try {
            this._deviceKey = this._deviceEntityKey(this._hass);
            const siblings = await this._deviceEntries(anchor);
            for (const spec of ENTITY_SLOTS) {
              if (resolved[spec.slot]) continue;
              // Keys can end alike (connect_status, dc_charge_gun_connect_status):
              // the shortest unique id is the exact one.
              let match = null;
              for (const item of siblings) {
                if (!item.entity_id.startsWith(`${spec.domain}.`)) continue;
                const uid = item.unique_id || "";
                if (uid !== spec.key && !uid.endsWith(`_${spec.key}`)) continue;
                if (!match || uid.length < match.unique_id.length) match = item;
              }
              if (match) resolved[spec.slot] = match.entity_id;
            }
          } catch (err) {
            complete = false;
            // eslint-disable-next-line no-console
            console.warn("deepal-vehicle-card: entity registry lookup failed", err);
          }

          if (!resolved.range && anchor.startsWith("sensor.")) {
            resolved.range = anchor;
          }
        }

        this._entities = resolved;
      } finally {
        this._resolvePending = false;
      }
      return complete;
    }

    _cardTitle() {
      if (!showTitle(this._config)) return "";
      const custom =
        this._config && typeof this._config.name === "string"
          ? this._config.name.trim()
          : "";
      if (custom) return custom;
      const device =
        this._hass && this._hass.devices && this._hass.devices[this._deviceId];
      return ((device && (device.name_by_user || device.name)) || "").trim();
    }

    _showToast(message, { ms = 2200, confirm = false } = {}) {
      const toast = this._els.toast;
      if (!toast) return;
      const dialog = this._els.dialog;
      const home = dialog && dialog.open ? dialog : this._els.root;
      if (toast.parentNode !== home) home.appendChild(toast);
      toast.textContent = translate(this._config.labels, message);
      toast.classList.toggle("confirm", !!confirm);
      toast.classList.add("show");
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        toast.classList.remove("show");
        toast.classList.remove("confirm");
      }, ms);
    }

    _disarm() {
      clearTimeout(this._armTimer);
      this._armed = null;
      this._armTimer = null;
      this.shadowRoot
        .querySelectorAll(".armed")
        .forEach((btn) => btn.classList.remove("armed"));
    }

    /** First tap arms; second tap within CONFIRM_MS returns true. */
    _confirm(key, label) {
      if (!confirmActions(this._config)) return true;
      if (this._armed === key) {
        this._disarm();
        return true;
      }
      this._disarm();
      this._armed = key;
      this._showToast(`Tap again to confirm: ${label}`, {
        ms: CONFIRM_MS,
        confirm: true,
      });
      // The control row and an open page can both show the same action.
      for (const btn of [
        this._controlButton(key),
        ...this.shadowRoot.querySelectorAll(`[data-confirm="${key}"]`),
      ]) {
        if (btn) btn.classList.add("armed");
      }
      this._armTimer = setTimeout(() => this._disarm(), CONFIRM_MS);
      return false;
    }

    /** Wakes the card when the "Updated … ago" line next changes, not before. */
    _scheduleLastUpdatedRefresh(state, staleMs, maxWait = Infinity) {
      clearTimeout(this._lastUpdatedTimer);
      const updated = lastUpdatedMs(state);
      if (!Number.isFinite(updated)) return;
      const hour = 60 * 60 * 1000;
      const ago = Date.now() - updated;
      const wait = ago < staleMs ? staleMs - ago : hour - (ago % hour);
      this._lastUpdatedTimer = setTimeout(
        () => this._update(),
        Math.min(wait, maxWait) + 50
      );
    }

    _scheduleGarageAgeRefresh(state) {
      clearTimeout(this._garageAgeTimer);
      if (!state || isUnavailable(state)) return;
      const raw = String(state.state || "").toLowerCase();
      if (raw !== "open" && raw !== "opening" && raw !== "closing") return;
      this._garageAgeTimer = setTimeout(() => {
        this._update();
      }, 60000);
    }

    _runAction(key) {
      if (key === "lock") return this._toggleLock();
      if (key === "windows") return this._toggleWindows();
      if (key === "boot") return this._toggleBoot();
      if (key === "lights") {
        return this._pressButton(
          this._entities.flashLights,
          "Flash lights",
          "lights"
        );
      }
      if (key === "horn") {
        return this._pressButton(this._entities.honkHorn, "Honk horn", "horn");
      }
      if (key === "climate") return this._toggleClimate();
      if (key === "wheel") return this._toggleWheel();
      if (key === "seat") return this._toggleSeatHeat();
      if (key === "status") return this._openPage("status");
      return null;
    }

    _scheduleAsleepRefresh(powerStatus) {
      clearTimeout(this._asleepTimer);
      if (!isPowerOff(powerStatus)) return;
      const remaining = msUntilAsleep(powerStatus);
      if (!remaining) return;
      this._asleepTimer = setTimeout(() => {
        this._update();
      }, remaining + 50);
    }

    _scheduleOpenWarnRefresh(states) {
      clearTimeout(this._openWarnTimer);
      let soonest = Infinity;
      for (const state of states) {
        if (!isOn(state)) continue;
        const remaining = OPEN_WARN_MS - openAgeMs(state);
        if (remaining > 0 && remaining < soonest) soonest = remaining;
      }
      if (!Number.isFinite(soonest) || soonest === Infinity) return;
      this._openWarnTimer = setTimeout(() => {
        this._update();
      }, soonest + 50);
    }

    _moreInfo(entityId) {
      if (!entityId) return;
      fireEvent(this, "hass-more-info", { entityId });
    }

    _firstActiveDashWarn() {
      for (const spec of DASH_WARN_SLOTS) {
        const entityId = this._entities[spec.slot];
        const state = stateObj(this._hass, entityId);
        if (isOn(state)) {
          return { entityId, title: spec.title, slot: spec.slot };
        }
      }
      return null;
    }

    async _callService(domain, service, data) {
      if (!this._hass) return;
      await this._hass.callService(domain, service, data);
    }

    /** Every command: "Sending", then "Sent", or why it didn't go. */
    async _send(label, domain, service, data) {
      if (this._busy) return false;
      this._busy = (data && data.entity_id) || service;
      this._showToast(`Sending: ${label}`, { ms: 60000 });
      this._update();
      try {
        await this._callService(domain, service, data);
        this._showToast(`Sent: ${label}`);
        return true;
      } catch (err) {
        const why = err && err.message ? ` · ${err.message}` : "";
        this._showToast(`Didn't send: ${label}${why}`, { ms: 5000 });
        return false;
      } finally {
        this._busy = null;
        this._update();
      }
    }

    async _pressButton(entityId, label, key) {
      if (!entityId || this._busy) return;
      if (!this._confirm(key, label)) return;
      await this._send(label, "button", "press", { entity_id: entityId });
    }

    async _runGarage(direction) {
      const entityId = resolveGarageEntity(this._config, this._entities);
      if (!entityId || this._busy) return;
      const service = direction === "close" ? "close_cover" : "open_cover";
      const what = direction === "close" ? "Close garage" : "Open garage";
      if (!this._confirm(`garage_${direction}`, what)) return;
      await this._send(what, "cover", service, { entity_id: entityId });
    }

    async _toggleLock() {
      const entityId = this._entities.lock;
      const state = stateObj(this._hass, entityId);
      if (!entityId || !state || state.state === "unavailable" || this._busy) {
        return;
      }
      const locked = state.state === "locked";
      const label = locked ? "Unlock" : "Lock";
      if (!this._confirm("lock", label)) return;
      await this._send(label, "lock", locked ? "unlock" : "lock", { entity_id: entityId });
    }

    _windowsAreOpen() {
      const anyOpen = stateObj(this._hass, this._entities.anyWindow);
      if (isOn(anyOpen)) return true;
      return ["winFl", "winFr", "winRl", "winRr"].some((slot) =>
        isOn(stateObj(this._hass, this._entities[slot]))
      );
    }

    async _toggleWindows() {
      const open = this._windowsAreOpen();
      const entityId = open
        ? this._entities.windowsRaise
        : this._entities.windowsLower;
      if (!entityId) return;
      const label = open ? "Raise windows" : "Lower windows";
      if (!this._confirm("windows", label)) return;
      await this._pressButton(entityId, label);
    }

    async _toggleBoot() {
      const bootState = stateObj(this._hass, this._entities.bootOpenState);
      const open = bootState && bootState.state === "on";
      const entityId = open ? this._entities.bootClose : this._entities.bootOpen;
      if (!entityId) return;
      const label = open ? "Close boot" : "Open boot";
      if (!this._confirm("boot", label)) return;
      await this._pressButton(entityId, label);
    }

    async _toggleClimate() {
      const entityId = this._entities.climate;
      const state = stateObj(this._hass, entityId);
      if (!entityId || !state || isUnavailable(state) || this._busy) return;
      const on = !["off", "unavailable", "unknown"].includes(state.state);
      const label = on ? "Stop climate" : "Start climate";
      if (!this._confirm("climate", label)) return;
      let mode = "off";
      if (!on) {
        const modes = state.attributes.hvac_modes || [];
        mode = modes.includes("heat_cool")
          ? "heat_cool"
          : modes.includes("auto")
            ? "auto"
            : modes.find((item) => item && item !== "off") || "heat_cool";
      }
      await this._send(label, "climate", "set_hvac_mode", { entity_id: entityId, hvac_mode: mode });
    }

    async _toggleWheel() {
      const entityId = this._entities.wheelHeat;
      const state = stateObj(this._hass, entityId);
      if (!entityId || !state || isUnavailable(state) || this._busy) return;
      const on = state.state === "on";
      const label = on ? "Turn off wheel heat" : "Turn on wheel heat";
      if (!this._confirm("wheel", label)) return;
      await this._send(label, "switch", on ? "turn_off" : "turn_on", { entity_id: entityId });
    }

    async _toggleSeatHeat() {
      const entityId = this._entities.seatHeat;
      const state = stateObj(this._hass, entityId);
      if (!entityId || !state || isUnavailable(state) || this._busy) return;
      const level = Number(state.state);
      const on = Number.isFinite(level) && level > 0;
      const label = on ? "Turn off seat heat" : "Turn on seat heat";
      if (!this._confirm("seat", label)) return;
      await this._send(label, "number", "set_value", {
        entity_id: entityId,
        value: on ? 0 : SEAT_HEAT_ON_LEVEL,
      });
    }

    async _toggleChargeSchedule() {
      const entityId = this._entities.chargeSchedule;
      const state = stateObj(this._hass, entityId);
      if (!entityId || !state || isUnavailable(state) || this._busy) return;
      const on = state.state === "on";
      const label = on ? "Charge timer off" : "Charge timer on";
      if (!this._confirm("schedule", label)) return;
      await this._send(label, "switch", on ? "turn_off" : "turn_on", {
        entity_id: entityId,
      });
    }

    _cycleHeroAngle() {
      if (!cycleAngleEnabled(this._config)) return;
      const angles = availableAngles(this._config);
      if (angles.length < 2) return;
      const current = resolveAngle(this._config, this._activeAngle);
      const index = Math.max(0, angles.indexOf(current));
      this._activeAngle = angles[(index + 1) % angles.length];
      this._update();
    }

    _tileMoreInfo(type) {
      if (ACTION_KEYS.includes(type)) {
        this._runAction(type);
        return;
      }
      if (type === "temperature") {
        if (this._entities.climate) this._openPage("climate");
        else this._moreInfo(this._entities.insideTemp);
        return;
      }
      if (type === "charge") {
        this._openPage("charge");
        return;
      }
      if (type === "location") {
        const path =
          (this._config &&
            (this._config.map_path ||
              this._config.location_path ||
              this._config.map_url)) ||
          "";
        if (navigatePath(this, path)) return;
        this._moreInfo(this._entities.location);
        return;
      }
      if (type === "garage") {
        this._moreInfo(resolveGarageEntity(this._config, this._entities));
        return;
      }
      if (type === "schedule") {
        this._toggleChargeSchedule();
      }
    }

    /** Press and hold opens the climate page. */
    _bindHold(el, applies) {
      let timer = null;
      let held = false;
      const stop = () => clearTimeout(timer);
      el.addEventListener("pointerdown", () => {
        held = false;
        stop();
        if (!applies() || !this._entities.climate) return;
        timer = setTimeout(() => {
          held = true;
          this._disarm();
          this._openPage("climate");
        }, HOLD_MS);
      });
      for (const type of ["pointerup", "pointerleave", "pointercancel"]) {
        el.addEventListener(type, stop);
      }
      // The finger lifting after a hold isn't a tap as well.
      el.addEventListener(
        "click",
        (event) => {
          if (!held) return;
          held = false;
          event.stopImmediatePropagation();
        },
        true
      );
      el.addEventListener("contextmenu", (event) => {
        if (applies()) event.preventDefault();
      });
    }

    _bindControlHandlers() {
      if (this._handlersBound) return;
      const {
        hero,
        tile0,
        tile1,
        tile2,
        alertDoor,
        alertWindow,
        alertBoot,
        alertTire,
        alert12v,
        alertWarn,
      } = this._els;

      if (hero) hero.onclick = () => this._cycleHeroAngle();
      for (const key of CONTROL_KEYS) {
        const btn = this._controlButton(key);
        if (btn) btn.onclick = () => this._runAction(key);
      }
      const climateControl = this._controlButton("climate");
      if (climateControl) this._bindHold(climateControl, () => true);

      if (alertDoor) {
        alertDoor.onclick = () => this._moreInfo(this._entities.anyDoor);
      }
      if (alertWindow) {
        alertWindow.onclick = () => this._moreInfo(this._entities.anyWindow);
      }
      if (alertBoot) {
        alertBoot.onclick = () => this._moreInfo(this._entities.bootOpenState);
      }
      if (alertTire) {
        alertTire.onclick = () =>
          this._moreInfo(
            this._entities.tireWarn || this._entities.warnTpms
          );
      }
      if (this._els.alertLow) {
        this._els.alertLow.onclick = () => this._moreInfo(this._entities.soc);
      }
      if (alert12v) {
        alert12v.onclick = () => this._moreInfo(this._entities.warn12v);
      }
      if (alertWarn) {
        alertWarn.onclick = () => {
          const active = this._firstActiveDashWarn();
          if (active) this._moreInfo(active.entityId);
        };
      }

      if (this._els.socMetric) {
        this._els.socMetric.onclick = () => this._moreInfo(this._entities.soc);
      }
      if (this._els.rangeMetric) {
        this._els.rangeMetric.onclick = () =>
          this._moreInfo(this._entities.range);
      }

      const bindTile = (tileEl, index) => {
        if (!tileEl) return;
        const typeNow = () => (this._tileTypes && this._tileTypes[index]) || null;
        tileEl.onclick = (event) => {
          const type = typeNow();
          if (!type) return;
          // The power button starts or stops climate; the rest of the tile opens the list.
          const onPower = event.target.closest && event.target.closest(".power-ring");
          if (type === "temperature" && onPower && this._entities.climate) {
            this._toggleClimate();
            return;
          }
          this._tileMoreInfo(type);
        };
        this._bindHold(tileEl, () => typeNow() === "temperature" || typeNow() === "climate");
      };
      bindTile(tile0, 0);
      bindTile(tile1, 1);
      bindTile(tile2, 2);

      this._handlersBound = true;
    }

    _update() {
      if (!this._config || !this._hass || !this._domReady) return;

      const rangeState = stateObj(this._hass, this._entities.range);
      const socState = stateObj(this._hass, this._entities.soc);
      const chargeStatus = stateObj(this._hass, this._entities.chargeStatus);
      const charging = stateObj(this._hass, this._entities.charging);
      const insideTemp = stateObj(this._hass, this._entities.insideTemp);
      const climate = stateObj(this._hass, this._entities.climate);
      const remain = stateObj(this._hass, this._entities.remainChargeTime);
      const chargePower = stateObj(this._hass, this._entities.chargePower);
      const chargeLimit = stateObj(this._hass, this._entities.chargeLimit);
      const chargeSchedule = stateObj(
        this._hass,
        this._entities.chargeSchedule
      );
      const lock = stateObj(this._hass, this._entities.lock);
      const anyDoor = stateObj(this._hass, this._entities.anyDoor);
      const anyWindow = stateObj(this._hass, this._entities.anyWindow);
      const boot = stateObj(this._hass, this._entities.bootOpenState);
      const hood = stateObj(this._hass, this._entities.hood);
      const pluggedAc = stateObj(this._hass, this._entities.pluggedAc);
      const pluggedDc = stateObj(this._hass, this._entities.pluggedDc);
      const tireWarn = stateObj(this._hass, this._entities.tireWarn);
      const vehicleUse = stateObj(this._hass, this._entities.vehicleStatus);
      const powerStatus = stateObj(this._hass, this._entities.powerStatus);
      const plugged = isOn(pluggedAc) || isOn(pluggedDc);

      const rangeValue =
        rangeState && !isUnavailable(rangeState)
          ? String(Math.round(Number(rangeState.state)) || rangeState.state)
          : "—";
      const rangeUnit =
        (rangeState && rangeState.attributes.unit_of_measurement) || "km";

      const soc = socState && !isUnavailable(socState) ? Number(socState.state) : NaN;

      const climateOn =
        climate &&
        !isUnavailable(climate) &&
        !["off", "unavailable", "unknown"].includes(climate.state);

      const locked = !!(lock && lock.state === "locked");
      const unlocked = !!(lock && lock.state === "unlocked");
      const lockUnknown = isUnavailable(lock);
      const lockOffline = !lock || lock.state === "unavailable";
      const chargingOn = isOn(charging);
      const location = stateObj(this._hass, this._entities.location);
      const garageId = resolveGarageEntity(this._config, this._entities);
      const garageState = stateObj(this._hass, garageId);
      const atHome =
        !!location &&
        !isUnavailable(location) &&
        String(location.state || "").toLowerCase() === "home";
      const garageAvailable = !!(garageId && garageState && !isUnavailable(garageState));
      const tileState = {
        plugged,
        charging: isOn(charging),
        atHome,
        garageAvailable,
      };
      // The Charge tile already says "Plugged in", so the status line needn't.
      const chargeTileShown = resolveActiveTiles(this._config, {
        ...tileState,
        wideLayout: this._wideTileLayout(),
      }).includes("charge");
      const moving = isMoving(this._hass, this._entities, vehicleUse, {
        unlocked,
        plugged,
        charging: chargingOn,
      });
      const vehicleStatus = deriveVehicleStatus({
        moving,
        lock,
        charging,
        plugged: plugged && !chargeTileShown,
        climateOn,
        vehicleStatus: vehicleUse,
        power: chargePower,
        powerStatus,
        chargingType: stateObj(this._hass, this._entities.chargingType),
        awake: stateObj(this._hass, this._entities.awake),
      });
      const openingStatus = deriveOpeningStatus(this._hass, this._entities, {
        locked,
      });
      // The address row is for a parked car: _updateExtras hides it while the card says In use.
      this._inUse = vehicleStatus.kind === "in_use";
      const driving = driveAnimation(this._config) !== "off" && moving;
      // Side-on needs a side picture; without one the car is drawn from above.
      const sideUrl =
        driving && driveAnimation(this._config) === "side"
          ? mergedPaintImages(this._config).side || ""
          : "";
      if (this._els.road) {
        this._els.road.hidden = !driving || !!sideUrl;
        this._els.hero.classList.toggle("driving", driving);
        this._els.road.style.setProperty("--top-body", bodyColor(this._config));
        this._setTopPicture(mergedPaintImages(this._config).top || "");
      }
      this._setSideDrive(sideUrl);

      const finishAt = this._finishText() || null;
      const chargeDone = isChargeDone({
        charging,
        plugged,
        soc,
        limit: chargeLimit,
        chargeStatus,
      });
      const batterySub = deriveChargeTile(
        charging,
        plugged,
        remain,
        chargeStatus,
        chargeSchedule,
        finishAt,
        chargeDone
      );
      const chargeRing = deriveChargeRing({
        charging,
        plugged,
        soc,
        remain,
        power: chargePower,
        limit: chargeLimit,
        finishAt,
      });
      const dashOffset = SOC_CIRCUMFERENCE * (1 - chargeRing.fill / 100);

      const hero = resolveHeroImage(
        this._hass,
        this._config,
        this._entities.image,
        this._activeAngle
      );
      if (hero.angle) this._activeAngle = hero.angle;
      const img = hero.url;
      // "done" has no charge animation: there's nothing left to charge toward.
      const chargeMode = chargingOn
        ? "charging"
        : chargeDone
          ? "done"
          : plugged
            ? "plugged"
            : "idle";
      this.setAttribute("data-charge", chargeMode);
      const towardLimit = chargeProgressTowardLimit(soc, chargeLimit);
      if (chargeMode === "idle" || chargeMode === "done") {
        this.style.removeProperty("--deepal-charge-progress");
        this.style.removeProperty("--deepal-soc");
      } else {
        this.style.setProperty(
          "--deepal-charge-progress",
          towardLimit.toFixed(3)
        );
        const socFrac = Number.isFinite(soc)
          ? Math.max(0, Math.min(1, soc / 100))
          : towardLimit;
        this.style.setProperty("--deepal-soc", socFrac.toFixed(3));
      }

      const title = this._cardTitle();
      if (this._els.cardTitle) {
        if (title) {
          setText(this._els.cardTitle, title);
          this._els.cardTitle.hidden = false;
        } else {
          this._els.cardTitle.hidden = true;
        }
      }

      setText(
        this._els.socHeroValue,
        Number.isFinite(soc) ? String(Math.round(soc)) : "—"
      );
      const limitRaw =
        chargeLimit && !isUnavailable(chargeLimit)
          ? Number(chargeLimit.state)
          : NaN;
      const showTarget =
        (chargingOn || plugged) &&
        Number.isFinite(limitRaw) &&
        limitRaw > 0 &&
        // Nothing left to charge toward once the rounded SOC meets the limit.
        !atChargeLimit(soc, chargeLimit);
      const barShown = this._updateChargeBar({
        plugged: plugged || chargingOn,
        charging: chargingOn,
        done: chargeDone,
        soc,
        limit: limitRaw,
        schedule: chargeSchedule,
      });
      if (this._els.socTarget) {
        // The bar already shows the target.
        if (showTarget && !barShown) {
          setText(this._els.socTargetValue, String(Math.round(limitRaw)));
          this._els.socTarget.hidden = false;
          if (this._els.socMetric) {
            this._els.socMetric.title = "State of charge → charge limit";
          }
        } else {
          this._els.socTarget.hidden = true;
          if (this._els.socMetric) {
            this._els.socMetric.title = "State of charge";
          }
        }
      }
      setText(this._els.rangeValue, rangeValue);
      setText(this._els.rangeUnit, rangeUnit);
      setDisabled(this._els.socMetric, !this._entities.soc);
      setDisabled(this._els.rangeMetric, !this._entities.range);
      if (this._els.rangeMetric) {
        this._els.rangeMetric.hidden = !showRange(this._config);
      }
      const configured =
        !!carAnchor(this._config) ||
        Object.keys(this._config.entities || {}).length > 0;
      setText(
        this._els.vehicleStatus,
        configured ? vehicleStatus.text : "Pick your Deepal in the card editor"
      );
      if (this._els.vehicleStatus) {
        this._els.vehicleStatus.classList.toggle(
          "attention",
          !!vehicleStatus.attention
        );
        this._els.vehicleStatus.classList.toggle(
          "beside-bar",
          barShown && (vehicleStatus.kind === "charging" || vehicleStatus.kind === "plugged")
        );
      }
      // Unlocked / In use / Climate win over plug state in the primary line —
      // keep plug/charge visible underneath so it still "updates".
      if (this._els.chargeHint) {
        const primaryIsCharge =
          vehicleStatus.kind === "charging" ||
          vehicleStatus.kind === "plugged";
        const hint = chargingOn
          ? formatChargingStatus(chargePower, this._st("chargingType"))
          : plugged && !chargeTileShown
            ? "Plugged in"
            : "";
        if (hint && !primaryIsCharge) {
          setText(this._els.chargeHint, hint);
          this._els.chargeHint.hidden = false;
        } else {
          setText(this._els.chargeHint, "");
          this._els.chargeHint.hidden = true;
        }
      }
      const applyOpeningLine = (el, line) => {
        if (!el) return;
        if (line && line.text) {
          setText(el, line.text);
          el.hidden = false;
          el.classList.toggle("attention", !!line.attention);
        } else {
          setText(el, "");
          el.hidden = true;
          el.classList.remove("attention");
        }
      };
      if (showOpeningStatus(this._config)) {
        applyOpeningLine(this._els.doorOpenings, openingStatus.doors);
        applyOpeningLine(this._els.windowOpenings, openingStatus.windows);
      } else {
        applyOpeningLine(this._els.doorOpenings, null);
        applyOpeningLine(this._els.windowOpenings, null);
      }

      // Alert chips only after the opening has been open a while (or door-like
      // on a locked car). The secondary status line shows openings immediately.
      const alertsOn = showAlerts(this._config);
      const showDoor =
        alertsOn && openingWarns(anyDoor, { locked, doorLike: true });
      const showWindow =
        alertsOn && openingWarns(anyWindow, { locked, doorLike: false });
      const showBoot =
        alertsOn && openingWarns(boot, { locked, doorLike: true });
      const warnTpms = stateObj(this._hass, this._entities.warnTpms);
      const warn12v = stateObj(this._hass, this._entities.warn12v);
      const showTire = alertsOn && (isOn(tireWarn) || isOn(warnTpms));
      const show12v = alertsOn && isOn(warn12v);
      const lowAt = Number(this._config.low_battery_warning) || 0;
      const showLow = alertsOn && lowAt > 0 && !plugged && soc <= lowAt;
      if (this._els.alertLow) this._els.alertLow.hidden = !showLow;
      const dashWarn = this._firstActiveDashWarn();
      const showDashWarn = alertsOn && !!dashWarn;
      if (this._els.alertDoor) this._els.alertDoor.hidden = !showDoor;
      if (this._els.alertWindow) this._els.alertWindow.hidden = !showWindow;
      if (this._els.alertBoot) this._els.alertBoot.hidden = !showBoot;
      if (this._els.alertTire) this._els.alertTire.hidden = !showTire;
      if (this._els.alert12v) this._els.alert12v.hidden = !show12v;
      if (this._els.alertWarn) {
        this._els.alertWarn.hidden = !showDashWarn;
        if (showDashWarn && dashWarn) {
          this._els.alertWarn.title = dashWarn.title;
        }
      }
      const alertRow = this._els.root && this._els.root.querySelector(".alert-icons");
      if (alertRow) {
        alertRow.classList.toggle(
          "show",
          showDoor ||
            showWindow ||
            showBoot ||
            showTire ||
            showLow ||
            show12v ||
            showDashWarn
        );
      }

      if (this._els.lastUpdated) {
        if (showLastUpdated(this._config)) {
          const updatedState =
            stateObj(this._hass, this._entities.lastUpdated) ||
            rangeState ||
            socState ||
            lock;
          const asleep = vehicleStatus.kind === "asleep";
          const staleMs = asleep
            ? LAST_UPDATED_ASLEEP_STALE_MS
            : LAST_UPDATED_STALE_MS;
          const offline = offlineSince(this._st("online"), this._st("lastUpdated"));
          const label = offline
            ? `${this._t("Car offline")} · ${this._t("seen")} ${offline}`
            : formatRelativeUpdated(updatedState, { staleMs });
          if (label) {
            setText(this._els.lastUpdated, label);
            this._els.lastUpdated.hidden = false;
          } else {
            setText(this._els.lastUpdated, "");
            this._els.lastUpdated.hidden = true;
          }
          // An overdue finish time moves along with the clock.
          this._scheduleLastUpdatedRefresh(
            updatedState,
            staleMs,
            chargingOn ? 60000 : Infinity
          );
        } else {
          setText(this._els.lastUpdated, "");
          this._els.lastUpdated.hidden = true;
          clearTimeout(this._lastUpdatedTimer);
        }
      }
      this._scheduleAsleepRefresh(powerStatus);
      this._scheduleOpenWarnRefresh([
        anyDoor,
        anyWindow,
        boot,
        hood,
        stateObj(this._hass, this._entities.doorFl),
        stateObj(this._hass, this._entities.doorFr),
        stateObj(this._hass, this._entities.doorRl),
        stateObj(this._hass, this._entities.doorRr),
        stateObj(this._hass, this._entities.winFl),
        stateObj(this._hass, this._entities.winFr),
        stateObj(this._hass, this._entities.winRl),
        stateObj(this._hass, this._entities.winRr),
      ]);

      if (this._els.hero) {
        const canCycle =
          cycleAngleEnabled(this._config) && hero.angles.length > 1;
        this._els.hero.classList.toggle("cycle", canCycle);
        this._els.hero.title = canCycle ? "Tap to change angle" : "";
      }

      this._setHeroImage(img || null);

      const windowsOpen = this._windowsAreOpen();
      const bootOpen = isOn(boot);
      const wheelState = stateObj(this._hass, this._entities.wheelHeat);
      const wheelOn = !!(wheelState && wheelState.state === "on");
      const seatState = stateObj(this._hass, this._entities.seatHeat);
      const seatLevel = seatState && !isUnavailable(seatState)
        ? Number(seatState.state)
        : NaN;
      const seatOn = Number.isFinite(seatLevel) && seatLevel > 0;

      const actionState = {
        lock: {
          disabled: !this._entities.lock || lockOffline,
          busy: this._busy === this._entities.lock,
          on: unlocked,
          attention: unlocked,
          icon: lockUnknown
            ? "mdi:lock-question"
            : unlocked
              ? "mdi:lock-open-variant"
              : "mdi:lock",
          label: lockOffline
            ? "Unavailable"
            : lockUnknown
              ? "Unknown"
              : unlocked
                ? "Unlocked"
                : "Locked",
          action: lockOffline ? "Unavailable" : locked ? "Unlock" : "Lock",
        },
        windows: {
          disabled: !(
            this._entities.windowsLower || this._entities.windowsRaise
          ),
          busy:
            this._busy === this._entities.windowsLower ||
            this._busy === this._entities.windowsRaise,
          on: windowsOpen,
          icon: "mdi:car-door",
          label: windowsOpen ? "Open" : "Closed",
          action: windowsOpen ? "Close" : "Windows",
        },
        boot: {
          disabled: !(this._entities.bootOpen || this._entities.bootClose),
          busy:
            this._busy === this._entities.bootOpen ||
            this._busy === this._entities.bootClose,
          on: bootOpen,
          icon: "mdi:car-back",
          label: bootOpen ? "Open" : "Closed",
          action: bootOpen ? "Close boot" : "Open boot",
        },
        lights: {
          disabled: !this._entities.flashLights,
          busy: this._busy === this._entities.flashLights,
          on: false,
          icon: "mdi:car-parking-lights",
          label: "Flash",
          action: "Flash",
        },
        horn: {
          disabled: !this._entities.honkHorn,
          busy: this._busy === this._entities.honkHorn,
          on: false,
          icon: "mdi:bullhorn",
          label: "Honk",
          action: "Honk",
        },
        climate: {
          disabled: !this._entities.climate,
          busy: this._busy === this._entities.climate,
          on: climateOn,
          icon: "mdi:fan",
          label: (() => {
            const mode = climateOn ? "On" : "Off";
            if (!insideTemp || isUnavailable(insideTemp)) return mode;
            return `${formatTemp(insideTemp)} · ${mode}`;
          })(),
          action: climateOn ? "Stop" : "Start",
        },
        wheel: {
          disabled: !this._entities.wheelHeat,
          busy: this._busy === this._entities.wheelHeat,
          on: wheelOn,
          icon: "mdi:steering",
          label: wheelOn ? "On" : "Off",
          action: wheelOn ? "Heat off" : "Heat on",
        },
        seat: {
          disabled: !this._entities.seatHeat,
          busy: this._busy === this._entities.seatHeat,
          on: seatOn,
          icon: "mdi:car-seat-heater",
          label: seatOn ? `Level ${Math.round(seatLevel)}` : "Off",
          action: seatOn ? "Seat off" : "Seat on",
        },
        status: {
          disabled: false,
          busy: false,
          on: false,
          // The Lock button already says so when the car is just unlocked.
          attention: this._statusSummary().issues.some(
            (issue) => issue !== "Unlocked" || !parseControls(this._config).includes("lock")
          ),
          icon: "mdi:car-info",
          label: "Status",
          action: "Status",
        },
      };
      this._actionState = actionState;

      for (const key of CONTROL_KEYS) {
        const btn = this._controlButton(key);
        const icon = this._controlIcon(key);
        const st = actionState[key];
        if (!btn || !st) continue;
        setDisabled(btn, st.disabled);
        setBusy(btn, st.busy);
        btn.classList.toggle("on", !!st.on);
        btn.classList.toggle("attention", !!st.attention);
        btn.classList.toggle("muted", !!st.muted);
        if (icon && st.icon) setIcon(icon, st.icon);
        const caption = btn.querySelector(".ctrl-label");
        const actionLabel = this._controlCaption(key, st);
        if (caption) setText(caption, actionLabel);
        btn.title = actionLabel;
      }

      this._applyControlVisibility();
      this._renderTileShells(tileState);
      this._updateTiles({
        insideTemp,
        climateOn,
        chargingOn,
        batterySub,
        chargeRing,
        dashOffset,
        location,
        garageId,
        garageState,
        chargeSchedule,
      });
      this._updateExtras();
      this._renderPages();
    }

    _updateTiles({
      insideTemp,
      climateOn,
      chargingOn,
      batterySub,
      chargeRing,
      dashOffset,
      location,
      garageId,
      garageState,
      chargeSchedule,
    }) {
      const slots = [this._els.tile0, this._els.tile1, this._els.tile2];
      this._tileTypes.forEach((type, index) => {
        const tileEl = slots[index];
        if (!tileEl || tileEl.hidden) return;
        const title = tileEl.querySelector(".tile-title");
        const sub = tileEl.querySelector(".tile-sub");
        const bodyEls = this._ensureTileBody(tileEl, type);

        if (type === "temperature") {
          if (title) {
            setText(title, formatTemp(insideTemp));
            title.hidden = false;
          }
          const hot = isHotCabin(insideTemp, climateOn);
          setText(sub, formatClimateTileSub(insideTemp, climateOn));
          tileEl.classList.toggle("tile-hot", hot);
          if (bodyEls && bodyEls.powerRing) {
            bodyEls.powerRing.classList.toggle("on", climateOn);
          }
          return;
        }

        tileEl.classList.remove("tile-hot");

        if (type === "charge") {
          setText(title, chargingOn ? "Charging" : "Charge");
          setText(sub, batterySub);
          if (!bodyEls) return;
          if (bodyEls.socFill) {
            bodyEls.socFill.setAttribute(
              "stroke-dashoffset",
              String(dashOffset)
            );
          }
          if (bodyEls.socBolt) bodyEls.socBolt.hidden = !chargeRing.bolt;
          if (bodyEls.socCenterIcon) {
            if (chargeRing.icon) {
              setIcon(bodyEls.socCenterIcon, chargeRing.icon);
              bodyEls.socCenterIcon.hidden = false;
            } else {
              bodyEls.socCenterIcon.hidden = true;
            }
          }
          if (bodyEls.socPct) {
            const showText = !!chargeRing.text;
            bodyEls.socPct.hidden = !showText;
            if (showText) setText(bodyEls.socPct, chargeRing.text);
            bodyEls.socPct.classList.toggle("compact", !!chargeRing.compact);
          }
          if (bodyEls.socCaption) {
            const showCaption = !!chargeRing.caption;
            bodyEls.socCaption.hidden = !showCaption;
            if (showCaption) setText(bodyEls.socCaption, chargeRing.caption);
          }
          return;
        }

        if (type === "schedule") {
          const scheduleOn = !!(chargeSchedule && chargeSchedule.state === "on");
          const available =
            !!this._entities.chargeSchedule &&
            chargeSchedule &&
            !isUnavailable(chargeSchedule);
          if (title) {
            title.hidden = false;
            setText(title, "Charge timer");
          }
          const times = ["scheduleStart", "scheduleEnd"].map((slot) => {
            const state = this._st(slot);
            return state && /^\d\d:\d\d/.test(state.state) ? state.state.slice(0, 5) : "";
          });
          const between = times.every(Boolean) ? `\n${times.join("–")}` : "";
          setText(
            sub,
            !available ? "Unavailable" : `${this._t(scheduleOn ? "On" : "Off")}${between}`
          );
          if (!bodyEls) return;
          if (bodyEls.icon) setIcon(bodyEls.icon, "mdi:calendar-clock");
          if (bodyEls.glyph) bodyEls.glyph.classList.toggle("on", scheduleOn);
          return;
        }

        if (type === "status") {
          const { issues, pill } = this._statusSummary();
          if (title) {
            title.hidden = false;
            setText(title, "Car status");
          }
          setText(
            sub,
            issues.length > 1 ? `${this._t(issues[0])} + ${issues.length - 1} more` : pill
          );
          if (bodyEls) this._draw(bodyEls.car, this._miniStatusHtml());
          return;
        }

        if (ACTION_KEYS.includes(type)) {
          const meta = ACTION_META[type] || { title: type, icon: "mdi:car" };
          const st = (this._actionState && this._actionState[type]) || {
            label: "—",
            icon: meta.icon,
            on: false,
          };
          // The climate tile reads the same as the temperature tile.
          const cabin = type === "climate";
          if (title) {
            title.hidden = false;
            setText(title, cabin ? formatTemp(insideTemp) : meta.title);
          }
          setText(
            sub,
            cabin ? formatClimateTileSub(insideTemp, climateOn) : st.label || "—"
          );
          if (cabin) tileEl.classList.toggle("tile-hot", isHotCabin(insideTemp, climateOn));
          if (!bodyEls) return;
          if (bodyEls.icon && st.icon) setIcon(bodyEls.icon, st.icon);
          if (bodyEls.glyph) bodyEls.glyph.classList.toggle("on", !!st.on);
          return;
        }

        if (type === "garage") {
          const name = garageFriendlyName(this._hass, garageId);
          if (title) {
            title.hidden = false;
            setText(title, name);
          }
          if (sub) {
            sub.hidden = false;
            setText(sub, formatGarageStatus(garageState));
          }
          if (!bodyEls) return;
          const raw = garageState ? String(garageState.state || "").toLowerCase() : "";
          const busy = this._busy === garageId;
          const unavailable = !garageState || isUnavailable(garageState);
          if (bodyEls.openBtn) {
            setDisabled(
              bodyEls.openBtn,
              unavailable || busy || raw === "open" || raw === "opening"
            );
            bodyEls.openBtn.classList.toggle("busy", busy && raw !== "closing");
            bodyEls.openBtn.classList.toggle("on", raw === "open" || raw === "opening");
          }
          if (bodyEls.closeBtn) {
            setDisabled(
              bodyEls.closeBtn,
              unavailable || busy || raw === "closed" || raw === "closing"
            );
            bodyEls.closeBtn.classList.toggle("busy", busy && raw === "closing");
            bodyEls.closeBtn.classList.toggle(
              "on",
              raw === "closed" || raw === "closing"
            );
          }
          this._scheduleGarageAgeRefresh(garageState);
          return;
        }

        if (type === "location") {
          const label = formatLocationLabel(location);
          const path =
            (this._config &&
              (this._config.map_path ||
                this._config.location_path ||
                this._config.map_url)) ||
            "";
          if (title) {
            setText(title, "");
            title.hidden = true;
          }
          if (sub) {
            setText(sub, "");
            sub.hidden = true;
          }
          if (!bodyEls) return;
          const parked = this._parked();
          // Zones only: away from every zone, neither the map nor the street shows.
          const hidden =
            configFlag(this._config, "location_zones_only", false) &&
            !!location &&
            String(location.state) === "not_home";
          const street =
            parked && !parked.zone && parked.place !== label && !this._addressInfo()
              ? String(parked.place).split(",")[0]
              : "";
          if (bodyEls.mapBadge) {
            setText(bodyEls.mapBadge, street ? `${label} · ${street}` : label);
          }
          const useHaMap = String(this._config.map_style || "").toLowerCase() === "ha";
          const coords = hidden || layoutMode(this._config) ? null : locationCoords(location);
          if (bodyEls.mapCredit) bodyEls.mapCredit.hidden = !coords || useHaMap;
          this._updateHaMap(bodyEls, useHaMap && coords ? this._entities.location : "");
          const grid = useHaMap && coords && bodyEls.haMap ? null : osmTileGrid(coords);
          const showUnavailable = (state) => {
            const sharingOff = locationSharingOff(state);
            const hint = locationUnavailableHint(state);
            if (bodyEls.mapFallbackIcon) {
              setIcon(
                bodyEls.mapFallbackIcon,
                sharingOff ? "mdi:map-marker-off" : "mdi:map-marker-question"
              );
            }
            if (bodyEls.mapFallbackHint) {
              setText(bodyEls.mapFallbackHint, hint);
              bodyEls.mapFallbackHint.hidden = !hint;
            }
            if (bodyEls.mapFallback) bodyEls.mapFallback.hidden = false;
            if (bodyEls.mapPin) bodyEls.mapPin.hidden = true;
          };
          if (grid && bodyEls.mapImgs && bodyEls.mapImgs.length) {
            if (bodyEls.mapFallbackIcon) {
              setIcon(bodyEls.mapFallbackIcon, "mdi:map-marker");
            }
            if (bodyEls.mapFallbackHint) {
              setText(bodyEls.mapFallbackHint, "");
              bodyEls.mapFallbackHint.hidden = true;
            }
            if (bodyEls.mapStage) {
              bodyEls.mapStage.style.left = grid.left;
              bodyEls.mapStage.style.top = grid.top;
              bodyEls.mapStage.style.transform = "";
            }
            if (bodyEls.mapStage?.dataset.sig !== grid.signature) {
              if (bodyEls.mapStage) bodyEls.mapStage.dataset.sig = grid.signature;
              if (typeof bodyEls._resetLoaded === "function") {
                bodyEls._resetLoaded();
              }
              if (bodyEls.mapFallback) bodyEls.mapFallback.hidden = false;
              if (bodyEls.mapPin) bodyEls.mapPin.hidden = true;
              bodyEls.mapImgs.forEach((img, index) => {
                const url = grid.urls[index] || "";
                if (!url) {
                  img.hidden = true;
                  img.removeAttribute("src");
                  delete img.dataset.src;
                  return;
                }
                if (img.dataset.src === url) {
                  if (!img.hidden) {
                    if (bodyEls.mapFallback) bodyEls.mapFallback.hidden = true;
                    if (bodyEls.mapPin) bodyEls.mapPin.hidden = false;
                  }
                  return;
                }
                img.hidden = true;
                img.dataset.src = url;
                img.src = url;
              });
            }
          } else {
            if (bodyEls.mapStage) {
              delete bodyEls.mapStage.dataset.sig;
              bodyEls.mapStage.style.left = "0";
              bodyEls.mapStage.style.top = "0";
              bodyEls.mapStage.style.transform = "";
            }
            if (bodyEls.mapImgs) {
              bodyEls.mapImgs.forEach((img) => {
                img.hidden = true;
                img.removeAttribute("src");
                delete img.dataset.src;
              });
            }
            showUnavailable(location);
            if (useHaMap && coords && bodyEls.haMap) bodyEls.mapFallback.hidden = true;
            if (hidden && bodyEls.mapFallbackHint) {
              setText(bodyEls.mapFallbackHint, "Hidden away from known places");
              bodyEls.mapFallbackHint.hidden = false;
              setIcon(bodyEls.mapFallbackIcon, "mdi:map-marker-off");
            }
          }
        }
      });
    }
  }

  /**
   * The pages: car status, charging and climate, and the status and compact layouts.
   * Each is drawn as HTML from the current states, and only redrawn when it changes.
   */
  const PHOTO_CAR = {
    tyres: [[98, 56], [248, 56], [98, 294], [248, 294]],
    windows: ["M119 144V216", "M241 144V216", "M119 228V278", "M241 228V278"],
    doors: [[104, 134, -1], [256, 134, 1], [104, 214, -1], [256, 214, 1]],
    boot: "M134 378Q180 394 226 378",
    bonnet: "M134 24Q180 6 226 24",
  };
  const DRAWN_CAR = {
    tyres: [[100, 80], [246, 80], [100, 292], [246, 292]],
    windows: ["M121 130V232", "M239 130V232", "M121 244V316", "M239 244V316"],
    doors: [[114, 134, -1], [246, 134, 1], [114, 236, -1], [246, 236, 1]],
    boot: "M134 392Q180 402 226 392",
    bonnet: "M134 22Q180 8 226 22",
  };
  const TYRES = [
    { p: "tyreFl", w: "tyreWarnFl", door: "doorFl", win: "winFl", name: "Front left", x: 8, y: 84, anchor: "start" },
    { p: "tyreFr", w: "tyreWarnFr", door: "doorFr", win: "winFr", name: "Front right", x: 352, y: 84, anchor: "end" },
    { p: "tyreRl", w: "tyreWarnRl", door: "doorRl", win: "winRl", name: "Rear left", x: 8, y: 312, anchor: "start" },
    { p: "tyreRr", w: "tyreWarnRr", door: "doorRr", win: "winRr", name: "Rear right", x: 352, y: 312, anchor: "end" },
  ];
  const SEATS = [
    { slot: "seatHeat", name: "Driver seat heating", icon: "mdi:car-seat-heater" },
    { slot: "passHeat", name: "Passenger seat heating", icon: "mdi:car-seat-heater" },
    { slot: "seatVent", name: "Driver seat ventilation", icon: "mdi:car-seat-cooler" },
    { slot: "passVent", name: "Passenger seat ventilation", icon: "mdi:car-seat-cooler" },
  ];
  /** Wait for the taps to stop before a − / + value goes to the car. */
  const STEP_SEND_MS = 900;
  const HOLD_MS = 500;

  Object.assign(DeepalVehicleCard.prototype, {
    _st(slot) {
      const state = stateObj(this._hass, this._entities[slot]);
      return state && !isUnavailable(state) ? state : null;
    },

    _t(text) {
      return translate(this._config && this._config.labels, text);
    },

    _value(slot, digits) {
      const state = this._st(slot);
      if (!state || state.state === "unknown") return "";
      const number = Number(state.state);
      const unit = state.attributes.unit_of_measurement || "";
      const value = Number.isFinite(number)
        ? number.toLocaleString(hassLanguage(this._hass), {
            maximumFractionDigits: digits == null ? (unit === "bar" ? 1 : 0) : digits,
          })
        : state.state;
      return unit ? `${value}${unit === "%" || unit === "°C" ? "" : " "}${unit}` : value;
    },

    _chargeLine() {
      const plugged = isOn(this._st("pluggedAc")) || isOn(this._st("pluggedDc"));
      if (isOn(this._st("charging"))) {
        return formatChargingStatus(this._st("chargePower"), this._st("chargingType"));
      }
      return plugged ? "Plugged in" : "Unplugged";
    },

    _finishText() {
      if (!isOn(this._st("charging"))) return "";
      const sensor = this._st("finishTime");
      return (
        (sensor && formatWhen(sensor.state, this._hass)) ||
        formatFinishAt(this._st("remainChargeTime"), this._hass) ||
        ""
      );
    },

    _parked() {
      return parkedInfo({
        tracker: stateObj(this._hass, this._entities.location),
        address: stateObj(this._hass, this._entities.parkedAddress),
        zonesOnly: configFlag(this._config, "location_zones_only", false),
        inUse: isInUse(this._st("vehicleStatus")),
        hass: this._hass,
      });
    },

    _openLocation() {
      const path = this._config.map_path || this._config.location_path || this._config.map_url || "";
      if (!navigatePath(this, path)) {
        this._moreInfo(this._entities.location || this._entities.parkedAddress);
      }
    },

    /** What the address row shows, or null while it's hidden. */
    _addressInfo() {
      if (!configFlag(this._config, "show_address", true) || this._inUse) return null;
      if (!this._entities.location && !this._entities.parkedAddress) return null;
      const old = isOldAddress(
        stateObj(this._hass, this._entities.parkedAddress),
        stateObj(this._hass, this._entities.powerStatus)
      );
      return old ? null : this._parked();
    },

    /** The address row, fuel line, your own buttons and readings, and the status button. */
    _updateExtras() {
      const { addressRow, extras, statusButton, fuelLine } = this._els;
      // Wording that's fixed in the markup; setText applies your labels.
      for (const el of this.shadowRoot.querySelectorAll(".controls-title, .hero-placeholder")) {
        if (el.dataset.text == null) el.dataset.text = el.textContent.trim();
        setText(el, el.dataset.text);
      }
      const info = this._addressInfo();
      addressRow.hidden = !info;
      if (info) {
        setText(addressRow.querySelector(".place"), info.place);
        setText(addressRow.querySelector(".since"), info.since);
      }
      const fuel = [this._value("fuelRange"), this._value("fuelLevel")].filter(Boolean).join(" · ");
      fuelLine.hidden = !fuel || !showRange(this._config);
      setText(fuelLine, fuel ? `⛽ ${fuel}` : "");
      statusButton.hidden = !statusButtonShown(this._config, this._tileTypes);
      this._draw(extras, this._customHtml());
      extras.hidden = !extras.childElementCount;
    },

    /** Now, where it's heading and when. Only the part still to charge moves. */
    _updateChargeBar({ plugged, charging, done, soc, limit, schedule }) {
      const bar = this._els.chargeBar;
      const shown = plugged && chargeBarShown(this._config) && Number.isFinite(soc);
      bar.hidden = !shown;
      if (!shown) return false;
      const now = Math.max(0, Math.min(100, soc));
      const target = Number.isFinite(limit) && limit > 0 ? Math.min(100, limit) : null;
      const range = this._st("range");
      const km = range ? Number(range.state) : NaN;
      const unit = (range && range.attributes.unit_of_measurement) || "km";
      // The range is already at the top of the card.
      const left = `${Math.round(now)}%`;
      const goal = target == null ? "" : `${Math.round(target)}%`;
      const about =
        target != null && now > 0 && Number.isFinite(km) && showRange(this._config)
          ? `${this._t("about")} ${Math.round((km / now) * target)} ${unit}`
          : "";
      let right;
      if (done) {
        right = this._t("Ready to unplug");
      } else if (charging) {
        const finish = this._finishText();
        right = [finish ? `${goal} ${this._t("at")} ${finish}`.trim() : goal && `${this._t("Target")} ${goal}`, about];
        right = right.filter(Boolean).join(" · ");
      } else {
        const start = this._st("scheduleStart");
        const starts =
          schedule && schedule.state === "on" && start && /^\d\d:\d\d/.test(start.state)
            ? `${this._t("Timer starts")} ${start.state.slice(0, 5)}`
            : "";
        right = [starts, goal && `${this._t("Target")} ${goal}`].filter(Boolean).join(" · ");
      }
      const ahead = !done && target != null ? Math.max(0, target - now) : 0;
      this._draw(
        bar,
        `<span class="track"><span class="fill" style="width:${now}%"></span>
          ${ahead ? `<span class="ahead${charging ? " moving" : ""}" style="left:${now}%;width:${ahead}%"></span>` : ""}
          ${target != null ? `<span class="mark" style="left:${target}%"></span>` : ""}</span>
          <span class="ends"><span>${esc(left)}</span><span>${esc(right)}</span></span>`
      );
      return true;
    },

    _withoutCarName(text) {
      const id = anchorDeviceId(this._hass, this._config.device || this._config.entity);
      const device = (this._hass.devices || {})[id] || {};
      for (const name of [device.name_by_user, device.name, this._config.name]) {
        if (name && text.toLowerCase().startsWith(`${name.toLowerCase()} `)) {
          const rest = text.slice(name.length + 1);
          return rest.charAt(0).toUpperCase() + rest.slice(1);
        }
      }
      return text;
    },

    _customHtml() {
      const nameOf = (item, state) =>
        item.name || (state && state.attributes.friendly_name) || item.entity;
      const buttons = customItems(this._config.custom_buttons).map((item) => {
        const state = stateObj(this._hass, item.entity);
        const icon = item.icon || (state && state.attributes.icon) || "mdi:gesture-tap-button";
        const on = state && state.state === "on" ? " on" : "";
        const armed = this._armed === `own:${item.entity}` ? " armed" : "";
        return `<button type="button" class="chip${on}${armed}" data-act="own" data-id="${esc(item.entity)}"
          data-confirm="own:${esc(item.entity)}" ${!state || state.state === "unavailable" ? "disabled" : ""}>
          <ha-icon icon="${esc(icon)}"></ha-icon>${esc(nameOf(item, state))}</button>`;
      });
      const readings = customItems(this._config.custom_readings).map((item) => {
        const state = stateObj(this._hass, item.entity);
        const unit = (state && state.attributes.unit_of_measurement) || "";
        const value = state && !isUnavailable(state) ? `${state.state}${unit ? ` ${unit}` : ""}` : "—";
        const label = item.name || this._withoutCarName(nameOf(item, state));
        return `<button type="button" class="chip stat" data-act="info" data-id="${esc(item.entity)}">
          ${item.icon ? `<ha-icon icon="${esc(item.icon)}"></ha-icon>` : ""}<span>${esc(label)}</span><b>${esc(value)}</b></button>`;
      });
      return [...buttons, ...readings].join("");
    },

    _draw(el, html) {
      if (!el || el._html === html) return;
      // Don't rebuild under someone typing a time.
      const focused = this.shadowRoot.activeElement;
      if (focused && focused.tagName === "INPUT" && el.contains(focused)) return;
      el._html = html;
      el.innerHTML = html;
    },

    _openPage(page) {
      this._page = page;
      const dialog = this._els.dialog;
      this._renderPages();
      if (!dialog.open) {
        if (dialog.showModal) dialog.showModal();
        else dialog.setAttribute("open", "");
      }
    },

    _closePage() {
      this._page = "";
      const dialog = this._els.dialog;
      if (dialog && dialog.open) dialog.close();
    },

    _renderPages() {
      const layout = layoutMode(this._config);
      if (layout) {
        const body =
          layout === "compact"
            ? this._compactHtml()
            : this._statusHtml(configFlag(this._config, "status_details", true));
        this._draw(this._els.pageHost, `<ha-card>${body}</ha-card>`);
      } else {
        this._draw(this._els.pageHost, "");
      }
      if (!this._page) return;
      const html =
        this._page === "charge"
          ? this._chargeHtml()
          : this._page === "climate"
            ? this._climateHtml()
            : this._statusHtml();
      const close = `<div class="closer"><button type="button" class="round" data-act="close" aria-label="${esc(this._t("Close"))}">×</button></div>`;
      this._draw(this._els.sheet, close + html);
    },

    _headHtml(pill, kind) {
      const title = this._cardTitle();
      return `<div class="head"><div class="title">${esc(title)}</div>${
        pill ? `<div class="pill ${kind || "none"}">${esc(pill)}</div>` : ""
      }</div>`;
    },

    /** What needs attention, for the status view, tile and button. */
    _statusSummary() {
      const lock = this._st("lock");
      const known = !!lock && (lock.state === "locked" || lock.state === "unlocked");
      const open = (slot) => isOn(this._st(slot));
      const issues = [];
      if (lock && lock.state === "unlocked") issues.push("Unlocked");
      if (open("anyDoor") || TYRES.some((t) => open(t.door))) issues.push("Door open");
      if (open("anyWindow") || TYRES.some((t) => open(t.win))) issues.push("Window open");
      if (open("bootOpenState")) issues.push("Boot open");
      if (open("hood")) issues.push("Bonnet open");
      const wheelWarn = TYRES.some((t) => open(t.w));
      if (wheelWarn || open("tireWarn") || open("warnTpms")) issues.push("Low tyre");
      const pill = !known && !issues.length ? "No data" : issues.length ? issues.map((i) => this._t(i)).join(" · ") : "All secure";
      const kind = !known && !issues.length ? "none" : issues.length ? "warn" : "ok";
      return { lock, known, issues, pill, kind };
    },

    /** The car from above with its marks; the small one has no figures or buttons. */
    _carDrawing(small) {
      const { lock, known } = this._statusSummary();
      const open = (slot) => isOn(this._st(slot));
      const wheelWarn = TYRES.some((t) => open(t.w));
      const photo = normalizeMediaUrl(mergedPaintImages(this._config).top || "");
      const geo = photo ? PHOTO_CAR : DRAWN_CAR;
      // Without per-wheel warnings, the lowest wheel is the one the car means.
      const pressures = TYRES.map((t) => Number((this._st(t.p) || {}).state));
      const lowest = Math.min(...pressures.filter(Number.isFinite));
      const isLow = (i) =>
        open(TYRES[i].w) || (!wheelWarn && open("tireWarn") && pressures[i] === lowest);
      const mark = (d, width) =>
        `<path d="${d}" stroke="#ffa726" stroke-width="${width}" stroke-linecap="round" fill="none"/>`;
      const car = photo
        ? `<image href="${esc(photo)}" x="80" y="10" width="200" height="380"/>`
        : TOP_CAR_SVG.replace("<svg ", '<svg x="90" y="11" width="180" height="378" ').replace(
            /class="top-body"/g,
            `fill="${esc(bodyColor(this._config))}"`
          );
      let drawing = car;
      TYRES.forEach((tyre, i) => {
        const [tx, ty] = geo.tyres[i];
        const [dx, dy, dir] = geo.doors[i];
        if (isLow(i)) drawing += `<rect x="${tx}" y="${ty}" width="14" height="46" rx="6" fill="#ef5350"/>`;
        if (open(tyre.win)) drawing += mark(geo.windows[i], 7);
        if (open(tyre.door)) drawing += mark(`M${dx} ${dy}l${dir * 34} 26`, 7);
        const value = small ? "" : this._value(tyre.p);
        if (value) {
          const [number, ...unit] = value.split(" ");
          const low = isLow(i) ? ' style="fill:#ef5350"' : "";
          drawing += `<g class="tap" data-act="info" data-id="${esc(this._entities[tyre.p])}">
            <text x="${tyre.x}" y="${tyre.y}" text-anchor="${tyre.anchor}" font-size="26" font-weight="500"${low}>${esc(number)}<tspan font-size="15" opacity=".7"> ${esc(unit.join(" "))}</tspan></text>
            <text x="${tyre.x}" y="${tyre.y + 20}" text-anchor="${tyre.anchor}" font-size="14" opacity=".55">${esc(this._t(tyre.name))}</text></g>`;
        }
      });
      if (open("bootOpenState")) drawing += mark(geo.boot, 8);
      if (open("hood")) drawing += mark(geo.bonnet, 8);
      if (known) {
        const colour = lock.state === "unlocked" ? "#ffa726" : "#8bb82d";
        const shackle = lock.state === "unlocked"
          ? '<path d="M-8 -2v-8a8 8 0 0 1 16 0" transform="translate(14 0)"/>'
          : '<path d="M-8 -2v-8a8 8 0 0 1 16 0v8"/>';
        // The small car lies on its side, so its padlock is turned back upright.
        const place = small
          ? 'transform="translate(180 196) rotate(90) scale(1.4)"'
          : 'class="tap" data-act="lock" data-confirm="page_lock" transform="translate(180 196)" role="button" tabindex="0"';
        drawing += `<g ${place}>
          <title>${esc(this._t(lock.state === "locked" ? "Unlock" : "Lock"))}</title>
          <circle cy="4" r="30" fill="#111" opacity=".65"/>
          <g fill="none" stroke="${colour}" stroke-width="4" stroke-linecap="round"><rect x="-14" y="-2" width="28" height="22" rx="4"/>${shackle}</g></g>`;
      }
      return drawing;
    },

    _miniStatusHtml() {
      return `<svg viewBox="0 70 405 220" aria-hidden="true"><g transform="translate(0 360) rotate(-90)">${this._carDrawing(true)}</g></svg>`;
    },

    /** Without details: only the car, with the odometer under it. The pop-up page always has them. */
    _statusHtml(details = true) {
      const { pill, kind } = this._statusSummary();
      if (!details) {
        const odometer = this._value("odometer");
        return `${this._headHtml(this._t(pill), kind)}<svg class="status" viewBox="0 0 360 405">${this._carDrawing(false)}</svg>${
          odometer
            ? `<div class="odometer" data-act="info" data-id="${esc(this._entities.odometer)}">${esc(odometer)}</div>`
            : ""
        }`;
      }
      const open = (slot) => isOn(this._st(slot));
      const links = [];
      const soc = this._value("soc");
      const limitState = this._st("chargeLimit");
      const limit = limitState ? `${Math.round(Number(limitState.state))}%` : "";
      const plugged = open("pluggedAc") || open("pluggedDc");
      if (plugged || this._entities.chargeLimit || this._entities.chargeSchedule) {
        const detail = [this._t(this._chargeLine()), soc, limit ? `${this._t("limit")} ${limit}` : ""];
        links.push(this._linkHtml("mdi:ev-station", "Charging settings", detail.filter(Boolean).join(" · "), "charge"));
      }
      const climate = this._st("climate");
      if (this._entities.climate) {
        const cabin = climate && climate.attributes.current_temperature;
        const running = climate && climate.state !== "off" && climate.state !== "unknown";
        const detail = [
          climate ? this._t(running ? "Climate on" : "Climate off") : this._t("Unavailable"),
          cabin == null ? "" : `${this._t("Cabin")} ${cabin}°C`,
        ];
        links.push(this._linkHtml("mdi:fan", "Climate and seats", detail.filter(Boolean).join(" · "), "climate"));
      }

      const facts = [];
      const fact = (icon, label, value, slot) => {
        if (value) facts.push(this._factHtml(icon, label, value, slot));
      };
      fact("mdi:counter", "Odometer", this._value("odometer"), "odometer");
      fact("mdi:water-percent", "Cabin humidity", this._value("humidity"), "humidity");
      fact("mdi:thermometer", "Outside", this._value("outsideTemp"), "outsideTemp");
      const firmware = this._st("firmware");
      if (firmware && firmware.attributes.installed_version) {
        const update = firmware.state === "on" ? ` · ${this._t("Update available")}` : "";
        fact("mdi:chip", "Firmware", `${firmware.attributes.installed_version}${update}`, "firmware");
      }
      const asleep = awakeSaysAsleep(this._st("awake"));
      if (asleep != null) fact(asleep ? "mdi:sleep" : "mdi:car-connected", "Car is", this._t(asleep ? "Asleep" : "Awake"), "awake");
      const offline = offlineSince(this._st("online"), this._st("lastUpdated"));
      if (offline) fact("mdi:cloud-off-outline", "Car offline", `${this._t("seen")} ${offline}`, "online");

      const refresh = this._entities.refresh
        ? `<button type="button" class="chip wide${this._armed === "refresh" ? " armed" : ""}" data-act="refresh" data-confirm="refresh"><ha-icon icon="mdi:refresh"></ha-icon>${esc(this._t("Get new data from the car"))}</button>`
        : "";
      const readings = facts.length
        ? `<div class="section">${esc(this._t("Tap a reading for its history"))}</div><div class="facts">${facts.join("")}</div>`
        : "";
      return `${this._headHtml(this._t(pill), kind)}<svg class="status" viewBox="0 0 360 405">${this._carDrawing(false)}</svg>
        ${links.join("")}${readings}${refresh}`;
    },

    /** Opens another page: the arrow says so. */
    _linkHtml(icon, title, detail, page) {
      return `<button type="button" class="nav" data-act="page" data-id="${page}">
        <ha-icon icon="${icon}"></ha-icon>
        <span class="grow"><b>${esc(this._t(title))}</b><span class="sub">${esc(detail)}</span></span>
        <ha-icon class="arrow" icon="mdi:chevron-right"></ha-icon></button>`;
    },

    /** A reading: opens its history. */
    _factHtml(icon, label, value, slot) {
      return `<button type="button" class="fact" data-act="info" data-id="${esc(this._entities[slot])}">
        <ha-icon icon="${icon}"></ha-icon>
        <span class="grow"><span class="sub">${esc(this._t(label))}</span><b>${esc(value)}</b></span>
        <ha-icon class="arrow" icon="mdi:chart-line"></ha-icon></button>`;
    },

    _stepperHtml(slot, text) {
      return `<span class="stepper">
        <button type="button" class="round" data-act="step" data-slot="${slot}" data-dir="-1" aria-label="${esc(this._t("Less"))}">−</button>
        <b>${esc(text)}</b>
        <button type="button" class="round" data-act="step" data-slot="${slot}" data-dir="1" aria-label="${esc(this._t("More"))}">+</button></span>`;
    },

    _rowHtml(icon, name, control, note) {
      return `<div class="row"><ha-icon icon="${icon}"></ha-icon>
        <span class="grow">${esc(this._t(name))}${note ? `<span class="sub">${esc(this._t(note))}</span>` : ""}</span>${control}</div>`;
    },

    /** An on / off switch. With confirm, the first tap only arms it. */
    _switchHtml(act, name, on, confirm) {
      const armed = confirm && this._armed === confirm ? " armed" : "";
      return `<span class="switch-wrap"><span class="sub">${esc(this._t(on ? "On" : "Off"))}</span>
        <button type="button" role="switch" class="switch${armed}" aria-checked="${on}" aria-label="${esc(this._t(name))}"
          data-act="${act}" ${confirm ? `data-confirm="${confirm}"` : ""}><i></i></button></span>`;
    },

    /** Every level the car offers, side by side. */
    _levelsHtml(slot, state) {
      const level = Math.round(Number(state.state)) || 0;
      const max = Number(state.attributes.max) || 3;
      const buttons = [];
      for (let value = 0; value <= max; value += 1) {
        const picked = value === level;
        const armed = this._armed === `${slot}:${value}` ? "armed" : "";
        buttons.push(`<button type="button" class="${armed}" data-act="level" data-slot="${slot}" data-value="${value}" data-confirm="${slot}:${value}" aria-pressed="${picked}">${value || esc(this._t("Off"))}</button>`);
      }
      return `<span class="levels">${buttons.join("")}</span>`;
    },

    _bigHtml(value, label, slot) {
      return `<button type="button" class="link reading" data-act="info" data-id="${esc(this._entities[slot])}">
        <span class="big">${esc(value)}</span>
        <span class="sub">${esc(label)} <ha-icon icon="mdi:chart-line"></ha-icon></span></button>`;
    },

    _chargeHtml() {
      const rows = [];
      const finish = this._finishText();
      if (finish) rows.push(this._rowHtml("mdi:clock-check-outline", "Finish at", `<b>${esc(finish)}</b>`));
      const limit = this._st("chargeLimit");
      if (limit) {
        const value = this._pending && this._pending.chargeLimit != null ? this._pending.chargeLimit : Math.round(Number(limit.state));
        rows.push(this._rowHtml("mdi:battery-charging-high", "Charge limit", this._stepperHtml("chargeLimit", `${value}%`), "Charging stops here"));
      }
      const schedule = this._st("chargeSchedule");
      if (schedule) rows.push(this._rowHtml("mdi:calendar-clock", "Charging schedule", this._switchHtml("schedule", "Charging schedule", schedule.state === "on", "schedule"), "Only charge between these times"));
      for (const [slot, name, icon] of [["scheduleStart", "Start", "mdi:clock-start"], ["scheduleEnd", "End", "mdi:clock-end"]]) {
        const state = this._st(slot);
        if (!state) continue;
        const value = /^\d\d:\d\d/.test(state.state) ? state.state.slice(0, 5) : "";
        rows.push(this._rowHtml(icon, name, `<input type="time" data-slot="${slot}" value="${value}" aria-label="${esc(this._t(name))}">`));
      }
      const soc = this._value("soc") || "—";
      const range = this._value("range");
      return `${this._headHtml(this._t(this._chargeLine()))}
        ${this._bigHtml(soc, range ? `${this._t("Battery")} · ${range}` : this._t("Battery"), "soc")}${rows.join("")}`;
    },

    _climateHtml() {
      const climate = this._st("climate");
      if (!climate) return `${this._headHtml(this._t("Unavailable"))}`;
      const on = climate.state !== "off" && climate.state !== "unknown";
      const armed = this._armed === "climate" ? " armed" : "";
      const power = `<button type="button" class="chip${on ? " on" : ""}${armed}" data-act="climate" data-confirm="climate">
        <ha-icon icon="mdi:power"></ha-icon>${esc(this._t(on ? "Stop" : "Start"))}</button>`;
      const rows = [this._rowHtml("mdi:fan", on ? "Climate is on" : "Climate is off", power)];
      const attrs = climate.attributes;
      if (attrs.temperature != null) {
        const value = this._pending && this._pending.climate != null ? this._pending.climate : attrs.temperature;
        rows.push(this._rowHtml("mdi:thermostat", "Set temperature", this._stepperHtml("climate", `${value}°C`), on ? "Changes the running climate" : "Used when you start it"));
      }
      for (const seat of SEATS) {
        const state = this._st(seat.slot);
        if (state) rows.push(this._rowHtml(seat.icon, seat.name, this._levelsHtml(seat.slot, state)));
      }
      const wheel = this._st("wheelHeat");
      if (wheel) rows.push(this._rowHtml("mdi:steering", "Steering wheel heating", this._switchHtml("wheel", "Steering wheel heating", wheel.state === "on", "wheel")));
      const cabin = attrs.current_temperature;
      return `${this._headHtml(this._t(on ? "Climate on" : "Climate off"))}
        ${this._bigHtml(`${cabin == null ? "—" : cabin}°C`, this._t("Cabin now"), "insideTemp")}${rows.join("")}`;
    },

    _compactHtml() {
      const soc = Number((this._st("soc") || {}).state);
      const plugged = isOn(this._st("pluggedAc")) || isOn(this._st("pluggedDc"));
      const limit = Number((this._st("chargeLimit") || {}).state);
      const low = Number(this._config.low_battery_warning) || 20;
      const image = resolveHeroImage(this._hass, this._config, this._entities.image, plugged ? "sideback" : "side");
      const moving = isMoving(this._hass, this._entities, this._st("vehicleStatus"), {
        unlocked: (this._st("lock") || {}).state === "unlocked",
        plugged,
        charging: isOn(this._st("charging")),
      });
      const status = deriveVehicleStatus({
        moving,
        lock: stateObj(this._hass, this._entities.lock),
        charging: this._st("charging"),
        plugged,
        climateOn: (this._st("climate") || { state: "off" }).state !== "off",
        vehicleStatus: this._st("vehicleStatus"),
        power: this._st("chargePower"),
        powerStatus: stateObj(this._hass, this._entities.powerStatus),
        chargingType: this._st("chargingType"),
        awake: this._st("awake"),
      });
      const openings = deriveOpeningStatus(this._hass, this._entities, {
        locked: (this._st("lock") || {}).state === "locked",
      });
      const parked = this._parked();
      const offline = offlineSince(this._st("online"), this._st("lastUpdated"));
      const open = summariseOpenings(
        [...openings.doors.labels, ...openings.windows.labels],
        (text) => this._t(text)
      );
      const place =
        !open && (!status.text || status.kind === "locked" || status.kind === "asleep") ? parked && parked.place : "";
      const line = [
        offline ? `${this._t("Car offline")} · ${this._t("seen")} ${offline}` : "",
        [this._t(status.text), open].filter(Boolean).join(", "),
        place,
      ].filter(Boolean).join(" · ");
      const figures = [`${Number.isFinite(soc) ? Math.round(soc) : "—"}%`, this._value("range")].filter(Boolean).join(" · ");
      return `<div class="compact" data-act="tap" role="button" tabindex="0">
        <div class="top"><div class="title">${esc(this._cardTitle())}</div><div class="figures">${esc(figures)}</div></div>
        ${image.url ? `<img src="${esc(image.url)}" alt="">` : ""}
        <div class="bar">${Number.isFinite(soc) ? `<div class="fill${!plugged && soc <= low ? " low" : ""}" style="width:${Math.max(0, Math.min(100, soc))}%"></div>` : ""}
          ${plugged && limit > 0 ? `<div class="mark" style="left:${Math.min(100, limit)}%"></div>` : ""}</div>
        <div class="line">${esc(line)}</div></div>`;
    },

    _tapAction() {
      const tap = this._config.tap_action || { action: "more-info" };
      if (tap.action === "none") return;
      if (tap.action === "navigate") navigatePath(this, tap.navigation_path);
      else if (tap.action === "url" && tap.url_path) window.open(tap.url_path, "_blank", "noopener");
      else this._moreInfo(tap.entity || this._entities.soc);
    },

    _step(slot, direction) {
      const state = this._st(slot);
      if (!state) return;
      const climate = slot === "climate";
      const attrs = state.attributes;
      this._pending = this._pending || {};
      const current = this._pending[slot] ?? (climate ? attrs.temperature : Number(state.state));
      const next = climate
        ? stepNumber(state, direction, { value: current, step: attrs.target_temp_step, min: attrs.min_temp, max: attrs.max_temp })
        : stepNumber(state, direction, { value: current });
      if (next == null) return;
      this._pending[slot] = next;
      this._stepTimers = this._stepTimers || {};
      clearTimeout(this._stepTimers[slot]);
      this._stepTimers[slot] = setTimeout(() => this._sendStep(slot), STEP_SEND_MS);
      this._renderPages();
    },

    async _sendStep(slot) {
      // Another command is on its way: try again rather than drop this one.
      if (this._busy) {
        this._stepTimers[slot] = setTimeout(() => this._sendStep(slot), STEP_SEND_MS);
        return;
      }
      const value = this._pending[slot];
      const entity_id = this._entities[slot];
      if (slot === "climate") {
        await this._send(`Temperature ${value}°C`, "climate", "set_temperature", { entity_id, temperature: value });
      } else {
        await this._send(`Charge limit ${value}%`, "number", "set_value", { entity_id, value });
      }
      if (this._pending[slot] === value) delete this._pending[slot];
      this._update();
    },

    async _act(el) {
      const { act, id, slot, dir } = el.dataset;
      if (act === "close") return this._closePage();
      if (act === "info") {
        if (!id) return undefined;
        this._closePage();
        return this._moreInfo(id);
      }
      if (act === "page") return this._openPage(id === this._entities.climate || id === "climate" ? "climate" : "charge");
      if (act === "tap") return this._tapAction();
      if (act === "climate") return this._toggleClimate();
      if (act === "wheel") return this._toggleWheel();
      if (act === "schedule") return this._toggleChargeSchedule();
      if (act === "refresh") return this._pressButton(this._entities.refresh, "Get new data from the car", "refresh");
      if (act === "step") return this._step(slot, Number(dir));
      if (act === "level") {
        const state = this._st(slot);
        if (!state) return undefined;
        const value = Number(el.dataset.value);
        if (value === (Math.round(Number(state.state)) || 0)) return undefined;
        const label = `${SEATS.find((seat) => seat.slot === slot).name} ${value || "off"}`;
        if (!this._confirm(`${slot}:${value}`, label)) return undefined;
        return this._send(label, "number", "set_value", {
          entity_id: this._entities[slot],
          value,
        });
      }
      if (act === "lock") {
        const lock = this._st("lock");
        if (!lock) return undefined;
        const locked = lock.state === "locked";
        const label = locked ? "Unlock" : "Lock";
        if (!this._confirm("page_lock", label)) return undefined;
        return this._send(label, "lock", locked ? "unlock" : "lock", { entity_id: this._entities.lock });
      }
      if (act === "own") {
        const service = customService(id);
        if (!service) return this._moreInfo(id);
        const state = stateObj(this._hass, id);
        const name = (state && state.attributes.friendly_name) || id;
        if (!this._confirm(`own:${id}`, name)) return undefined;
        return this._send(name, service[0], service[1], { entity_id: id });
      }
      return undefined;
    },

    _bindPageHandlers() {
      const click = (event) => {
        const el = event.target.closest && event.target.closest("[data-act]");
        if (!el || el.disabled) return;
        event.stopPropagation();
        this._act(el);
      };
      const key = (event) => {
        if ((event.key === "Enter" || event.key === " ") && event.target.matches('[role="button"][data-act]')) {
          event.preventDefault();
          click(event);
        }
      };
      const change = (event) => {
        const { slot } = event.target.dataset;
        if (!slot || !event.target.value) return;
        event.target.blur();
        this._send(`${slot === "scheduleStart" ? "Start" : "End"} ${event.target.value}`, "time", "set_value", {
          entity_id: this._entities[slot],
          time: `${event.target.value}:00`,
        });
      };
      for (const el of [this._els.pageHost, this._els.dialog, this._els.extras]) {
        el.addEventListener("click", click);
        el.addEventListener("keydown", key);
        el.addEventListener("change", change);
      }
      const dialog = this._els.dialog;
      dialog.addEventListener("close", () => {
        this._page = "";
      });
      // A tap on the backdrop closes.
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) this._closePage();
      });
      this._els.addressRow.onclick = () => this._openLocation();
      this._els.chargeBar.onclick = () => this._openPage("charge");
      this._els.statusButton.onclick = (event) => {
        event.stopPropagation();
        this._openPage("status");
      };
    },
  });
  class DeepalVehicleCardEditor extends HTMLElement {
    constructor() {
      super();
      this._config = {};
      this._hass = null;
    }

    setConfig(config) {
      this._config = {
        name: "",
        layout: "wide",
        density: "compact",
        font: "dashboard",
        controls: [...DEFAULT_CONTROLS],
        tiles: [...DEFAULT_TILES],
        theme: "auto",
        background: "auto",
        paint: "",
        angle: "sidefront",
        cycle_angle: true,
        image: "",
        ...config,
      };
      this._render();
    }

    set hass(hass) {
      this._hass = hass;
      // The form's fields come from the config alone, so only setConfig rebuilds them.
      if (this._form) this._form.hass = hass;
      else this._render();
    }

    _render() {
      if (!this._hass) return;
      // Home Assistant loads its form lazily; draw once it's there.
      if (!customElements.get("ha-form")) {
        customElements.whenDefined("ha-form").then(() => this._render());
        return;
      }
      if (!this._form) {
        this.innerHTML = "";
        this._form = document.createElement("ha-form");
        this._form.addEventListener("value-changed", (ev) => {
          ev.stopPropagation();
          const value = { ...ev.detail.value };
          const nextControls = slotsToControls([
            value.control_1,
            value.control_2,
            value.control_3,
            value.control_4,
          ]);
          const nextTiles = [value.tile_left, value.tile_right, value.tile_extra].filter(Boolean);
          delete value.control_1;
          delete value.control_2;
          delete value.control_3;
          delete value.control_4;
          delete value.tile_left;
          delete value.tile_right;
          delete value.tile_extra;
          delete value.show_lock;
          delete value.show_windows;
          delete value.show_boot;
          delete value.show_find;
          delete value.section_layout;
          delete value.section_tiles;
          delete value.section_controls;
          delete value.section_appearance;
          delete value.tiles_grid;
          delete value.controls_grid;
          delete value.section_location;
          delete value.section_extras;
          for (const key of Object.keys(value)) {
            if (key.startsWith("section_button_")) delete value[key];
          }
          // A picked device takes over from entity:, but only once it's a different car.
          if (value.device) {
            if (value.device === anchorDeviceId(this._hass, this._config.entity)) delete value.device;
            else delete this._config.entity;
          }
          // Left alone, this follows whether status is already a control or tile.
          if (this._config.show_status_button == null && value.show_status_button === this._shown.show_status_button) {
            delete value.show_status_button;
          }
          // Likewise the animation, whose default depends on the charge bar.
          if (this._config.charge_animation == null && value.charge_animation === this._shown.charge_animation) {
            delete value.charge_animation;
          }
          // Don't fill the YAML with options left at their defaults.
          for (const [key, fallback] of Object.entries(EDITOR_DEFAULTS)) {
            const now = value[key];
            const empty = now == null || now === "" || (Array.isArray(now) && !now.length);
            if (empty || JSON.stringify(now) === JSON.stringify(fallback)) {
              delete value[key];
              delete this._config[key];
            }
          }
          if ("top_image" in this._shown) {
            const top = (value.top_image || "").trim();
            delete value.top_image;
            if (top !== this._shown.top_image) {
              const images = { ...this._config.images };
              if (top) images.top = top;
              else delete images.top;
              if (Object.keys(images).length) value.images = images;
              else delete this._config.images;
            }
          }
          // Names and icons typed for your own buttons.
          const edits = {};
          for (const key of Object.keys(this._shown)) {
            const match = /^button_(name|icon)\|(.+)$/.exec(key);
            if (!match) continue;
            const [, field, id] = match;
            (edits[id] = edits[id] || {})[field] = value[key] || "";
            delete value[key];
          }
          for (const key of ["custom_buttons", "custom_readings"]) {
            if (!value[key]) continue;
            const before = customItems(this._config[key]);
            value[key] = value[key].map((id) => {
              const item = before.find((entry) => entry.entity === id);
              const next = { ...item, entity: id, ...(key === "custom_buttons" ? edits[id] : null) };
              if (!next.name) delete next.name;
              if (!next.icon) delete next.icon;
              return next.name || next.icon ? next : id;
            });
          }
          this._config = withFullGridOptions({
            ...this._config,
            ...value,
            controls: nextControls,
            tiles: nextTiles,
          });
          fireEvent(this, "config-changed", { config: this._config });
          // Each layout has its own fields.
          if (value.layout !== this._shown.layout) this._render();
        });
        this._form.computeLabel = editorLabel;
        this._form.computeHelper = editorHelper;
        this.append(this._form);
      }
      this._form.hass = this._hass;
      this._form.computeLabel = editorLabel;
      this._form.computeHelper = editorHelper;
      const tiles = parseTiles(this._config);
      const slots = controlsToSlots(parseControls(this._config));
      const configuredTiles = Array.isArray(this._config.tiles)
        ? this._config.tiles
        : null;
      // Kept apart from the form's data, which the form changes before it reports a change.
      this._shown = {
        device: this._config.device
          ? anchorDeviceId(this._hass, this._config.device)
          : anchorDeviceId(this._hass, this._config.entity),
        show_title: showTitle(this._config),
        name: this._config.name || "",
        layout:
          layoutMode(this._config) ||
          (this._config.layout === "wide" || this._config.wide ? "wide" : "standard"),
        density: densityMode(this._config),
        font: this._config.font || "dashboard",
        tile_left:
          configuredTiles && configuredTiles.length === 0
            ? ""
            : tiles[0] || "",
        tile_right: tiles[1] || "",
        tile_extra: tiles[2] || "",
        control_1: slots[0] || "",
        control_2: slots[1] || "",
        control_3: slots[2] || "",
        control_4: slots[3] || "",
        show_controls_title: showControlsTitle(this._config),
        show_control_labels: showControlLabels(this._config),
        confirm_actions: confirmActions(this._config),
        show_range: showRange(this._config),
        show_opening_status: showOpeningStatus(this._config),
        show_alerts: showAlerts(this._config),
        show_last_updated: showLastUpdated(this._config),
        theme: this._config.theme || "auto",
        paint: this._config.paint || "",
        angle: this._config.angle || "sidefront",
        cycle_angle: cycleAngleEnabled(this._config),
        background: this._config.background || "auto",
        charge_animation: chargeAnimation(this._config),
        drive_animation: driveAnimation(this._config),
        image: this._config.image || "",
        top_image: (this._config.images && this._config.images.top) || "",
        ...Object.fromEntries(
          customItems(this._config.custom_buttons).flatMap((item) => [
            [`button_name|${item.entity}`, item.name || ""],
            [`button_icon|${item.entity}`, item.icon || ""],
          ])
        ),
        map_path:
          this._config.map_path ||
          this._config.location_path ||
          this._config.map_url ||
          "",
        garage_entity:
          this._config.garage_entity ||
          (this._config.entities && this._config.entities.garage) ||
          "",
        ...Object.fromEntries(
          Object.entries(EDITOR_DEFAULTS).map(([key, fallback]) => [key, this._config[key] ?? fallback])
        ),
        show_status_button: statusButtonShown(this._config),
        custom_buttons: customItems(this._config.custom_buttons).map((item) => item.entity),
        custom_readings: customItems(this._config.custom_readings).map((item) => item.entity),
      };
      // Settings that can't do anything with this setup stay out of the way.
      const hasMap = !layoutMode(this._config) && tiles.includes("location");
      const hidden = new Set();
      if (!hasMap) ["keep_map", "map_style"].forEach((name) => hidden.add(name));
      // The address row also follows the tap path; compact and status have neither.
      if (layoutMode(this._config) || (!hasMap && !configFlag(this._config, "show_address", true))) hidden.add("map_path");
      if (chargeBarShown(this._config) && chargeAnimation(this._config) === "off") hidden.add("charge_animation");
      const visible = (fields) =>
        fields
          .filter((field) => !hidden.has(field.name))
          .map((field) => (field.schema ? { ...field, schema: visible(field.schema) } : field));
      this._form.data = this._shown;
      this._form.schema = editorSchema(visible([
        {
          name: "device",
          required: true,
          selector: { device: { integration: "deepal" } },
        },
        {
          type: "expandable",
          name: "section_appearance",
          flatten: true,
          title: "Appearance",
          icon: "mdi:palette-outline",
          expanded: true,
          schema: [
            {
              name: "show_title",
              selector: { boolean: {} },
            },
            {
              name: "name",
              selector: { text: {} },
            },
            {
              name: "theme",
              selector: {
                select: {
                  options: [
                    { value: "auto", label: "Auto (match Home Assistant)" },
                    { value: "light", label: "Light" },
                    { value: "dark", label: "Dark" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            {
              name: "font",
              selector: {
                select: {
                  options: [
                    { value: "dashboard", label: "Match dashboard" },
                    { value: "system", label: "System" },
                    { value: "modern", label: "Modern" },
                    { value: "rounded", label: "Rounded" },
                    { value: "condensed", label: "Condensed" },
                    { value: "changan", label: "Changan Uni (your own files)" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            {
              name: "paint",
              selector: {
                select: {
                  options: [
                    { value: "", label: "None (use entity / custom image)" },
                    { value: "cosmic", label: "Cosmic Yellow" },
                    { value: "sunset", label: "Sunset Orange" },
                    { value: "lunar", label: "Lunar Grey" },
                    { value: "eclipse", label: "Eclipse Black" },
                    { value: "comet", label: "Comet White" },
                    { value: "celestial", label: "Celestial Blue" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            {
              name: "angle",
              selector: {
                select: {
                  options: [
                    { value: "sidefront", label: "Side front" },
                    { value: "side", label: "Side" },
                    { value: "sideback", label: "Side back" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            {
              name: "cycle_angle",
              selector: { boolean: {} },
            },
            {
              name: "background",
              selector: {
                select: {
                  options: [
                    {
                      value: "auto",
                      label: "Auto (follow paint wash)",
                    },
                    {
                      value: "plain",
                      label: "Plain (match other cards)",
                    },
                    {
                      value: "soft",
                      label: "Soft gradient (app-like)",
                    },
                    { value: "flat", label: "Flat" },
                    { value: "garage", label: "Garage / Nebula Green" },
                    { value: "nebula", label: "Nebula Green" },
                    { value: "celestial", label: "Celestial Blue" },
                    { value: "eclipse", label: "Eclipse Black" },
                    { value: "lunar", label: "Lunar Grey" },
                    { value: "sunset", label: "Sunset Orange" },
                    { value: "cosmic", label: "Cosmic Yellow" },
                    { value: "comet", label: "Comet White" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            { name: "show_charge_bar", selector: { boolean: {} } },
            {
              name: "charge_animation",
              selector: {
                select: {
                  options: [
                    { value: "sweep", label: "Sweep (left to right)" },
                    { value: "pulse", label: "Pulse (soft glow)" },
                    { value: "off", label: "Off" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            {
              name: "drive_animation",
              selector: {
                select: {
                  options: [
                    { value: "side", label: "Side-on" },
                    { value: "top", label: "From above" },
                    { value: "off", label: "Off" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            {
              name: "image",
              selector: { text: {} },
            },
            { name: "top_image", selector: { text: {} } },
          ],
        },
        {
          type: "expandable",
          name: "section_layout",
          flatten: true,
          title: "Layout",
          icon: "mdi:view-dashboard-outline",
          expanded: true,
          schema: [
            {
              name: "layout",
              selector: {
                select: {
                  options: [
                    {
                      value: "standard",
                      label: "Standard (full column, stacked)",
                    },
                    {
                      value: "wide",
                      label: "Wide (beside on desktop; stacks on phone)",
                    },
                    { value: "compact", label: "Compact (one short card)" },
                    { value: "status", label: "Car status (from above)" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            {
              name: "density",
              selector: {
                select: {
                  options: [
                    { value: "comfortable", label: "Comfortable" },
                    { value: "compact", label: "Compact" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            {
              name: "show_range",
              selector: { boolean: {} },
            },
            {
              name: "show_opening_status",
              selector: { boolean: {} },
            },
            {
              name: "show_alerts",
              selector: { boolean: {} },
            },
            {
              name: "show_last_updated",
              selector: { boolean: {} },
            },
          ],
        },
        {
          type: "expandable",
          name: "section_controls",
          flatten: true,
          title: "Vehicle controls",
          icon: "mdi:car-key",
          expanded: true,
          schema: [
            {
              name: "show_controls_title",
              selector: { boolean: {} },
            },
            {
              name: "show_control_labels",
              selector: { boolean: {} },
            },
            {
              name: "confirm_actions",
              selector: { boolean: {} },
            },
            {
              type: "grid",
              name: "controls_grid",
              flatten: true,
              schema: [
                {
                  name: "control_1",
                  selector: {
                    select: { options: CONTROL_OPTIONS, mode: "dropdown" },
                  },
                },
                {
                  name: "control_2",
                  selector: {
                    select: { options: CONTROL_OPTIONS, mode: "dropdown" },
                  },
                },
                {
                  name: "control_3",
                  selector: {
                    select: { options: CONTROL_OPTIONS, mode: "dropdown" },
                  },
                },
                {
                  name: "control_4",
                  selector: {
                    select: { options: CONTROL_OPTIONS, mode: "dropdown" },
                  },
                },
              ],
            },
          ],
        },
        {
          type: "expandable",
          name: "section_tiles",
          flatten: true,
          title: "Bottom tiles",
          icon: "mdi:view-grid-outline",
          expanded: true,
          schema: [
            {
              type: "grid",
              name: "tiles_grid",
              flatten: true,
              schema: [
                {
                  name: "tile_left",
                  selector: {
                    select: {
                      options: TILE_OPTIONS,
                      mode: "dropdown",
                    },
                  },
                },
                {
                  name: "tile_right",
                  selector: {
                    select: {
                      options: TILE_OPTIONS,
                      mode: "dropdown",
                    },
                  },
                },
                {
                  name: "tile_extra",
                  selector: {
                    select: {
                      options: TILE_OPTIONS,
                      mode: "dropdown",
                    },
                  },
                },
              ],
            },
            {
              name: "garage_entity",
              selector: {
                entity: {
                  domain: "cover",
                },
              },
            },
          ],
        },
        {
          type: "expandable",
          name: "section_location",
          flatten: true,
          title: "Parked location",
          icon: "mdi:map-marker",
          schema: [
            { name: "keep_map", selector: { boolean: {} } },
            { name: "show_address", selector: { boolean: {} } },
            { name: "location_zones_only", selector: { boolean: {} } },
            {
              name: "map_style",
              selector: {
                select: {
                  options: [
                    { value: "osm", label: "OpenStreetMap picture" },
                    { value: "ha", label: "Home Assistant map" },
                  ],
                  mode: "dropdown",
                },
              },
            },
            { name: "map_path", selector: { text: {} } },
          ],
        },
        {
          type: "expandable",
          name: "section_extras",
          flatten: true,
          title: "Extras",
          icon: "mdi:puzzle-outline",
          schema: [
            { name: "status_details", selector: { boolean: {} } },
            { name: "show_status_button", selector: { boolean: {} } },
            {
              name: "low_battery_warning",
              selector: { number: { min: 0, max: 50, unit_of_measurement: "%", mode: "box" } },
            },
            // YAML items with their own name or icon would be lost by picking here.
            { name: "custom_buttons", selector: { entity: { multiple: true } } },
            ...customItems(this._config.custom_buttons).map((item, index) => {
              const state = this._hass.states[item.entity];
              return {
                type: "expandable",
                name: `section_button_${index}`,
                flatten: true,
                title: `Button: ${(state && state.attributes.friendly_name) || item.entity}`,
                schema: [
                  { name: `button_name|${item.entity}`, selector: { text: {} } },
                  { name: `button_icon|${item.entity}`, selector: { icon: {} } },
                ],
              };
            }),
            { name: "custom_readings", selector: { entity: { multiple: true } } },
            { name: "accent_color", selector: { text: {} } },
            { name: "background_color", selector: { text: {} } },
            { name: "tap_action", selector: { ui_action: {} } },
          ],
        },
      ]), this._shown.layout);
    }
  }

  if (!customElements.get(CARD_TYPE)) {
    customElements.define(CARD_TYPE, DeepalVehicleCard);
  }
  if (!customElements.get("deepal-vehicle-card-editor")) {
    customElements.define("deepal-vehicle-card-editor", DeepalVehicleCardEditor);
  }

  window.customCards = window.customCards || [];
  if (!window.customCards.some((card) => card.type === CARD_TYPE)) {
    window.customCards.push({
      type: CARD_TYPE,
      name: "Deepal Vehicle Card",
      description:
        "Deepal app-style home card: range, vehicle image, controls, temperature and battery.",
      preview: true,
      documentationURL: "https://github.com/BeauGiles/ha-deepal-card",
    });
  }

  // eslint-disable-next-line no-console
  console.info(
    `%c DEEPAL-VEHICLE-CARD %c ${CARD_VERSION} `,
    "background:#111;color:#4ed9c2;font-weight:700;padding:2px 4px;",
    "background:#4ed9c2;color:#111;font-weight:700;padding:2px 4px;"
  );
})();
