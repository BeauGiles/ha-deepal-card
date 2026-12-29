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

