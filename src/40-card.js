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

