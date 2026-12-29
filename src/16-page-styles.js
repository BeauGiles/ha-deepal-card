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
      font-size: 16px; color: var(--deepal-subtext); }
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
