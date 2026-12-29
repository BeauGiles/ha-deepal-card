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
