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

