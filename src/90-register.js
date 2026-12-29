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
