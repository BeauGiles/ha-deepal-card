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
  const CARD_VERSION = "1.26.1";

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
      return "Shows the next action under each button (e.g. Unlock, ⬇️ Windows).";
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

