  const STYLE = `
    :host {
      display: block;
      width: 100%;
      position: relative;
      --deepal-bg: #f0f2f5;
      --deepal-bg-top: #eef5fb;
      --deepal-bg-mid: #f5f7fa;
      --deepal-bg-bottom: #e6ebf1;
      --deepal-card: #ffffff;
      --deepal-text: #111111;
      --deepal-subtext: #5a5a5c;
      --deepal-muted: #999999;
      --deepal-accent: #3c44ed;
      --deepal-battery: #4ed9c2;
      --deepal-border: #e5e7eb;
      --deepal-btn-bg: #ffffff;
      --deepal-btn-hover: #cfd4dc;
      --deepal-btn-active: #f8fafc;
      --deepal-ring-track: #e8ecef;
      --deepal-power-ring: #eceff3;
      --deepal-power-outer: #f1f3f6;
      --deepal-hero-placeholder: rgba(255, 255, 255, 0.55);
      --deepal-toast-bg: rgba(17, 17, 17, 0.88);
      --deepal-radius: 22px;
      --deepal-shadow: 0 2px 12px rgba(15, 23, 42, 0.06);
      --deepal-hero-shadow: drop-shadow(0 10px 18px rgba(15, 23, 42, 0.12));
      --deepal-hero-stage: transparent;
      --deepal-wrap-bg: linear-gradient(
        165deg,
        var(--deepal-bg-top) 0%,
        var(--deepal-bg-mid) 42%,
        var(--deepal-bg-bottom) 100%
      );
      --deepal-font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      --deepal-font-metrics: var(--deepal-font);
      font-family: var(--deepal-font);
      color: var(--deepal-text);
    }

    /* Buttons don't take the card's font unless told to. */
    button {
      font-family: inherit;
    }

    :host([data-theme="dark"]) {
      --deepal-bg: #14171c;
      --deepal-bg-top: #1c2330;
      --deepal-bg-mid: #151a22;
      --deepal-bg-bottom: #0b0d11;
      --deepal-card: #22262e;
      --deepal-text: #f2f4f7;
      --deepal-subtext: #9aa3ad;
      --deepal-muted: #7a8490;
      --deepal-accent: #6b8cff;
      --deepal-battery: #4ed9c2;
      --deepal-border: #343b46;
      --deepal-btn-bg: #2a303a;
      --deepal-btn-hover: #3a4250;
      --deepal-btn-active: #1c2027;
      --deepal-ring-track: #343b46;
      --deepal-power-ring: #343b46;
      --deepal-power-outer: #2a303a;
      --deepal-hero-placeholder: rgba(34, 38, 46, 0.85);
      --deepal-toast-bg: rgba(0, 0, 0, 0.82);
      --deepal-shadow: 0 2px 14px rgba(0, 0, 0, 0.35);
      --deepal-hero-shadow: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.45));
      --deepal-wrap-bg: linear-gradient(
        165deg,
        var(--deepal-bg-top) 0%,
        var(--deepal-bg-mid) 48%,
        var(--deepal-bg-bottom) 100%
      );
    }

    /* Soft = cool Deepal-app chrome (always distinct from paint studio washes). */
    :host([data-background="soft"]) {
      --deepal-wrap-bg:
        radial-gradient(
          95% 60% at 50% 12%,
          rgba(255, 255, 255, 0.72) 0%,
          rgba(255, 255, 255, 0) 62%
        ),
        linear-gradient(180deg, #e7eef6 0%, #f2f4f7 42%, #dbe3ec 100%);
    }

    :host([data-theme="dark"][data-background="soft"]) {
      --deepal-card: #22262e;
      --deepal-text: #f2f4f7;
      --deepal-subtext: #9aa3ad;
      --deepal-muted: #7a8490;
      --deepal-border: #343b46;
      --deepal-btn-bg: #2a303a;
      --deepal-btn-hover: #3a4250;
      --deepal-btn-active: #1c2027;
      --deepal-ring-track: #343b46;
      --deepal-power-ring: #343b46;
      --deepal-power-outer: #2a303a;
      --deepal-hero-placeholder: rgba(34, 38, 46, 0.85);
      --deepal-shadow: 0 2px 14px rgba(0, 0, 0, 0.35);
      --deepal-hero-shadow: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.45));
      --deepal-wrap-bg:
        radial-gradient(
          90% 55% at 50% 16%,
          rgba(110, 150, 190, 0.22) 0%,
          rgba(110, 150, 190, 0) 68%
        ),
        linear-gradient(180deg, #1a232e 0%, #12171f 48%, #0a0d12 100%);
    }

    /* Flat solid fill instead of gradient */
    :host([data-background="flat"]) {
      --deepal-wrap-bg: var(--deepal-bg);
    }

    :host([data-theme="dark"][data-background="flat"]) {
      --deepal-wrap-bg: var(--deepal-bg);
    }

    /* Plain = the theme's own card background, like the cards around it. */
    :host([data-background="plain"]) {
      --deepal-wrap-bg: var(
        --ha-card-background,
        var(--card-background-color, #ffffff)
      );
      --deepal-card: rgba(15, 23, 42, 0.045);
      --deepal-hero-placeholder: rgba(15, 23, 42, 0.045);
      --deepal-shadow: none;
    }

    :host([data-theme="dark"][data-background="plain"]) {
      --deepal-wrap-bg: var(
        --ha-card-background,
        var(--card-background-color, #1c1c1c)
      );
      --deepal-card: rgba(255, 255, 255, 0.05);
      --deepal-hero-placeholder: rgba(255, 255, 255, 0.05);
      --deepal-btn-bg: rgba(255, 255, 255, 0.07);
      --deepal-border: rgba(255, 255, 255, 0.1);
      --deepal-shadow: none;
    }

    /* Dark theme + paint wash: full dark-studio chrome (app / showroom). */
    :host([data-theme="dark"][data-background="garage"]),
    :host([data-theme="dark"][data-background="nebula"]),
    :host([data-theme="dark"][data-background="celestial"]),
    :host([data-theme="dark"][data-background="eclipse"]),
    :host([data-theme="dark"][data-background="lunar"]),
    :host([data-theme="dark"][data-background="sunset"]),
    :host([data-theme="dark"][data-background="cosmic"]),
    :host([data-theme="dark"][data-background="comet"]) {
      --deepal-card: rgba(18, 22, 20, 0.72);
      --deepal-text: #f4f6f4;
      --deepal-subtext: #b7c0b8;
      --deepal-muted: #8d978e;
      --deepal-border: rgba(255, 255, 255, 0.12);
      --deepal-btn-bg: rgba(255, 255, 255, 0.08);
      --deepal-btn-hover: rgba(255, 255, 255, 0.16);
      --deepal-btn-active: rgba(0, 0, 0, 0.2);
      --deepal-ring-track: rgba(255, 255, 255, 0.14);
      --deepal-power-ring: rgba(255, 255, 255, 0.16);
      --deepal-power-outer: rgba(255, 255, 255, 0.08);
      --deepal-hero-placeholder: rgba(255, 255, 255, 0.08);
      --deepal-toast-bg: rgba(0, 0, 0, 0.78);
      --deepal-shadow: 0 2px 16px rgba(0, 0, 0, 0.35);
      --deepal-hero-shadow: drop-shadow(0 12px 22px rgba(0, 0, 0, 0.4));
      --deepal-hero-stage: transparent;
    }

    /* Dark theme only — full studio washes (never apply these on a light shell). */
    :host([data-theme="dark"][data-background="garage"]),
    :host([data-theme="dark"][data-background="nebula"]) {
      --deepal-bg: #2f3a32;
      --deepal-accent: #9dce6a;
      --deepal-battery: #b6e05a;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 28%,
          #4a5a4c 0%,
          #323e34 42%,
          #1e2720 78%,
          #141a16 100%
        ),
        linear-gradient(180deg, #3a483c 0%, #243028 100%);
    }

    :host([data-theme="dark"][data-background="celestial"]) {
      --deepal-bg: #1a2740;
      --deepal-accent: #6ea8ff;
      --deepal-battery: #4ed9c2;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 26%,
          #3a5f9a 0%,
          #243a66 40%,
          #152238 76%,
          #0c1422 100%
        ),
        linear-gradient(180deg, #2a4570 0%, #121c30 100%);
    }

    :host([data-theme="dark"][data-background="eclipse"]) {
      --deepal-bg: #121214;
      --deepal-accent: #c8cdd6;
      --deepal-battery: #4ed9c2;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 24%,
          #3a3c42 0%,
          #1e2026 45%,
          #101114 78%,
          #070809 100%
        ),
        linear-gradient(180deg, #25272d 0%, #0c0d10 100%);
    }

    :host([data-theme="dark"][data-background="lunar"]) {
      --deepal-bg: #2a2e34;
      --deepal-accent: #aeb6c2;
      --deepal-battery: #4ed9c2;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 26%,
          #6a717c 0%,
          #3e444e 42%,
          #232830 76%,
          #14171c 100%
        ),
        linear-gradient(180deg, #4a505a 0%, #1a1e24 100%);
    }

    :host([data-theme="dark"][data-background="sunset"]) {
      --deepal-bg: #2c1c16;
      --deepal-accent: #ff8a4c;
      --deepal-battery: #ffb454;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 28%,
          #8a4a2e 0%,
          #4a281c 44%,
          #241510 76%,
          #120c09 100%
        ),
        linear-gradient(180deg, #5a3020 0%, #1a100c 100%);
    }

    :host([data-theme="dark"][data-background="cosmic"]) {
      --deepal-bg: #22260f;
      --deepal-accent: #bccb72;
      --deepal-battery: #b2cc78;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 28%,
          #6a7028 0%,
          #3a4018 44%,
          #1e2210 76%,
          #101208 100%
        ),
        linear-gradient(180deg, #4a5020 0%, #16180c 100%);
    }

    :host([data-theme="dark"][data-background="comet"]) {
      --deepal-bg: #2a3038;
      --deepal-accent: #e8ecf2;
      --deepal-battery: #4ed9c2;
      --deepal-wrap-bg: radial-gradient(
          120% 80% at 50% 26%,
          #8a929c 0%,
          #4a5460 42%,
          #2a323c 76%,
          #161a20 100%
        ),
        linear-gradient(180deg, #5a646e 0%, #1c2228 100%);
    }

    /*
     * Light theme + paint wash: HA-card-like shell (Sigenergy villa style) with
     * a soft centre tint. Chrome stays light; hero stage is subtle.
     */
    :host([data-theme="light"][data-background="garage"]),
    :host([data-theme="light"][data-background="nebula"]),
    :host([data-theme="light"][data-background="celestial"]),
    :host([data-theme="light"][data-background="eclipse"]),
    :host([data-theme="light"][data-background="lunar"]),
    :host([data-theme="light"][data-background="sunset"]),
    :host([data-theme="light"][data-background="cosmic"]),
    :host([data-theme="light"][data-background="comet"]) {
      --deepal-card: #ffffff;
      --deepal-text: #111111;
      --deepal-subtext: #5a5a5c;
      --deepal-muted: #8a8f96;
      --deepal-border: #e5e7eb;
      --deepal-btn-bg: #ffffff;
      --deepal-btn-hover: #cfd4dc;
      --deepal-btn-active: #f8fafc;
      --deepal-ring-track: #e8ecef;
      --deepal-power-ring: #eceff3;
      --deepal-power-outer: #f1f3f6;
      --deepal-hero-placeholder: rgba(15, 23, 42, 0.06);
      --deepal-toast-bg: rgba(17, 17, 17, 0.88);
      --deepal-shadow: 0 1px 2px rgba(15, 23, 42, 0.04),
        0 8px 28px rgba(15, 23, 42, 0.06);
      --deepal-hero-shadow: drop-shadow(0 12px 20px rgba(15, 23, 42, 0.18));
    }

    :host([data-theme="light"][data-background="garage"]),
    :host([data-theme="light"][data-background="nebula"]) {
      --deepal-bg: #f3f5f3;
      --deepal-accent: #5f8f3a;
      --deepal-battery: #6fad3f;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(120, 150, 110, 0.16) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f6f7f6 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(60, 78, 58, 0.22) 0%,
        rgba(60, 78, 58, 0.08) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="celestial"]) {
      --deepal-bg: #f2f5f9;
      --deepal-accent: #3c6fd0;
      --deepal-battery: #2eb8a4;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(90, 140, 200, 0.16) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f4f7fb 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(40, 70, 120, 0.2) 0%,
        rgba(40, 70, 120, 0.07) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="eclipse"]) {
      --deepal-bg: #f3f4f6;
      --deepal-accent: #5a616c;
      --deepal-battery: #2eb8a4;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(90, 95, 105, 0.12) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f5f6f7 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(40, 44, 50, 0.2) 0%,
        rgba(40, 44, 50, 0.07) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="lunar"]) {
      --deepal-bg: #f3f5f7;
      --deepal-accent: #6a7380;
      --deepal-battery: #2eb8a4;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(120, 130, 145, 0.14) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f5f6f8 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(55, 65, 75, 0.18) 0%,
        rgba(55, 65, 75, 0.06) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="sunset"]) {
      --deepal-bg: #f7f3f0;
      --deepal-accent: #d4652a;
      --deepal-battery: #e08a30;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(210, 130, 90, 0.16) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f8f5f2 0%, #f4f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(120, 60, 40, 0.18) 0%,
        rgba(120, 60, 40, 0.06) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="cosmic"]) {
      --deepal-bg: #f5f6f2;
      --deepal-accent: #8a9428;
      --deepal-battery: #7aad36;
      --deepal-wrap-bg:
        radial-gradient(
          52% 40% at 50% 40%,
          rgba(200, 210, 90, 0.18) 0%,
          transparent 68%
        ),
        linear-gradient(180deg, #f7f8f4 0%, #f4f5f7 48%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        46% 40% at 50% 58%,
        rgba(90, 100, 35, 0.2) 0%,
        rgba(90, 100, 35, 0.07) 48%,
        transparent 74%
      );
    }

    :host([data-theme="light"][data-background="comet"]) {
      --deepal-bg: #f3f5f7;
      --deepal-accent: #5a6570;
      --deepal-battery: #2eb8a4;
      --deepal-wrap-bg:
        radial-gradient(
          55% 42% at 50% 40%,
          rgba(140, 155, 170, 0.14) 0%,
          transparent 70%
        ),
        linear-gradient(180deg, #f5f7f9 0%, #f3f5f7 50%, #eef1f4 100%);
      --deepal-hero-stage: radial-gradient(
        48% 42% at 50% 58%,
        rgba(55, 65, 80, 0.18) 0%,
        rgba(55, 65, 80, 0.06) 48%,
        transparent 74%
      );
    }

    /* An ha-card, so the border, corners and shadow come from the theme. */
    .wrap {
      background: var(--deepal-wrap-bg);
      /* Size the wash to the border too, or it repeats under it. */
      background-origin: border-box;
      color: var(--deepal-text);
      padding: 18px 16px 16px;
      box-sizing: border-box;
      position: relative;
      overflow: hidden;
      min-height: 500px;
      display: flex;
      flex-direction: column;
    }

    :host([data-density="compact"]) .wrap {
      padding: 12px 12px 10px;
      min-height: 420px;
    }

    .visual-pane,
    .action-pane {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    :host([data-layout="wide"]) .wrap {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      gap: 4px 20px;
      align-items: stretch;
      min-height: 0;
      padding: 16px 18px 16px;
    }

    :host([data-layout="wide"]) .visual-pane {
      justify-content: flex-start;
    }

    :host([data-layout="wide"]) .action-pane {
      justify-content: center;
      gap: 12px;
    }

    :host([data-layout="wide"]) .hero {
      margin-left: -12px;
      margin-right: -12px;
    }

    :host([data-layout="wide"]) .hero > img {
      width: 124%;
      max-height: 300px;
    }

    :host([data-layout="wide"]) .controls {
      margin-bottom: 0;
    }

    :host([data-layout="wide"]) .tiles {
      flex: 0 0 auto;
    }

    :host([data-layout="wide"]) .status-stack {
      margin-bottom: 4px;
    }

    /* Wide → stacked when the card itself is narrow (phone / tight column). */
    :host([data-layout="wide"][data-narrow]) .wrap {
      display: flex;
      flex-direction: column;
      gap: 0;
      align-items: stretch;
      min-height: 500px;
      padding: 18px 16px 16px;
    }

    :host([data-layout="wide"][data-narrow]) .visual-pane {
      justify-content: flex-start;
    }

    :host([data-layout="wide"][data-narrow]) .action-pane {
      justify-content: flex-start;
      gap: 0;
    }

    :host([data-layout="wide"][data-narrow]) .hero {
      margin-left: 0;
      margin-right: 0;
    }

    :host([data-layout="wide"][data-narrow]) .hero > img {
      width: 118%;
      max-height: 280px;
    }

    :host([data-layout="wide"][data-narrow]) .controls {
      margin-bottom: 12px;
    }

    :host([data-layout="wide"][data-narrow]) .tiles {
      flex: 0 1 auto;
    }

    :host([data-layout="wide"][data-narrow]) .status-stack {
      margin-bottom: 10px;
    }

    .wrap::before {
      content: "";
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(
        90% 55% at 50% 18%,
        rgba(255, 255, 255, 0.35) 0%,
        rgba(255, 255, 255, 0) 70%
      );
      opacity: 0.55;
    }

    :host([data-theme="dark"]) .wrap::before {
      background: radial-gradient(
        90% 55% at 50% 12%,
        rgba(255, 255, 255, 0.08) 0%,
        rgba(255, 255, 255, 0) 68%
      );
      opacity: 1;
    }

    :host([data-background="flat"]) .wrap::before,
    :host([data-background="plain"]) .wrap::before,
    :host([data-background="plain"]) .hero-ambient::after {
      display: none;
    }

    .wrap > * {
      position: relative;
      z-index: 1;
    }

    .metrics {
      position: relative;
      z-index: 2;
      padding: 0 4px 0;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      font-family: var(--deepal-font-metrics);
    }

    .ctrl-btn[hidden] {
      display: none !important;
    }

    .tile[hidden] {
      display: none !important;
    }

    .tiles.single {
      grid-template-columns: 1fr;
    }

    .tiles.triple {
      grid-template-columns: 1fr 1fr 1fr;
    }

    .tile.tile-location {
      padding: 0;
      overflow: hidden;
      min-height: 168px;
      position: relative;
    }

    /* Map-first: zone lives on the map badge only (no Location / Home overlay). */
    .tile.tile-location .tile-title,
    .tile.tile-location .tile-sub {
      display: none !important;
    }

    /* Heat cue only — do not style the power ring (that means climate On). */
    .tile.tile-hot {
      background:
        radial-gradient(
          120% 80% at 12% 0%,
          rgba(255, 132, 48, 0.22),
          transparent 55%
        ),
        var(--deepal-card);
    }

    .tile.tile-hot .tile-sub {
      color: #ffb070;
    }

    .tile.tile-location .tile-body {
      position: absolute;
      inset: 0;
      padding: 0;
      align-items: stretch;
      justify-content: stretch;
    }

    .map-thumb {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: rgba(0, 0, 0, 0.28);
    }

    .map-stage {
      position: absolute;
      width: 200%;
      height: 200%;
      left: 0;
      top: 0;
      display: grid;
      grid-template-columns: 1fr 1fr;
      grid-template-rows: 1fr 1fr;
      pointer-events: none;
      filter: saturate(1.05) contrast(1.04) brightness(0.92);
    }

    .map-stage img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      border: 0;
    }

    .map-stage img[hidden] {
      display: none !important;
    }

    .map-fallback {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      color: rgba(255, 255, 255, 0.75);
      background:
        radial-gradient(
          60% 70% at 50% 45%,
          rgba(255, 255, 255, 0.1),
          transparent 70%
        ),
        linear-gradient(160deg, #1b2430, #0f141b 70%);
    }

    .map-fallback[hidden] {
      display: none !important;
    }

    .map-fallback ha-icon {
      --mdc-icon-size: 36px;
      width: 36px;
      height: 36px;
    }

    .map-fallback-hint {
      max-width: 11em;
      padding: 0 12px;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.01em;
      line-height: 1.25;
      text-align: center;
      color: rgba(255, 255, 255, 0.78);
    }

    .map-fallback-hint[hidden] {
      display: none !important;
    }

    .map-scrim {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background:
        linear-gradient(
          180deg,
          rgba(8, 10, 14, 0.62) 0%,
          rgba(8, 10, 14, 0.12) 42%,
          rgba(8, 10, 14, 0.08) 70%,
          rgba(8, 10, 14, 0.45) 100%
        );
    }

    .map-pin {
      position: absolute;
      left: 50%;
      top: 50%;
      z-index: 2;
      width: 18px;
      height: 18px;
      margin: -16px 0 0 -9px;
      pointer-events: none;
    }

    .map-pin::before {
      content: "";
      position: absolute;
      left: 50%;
      top: 0;
      width: 16px;
      height: 16px;
      margin-left: -8px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      background: #ef4444;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
    }

    .map-pin::after {
      content: "";
      position: absolute;
      left: 50%;
      top: 4px;
      width: 6px;
      height: 6px;
      margin-left: -3px;
      border-radius: 50%;
      background: #fff;
    }

    .map-badge {
      position: absolute;
      left: 12px;
      bottom: 12px;
      z-index: 2;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(12, 14, 18, 0.72);
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.01em;
    }

    .tiles[hidden] {
      display: none !important;
    }

    .card-title {
      font-size: 20px;
      font-weight: 600;
      letter-spacing: -0.02em;
      line-height: 1.15;
      color: var(--deepal-text);
      opacity: 0.95;
      margin: 0 0 6px;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .card-title[hidden] {
      display: none !important;
    }

    .metric-btn {
      appearance: none;
      background: transparent;
      border: 0;
      padding: 0;
      margin: 0;
      text-align: left;
      cursor: pointer;
      color: inherit;
      font: inherit;
      border-radius: 8px;
      transition: opacity 0.15s ease;
    }

    .metric-btn:focus-visible {
      outline: 2px solid var(--deepal-accent);
      outline-offset: 3px;
    }

    .metric-btn:active {
      opacity: 0.72;
    }

    .metric-btn[disabled] {
      cursor: default;
      opacity: 1;
    }

    .soc-hero {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0 6px;
      font-size: 48px;
      font-weight: 300;
      letter-spacing: -0.04em;
      line-height: 1;
      color: var(--deepal-text);
    }

    :host([data-density="compact"]) .soc-hero-unit { font-size: 18px; }

    .soc-hero-unit {
      font-size: 0.45em;
      font-weight: 500;
      margin-left: 2px;
      opacity: 0.85;
    }

    .soc-target {
      display: inline-flex;
      align-items: baseline;
      gap: 4px;
      margin-left: 2px;
      font-size: 0.42em;
      font-weight: 400;
      letter-spacing: -0.02em;
      color: var(--deepal-subtext);
      opacity: 0.9;
    }

    .soc-target[hidden] {
      display: none !important;
    }

    .soc-target-arrow {
      font-weight: 500;
      opacity: 0.85;
    }

    .soc-target-unit {
      font-size: 0.85em;
      margin-left: 1px;
      opacity: 0.85;
    }

    .range-line {
      margin-top: 2px;
      font-size: 18px;
      font-weight: 500;
      color: var(--deepal-subtext);
      display: flex;
      align-items: baseline;
      gap: 4px;
    }

    .range-bolt {
      font-size: 1em;
      opacity: 0.9;
    }

    .range-unit {
      font-size: 1em;
      font-weight: 500;
    }

    .hero {
      display: flex;
      justify-content: center;
      align-items: flex-end;
      min-height: 160px;
      /* Cutouts have transparent padding above the roof — tuck under range. */
      margin: -24px -8px 0;
      position: relative;
      z-index: 1;
      overflow: visible;
    }

    /* Dark pocket behind the cutout in light + paint (shell stays light). */
    .hero::before {
      content: "";
      position: absolute;
      left: 50%;
      top: 52%;
      width: 118%;
      height: 108%;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      pointer-events: none;
      z-index: 0;
      background: var(--deepal-hero-stage, transparent);
      filter: blur(1px);
    }

    .hero.cycle {
      cursor: pointer;
    }

    /* Soft energy wash behind the cutout when plugged / charging.
       --deepal-charge-progress (0–1) grows the glow as SOC nears the limit. */
    .hero-ambient {
      --deepal-ambient-size: calc(
        0.55 + (var(--deepal-charge-progress, 0.45) * 0.7)
      );
      --deepal-ambient-strength: calc(
        0.35 + (var(--deepal-charge-progress, 0.45) * 0.65)
      );
      position: absolute;
      left: 50%;
      top: 52%;
      width: calc(52% + (var(--deepal-charge-progress, 0.45) * 48%));
      height: calc(42% + (var(--deepal-charge-progress, 0.45) * 42%));
      transform: translate(-50%, -50%) scale(var(--deepal-ambient-size));
      border-radius: 50%;
      pointer-events: none;
      z-index: 0;
      opacity: 0;
      background:
        radial-gradient(
          55% 50% at 50% 55%,
          color-mix(in srgb, var(--deepal-battery) 55%, transparent) 0%,
          transparent 72%
        ),
        radial-gradient(
          70% 60% at 35% 40%,
          color-mix(in srgb, var(--deepal-accent) 28%, transparent) 0%,
          transparent 68%
        );
      filter: blur(calc(6px + (var(--deepal-charge-progress, 0.45) * 10px)));
      transition:
        opacity 0.45s ease,
        width 0.6s ease,
        height 0.6s ease,
        filter 0.6s ease;
    }

    .hero-ambient::after {
      content: "";
      position: absolute;
      inset: calc(-12% - (var(--deepal-charge-progress, 0.45) * 16%));
      border-radius: 50%;
      background: conic-gradient(
        from 180deg,
        transparent 0%,
        color-mix(in srgb, var(--deepal-battery) 35%, transparent) 18%,
        transparent 36%,
        color-mix(in srgb, var(--deepal-accent) 22%, transparent) 58%,
        transparent 78%,
        color-mix(in srgb, var(--deepal-battery) 28%, transparent) 100%
      );
      opacity: 0;
      filter: blur(18px);
    }

    :host([data-charge-animation="pulse"][data-charge="plugged"]) .hero-ambient {
      opacity: calc(0.45 + (var(--deepal-charge-progress, 0.45) * 0.4));
      animation: deepal-ambient-pulse 3.6s ease-in-out infinite;
    }

    :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient {
      opacity: calc(0.55 + (var(--deepal-charge-progress, 0.45) * 0.45));
      animation: deepal-ambient-pulse 2.2s ease-in-out infinite;
    }

    :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient::after {
      opacity: calc(0.45 + (var(--deepal-charge-progress, 0.45) * 0.5));
      animation: deepal-ambient-flow 4.8s linear infinite;
    }

    :host([data-charge-animation="pulse"][data-charge="plugged"]) .wrap::before {
      animation: deepal-wash-breathe 4.5s ease-in-out infinite;
    }

    :host([data-charge-animation="pulse"][data-charge="charging"]) .wrap::before {
      animation: deepal-wash-breathe 2.8s ease-in-out infinite;
    }

    /* Left-to-right charge wash behind the cutout. A soft fill holds at SOC;
       while charging, light sweeps across the unfilled side toward the right. */
    .hero-sweep {
      position: absolute;
      left: -8%;
      right: -8%;
      top: 8%;
      bottom: -6%;
      overflow: hidden;
      pointer-events: none;
      z-index: 0;
      opacity: 0;
      filter: blur(10px);
      -webkit-mask-image: linear-gradient(
        to bottom,
        transparent 0%,
        #000 28%,
        #000 72%,
        transparent 100%
      );
      mask-image: linear-gradient(
        to bottom,
        transparent 0%,
        #000 28%,
        #000 72%,
        transparent 100%
      );
    }

    .hero-sweep-fill {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to right,
        color-mix(in srgb, var(--deepal-battery) 82%, transparent) 0%,
        color-mix(in srgb, var(--deepal-battery) 55%, transparent)
          calc(var(--deepal-soc, var(--deepal-charge-progress, 0.45)) * 70%),
        transparent
          calc(var(--deepal-soc, var(--deepal-charge-progress, 0.45)) * 100% + 8%)
      );
    }

    .hero-sweep::after {
      content: "";
      position: absolute;
      top: 0;
      bottom: 0;
      left: calc(var(--deepal-soc, var(--deepal-charge-progress, 0.45)) * 100%);
      width: calc(
        100% - (var(--deepal-soc, var(--deepal-charge-progress, 0.45)) * 100%)
      );
      background: linear-gradient(
        to right,
        color-mix(in srgb, var(--deepal-battery) 88%, white) 0%,
        color-mix(in srgb, var(--deepal-battery) 36%, transparent) 34%,
        transparent 68%
      );
      opacity: 0;
      transform: translateX(-100%);
    }

    :host([data-charge-animation="sweep"][data-charge="charging"]) .hero-sweep,
    :host([data-charge-animation="sweep"][data-charge="plugged"]) .hero-sweep {
      opacity: 1;
    }

    :host([data-charge-animation="sweep"][data-charge="charging"]) .hero-sweep::after {
      animation: deepal-sweep-right 3.2s ease-in-out infinite;
    }

    @keyframes deepal-ambient-pulse {
      0%,
      100% {
        transform: translate(-50%, -50%)
          scale(calc(var(--deepal-ambient-size, 1) * 0.94));
        opacity: calc(var(--deepal-ambient-strength, 0.55) * 0.72);
      }
      50% {
        transform: translate(-50%, -50%)
          scale(calc(var(--deepal-ambient-size, 1) * 1.08));
        opacity: calc(var(--deepal-ambient-strength, 0.55) * 1.15);
      }
    }

    @keyframes deepal-ambient-flow {
      0% {
        transform: rotate(0deg)
          scale(calc(0.92 + (var(--deepal-charge-progress, 0.45) * 0.2)));
      }
      50% {
        transform: rotate(180deg)
          scale(calc(1.02 + (var(--deepal-charge-progress, 0.45) * 0.22)));
      }
      100% {
        transform: rotate(360deg)
          scale(calc(0.92 + (var(--deepal-charge-progress, 0.45) * 0.2)));
      }
    }

    @keyframes deepal-wash-breathe {
      0%,
      100% {
        opacity: calc(0.55 + (var(--deepal-charge-progress, 0.45) * 0.25));
      }
      50% {
        opacity: calc(0.75 + (var(--deepal-charge-progress, 0.45) * 0.25));
      }
    }

    @keyframes deepal-sweep-right {
      0% {
        transform: translateX(-100%);
        opacity: 0;
      }
      18% {
        transform: translateX(-100%);
        opacity: 0.95;
      }
      82% {
        transform: translateX(0%);
        opacity: 0.8;
      }
      100% {
        transform: translateX(0%);
        opacity: 0;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      :host([data-charge-animation="pulse"][data-charge="plugged"]) .hero-ambient,
      :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient,
      :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient::after,
      :host([data-charge-animation="pulse"][data-charge="plugged"]) .wrap::before,
      :host([data-charge-animation="pulse"][data-charge="charging"]) .wrap::before,
      :host([data-charge-animation="sweep"][data-charge="charging"]) .hero-sweep::after {
        animation: none;
      }

      :host([data-charge-animation="pulse"][data-charge="plugged"]) .hero-ambient,
      :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient {
        opacity: calc(0.4 + (var(--deepal-charge-progress, 0.45) * 0.45));
        transform: translate(-50%, -50%) scale(var(--deepal-ambient-size, 1));
      }

      :host([data-charge-animation="pulse"][data-charge="charging"]) .hero-ambient::after {
        opacity: calc(0.3 + (var(--deepal-charge-progress, 0.45) * 0.35));
      }

      :host([data-charge-animation="sweep"][data-charge="charging"]) .hero-sweep::after {
        opacity: 0.45;
        transform: translateX(-35%);
      }
    }

    .hero > img {
      position: relative;
      z-index: 1;
      width: 118%;
      max-width: none;
      max-height: 280px;
      object-fit: contain;
      /* Extra lift: transparent padding in the PNG sits above the roof. */
      margin-top: -12px;
      filter: var(--deepal-hero-shadow);
      user-select: none;
      pointer-events: none;
      transition: opacity 0.18s ease;
    }

    .hero > img.loading {
      opacity: 0;
    }

    .hero > img[hidden],
    .hero-placeholder[hidden] {
      display: none !important;
    }

    /* In use: the car drives up a road, nose first, the lane markings sliding down past it. The picture
       stays in place, unseen, so the card keeps its height. */
    .hero.driving > img,
    .hero.driving .hero-placeholder,
    .hero.driving::before {
      visibility: hidden;
    }
    .metrics {
      position: relative;
      z-index: 2;
    }
    .road {
      --car-x: 72%;
      --lane-w: 36%;
      position: absolute;
      z-index: 1;
      top: -96px;
      bottom: 0;
      left: 0;
      right: 0;
      background: rgba(0, 0, 0, 0.2);
      -webkit-mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 84%, transparent),
        linear-gradient(to right, transparent 8%, #000 48%);
      -webkit-mask-composite: source-in;
      mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 84%, transparent),
        linear-gradient(to right, transparent 8%, #000 48%);
      mask-composite: intersect;
      pointer-events: none;
    }
    .road[hidden] {
      display: none;
    }
    /* Side by side, the header isn't above the picture, so the car takes the middle. */
    :host([data-layout="wide"]:not([data-narrow])) .road {
      --car-x: 50%;
      --lane-w: 44%;
      top: 0;
      -webkit-mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 84%, transparent);
      mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 84%, transparent);
    }
    .lane {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 3px;
      margin-left: -1.5px;
      left: calc(var(--car-x) + var(--at) * var(--lane-w));
      background: repeating-linear-gradient(to bottom, rgba(255, 255, 255, 0.45) 0 34px, transparent 34px 80px);
      background-size: 3px 80px;
      animation: deepal-lane-slide 0.9s linear infinite;
    }
    .lane.outer {
      top: 36%;
      -webkit-mask-image: linear-gradient(to bottom, transparent, #000 25%);
      mask-image: linear-gradient(to bottom, transparent, #000 25%);
    }
    :host([data-theme="light"]) .road {
      background: rgba(0, 0, 0, 0.07);
    }
    :host([data-theme="light"]) .lane {
      background-image: repeating-linear-gradient(to bottom, rgba(0, 0, 0, 0.25) 0 34px, transparent 34px 80px);
    }
    .road-car {
      position: absolute;
      left: var(--car-x);
      top: 12%;
      height: 76%;
      aspect-ratio: 120 / 252;
      transform: translateX(-50%);
    }
    .road-car svg {
      display: block;
      width: 100%;
      height: 100%;
      filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.45));
    }
    .road-car > img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
      filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.45));
    }
    .road-car [hidden] {
      display: none;
    }
    .road-car .top-body {
      fill: var(--top-body);
    }
    @keyframes deepal-lane-slide {
      from {
        background-position: 0 0;
      }
      to {
        background-position: 0 80px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .lane {
        animation: none;
      }
    }

    /* Side-on: the car holds still, facing left, while the road slides back under it. */
    .side-drive {
      position: absolute;
      inset: 0;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }
    .side-drive[hidden] {
      display: none;
    }
    .side-car {
      position: relative;
      flex: none;
      width: 112%;
    }
    .side-car > img {
      display: block;
      width: 100%;
      filter: var(--deepal-hero-shadow);
    }
    .side-car .wheel {
      position: absolute;
      aspect-ratio: 1;
      border-radius: 50%;
      overflow: hidden;
      animation: deepal-wheel 0.8s linear infinite;
    }
    .side-car .wheel img {
      position: absolute;
      max-width: none;
    }
    /* Just under the tyres of the side cutout. */
    .side-road {
      position: absolute;
      left: 0;
      right: 0;
      top: 81%;
      height: 3px;
      background: repeating-linear-gradient(to right, rgba(255, 255, 255, 0.45) 0 34px, transparent 34px 80px);
      /* One tile is exactly one dash and gap, so the loop has no seam. */
      background-size: 80px 100%;
      -webkit-mask-image: linear-gradient(to right, transparent, #000 20%, #000 80%, transparent);
      mask-image: linear-gradient(to right, transparent, #000 20%, #000 80%, transparent);
      animation: deepal-road-back 0.45s linear infinite;
    }
    :host([data-theme="light"]) .side-road {
      background-image: repeating-linear-gradient(to right, rgba(0, 0, 0, 0.25) 0 34px, transparent 34px 80px);
    }
    @keyframes deepal-wheel {
      to {
        transform: rotate(-360deg);
      }
    }
    @keyframes deepal-road-back {
      from {
        background-position: 0 0;
      }
      to {
        background-position: 80px 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .side-car .wheel,
      .side-road {
        animation: none;
      }
    }

    .hero-placeholder {
      position: relative;
      z-index: 1;
      width: 72%;
      height: 120px;
      border-radius: 16px;
      background: var(--deepal-hero-placeholder);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--deepal-muted);
      font-size: 13px;
    }

    .status-stack {
      text-align: center;
      margin: 0 0 10px;
      min-height: 1.2em;
    }

    .charge-hint {
      font-size: 14px;
      font-weight: 500;
      color: var(--deepal-battery);
      letter-spacing: 0.01em;
      margin-top: 2px;
      opacity: 0.92;
    }

    .charge-hint[hidden] {
      display: none !important;
    }

    .vehicle-status {
      margin-top: -10px;
      font-size: 17px;
      font-weight: 500;
      letter-spacing: -0.02em;
      color: var(--deepal-subtext);
      line-height: 1.25;
    }

    /* The charge bar carries the detail, so its label steps back. */
    .vehicle-status.beside-bar {
      font-size: 17px;
    }

    .vehicle-status:empty {
      display: none;
    }

    .vehicle-status.attention {
      color: var(--deepal-accent);
    }

    .last-updated {
      margin-top: 4px;
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0.01em;
      color: var(--deepal-muted);
      line-height: 1.3;
    }

    .last-updated[hidden] {
      display: none !important;
    }

    .range-metric[hidden] {
      display: none !important;
    }

    .opening-status {
      margin-top: 4px;
      font-size: 14px;
      font-weight: 500;
      letter-spacing: -0.01em;
      color: var(--deepal-subtext);
      opacity: 0.92;
      line-height: 1.3;
    }

    .opening-status:empty,
    .opening-status[hidden] {
      display: none !important;
    }

    .opening-status.attention {
      color: var(--deepal-accent);
      opacity: 1;
    }

    .alert-icons {
      display: none;
      justify-content: flex-end;
      gap: 8px;
      margin: 0 2px 8px;
    }

    .alert-icons.show {
      display: flex;
    }

    .alert-icon {
      appearance: none;
      border: none;
      background: transparent;
      color: #ff8a4c;
      padding: 4px;
      cursor: pointer;
      filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
    }

    .alert-icon[data-alert="tire"],
    .alert-icon[data-alert="12v"],
    .alert-icon[data-alert="warn"] {
      color: #ff5a5a;
    }

    .alert-icon ha-icon {
      --mdc-icon-size: 22px;
      width: 22px;
      height: 22px;
    }

    .controls {
      background: var(--deepal-card);
      border-radius: var(--deepal-radius);
      box-shadow: var(--deepal-shadow);
      padding: 14px 14px 12px;
      margin-bottom: 12px;
    }

    .controls-head {
      display: flex;
      align-items: center;
      margin-bottom: 14px;
      padding: 0 2px;
    }

    .controls-head[hidden] {
      display: none !important;
    }

    .controls-title {
      font-size: 15px;
      font-weight: 600;
    }

    .btn-row {
      display: flex;
      flex-wrap: nowrap;
      justify-content: space-evenly;
      gap: 10px;
    }

    .ctrl-btn {
      appearance: none;
      border: 1px solid var(--deepal-border);
      background: var(--deepal-btn-bg);
      border-radius: 999px;
      flex: 1 1 0;
      max-width: 72px;
      aspect-ratio: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0;
      cursor: pointer;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      transition: transform 0.12s ease, background 0.12s ease, border-color 0.12s ease;
      color: var(--deepal-text);
      padding: 0;
      position: relative;
    }

    .ctrl-label {
      display: none;
      font-size: 13px;
      font-weight: 600;
      line-height: 1.15;
      letter-spacing: 0.01em;
      text-align: center;
      max-width: 100%;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      white-space: normal;
      padding: 0 2px;
    }

    :host([data-control-labels="true"]) .ctrl-btn {
      aspect-ratio: auto;
      min-height: 64px;
      max-width: 84px;
      border-radius: 18px;
      padding: 10px 4px 8px;
      gap: 5px;
    }

    :host([data-control-labels="true"]) .ctrl-label {
      display: -webkit-box;
    }

    .ctrl-btn.on {
      background: var(--deepal-btn-bg);
      border-color: var(--deepal-accent);
      box-shadow: inset 0 0 0 1px var(--deepal-accent);
      color: var(--deepal-accent);
    }

    .action-glyph {
      width: 72px;
      height: 72px;
      border-radius: 999px;
      border: 1px solid var(--deepal-border);
      background: var(--deepal-btn-bg);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-top: auto;
    }

    .action-glyph.on {
      background: var(--deepal-btn-bg);
      border-color: var(--deepal-accent);
      box-shadow: inset 0 0 0 1px var(--deepal-accent);
      color: var(--deepal-accent);
    }

    .action-glyph ha-icon {
      --mdc-icon-size: 32px;
      width: 32px;
      height: 32px;
    }

    .ctrl-btn:hover {
      border-color: var(--deepal-btn-hover);
    }

    .ctrl-btn:active {
      transform: scale(0.94);
      background: var(--deepal-btn-active);
    }

    .ctrl-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
      transform: none;
    }

    .ctrl-btn.busy {
      border-color: var(--deepal-accent);
    }

    .ctrl-btn.attention {
      background: var(--deepal-btn-bg);
      border-color: var(--deepal-accent);
      box-shadow: inset 0 0 0 1px var(--deepal-accent);
      color: var(--deepal-accent);
    }

    .ctrl-btn.muted {
      opacity: 0.55;
    }

    .ctrl-btn.muted:hover {
      opacity: 0.8;
    }

    .garage-btn.armed,
    .power-ring.armed,
    .tile.armed,
    .ctrl-btn.armed {
      border-color: var(--deepal-accent);
      box-shadow: 0 0 0 2px rgba(78, 217, 194, 0.35);
    }

    .ctrl-btn.busy::after {
      content: "";
      position: absolute;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: 2px solid var(--deepal-border);
      border-top-color: var(--deepal-accent);
      animation: spin 0.8s linear infinite;
    }

    .ctrl-btn.busy ha-icon {
      opacity: 0;
    }

    .ctrl-btn ha-icon {
      --mdc-icon-size: 26px;
      width: 26px;
      height: 26px;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .tiles {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }

    .tile {
      background: var(--deepal-card);
      border-radius: var(--deepal-radius);
      box-shadow: var(--deepal-shadow);
      padding: 16px 16px 14px;
      min-height: 148px;
      box-sizing: border-box;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      transition: transform 0.12s ease;
      border: none;
      text-align: left;
      width: 100%;
      color: inherit;
      font: inherit;
    }

    :host([data-density="compact"]) .tile {
      padding: 12px 12px 10px;
      min-height: 120px;
    }

    :host([data-density="compact"]) .soc-hero {
      font-size: 44px;
    }

    :host([data-density="compact"]) .hero > img {
      max-height: 220px;
    }

    :host([data-density="compact"]) .controls {
      padding: 10px 10px 8px;
      margin-bottom: 8px;
    }

    :host([data-density="compact"][data-layout="wide"]) .wrap {
      padding: 12px 14px 10px;
      min-height: 0;
    }

    :host([data-density="compact"][data-layout="wide"]) .hero > img {
      max-height: 240px;
    }

    .tile:active {
      transform: scale(0.985);
    }

    .tile-title {
      font-size: 16px;
      font-weight: 600;
    }

    .tile-sub {
      margin-top: 4px;
      font-size: 14px;
      color: var(--deepal-subtext);
    }

    .tile-body {
      flex: 1;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding-top: 8px;
    }

    .garage-actions {
      display: flex;
      gap: 10px;
      width: 100%;
      justify-content: center;
    }

    .garage-btn {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      border: 1px solid var(--deepal-border);
      background: var(--deepal-btn-bg);
      color: var(--deepal-text);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      font: inherit;
    }

    .garage-btn ha-icon {
      --mdc-icon-size: 26px;
      width: 26px;
      height: 26px;
    }

    .garage-btn:hover {
      background: var(--deepal-btn-hover);
    }

    .garage-btn:active {
      transform: scale(0.94);
    }

    .garage-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
      transform: none;
    }

    .garage-btn.busy {
      border-color: var(--deepal-accent);
    }

    .garage-btn.on {
      background: var(--deepal-accent);
      border-color: var(--deepal-accent);
      color: #fff;
    }

    .power-ring {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      border: 3px solid var(--deepal-power-ring);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--deepal-text);
      position: relative;
    }

    .power-ring::before {
      content: "";
      position: absolute;
      inset: -7px;
      border-radius: 50%;
      border: 2px solid var(--deepal-power-outer);
    }

    .power-ring ha-icon {
      --mdc-icon-size: 28px;
      width: 28px;
      height: 28px;
    }

    .power-ring.on {
      border-color: var(--deepal-accent);
      color: var(--deepal-accent);
    }

    .soc-wrap {
      position: relative;
      width: 84px;
      height: 84px;
    }

    .soc-wrap svg {
      width: 84px;
      height: 84px;
      transform: rotate(-90deg);
    }

    .soc-track {
      fill: none;
      stroke: var(--deepal-ring-track);
      stroke-width: 7;
    }

    .soc-fill {
      fill: none;
      stroke: var(--deepal-battery);
      stroke-width: 7;
      stroke-linecap: round;
      transition: stroke-dashoffset 0.4s ease;
    }

    .soc-center {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0;
      line-height: 1.1;
    }

    .soc-bolt {
      --mdc-icon-size: 14px;
      width: 14px;
      height: 14px;
      color: var(--deepal-battery);
      margin-bottom: 2px;
    }

    .soc-bolt[hidden],
    .soc-center-icon[hidden],
    .soc-pct[hidden],
    .soc-caption[hidden] {
      display: none !important;
    }

    .soc-center-icon {
      --mdc-icon-size: 28px;
      width: 28px;
      height: 28px;
      color: var(--deepal-subtext);
      opacity: 0.85;
    }

    .soc-pct {
      font-size: 16px;
      font-weight: 700;
      text-align: center;
      max-width: 64px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .soc-pct.compact {
      font-size: 13px;
      font-weight: 600;
    }

    .soc-caption {
      font-size: 10px;
      font-weight: 500;
      letter-spacing: 0.02em;
      opacity: 0.7;
      margin-top: 1px;
      text-transform: lowercase;
    }

    .toast {
      position: absolute;
      left: 50%;
      top: 42%;
      bottom: auto;
      transform: translate(-50%, -50%) translateY(8px);
      background: var(--deepal-toast-bg);
      color: #fff;
      padding: 10px 16px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 500;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.2s ease, transform 0.2s ease;
      z-index: 5;
      white-space: normal;
      text-align: center;
      max-width: calc(100% - 48px);
      line-height: 1.35;
    }


    .toast.show {
      opacity: 1;
      transform: translate(-50%, -50%) translateY(0);
    }

    .toast.confirm {
      border: 1px solid rgba(255, 184, 84, 0.75);
      color: #ffd89a;
    }

    .error {
      padding: 16px;
      color: var(--deepal-subtext);
      font-size: 14px;
    }
  `;

