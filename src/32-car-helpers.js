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
