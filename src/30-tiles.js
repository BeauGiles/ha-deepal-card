    if (limitPct != null) {
      return {
        fill,
        text: `${limitPct}%`,
        caption: "limit",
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

