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
      icon: "mdi:window-closed-variant",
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

