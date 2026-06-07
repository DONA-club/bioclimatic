const PLOTLY_URL = "/local/dona-psychro/plotly-2.35.2.min.js";
const P0 = 1013.25;
const X_MIN = -15;
const X_DEFAULT_MIN = 0;
const X_MAX = 38;
const Y_MIN = 0;
const Y_MAX = 24;
const PLOT_MARGIN = { l: 54, r: 92, t: 30, b: 84 };

const CONFIG = {
  pressureEntity: "sensor.airthings_tern_co2_000557_pression_atmospherique",
  rooms: [
    { id: "patio", name: "Patio", temp: "sensor.climat_patio_temperature", rh: "sensor.climat_patio_humidite_relative", color: "#7dd3fc", outdoor: true },
    { id: "salon", name: "Salon", temp: "sensor.climat_salon_temperature", rh: "sensor.climat_salon_humidite_relative", color: "#34d399" },
    {
      id: "living",
      name: "Living",
      temp: "sensor.climat_living_temperature",
      rh: "sensor.climat_living_humidite_relative",
      color: "#60a5fa",
      fanCommand: "input_number.consigne_vitesse_ventilateur_living_signee",
      fanRoomKey: "living",
      fanModel: {
        signed: "sensor.dona_living_fan_signed_speed",
        volume: "sensor.dona_living_room_volume",
        nominalAirflow: "sensor.dona_living_fan_nominal_airflow",
        annulusAirSpeed: "sensor.dona_living_fan_annulus_air_speed",
        occupiedAirSpeed: "sensor.dona_living_estimated_occupied_air_speed",
        aspirationMixing: "sensor.dona_living_aspiration_mixing_flow",
        blowRecirculation: "sensor.dona_living_blow_recirculation_equivalent",
        aspirationRecirculation: "sensor.dona_living_aspiration_recirculation_equivalent",
        transferFactor: "input_number.dona_living_air_speed_transfer_factor",
        aspirationFactor: "input_number.dona_living_aspiration_ceiling_mixing_factor",
        commandSource: "input_select.dona_living_last_command_source",
        commandRelation: "input_select.dona_living_last_command_relation"
      }
    },
    { id: "cuisine", name: "Cuisine", temp: "sensor.climat_cuisine_temperature", rh: "sensor.climat_cuisine_humidite_relative", color: "#f59e0b" },
    { id: "chambre", name: "Chambre", temp: "sensor.climat_chambre_temperature", rh: "sensor.climat_chambre_humidite_relative", color: "#a78bfa" },
    {
      id: "bureau",
      name: "Bureau Sacha",
      temp: "sensor.climat_bureau_sacha_temperature",
      rh: "sensor.climat_bureau_sacha_humidite_relative",
      color: "#fb7185",
      fanCommand: "input_number.consigne_vitesse_ventilateur_bureau_sacha_signee",
      fanRoomKey: "bureau_sacha",
      fanModel: {
        signed: "sensor.dona_bureau_sacha_fan_signed_speed",
        volume: "sensor.dona_bureau_sacha_room_volume",
        nominalAirflow: "sensor.dona_bureau_sacha_fan_nominal_airflow",
        annulusAirSpeed: "sensor.dona_bureau_sacha_fan_annulus_air_speed",
        occupiedAirSpeed: "sensor.dona_bureau_sacha_estimated_occupied_air_speed",
        aspirationMixing: "sensor.dona_bureau_sacha_aspiration_mixing_flow",
        blowRecirculation: "sensor.dona_bureau_sacha_blow_recirculation_equivalent",
        aspirationRecirculation: "sensor.dona_bureau_sacha_aspiration_recirculation_equivalent",
        transferFactor: "input_number.dona_bureau_sacha_air_speed_transfer_factor",
        aspirationFactor: "input_number.dona_bureau_sacha_aspiration_ceiling_mixing_factor",
        commandSource: "input_select.dona_bureau_sacha_last_command_source",
        commandRelation: "input_select.dona_bureau_sacha_last_command_relation"
      }
    },
    { id: "juliana", name: "Chambre Juliana", temp: "sensor.climat_chambre_juliana_temperature", rh: "sensor.climat_chambre_juliana_humidite_relative", color: "#f472b6" }
  ]
};

const css = `
  :host {
    color-scheme: dark;
    --bg: #081016;
    --panel: rgba(255,255,255,.09);
    --panel-strong: rgba(255,255,255,.14);
    --line: rgba(226,232,240,.18);
    --text: #edf7f6;
    --muted: #9fb2ba;
    --cyan: #7dd3fc;
    --green: #34d399;
    --shadow: 0 24px 80px rgba(0,0,0,.38);
    --blur: blur(26px) saturate(150%);
    display: block;
    min-height: 100%;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    color: var(--text);
    background:
      radial-gradient(circle at 14% 10%, rgba(125,211,252,.18), transparent 32%),
      radial-gradient(circle at 84% 20%, rgba(52,211,153,.14), transparent 34%),
      linear-gradient(145deg, #061017 0%, #0d171d 48%, #111827 100%);
  }
  * { box-sizing: border-box; }
  main {
    height: calc(100vh - var(--header-height, 0px));
    min-height: 720px;
    display: grid;
    grid-template-areas: "left stage right";
    grid-template-columns: 318px minmax(0, 1fr) 318px;
    gap: 14px;
    padding: 14px;
  }
  .glass {
    border: 1px solid var(--line);
    background: linear-gradient(145deg, rgba(255,255,255,.12), rgba(255,255,255,.055));
    box-shadow: var(--shadow);
    backdrop-filter: var(--blur);
    -webkit-backdrop-filter: var(--blur);
    border-radius: 18px;
  }
  aside:first-child { grid-area: left; }
  section.stage { grid-area: stage; }
  .right { grid-area: right; }
  aside, section.stage, .right { min-height: 0; overflow: hidden; }
  aside, .right { display: flex; flex-direction: column; }
  header { padding: 16px 18px 11px; border-bottom: 1px solid var(--line); }
  h1, h2, p { margin: 0; }
  h1 { font-size: 20px; font-weight: 760; letter-spacing: 0; }
  h2 { margin: 12px 0 10px; font-size: 13px; color: var(--muted); font-weight: 650; text-transform: uppercase; letter-spacing: .08em; }
  p { color: var(--muted); line-height: 1.45; font-size: 13px; margin-top: 7px; }
  .status {
    display: inline-flex; gap: 8px; align-items: center; margin-top: 12px; padding: 7px 10px;
    border-radius: 999px; border: 1px solid rgba(52,211,153,.36);
    background: rgba(52,211,153,.12); color: #a7f3d0; font-size: 12px; font-weight: 700;
  }
  .dot { width: 7px; height: 7px; border-radius: 99px; background: var(--green); box-shadow: 0 0 14px var(--green); }
  .pane-scroll { overflow: auto; padding: 12px 14px 14px; }
  .panel-section { margin-bottom: 16px; }
  .section-title {
    display: flex; align-items: center; gap: 8px; width: 100%;
    margin: 10px 0 8px; padding: 0; border: 0; background: transparent;
    color: var(--muted); text-align: left; cursor: default;
  }
  .section-title h2 { margin: 0; flex: 1; }
  .section-title[data-section-toggle] { cursor: pointer; }
  .section-arrow {
    width: 18px; height: 18px; display: grid; place-items: center;
    border-radius: 99px; border: 1px solid rgba(226,232,240,.16);
    color: rgba(203,213,225,.82); font-size: 13px; transition: transform .16s ease;
  }
  .panel-section.collapsed .section-arrow { transform: rotate(-90deg); }
  .panel-section.collapsed .section-body { display: none; }
  .control {
    padding: 10px 12px; margin-bottom: 9px; border-radius: 13px; border: 1px solid var(--line);
    background: rgba(255,255,255,.055);
  }
  .control.compact { padding: 9px 10px; }
  .control label, .fan-control label {
    display: flex; justify-content: space-between; align-items: baseline; gap: 8px;
    color: var(--muted); font-size: 11.5px; margin-bottom: 7px;
  }
  .control strong, .fan-control strong { color: var(--text); font-size: 13px; font-variant-numeric: tabular-nums; }
  .info-strip {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    min-height: 36px; padding: 9px 11px; margin-bottom: 9px;
    border-radius: 13px; border: 1px solid rgba(226,232,240,.16);
    background: rgba(255,255,255,.052); color: var(--muted); font-size: 11.5px;
  }
  .info-strip strong { color: var(--text); font-size: 13px; font-variant-numeric: tabular-nums; }
  input[type="range"] {
    width: 100%; appearance: none; height: 4px; border-radius: 99px;
    background: rgba(226,232,240,.18); outline: none;
  }
  .instrument {
    --range-fill: linear-gradient(90deg, rgba(125,211,252,.24), rgba(52,211,153,.72));
    position: relative; padding: 8px 2px 2px;
  }
  .instrument.fan {
    --range-fill: linear-gradient(90deg, rgba(96,165,250,.72), rgba(248,113,113,.46), rgba(52,211,153,.82));
  }
  .instrument input[type="range"] {
    height: 28px; background: transparent; position: relative; z-index: 2; margin: 0;
  }
  .instrument-track, .dual-track {
    position: absolute; left: 10px; right: 10px; top: 19px; height: 6px; border-radius: 999px;
    background:
      linear-gradient(90deg, rgba(226,232,240,.13), rgba(226,232,240,.13)),
      repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), rgba(226,232,240,.28) calc(10% - 1px) 10%);
    border: 1px solid rgba(226,232,240,.12);
    overflow: hidden;
  }
  .instrument-track::after, .dual-track::after {
    content: ""; position: absolute; inset: 0; border-radius: inherit;
    background: var(--range-fill);
    clip-path: inset(0 var(--fill-right, 0%) 0 var(--fill-left, 0%));
  }
  .instrument.fan .instrument-track {
    background:
      linear-gradient(90deg, rgba(226,232,240,.13), rgba(226,232,240,.13)),
      repeating-linear-gradient(90deg, transparent 0 calc(8.333% - 1px), rgba(226,232,240,.30) calc(8.333% - 1px) 8.333%);
  }
  .dual-slider { position: relative; height: 38px; margin-top: 3px; }
  .dual-slider input[type="range"] {
    position: absolute; inset: 0; height: 38px; margin: 0; background: transparent; pointer-events: none;
  }
  .dual-slider input[type="range"]::-webkit-slider-thumb { pointer-events: auto; }
  .dual-slider input[type="range"]::-moz-range-thumb { pointer-events: auto; }
  .zero-marker {
    position: absolute; top: 13px; left: 50%; width: 2px; height: 18px;
    border-radius: 99px; background: rgba(248,113,113,.88);
    box-shadow: 0 0 10px rgba(248,113,113,.55); pointer-events: none; z-index: 1;
  }
  .range-hints {
    display: flex; justify-content: space-between; margin-top: 2px;
    color: rgba(159,178,186,.76); font-size: 10px; font-variant-numeric: tabular-nums;
  }
  input[type="range"][list] { margin-bottom: 2px; }
  input[type="range"]::-webkit-slider-thumb {
    appearance: none; width: 16px; height: 16px; border-radius: 99px;
    border: 2px solid rgba(255,255,255,.86); background: var(--cyan);
    box-shadow: 0 0 18px rgba(125,211,252,.8);
  }
  datalist.fan-ticks {
    display: flex; justify-content: space-between; color: var(--muted);
    font-size: 10px; line-height: 1; padding: 0 2px; margin-top: 4px;
  }
  datalist.fan-ticks option { padding: 0; }
  .toggle-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 10px; }
  .toggle-grid.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .toggle-grid.five { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .toggle {
    border: 1px solid var(--line); background: rgba(255,255,255,.06); color: var(--muted);
    border-radius: 11px; min-height: 34px; padding: 0 8px; font-weight: 720; cursor: pointer;
    font-size: 10.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .toggle.active {
    color: #071017; border-color: rgba(125,211,252,.8);
    background: linear-gradient(135deg, rgba(125,211,252,.95), rgba(52,211,153,.88));
  }
  .stage { display: grid; grid-template-rows: auto minmax(0, 1fr); }
  .topbar { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); }
  .topbar h1 { flex: 1; font-size: 17px; }
  .badge {
    border: 1px solid var(--line); background: rgba(255,255,255,.07); color: var(--muted);
    border-radius: 999px; padding: 7px 10px; font-size: 12px; font-weight: 680; white-space: nowrap;
  }
  .chart-wrap { position: relative; min-height: 0; width: 100%; height: 100%; }
  #chart { position: absolute; inset: 0; min-height: 0; width: 100%; height: 100%; }
  .chart-hit-layer { position: absolute; inset: 0; z-index: 8; pointer-events: none; }
  .hit-marker {
    position: absolute; width: 26px; height: 26px; border-radius: 999px;
    transform: translate(-50%, -50%); pointer-events: auto;
    background: rgba(255,255,255,.001);
  }
  .hit-marker.zone { width: 48px; height: 48px; }
  .chart-tooltip {
    position: absolute; z-index: 9; max-width: 230px; pointer-events: none;
    padding: 9px 10px; border-radius: 10px;
    border: 1px solid rgba(226,232,240,.22);
    background: rgba(8,16,22,.78);
    color: #f8fafc; box-shadow: 0 14px 38px rgba(0,0,0,.35);
    backdrop-filter: blur(18px) saturate(150%);
    -webkit-backdrop-filter: blur(18px) saturate(150%);
    opacity: 0; transform: translate(-50%, calc(-100% - 12px)) scale(.98);
    transition: opacity .09s ease, transform .09s ease;
    font-size: 12px; line-height: 1.35;
  }
  .chart-tooltip.visible { opacity: 1; transform: translate(-50%, calc(-100% - 15px)) scale(1); }
  .chart-tooltip b { display: block; margin-bottom: 3px; font-size: 12.5px; }
  .chart-tooltip span { color: rgba(203,213,225,.9); }
  .axis-title-overlay {
    position: absolute; z-index: 6; pointer-events: none;
    color: rgba(203,213,225,.86); font-size: 11px; font-weight: 680;
    text-shadow: 0 1px 8px rgba(0,0,0,.55);
  }
  .axis-title-overlay.x { left: 50%; bottom: 11px; transform: translateX(-50%); }
  .axis-title-overlay.y {
    right: 9px; top: 50%; transform: translateY(-50%) rotate(90deg);
    transform-origin: center; white-space: nowrap;
  }
  #chart .scatterlayer .fills path,
  #chart .scatterlayer .fill path,
  #chart .scatterlayer path.js-fill,
  #chart .shapelayer path {
    pointer-events: none !important;
  }
  .manual-range { display: none; }
  .manual-range.visible { display: block; }
  .range-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .room-list { display: grid; gap: 8px; }
  .outdoor-zone.hidden { display: none; }
  .room {
    display: grid; grid-template-columns: 10px 1fr auto; align-items: center; gap: 10px;
    padding: 11px; border-radius: 14px; border: 1px solid var(--line);
    background: rgba(255,255,255,.055); cursor: pointer;
  }
  .room.selected { border-color: rgba(125,211,252,.75); background: rgba(125,211,252,.10); }
  .room.outdoor-muted { opacity: .48; filter: saturate(.55); }
  .swatch { width: 10px; height: 34px; border-radius: 99px; box-shadow: 0 0 18px currentColor; }
  .room b { font-size: 13px; }
  .room span { display: block; color: var(--muted); font-size: 12px; margin-top: 2px; }
  .score {
    min-width: 44px; min-height: 36px; display: grid; place-items: center;
    border-radius: 12px; font-size: 20px; font-weight: 820; font-variant-numeric: tabular-nums;
    border: 1px solid rgba(255,255,255,.16);
  }
  .metric-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .metric { padding: 12px; border: 1px solid var(--line); border-radius: 14px; background: rgba(255,255,255,.055); }
  .metric span { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: .05em; }
  .metric strong { display: block; margin-top: 6px; font-size: 20px; font-variant-numeric: tabular-nums; }
  .action-card {
    margin-top: 12px; padding: 14px; border-radius: 16px;
    border: 1px solid rgba(52,211,153,.30); background: rgba(52,211,153,.08);
  }
  .action-card b { display: block; margin-bottom: 6px; font-size: 14px; }
  .action-card span { color: var(--muted); font-size: 12px; line-height: 1.45; }
  .fan-control {
    margin-top: 12px; padding: 14px; border-radius: 16px; border: 1px solid var(--line);
    background: rgba(255,255,255,.055); display: none;
  }
  .fan-control.visible { display: block; }
  .fan-scale { display: flex; justify-content: space-between; color: var(--muted); font-size: 10px; margin-top: 8px; }
  .fan-model {
    margin-top: 12px; padding: 14px; border-radius: 16px; border: 1px solid var(--line);
    background: rgba(255,255,255,.055); display: none;
  }
  .fan-model.visible { display: block; }
  .fan-model-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .fan-model-item { padding: 10px; border-radius: 12px; background: rgba(8,16,22,.26); border: 1px solid rgba(226,232,240,.10); }
  .fan-model-item span { display: block; color: var(--muted); font-size: 10px; text-transform: uppercase; letter-spacing: .05em; }
  .fan-model-item strong { display: block; margin-top: 5px; font-size: 15px; font-variant-numeric: tabular-nums; }
  .notice { color: var(--muted); font-size: 12px; margin-top: 10px; min-height: 18px; }
  ::-webkit-scrollbar { width: 7px; }
  ::-webkit-scrollbar-thumb { background: rgba(226,232,240,.22); border-radius: 99px; }
  @media (max-width: 1040px) {
    main {
      height: auto; min-height: 100vh; grid-template-columns: minmax(0, 1fr);
      grid-template-areas: "stage" "left" "right";
    }
    .stage { height: 72vh; min-height: 520px; overflow: auto; }
    .chart-wrap { min-width: 760px; }
  }
  @media (max-width: 720px) {
    main { padding: 8px; gap: 10px; }
    header { padding: 14px 16px 10px; }
    .stage { height: 68vh; min-height: 480px; }
    .topbar { padding: 10px 12px; }
    .topbar h1 { font-size: 15px; }
    .badge { padding: 6px 8px; font-size: 11px; }
    .metric strong { font-size: 18px; }
  }
`;

const template = `
  <main>
    <aside class="glass">
      <header>
        <h1>Dona Psychro</h1>
        <p>Diagramme Givoni vivant, trajectoires par piece et actions de confort.</p>
        <div class="status"><i class="dot"></i><span id="status">Connexion HA</span></div>
      </header>
      <div class="pane-scroll">
        <section class="panel-section">
          <div class="section-title"><h2>Contexte</h2></div>
          <div class="info-strip"><span>Pression mesuree</span><strong id="label-pressure">-- hPa</strong></div>
          <div class="control compact">
            <label>Horizon traine <strong id="label-trail">12 h</strong></label>
            <input id="trail-hours" type="range" min="2" max="24" step="1" value="12">
          </div>
          <div class="control compact">
            <label>Base confort <strong id="label-comfort-basis">7 j</strong></label>
            <div class="instrument" id="comfort-basis-instrument">
              <span class="instrument-track"></span>
              <input id="comfort-basis-days" type="range" min="1" max="10" step="1" value="7">
              <div class="range-hints"><span>1 j</span><span>7 j</span><span>10 j</span></div>
            </div>
          </div>
          <div class="toggle-grid">
            <button class="toggle active" data-toggle="zones">Zones</button>
            <button class="toggle active" data-toggle="trails">Trainees</button>
            <button class="toggle active" data-toggle="vectors">Actions</button>
          </div>
        </section>
        <section class="panel-section">
          <div class="section-title"><h2>Cadrage</h2></div>
          <div class="toggle-grid five">
            <button class="toggle active" data-range="auto">Auto</button>
            <button class="toggle" data-range="selected">Piece</button>
            <button class="toggle" data-range="comfort">Confort</button>
            <button class="toggle" data-range="full">Complet</button>
            <button class="toggle" data-range="manual">Manuel</button>
          </div>
          <div class="control manual-range" id="manual-range">
            <div class="range-pair">
              <label>T min <strong id="label-x-min">16 °C</strong></label>
              <label>T max <strong id="label-x-max">30 °C</strong></label>
            </div>
            <div class="dual-slider" id="manual-x-dual">
              <span class="dual-track"></span>
              <input id="manual-x-min" type="range" min="-15" max="38" step="0.5" value="16">
              <input id="manual-x-max" type="range" min="-15" max="38" step="0.5" value="30">
            </div>
            <div class="range-hints"><span>-15 °C</span><span>0 °C</span><span>38 °C</span></div>
            <div class="range-pair" style="margin-top:10px">
              <label>HA min <strong id="label-y-min">2 g/kg</strong></label>
              <label>HA max <strong id="label-y-max">16 g/kg</strong></label>
            </div>
            <div class="dual-slider" id="manual-y-dual">
              <span class="dual-track"></span>
              <input id="manual-y-min" type="range" min="0" max="24" step="0.5" value="2">
              <input id="manual-y-max" type="range" min="0" max="24" step="0.5" value="16">
            </div>
            <div class="range-hints"><span>0 g/kg</span><span>12</span><span>24 g/kg</span></div>
          </div>
        </section>
        <section class="panel-section outdoor-zone" id="outdoor-zone">
          <button class="section-title" data-section-toggle="outdoor-list-wrap">
            <h2>Exterieur</h2><span class="section-arrow">⌄</span>
          </button>
          <div class="section-body" id="outdoor-list-wrap">
            <div class="room-list" id="outdoor-list"></div>
          </div>
        </section>
        <section class="panel-section" id="rooms-section">
          <button class="section-title" data-section-toggle="room-list-wrap">
            <h2>Pieces</h2><span class="section-arrow">⌄</span>
          </button>
          <div class="section-body" id="room-list-wrap">
            <div class="room-list" id="room-list"></div>
          </div>
        </section>
      </div>
    </aside>
    <section class="stage glass">
      <div class="topbar">
        <h1>Diagramme psychrometrique Givoni-Milne</h1>
        <span class="badge" id="clock">--:--:--</span>
        <span class="badge" id="global-score">Score --</span>
      </div>
      <div class="chart-wrap">
        <div id="chart"></div>
        <div class="chart-hit-layer" id="chart-hit-layer"></div>
        <div class="chart-tooltip" id="chart-tooltip"></div>
        <span class="axis-title-overlay x">Température sèche (°C)</span>
        <span class="axis-title-overlay y">Humidité absolue (g/kg d'air sec)</span>
      </div>
    </section>
    <aside class="right glass">
      <header>
        <h1 id="selected-title">Living</h1>
        <p id="selected-subtitle">Point courant, derive nocturne et action recommandee.</p>
      </header>
      <div class="pane-scroll">
        <div class="metric-grid">
          <div class="metric"><span>T sec</span><strong id="m-temp">--</strong></div>
          <div class="metric"><span>HR</span><strong id="m-rh">--</strong></div>
          <div class="metric"><span>HA</span><strong id="m-ha">--</strong></div>
          <div class="metric"><span>Enthalpie</span><strong id="m-h">--</strong></div>
          <div class="metric"><span>Rosee</span><strong id="m-dew">--</strong></div>
          <div class="metric"><span>Bulbe humide</span><strong id="m-wet">--</strong></div>
        </div>
        <div class="action-card">
          <b id="action-title">Action</b>
          <span id="action-detail">--</span>
        </div>
        <div class="fan-model" id="fan-model">
          <h2>Modele air</h2>
          <div class="fan-model-grid">
            <div class="fan-model-item"><span>Volume piece</span><strong id="fm-volume">--</strong></div>
            <div class="fan-model-item"><span>Debit nominal</span><strong id="fm-airflow">--</strong></div>
            <div class="fan-model-item"><span>Vitesse anneau</span><strong id="fm-annulus">--</strong></div>
            <div class="fan-model-item"><span>Air ressenti</span><strong id="fm-occupied">--</strong></div>
            <div class="fan-model-item"><span>Aspiration</span><strong id="fm-aspiration">--</strong></div>
            <div class="fan-model-item"><span>Volumes/h</span><strong id="fm-recirculation">--</strong></div>
            <div class="fan-model-item"><span>Coeff. ressenti</span><strong id="fm-transfer">--</strong></div>
            <div class="fan-model-item"><span>Coeff. plafond</span><strong id="fm-aspiration-factor">--</strong></div>
            <div class="fan-model-item"><span>Source cmd</span><strong id="fm-command-source">--</strong></div>
            <div class="fan-model-item"><span>Relation</span><strong id="fm-command-relation">--</strong></div>
          </div>
        </div>
        <div class="fan-control" id="fan-control">
          <label><span id="fan-control-name">Ventilateur</span><strong id="fan-control-value">0</strong></label>
          <div class="instrument fan" id="fan-command-instrument">
            <span class="instrument-track"></span>
            <span class="zero-marker"></span>
            <input id="fan-command" type="range" min="-6" max="6" step="1" value="0">
            <div class="range-hints"><span>Aspiration</span><span>⏻</span><span>Soufflage</span></div>
          </div>
        </div>
        <div class="notice" id="notice"></div>
      </div>
    </aside>
  </main>
`;

const pSat = T => 6.112 * Math.exp((17.67 * T) / (T + 243.5));
const mixing = (T, rh, P = P0) => {
  const pv = pSat(T) * Math.max(0, Math.min(100, rh)) / 100;
  return 621.98 * pv / Math.max(P - pv, .01);
};
const dewPoint = (T, rh) => {
  const a = 17.67, b = 243.5;
  const ln = Math.log(Math.max(rh / 100, .001));
  const alpha = a * T / (b + T);
  return b * (alpha + ln) / (a - alpha - ln);
};
const wetBulb = (T, rh, P) => {
  const Td = dewPoint(T, rh);
  return T - (0.00066 * P / 10) * (T - Td) * (1 + 0.00115 * Td);
};
const enthalpy = (T, W) => 1.006 * T + W / 1000 * (2501 + 1.86 * T);
const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function hexToRgb(hex) {
  const clean = String(hex || "#ffffff").replace("#", "");
  const value = Number.parseInt(clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean, 16);
  if (!Number.isFinite(value)) return { r: 255, g: 255, b: 255 };
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
}

function polygonCentroid(poly) {
  if (!Array.isArray(poly) || poly.length < 3) return null;
  let area = 0, cx = 0, cy = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  area *= 0.5;
  if (Math.abs(area) < 1e-6) return null;
  return { t: cx / (6 * area), w: cy / (6 * area) };
}

function scalePolygon(poly, center, factor) {
  return poly.map(([t, w]) => [
    center.t + (t - center.t) * factor,
    center.w + (w - center.w) * factor
  ]);
}

function polygonContains(poly, point) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = ((yi > point.w) !== (yj > point.w)) &&
      point.t < (xj - xi) * (point.w - yi) / ((yj - yi) || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function scoreColor(score) {
  const s = clamp(score, 0, 100);
  const hue = 4 + s * 1.35;
  const light = 38 + s * .18;
  return `hsl(${hue} 78% ${light}%)`;
}

function scoreBgColor(score, alpha) {
  const s = clamp(score, 0, 100);
  const hue = 4 + s * 1.35;
  return `hsla(${hue} 78% 50% / ${alpha})`;
}

function ensurePlotly() {
  if (window.Plotly) return Promise.resolve(window.Plotly);
  if (!window.__donaPlotlyPromise) {
    window.__donaPlotlyPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = PLOTLY_URL;
      script.async = true;
      script.onload = () => resolve(window.Plotly);
      script.onerror = () => reject(new Error(`Unable to load ${PLOTLY_URL}`));
      document.head.appendChild(script);
    });
  }
  return window.__donaPlotlyPromise;
}

class DonaPsychroPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${css}</style>${template}`;
    this.state = {
      zones: true,
      trails: true,
      vectors: true,
      night: false,
      rangeMode: "auto",
      selected: "living",
      pressure: 1009,
      historyHours: 12,
      comfortBasisDays: 7,
      historyStatus: "pending",
      manualRange: { xMin: 16, xMax: 30, yMin: 2, yMax: 16 },
      outdoorSelected: new Set(CONFIG.rooms.filter(room => room.outdoor).map(room => room.id))
    };
    this.rooms = CONFIG.rooms.map(room => ({ ...room, t: NaN, rhValue: NaN, w: NaN, history: [] }));
    this.outdoorComfortHistory = [];
    this.comfortBasis = null;
    this._plotlyReady = false;
    this._historyTimer = 0;
    this._historyKey = "";
    this._comfortHistoryTimer = 0;
    this._comfortHistoryKey = "";
    this._bound = false;
    this._plotEventsBound = false;
    this._clampingPlot = false;
    this._lastTooltipModel = null;
    this._lastRanges = { x: [X_DEFAULT_MIN, X_MAX], y: [Y_MIN, Y_MAX] };
  }

  connectedCallback() {
    this.bind();
    ensurePlotly()
      .then(() => {
        this._plotlyReady = true;
        this.plot();
      })
      .catch(error => this.setNotice(error.message));
    this._clockTimer = window.setInterval(() => {
      this.$("clock").textContent = new Date().toLocaleTimeString("fr-FR");
    }, 1000);
  }

  disconnectedCallback() {
    window.clearInterval(this._clockTimer);
    window.clearTimeout(this._historyTimer);
    window.clearTimeout(this._comfortHistoryTimer);
  }

  set hass(hass) {
    this._hass = hass;
    this.applyHassState();
    this.scheduleHistoryLoad(false);
    this.scheduleComfortHistoryLoad(false);
    this.plot();
  }

  get hass() {
    return this._hass;
  }

  set panel(panel) {
    this._panel = panel;
    const hours = Number(panel?.config?.history_hours);
    if (Number.isFinite(hours)) {
      this.state.historyHours = Math.max(2, Math.min(24, hours));
      this.$("trail-hours").value = String(this.state.historyHours);
      this.$("label-trail").textContent = `${this.state.historyHours} h`;
    }
    const basisDays = Number(panel?.config?.comfort_basis_days);
    if (Number.isFinite(basisDays)) {
      this.state.comfortBasisDays = Math.max(1, Math.min(10, basisDays));
      this.$("comfort-basis-days").value = String(this.state.comfortBasisDays);
      this.$("label-comfort-basis").textContent = `${this.state.comfortBasisDays} j`;
    }
  }

  get panel() {
    return this._panel;
  }

  $(id) {
    return this.shadowRoot.getElementById(id);
  }

  bind() {
    if (this._bound) return;
    this._bound = true;
    this.shadowRoot.querySelectorAll(".toggle[data-toggle]").forEach(button => {
      button.addEventListener("click", () => {
        const key = button.dataset.toggle;
        this.state[key] = !this.state[key];
        button.classList.toggle("active", this.state[key]);
        this.plot();
      });
    });
    this.shadowRoot.querySelectorAll("[data-range]").forEach(button => {
      button.addEventListener("click", () => {
        this.state.rangeMode = button.dataset.range;
        this.shadowRoot.querySelectorAll("[data-range]").forEach(item => item.classList.toggle("active", item === button));
        this.updateManualRangeControls();
        this.plot();
      });
    });
    this.shadowRoot.querySelectorAll("[data-section-toggle]").forEach(button => {
      button.addEventListener("click", () => {
        const section = button.closest(".panel-section");
        section?.classList.toggle("collapsed");
      });
    });
    ["manual-x-min", "manual-x-max", "manual-y-min", "manual-y-max"].forEach(id => {
      this.$(id).addEventListener("input", () => {
        this.state.manualRange = this.normalizedManualRange();
        this.updateManualRangeControls();
        if (this.state.rangeMode === "manual") this.plot();
      });
    });
    this.$("trail-hours").addEventListener("input", event => {
      this.state.historyHours = Number(event.target.value);
      this.$("label-trail").textContent = `${this.state.historyHours} h`;
      this.scheduleHistoryLoad(true);
      this.plot();
    });
    this.$("comfort-basis-days").addEventListener("input", event => {
      this.state.comfortBasisDays = Number(event.target.value);
      this.$("label-comfort-basis").textContent = `${this.state.comfortBasisDays} j`;
      this.updateInstrumentControls();
      this.scheduleComfortHistoryLoad(true);
      this.plot();
    });
    this.$("fan-command").addEventListener("change", event => this.sendFanCommand(Number(event.target.value)));
    this.$("fan-command").addEventListener("input", event => this.updateFanDisplay(Number(event.target.value)));
    const chartWrap = this.shadowRoot.querySelector(".chart-wrap");
    chartWrap?.addEventListener("mousemove", event => this.updateChartTooltip(event), true);
    chartWrap?.addEventListener("pointermove", event => this.updateChartTooltip(event), true);
    chartWrap?.addEventListener("mouseleave", () => this.hideChartTooltip(), true);
    this.updateManualRangeControls();
    this.updateInstrumentControls();
  }

  normalizedManualRange() {
    let xMin = clamp(Number(this.$("manual-x-min").value), X_MIN, X_MAX - 1);
    let xMax = clamp(Number(this.$("manual-x-max").value), X_MIN + 1, X_MAX);
    let yMin = clamp(Number(this.$("manual-y-min").value), Y_MIN, Y_MAX - 1);
    let yMax = clamp(Number(this.$("manual-y-max").value), Y_MIN + 1, Y_MAX);
    if (xMax - xMin < 2) xMax = clamp(xMin + 2, X_MIN + 2, X_MAX);
    if (xMax - xMin < 2) xMin = clamp(xMax - 2, X_MIN, X_MAX - 2);
    if (yMax - yMin < 1.5) yMax = clamp(yMin + 1.5, Y_MIN + 1.5, Y_MAX);
    if (yMax - yMin < 1.5) yMin = clamp(yMax - 1.5, Y_MIN, Y_MAX - 1.5);
    return { xMin, xMax, yMin, yMax };
  }

  updateManualRangeControls() {
    const range = this.normalizedManualRange();
    this.state.manualRange = range;
    this.$("manual-x-min").value = String(range.xMin);
    this.$("manual-x-max").value = String(range.xMax);
    this.$("manual-y-min").value = String(range.yMin);
    this.$("manual-y-max").value = String(range.yMax);
    this.$("label-x-min").textContent = `${range.xMin.toFixed(1)} °C`;
    this.$("label-x-max").textContent = `${range.xMax.toFixed(1)} °C`;
    this.$("label-y-min").textContent = `${range.yMin.toFixed(1)} g/kg`;
    this.$("label-y-max").textContent = `${range.yMax.toFixed(1)} g/kg`;
    this.updateDualTrack("manual-x-dual", range.xMin, range.xMax, X_MIN, X_MAX);
    this.updateDualTrack("manual-y-dual", range.yMin, range.yMax, Y_MIN, Y_MAX);
    this.$("manual-range").classList.toggle("visible", this.state.rangeMode === "manual");
  }

  updateDualTrack(id, minValue, maxValue, min, max) {
    const el = this.$(id);
    if (!el) return;
    const left = clamp((minValue - min) / (max - min) * 100, 0, 100);
    const right = clamp(100 - (maxValue - min) / (max - min) * 100, 0, 100);
    el.style.setProperty("--fill-left", `${left}%`);
    el.style.setProperty("--fill-right", `${right}%`);
  }

  updateInstrumentControls() {
    const basis = this.$("comfort-basis-instrument");
    if (basis) {
      const value = Number(this.$("comfort-basis-days").value);
      const right = 100 - clamp((value - 1) / 9 * 100, 0, 100);
      basis.style.setProperty("--fill-left", "0%");
      basis.style.setProperty("--fill-right", `${right}%`);
    }
    const fan = this.$("fan-command-instrument");
    if (fan) {
      const signed = Number(this.$("fan-command").value);
      const left = signed < 0 ? clamp((signed + 6) / 12 * 100, 0, 50) : 50;
      const right = signed > 0 ? 100 - clamp((signed + 6) / 12 * 100, 50, 100) : 50;
      fan.style.setProperty("--fill-left", `${left}%`);
      fan.style.setProperty("--fill-right", `${right}%`);
    }
  }

  numericState(entityId) {
    const value = Number(this._hass?.states?.[entityId]?.state);
    return Number.isFinite(value) ? value : null;
  }

  entityText(entityId, digits = 1, unitFallback = "") {
    const entity = this._hass?.states?.[entityId];
    if (!entity) return "--";
    const value = Number(entity.state);
    const unit = entity.attributes?.unit_of_measurement || unitFallback;
    if (!Number.isFinite(value)) return entity.state || "--";
    return `${value.toFixed(digits)}${unit ? ` ${unit}` : ""}`;
  }

  applyHassState() {
    if (!this._hass) return;
    const pressure = this.numericState(CONFIG.pressureEntity);
    if (pressure !== null) this.state.pressure = pressure;
    this.rooms.forEach(room => {
      const tempEntity = this._hass.states?.[room.temp];
      const rhEntity = this._hass.states?.[room.rh];
      const t = this.numericState(room.temp);
      const rh = this.numericState(room.rh);
      if (t !== null) room.t = t;
      if (rh !== null) room.rhValue = rh;
      if (Number.isFinite(room.t) && Number.isFinite(room.rhValue)) {
        room.w = mixing(room.t, room.rhValue, this.state.pressure);
      }
      const rawUpdated = tempEntity?.last_changed || tempEntity?.last_updated || rhEntity?.last_changed || rhEntity?.last_updated;
      const updated = rawUpdated ? new Date(rawUpdated) : null;
      room.updatedLabel = updated && Number.isFinite(updated.getTime())
        ? updated.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
        : "inconnue";
    });
    this.$("label-pressure").textContent = `${this.state.pressure.toFixed(1)} hPa mesure`;
    this.$("status").textContent = "Home Assistant live";
  }

  selectedRoom() {
    return this.rooms.find(room => room.id === this.state.selected) || this.rooms[2];
  }

  outdoorVisible(room) {
    return !room?.outdoor || this.state.outdoorSelected.has(room.id);
  }

  selectedOutdoorRooms() {
    return this.rooms.filter(room => room.outdoor && this.outdoorVisible(room));
  }

  patio() {
    return this.rooms.find(room => room.outdoor) || this.rooms[0];
  }

  comfortModel(Text, P) {
    const Tc = 0.31 * Text + 17.8;
    const Tmin = Tc - 3.5;
    const Tmax = Tc + 3.5;
    const FS = (t, rh) => Math.min(mixing(t, rh, P), 16);
    const centerT = (Tmin + Tmax) / 2;
    const centerW = (FS(centerT, 20) + FS(centerT, 80)) / 2;
    return { Tc, Tmin, Tmax, centerT, centerW, FS };
  }

  comfortPolygon(model) {
    const pts = 72;
    const C = linspace(model.Tmin, model.Tmax - 2, pts).map(t => [t, model.FS(t, 80)]);
    C.push([model.Tmax, model.FS(model.Tmax, 50)]);
    linspace(model.Tmax, model.Tmin, pts).forEach(t => C.push([t, model.FS(t, 20)]));
    return C;
  }

  comfortPoint() {
    const patio = this.patio();
    if (this.comfortBasis && Number.isFinite(this.comfortBasis.t)) return this.comfortBasis;
    return { t: patio.t, rh: patio.rhValue, w: patio.w, source: "instantane patio" };
  }

  score(room, model, comfortPoly = null) {
    const dT = room.t - model.centerT;
    const dW = room.w - model.centerW;
    const distanceScore = Math.max(0, Math.min(100, 100 - Math.sqrt(dT * dT + (dW * 3) * (dW * 3)) / 8 * 100));
    if (!comfortPoly) return distanceScore;
    const inside = polygonContains(comfortPoly, room);
    return inside ? distanceScore : Math.min(64, distanceScore * .72);
  }

  zone(room, model, comfortPoly = null) {
    if (room.outdoor) return "air neuf";
    const poly = comfortPoly || this.comfortPolygon(model);
    if (polygonContains(poly, room)) return "confort";
    if (room.t > model.Tmax) return "chaud";
    if (room.t < model.Tmin) return "froid";
    if (room.w > model.FS(room.t, 80)) return "humide";
    if (room.w < model.FS(room.t, 20)) return "trop sec";
    return "hors confort";
  }

  actionFor(room, patio, model) {
    const z = this.zone(room, model);
    const cooler = patio.t + .7 < room.t;
    const drier = patio.w + .35 < room.w;
    if (room.outdoor) return ["Reference air neuf", "Patio: point de comparaison pour purge thermique et hygrique."];
    if ((z === "humide" || drier) && drier) return ["Purge hygrique ciblee", "Ouvrir le flux expose le plus sur, extraction douce, suivre la trajectoire vers le patio."];
    if ((z === "chaud" || cooler) && cooler) return ["Free cooling", "Ventilation traversante courte, proteger les facades exposees au soleil."];
    if (z === "froid") return ["Conserver chaleur", "Limiter ouverture, favoriser apports solaires ou chauffage doux surveille."];
    if (z === "confort" && this.score(room, model, this.comfortPolygon(model)) < 82) return ["Recentrer confort", "Brassage doux, verifier CO2/COV, garder une petite derive vers le centre."];
    return ["Maintenir", "Maison dans la zone de confort, surveillance simple."];
  }

  givoniPolygons(Text, P) {
    const m = this.comfortModel(Text, P);
    const pts = 72;
    const f = (t, hr) => mixing(t, hr, P);
    const F = (t, hr) => Math.min(mixing(t, hr, P), 16);
    const pv16 = 16 * P / (621.98 + 16);
    const ps80 = pv16 / .8;
    const y = Math.log(ps80 / 6.112);
    const tTrans = 243.5 * y / (17.67 - y);
    let shared = linspace(m.Tmax - 2, m.Tmin, pts);
    if (m.Tmin < tTrans && tTrans < m.Tmax - 2) shared = [...shared, tTrans].sort((a, b) => b - a);
    const top = shared.map(t => [t, F(t, 80)]);
    const C = this.comfortPolygon(m);
    const center = polygonCentroid(C);
    if (center) {
      m.centerT = center.t;
      m.centerW = center.w;
    }
    const V = [[m.Tmin, F(m.Tmin, 20)], [m.Tmin + 24, F(m.Tmin, 20)], [m.Tmin + 24, F(m.Tmin + 24, 20)], [m.Tmax + 13, F(m.Tmax - 2, 80)], [m.Tmax - 2, F(m.Tmax - 2, 80)]];
    linspace(m.Tmax - 2, m.Tmin, pts).forEach(t => V.push([t, F(t, 80)]));
    const VN = [[m.Tmin, F(m.Tmin, 20)], [m.Tmin, f(m.Tmin, 100)]];
    linspace(m.Tmin, m.Tmax, pts).forEach(t => VN.push([t, f(t, 100)]));
    VN.push([m.Tmax + 5, f(m.Tmax + 5, 50)], [m.Tmax + 5, F(m.Tmax + 5, 20)]);
    linspace(m.Tmax + 5, m.Tmin, pts).forEach(t => VN.push([t, F(t, 20)]));
    const M = [[m.Tmin, F(m.Tmin, 20)], [m.Tmin + 17, F(m.Tmin, 20)], [m.Tmin + 17, F(m.Tmin + 17, 30)], [m.Tmax + 8, F(m.Tmax - 2, 80)], ...top];
    const EC = [[m.Tmin, F(m.Tmin, 20)], [m.Tmin + 2.5 * F(m.Tmin, 20), 0], [m.Tmin + 21, 0], [m.Tmin + 21, F(m.Tmin + 21, 10)], [m.Tmin + 19, F(m.Tmin + 19, 20)], [m.Tmin + 16, F(m.Tmin + 16, 30)], ...top];
    return { C, V, VN, M, EC, model: m };
  }

  polyTrace(poly, name, fill, line) {
    const closed = [...poly, poly[0]];
    return {
      x: closed.map(p => p[0]), y: closed.map(p => p[1]),
      type: "scatter", mode: "lines", fill: "toself",
      fillcolor: fill, line: { color: line, width: name.includes("confort") ? 1.7 : 1 },
      name,
      hoverinfo: "skip",
      showlegend: false
    };
  }

  polygonShape(poly, fill, line, width = 1) {
    return {
      type: "path",
      path: this.svgPath(poly),
      xref: "x",
      yref: "y",
      layer: "below",
      fillcolor: fill,
      line: { color: line, width }
    };
  }

  svgPath(poly) {
    if (!poly?.length) return "";
    const [first, ...rest] = poly;
    return `M ${first[0]} ${first[1]} ${rest.map(p => `L ${p[0]} ${p[1]}`).join(" ")} Z`;
  }

  zoneHoverTrace(poly, name, color, text) {
    const center = polygonCentroid(poly) || { t: poly[0]?.[0] ?? 0, w: poly[0]?.[1] ?? 0 };
    const anchors = [
      center,
      ...scalePolygon(poly, center, .28).map(([t, w]) => ({ t, w })),
      ...scalePolygon(poly, center, .62).filter((_, index) => index % 3 === 0).map(([t, w]) => ({ t, w }))
    ];
    return {
      x: anchors.map(point => point.t),
      y: anchors.map(point => point.w),
      type: "scatter",
      mode: "markers",
      marker: { size: 18, color, opacity: .01, line: { width: 0 } },
      name,
      hovertemplate: `<b>${name}</b><br>${text}<extra></extra>`,
      showlegend: false
    };
  }

  comfortContourTraces(poly, model) {
    const center = { t: model.centerT, w: model.centerW };
    return [.34, .58, .78].map((factor, index) => {
      const scaled = scalePolygon(poly, center, factor);
      const closed = [...scaled, scaled[0]];
      const label = `${Math.round((1 - factor) * 100)}% du centre`;
      return {
        x: closed.map(p => p[0]),
        y: closed.map(p => p[1]),
        type: "scatter",
        mode: "lines",
        line: {
          color: `rgba(167,243,208,${[.42, .30, .20][index]})`,
          width: [1.45, 1.1, .9][index],
          dash: index === 0 ? "solid" : "dot",
          shape: "spline",
          smoothing: 1.1
        },
        name: label,
        hoverinfo: "skip",
        showlegend: false
      };
    });
  }

  compressTrail(points) {
    const sorted = points
      .filter(p => Number.isFinite(p.t) && Number.isFinite(p.w))
      .sort((a, b) => new Date(a.ts || 0) - new Date(b.ts || 0));
    if (sorted.length <= 2) return sorted;
    const clusters = [];
    sorted.forEach(point => {
      const last = clusters[clusters.length - 1];
      if (last && Math.abs(point.t - last.t) < .13 && Math.abs(point.w - last.w) < .09) {
        last.t = (last.t * last.count + point.t) / (last.count + 1);
        last.w = (last.w * last.count + point.w) / (last.count + 1);
        last.rh = (last.rh * last.count + point.rh) / (last.count + 1);
        last.count += 1;
        last.ts = point.ts || last.ts;
        last.hour = `${last.firstHour} → ${point.hour || last.hour}`;
      } else {
        clusters.push({ ...point, count: 1, firstHour: point.hour });
      }
    });
    return clusters.map(({ firstHour, ...point }) => point);
  }

  smoothTrail(points) {
    if (points.length < 4) return points;
    return points.map((point, index) => {
      if (index === 0 || index === points.length - 1) return point;
      const prev = points[index - 1];
      const next = points[index + 1];
      return {
        ...point,
        t: prev.t * .22 + point.t * .56 + next.t * .22,
        w: prev.w * .22 + point.w * .56 + next.w * .22
      };
    });
  }

  trailPointsForRoom(room) {
    const current = {
      t: room.t,
      w: room.w,
      rh: room.rhValue,
      ts: new Date().toISOString(),
      hour: room.updatedLabel || "maintenant"
    };
    const raw = [...(room.history || []), current];
    return this.smoothTrail(this.compressTrail(raw));
  }

  trailSegmentTraces(points, color, name, selected, dash = "solid") {
    if (points.length < 2) return [];
    const traces = [];
    const segmentCount = points.length - 1;
    for (let i = 0; i < segmentCount; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const ageRatio = segmentCount <= 1 ? 1 : (i + 1) / segmentCount;
      const alpha = (selected ? .20 : .08) + ageRatio * (selected ? .78 : .45);
      traces.push({
        x: [a.t, b.t],
        y: [a.w, b.w],
        customdata: [[a.hour, a.rh, a.count || 1], [b.hour, b.rh, b.count || 1]],
        type: "scatter",
        mode: "lines",
        line: {
          color: rgba(color, alpha),
          width: selected ? 3.2 : 2.05,
          shape: "spline",
          smoothing: 1.25,
          dash
        },
        name,
        hovertemplate: `<b>${name}</b><br>Mesure: %{customdata[0]}<br>T: %{x:.1f} °C<br>HA: %{y:.2f} g/kg<br>HR: %{customdata[1]:.0f} %<br>Mesures agregees: %{customdata[2]}<extra></extra>`,
        showlegend: false
      });
    }
    return traces;
  }

  comfortTrailTraces(patioHistory, pressure) {
    if (!Array.isArray(patioHistory) || patioHistory.length < 2) return [];
    const centers = this.compressTrail(patioHistory.map(point => {
      const m = this.comfortModel(point.t, pressure);
      const C = this.comfortPolygon(m);
      const center = polygonCentroid(C);
      return center ? {
        t: center.t,
        w: center.w,
        rh: point.rh,
        ts: point.ts,
        hour: point.hour,
        count: point.count || 1
      } : null;
    }).filter(Boolean));
    return this.trailSegmentTraces(centers, "#a7f3d0", "derive zone confort", false, "dot");
  }

  actionVectorTrace(room, target, title) {
    const selected = room.id === this.state.selected;
    return {
      x: [room.t, target.t],
      y: [room.w, target.w],
      type: "scatter",
      mode: "lines+markers",
      line: {
        color: rgba(room.color, selected ? .78 : .34),
        width: selected ? 2.3 : 1.35,
        dash: selected ? "solid" : "dot",
        shape: "spline",
        smoothing: .85
      },
      marker: {
        color: [rgba(room.color, selected ? .8 : .34), rgba(room.color, selected ? 1 : .55)],
        size: [2.5, selected ? 8 : 5],
        symbol: ["circle", "diamond"],
        line: { width: 0 }
      },
      name: `${room.name} - action`,
      customdata: [[room.name, title], [room.name, title]],
      hovertemplate: `<b>%{customdata[0]}</b><br>Action: %{customdata[1]}<br>Cible: %{x:.1f} °C / %{y:.2f} g/kg<extra></extra>`,
      showlegend: false
    };
  }

  humidityLabelTraces(P, ranges) {
    const xMin = ranges?.x?.[0] ?? X_MIN;
    const xMax = ranges?.x?.[1] ?? X_MAX;
    const yMin = ranges?.y?.[0] ?? Y_MIN;
    const yMax = ranges?.y?.[1] ?? Y_MAX;
    return Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map(rh => {
      const candidates = linspace(xMin + .5, xMax - .7, 180).filter(t => {
        const w = mixing(t, rh, P);
        return w >= yMin + .18 && w <= yMax - .18;
      });
      if (!candidates.length) return null;
      const labelT = candidates[candidates.length - 1];
      const labelW = mixing(labelT, rh, P);
      return {
        x: [labelT],
        y: [labelW],
        text: [`${rh}%`],
        type: "scatter",
        mode: "text",
        textposition: "middle left",
        textfont: { color: rh === 100 ? "rgba(226,232,240,.94)" : "rgba(203,213,225,.82)", size: 11 },
        hoverinfo: "skip",
        showlegend: false
      };
    }).filter(Boolean);
  }

  rangesFor(mode, model) {
    if (mode === "full") return { x: [X_DEFAULT_MIN, X_MAX], y: [Y_MIN, Y_MAX] };
    if (mode === "manual") {
      const r = this.state.manualRange;
      return { x: [r.xMin, r.xMax], y: [r.yMin, r.yMax] };
    }
    if (mode === "comfort") {
      return {
        x: [Math.max(X_MIN, model.Tmin - 3), Math.min(X_MAX, model.Tmax + 7)],
        y: [Math.max(0, model.centerW - 5), Math.min(Y_MAX, model.centerW + 8)]
      };
    }
    const sourceRooms = mode === "selected"
      ? [this.selectedRoom(), ...this.selectedOutdoorRooms()].filter(Boolean)
      : this.rooms.filter(room => !room.outdoor || this.outdoorVisible(room));
    const points = [];
    sourceRooms.forEach(room => {
      if (Number.isFinite(room.t) && Number.isFinite(room.w)) points.push([room.t, room.w]);
      if (this.state.trails) room.history.forEach(point => points.push([point.t, point.w]));
    });
    points.push([model.Tmin, model.FS(model.Tmin, 20)], [model.Tmax, model.FS(model.Tmax, 80)]);
    points.push([model.centerT, model.centerW]);
    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    const padX = mode === "selected" ? 2.6 : 3.2;
    const padY = mode === "selected" ? 1.6 : 2.2;
    return {
      x: [Math.max(X_MIN, Math.min(...xs) - padX), Math.min(X_MAX, Math.max(...xs) + padX)],
      y: [Math.max(0, Math.min(...ys) - padY), Math.min(Y_MAX, Math.max(...ys) + padY)]
    };
  }

  plot() {
    if (!this._plotlyReady || !window.Plotly) return;
    const validRooms = this.rooms.filter(room => Number.isFinite(room.t) && Number.isFinite(room.rhValue));
    if (validRooms.length < 2) return;
    this.rooms.forEach(room => { room.w = mixing(room.t, room.rhValue, this.state.pressure); });
    const P = this.state.pressure;
    const patio = this.patio();
    const comfort = this.comfortPoint();
    const { C, V, VN, M, EC, model } = this.givoniPolygons(comfort.t, P);
    const ranges = this.rangesFor(this.state.rangeMode, model);
    this._lastRanges = ranges;
    const traces = [];
    const tempRange = linspace(X_MIN, X_MAX, 420);

    if (this.comfortBasis && Number.isFinite(this.comfortBasis.t)) {
      this.$("label-comfort-basis").textContent = `${this.state.comfortBasisDays} j · ${this.comfortBasis.t.toFixed(1)} °C`;
    } else {
      this.$("label-comfort-basis").textContent = `${this.state.comfortBasisDays} j · instant.`;
    }

    if (this.state.zones) {
      traces.push(this.polyTrace(V, "Ventilation nocturne", "rgba(14,116,144,.055)", "rgba(125,211,252,.34)"));
      traces.push(this.polyTrace(VN, "Ventilation naturelle", "rgba(37,99,235,.055)", "rgba(96,165,250,.34)"));
      traces.push(this.polyTrace(M, "Inertie thermique", "rgba(146,64,14,.05)", "rgba(245,158,11,.30)"));
      traces.push(this.polyTrace(EC, "Rafraichissement evaporatif", "rgba(88,28,135,.052)", "rgba(167,139,250,.32)"));
      traces.push(this.polyTrace(C, "Zone de confort adaptatif", "rgba(20,83,45,.30)", "rgba(34,197,94,.70)"));
      traces.push(...this.comfortContourTraces(C, model));
      traces.push(this.zoneHoverTrace(C, "Zone de confort adaptatif", "#34d399", `Base exterieure: ${comfort.source || "patio"}<br>Centre: ${model.centerT.toFixed(1)} °C / ${model.centerW.toFixed(2)} g/kg`));
      traces.push(this.zoneHoverTrace(VN, "Ventilation naturelle", "#60a5fa", "Domaine bioclimatique indicatif"));
      traces.push(this.zoneHoverTrace(V, "Ventilation nocturne", "#7dd3fc", "Domaine bioclimatique indicatif"));
    }

    for (let rh = 10; rh <= 100; rh += 10) {
      const x = [], y = [];
      tempRange.forEach(t => {
        const w = mixing(t, rh, P);
        if (w <= Y_MAX) { x.push(t); y.push(w); }
      });
      traces.push({
        x, y, type: "scatter", mode: "lines",
        line: { color: rh === 100 ? "rgba(226,232,240,.82)" : "rgba(226,232,240,.20)", width: rh === 100 ? 1.5 : .8 },
        showlegend: false, hoverinfo: "skip"
      });
    }
    traces.push(...this.humidityLabelTraces(P, ranges));

    if (this.state.trails) traces.push(...this.comfortTrailTraces(this.outdoorComfortHistory, P));

    this.rooms.forEach(room => {
      if (room.outdoor && !this.outdoorVisible(room)) return;
      if (this.state.trails && room.history.length > 1) {
        const trail = this.trailPointsForRoom(room);
        traces.push(...this.trailSegmentTraces(
          trail,
          room.color,
          `${room.name} - trainee`,
          room.id === this.state.selected
        ));
      }
      traces.push({
        x: [room.t], y: [room.w], type: "scatter", mode: "markers",
        marker: {
          color: room.color,
          size: room.id === this.state.selected ? 7.4 : 5.2,
          symbol: "circle",
          opacity: room.outdoor ? .78 : room.id === this.state.selected ? 1 : .92,
          line: { width: 0 }
        },
        name: room.name,
        showlegend: true,
        hovertemplate: `<b>${room.name}</b><br>Derniere mesure: ${room.updatedLabel || "inconnue"}<br>T: %{x:.1f} °C<br>HA: %{y:.2f} g/kg<br>HR: ${room.rhValue.toFixed(0)} %<br>Zone: ${this.zone(room, model, C)}<extra></extra>`
      });
    });

    if (this.state.vectors) {
      this.rooms.filter(r => !r.outdoor).forEach(room => {
        const [title] = this.actionFor(room, patio, model);
        const target = title.includes("Purge") || title.includes("cooling")
          ? { t: patio.t, w: patio.w }
          : { t: model.centerT, w: model.centerW };
        traces.push(this.actionVectorTrace(room, target, title));
      });
    }

    this._lastTooltipModel = { model, C, V, VN, M, EC, comfort };

    window.Plotly.react(this.$("chart"), traces, {
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      dragmode: "pan",
      margin: { ...PLOT_MARGIN },
      xaxis: {
        range: ranges.x, dtick: 1, zeroline: false,
        gridcolor: "rgba(226,232,240,.10)", linecolor: "rgba(226,232,240,.35)",
        tickfont: { color: "#9fb2ba", size: 11 },
        automargin: true,
        constrain: "domain",
        minallowed: X_MIN,
        maxallowed: X_MAX
      },
      yaxis: {
        range: ranges.y, dtick: 1, zeroline: false,
        gridcolor: "rgba(226,232,240,.10)", linecolor: "rgba(226,232,240,.35)",
        tickfont: { color: "#9fb2ba", size: 11 },
        side: "right",
        automargin: true,
        constrain: "domain",
        minallowed: Y_MIN,
        maxallowed: Y_MAX
      },
      legend: {
        x: .01, y: .99, bgcolor: "rgba(8,16,22,.58)",
        bordercolor: "rgba(226,232,240,.14)", borderwidth: 1,
        font: { color: "#9fb2ba", size: 11 },
        orientation: "h",
        itemsizing: "constant"
      },
      showlegend: true,
      hovermode: "closest",
      hoverdistance: 42,
      spikedistance: -1,
      hoverlabel: {
        bgcolor: "rgba(8,16,22,.76)",
        bordercolor: "rgba(226,232,240,.20)",
        font: { color: "#f8fafc", size: 12 }
      },
      font: { color: "#edf7f6" }
    }, {
      responsive: true,
      displayModeBar: false,
      scrollZoom: true,
      doubleClick: "reset",
      modeBarButtonsToRemove: ["lasso2d", "select2d"]
    });
    this.renderSide(model, patio);
    this.bindPlotEvents();
    this.renderHitMarkers();
    window.setTimeout(() => this.renderHitMarkers(), 250);
  }

  bindPlotEvents() {
    const chart = this.$("chart");
    if (!chart || this._plotEventsBound) return;
    this._plotEventsBound = true;
    chart.on("plotly_relayout", event => {
      if (this._clampingPlot || !event) return;
      if ("xaxis.range[0]" in event && "xaxis.range[1]" in event) {
        this._lastRanges.x = [Number(event["xaxis.range[0]"]), Number(event["xaxis.range[1]"])];
      }
      if ("yaxis.range[0]" in event && "yaxis.range[1]" in event) {
        this._lastRanges.y = [Number(event["yaxis.range[0]"]), Number(event["yaxis.range[1]"])];
      }
      window.requestAnimationFrame(() => this.renderHitMarkers());
      if (
        "xaxis.range[0]" in event || "xaxis.range[1]" in event ||
        "yaxis.range[0]" in event || "yaxis.range[1]" in event ||
        event["xaxis.autorange"] || event["yaxis.autorange"]
      ) {
        window.requestAnimationFrame(() => this.clampPlotRanges());
      }
    });
    chart.on("plotly_doubleclick", () => {
      window.requestAnimationFrame(() => this.plot());
      return false;
    });
  }

  chartCoordinates(event) {
    const chart = this.$("chart");
    const ranges = this._lastRanges;
    if (!chart || !ranges?.x || !ranges?.y) return null;
    const rect = chart.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const plotW = Math.max(1, rect.width - PLOT_MARGIN.l - PLOT_MARGIN.r);
    const plotH = Math.max(1, rect.height - PLOT_MARGIN.t - PLOT_MARGIN.b);
    const plotX = px - PLOT_MARGIN.l;
    const plotY = py - PLOT_MARGIN.t;
    if (plotX < -8 || plotY < -8 || plotX > plotW + 8 || plotY > plotH + 8) return null;
    const xSpan = ranges.x[1] - ranges.x[0];
    const ySpan = ranges.y[1] - ranges.y[0];
    return {
      px,
      py,
      t: ranges.x[0] + (plotX / plotW) * xSpan,
      w: ranges.y[1] - (plotY / plotH) * ySpan,
      plotW,
      plotH
    };
  }

  nearestTooltipRoom(coords) {
    let best = null;
    this.rooms
      .filter(room => Number.isFinite(room.t) && Number.isFinite(room.w) && (!room.outdoor || this.outdoorVisible(room)))
      .forEach(room => {
        const ranges = this._lastRanges;
        const px = PLOT_MARGIN.l + (room.t - ranges.x[0]) / (ranges.x[1] - ranges.x[0]) * coords.plotW;
        const py = PLOT_MARGIN.t + (ranges.y[1] - room.w) / (ranges.y[1] - ranges.y[0]) * coords.plotH;
        const dist = Math.hypot(coords.px - px, coords.py - py);
        if (!best || dist < best.dist) best = { room, dist, px, py };
      });
    return best && best.dist <= 18 ? best : null;
  }

  zoneTooltip(coords) {
    const m = this._lastTooltipModel;
    if (!m) return null;
    const point = { t: coords.t, w: coords.w };
    const zones = [
      ["Zone de confort adaptatif", m.C, `Base exterieure: ${m.comfort?.source || "patio"}<br>Centre: ${m.model.centerT.toFixed(1)} °C / ${m.model.centerW.toFixed(2)} g/kg`],
      ["Ventilation naturelle", m.VN, "Domaine indicatif: ouvrir si l'air exterieur rapproche la piece du centre."],
      ["Ventilation nocturne", m.V, "Domaine indicatif: purge thermique courte si l'exterieur est favorable."],
      ["Inertie thermique", m.M, "Domaine indicatif: proteger les apports et utiliser la masse thermique."],
      ["Rafraichissement evaporatif", m.EC, "Domaine indicatif: strategie hygrique a valider selon l'humidite reelle."]
    ];
    const zone = zones.find(([, poly]) => polygonContains(poly, point));
    if (!zone) return null;
    return {
      title: zone[0],
      html: `${zone[2]}<br><span>${coords.t.toFixed(1)} °C · ${coords.w.toFixed(2)} g/kg</span>`
    };
  }

  dataToChartPixel(t, w) {
    const chart = this.$("chart");
    const ranges = this._lastRanges;
    if (!chart || !ranges?.x || !ranges?.y) return null;
    const rect = chart.getBoundingClientRect();
    const plotW = Math.max(1, rect.width - PLOT_MARGIN.l - PLOT_MARGIN.r);
    const plotH = Math.max(1, rect.height - PLOT_MARGIN.t - PLOT_MARGIN.b);
    return {
      x: PLOT_MARGIN.l + (t - ranges.x[0]) / (ranges.x[1] - ranges.x[0]) * plotW,
      y: PLOT_MARGIN.t + (ranges.y[1] - w) / (ranges.y[1] - ranges.y[0]) * plotH
    };
  }

  markerTooltip(marker, title, html) {
    const tooltip = this.$("chart-tooltip");
    const wrap = this.shadowRoot.querySelector(".chart-wrap");
    if (!tooltip || !wrap) return;
    const markerRect = marker.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    const x = clamp(markerRect.left + markerRect.width / 2 - wrapRect.left, 96, Math.max(96, wrapRect.width - 96));
    const y = clamp(markerRect.top + markerRect.height / 2 - wrapRect.top, 42, Math.max(42, wrapRect.height - 12));
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
    tooltip.innerHTML = `<b>${title}</b>${html}`;
    tooltip.classList.add("visible");
  }

  renderHitMarkers() {
    const layer = this.$("chart-hit-layer");
    if (!layer) return;
    layer.innerHTML = "";
    const addMarker = (point, className, title, html) => {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
      const marker = document.createElement("div");
      marker.className = `hit-marker ${className || ""}`;
      marker.style.left = `${point.x}px`;
      marker.style.top = `${point.y}px`;
      marker.addEventListener("mouseenter", () => this.markerTooltip(marker, title, html));
      marker.addEventListener("mousemove", () => this.markerTooltip(marker, title, html));
      marker.addEventListener("mouseleave", () => this.hideChartTooltip());
      layer.appendChild(marker);
    };
    this.rooms
      .filter(room => Number.isFinite(room.t) && Number.isFinite(room.w) && (!room.outdoor || this.outdoorVisible(room)))
      .forEach(room => {
        addMarker(
          this.dataToChartPixel(room.t, room.w),
          "room",
          room.name,
          `Derniere mesure: ${room.updatedLabel || "inconnue"}<br><span>${room.t.toFixed(1)} °C · ${room.w.toFixed(2)} g/kg · HR ${room.rhValue.toFixed(0)} %</span>`
        );
      });
    if (!this.state.zones || !this._lastTooltipModel) return;
    const m = this._lastTooltipModel;
    [
      ["Zone de confort adaptatif", m.C, `Base exterieure: ${m.comfort?.source || "patio"}<br><span>Centre ${m.model.centerT.toFixed(1)} °C · ${m.model.centerW.toFixed(2)} g/kg</span>`],
      ["Ventilation naturelle", m.VN, "<span>Domaine indicatif de ventilation naturelle.</span>"],
      ["Ventilation nocturne", m.V, "<span>Domaine indicatif de purge thermique nocturne.</span>"],
      ["Inertie thermique", m.M, "<span>Domaine indicatif lie a la masse thermique.</span>"],
      ["Rafraichissement evaporatif", m.EC, "<span>Domaine indicatif a valider selon l'humidite.</span>"]
    ].forEach(([title, poly, html]) => {
      const center = polygonCentroid(poly);
      if (center) addMarker(this.dataToChartPixel(center.t, center.w), "zone", title, html);
    });
  }

  updateChartTooltip(event) {
    const tooltip = this.$("chart-tooltip");
    const coords = this.chartCoordinates(event);
    if (!tooltip || !coords) {
      this.hideChartTooltip();
      return;
    }
    const nearest = this.nearestTooltipRoom(coords);
    let content = null;
    if (nearest) {
      const { room } = nearest;
      content = {
        title: room.name,
        html: `Derniere mesure: ${room.updatedLabel || "inconnue"}<br><span>${room.t.toFixed(1)} °C · ${room.w.toFixed(2)} g/kg · HR ${room.rhValue.toFixed(0)} %</span>`
      };
    } else if (this.state.zones) {
      content = this.zoneTooltip(coords);
    }
    if (!content) {
      this.hideChartTooltip();
      return;
    }
    const wrap = this.shadowRoot.querySelector(".chart-wrap");
    const wrapRect = wrap.getBoundingClientRect();
    const x = clamp(event.clientX - wrapRect.left, 96, Math.max(96, wrapRect.width - 96));
    const y = clamp(event.clientY - wrapRect.top, 42, Math.max(42, wrapRect.height - 12));
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
    tooltip.innerHTML = `<b>${content.title}</b>${content.html}`;
    tooltip.classList.add("visible");
  }

  hideChartTooltip() {
    this.$("chart-tooltip")?.classList.remove("visible");
  }

  clampPlotRanges() {
    const chart = this.$("chart");
    const layout = chart?._fullLayout;
    if (!layout?.xaxis?.range || !layout?.yaxis?.range || !window.Plotly) return;
    const xRange = this.clampedRange(layout.xaxis.range, X_MIN, X_MAX, 2);
    const yRange = this.clampedRange(layout.yaxis.range, Y_MIN, Y_MAX, 1.5);
    const same =
      Math.abs(xRange[0] - layout.xaxis.range[0]) < .001 &&
      Math.abs(xRange[1] - layout.xaxis.range[1]) < .001 &&
      Math.abs(yRange[0] - layout.yaxis.range[0]) < .001 &&
      Math.abs(yRange[1] - layout.yaxis.range[1]) < .001;
    if (same) return;
    this._clampingPlot = true;
    window.Plotly.relayout(chart, {
      "xaxis.range": xRange,
      "yaxis.range": yRange
    }).finally(() => {
      this._clampingPlot = false;
    });
  }

  clampedRange(range, min, max, minSpan) {
    let low = Number(range[0]);
    let high = Number(range[1]);
    if (!Number.isFinite(low) || !Number.isFinite(high) || high <= low) return [min, max];
    const span = Math.max(high - low, minSpan);
    if (span >= max - min) return [min, max];
    low = clamp(low, min, max - span);
    high = low + span;
    if (high > max) {
      high = max;
      low = high - span;
    }
    return [low, high];
  }

  renderRooms(model) {
    const list = this.$("room-list");
    list.innerHTML = "";
    const comfortPoly = this.comfortPolygon(model);
    this.rooms
      .filter(room => !room.outdoor && Number.isFinite(room.t) && Number.isFinite(room.rhValue))
      .map(room => ({ room, score: Math.round(this.score(room, model, comfortPoly)) }))
      .sort((a, b) => b.score - a.score)
      .forEach(({ room, score }) => {
      const z = this.zone(room, model, comfortPoly);
      const color = scoreColor(score);
      const node = document.createElement("div");
      node.className = `room ${room.id === this.state.selected ? "selected" : ""}`;
      node.title = `${room.name} - ${z} - score ${score} - ${room.t.toFixed(1)} °C / ${room.rhValue.toFixed(0)} %`;
      node.innerHTML = `<i class="swatch" style="color:${room.color};background:${room.color}"></i>
        <div><b>${room.name}</b><span>${room.t.toFixed(1)} °C · ${room.rhValue.toFixed(0)} % · ${z}</span></div>
        <div class="score" style="color:${color};background:${scoreBgColor(score, .13)};border-color:${scoreBgColor(score, .34)}">${score}</div>`;
      node.addEventListener("click", () => {
        this.state.selected = room.id;
        this.plot();
      });
      list.appendChild(node);
    });
    this.renderOutdoorRooms();
  }

  renderOutdoorRooms() {
    const zone = this.$("outdoor-zone");
    const list = this.$("outdoor-list");
    zone.classList.remove("hidden");
    list.innerHTML = "";
    this.rooms
      .filter(room => room.outdoor && Number.isFinite(room.t) && Number.isFinite(room.rhValue))
      .forEach(room => {
        const visible = this.outdoorVisible(room);
        const node = document.createElement("div");
        node.className = `room ${visible ? "selected" : "outdoor-muted"}`;
        node.title = `${room.name} - ${visible ? "visible" : "masque"} - air exterieur - ${room.t.toFixed(1)} °C / ${room.rhValue.toFixed(0)} %`;
        node.innerHTML = `<i class="swatch" style="color:${room.color};background:${room.color}"></i>
          <div><b>${room.name}</b><span>${room.t.toFixed(1)} °C · ${room.rhValue.toFixed(0)} % · air exterieur</span></div>
          <div class="score" style="color:#7dd3fc;background:rgba(125,211,252,.12);border-color:rgba(125,211,252,.32)">air</div>`;
        node.addEventListener("click", () => {
          if (this.state.outdoorSelected.has(room.id)) {
            this.state.outdoorSelected.delete(room.id);
          } else {
            this.state.outdoorSelected.add(room.id);
          }
          this.plot();
        });
        list.appendChild(node);
      });
  }

  renderSide(model, patio) {
    this.renderRooms(model);
    const room = this.selectedRoom();
    const [title, detail] = this.actionFor(room, patio, model);
    const comfortPoly = this.comfortPolygon(model);
    const selectedScore = Math.round(this.score(room, model, comfortPoly));
    this.$("selected-title").textContent = room.name;
    this.$("selected-subtitle").textContent = room.outdoor
      ? "reference air exterieur"
      : `${this.zone(room, model, comfortPoly)} · score ${selectedScore}`;
    this.$("m-temp").textContent = `${room.t.toFixed(1)} °C`;
    this.$("m-rh").textContent = `${room.rhValue.toFixed(0)} %`;
    this.$("m-ha").textContent = `${room.w.toFixed(2)} g/kg`;
    this.$("m-h").textContent = `${enthalpy(room.t, room.w).toFixed(1)}`;
    this.$("m-dew").textContent = `${dewPoint(room.t, room.rhValue).toFixed(1)} °C`;
    this.$("m-wet").textContent = `${wetBulb(room.t, room.rhValue, this.state.pressure).toFixed(1)} °C`;
    this.$("action-title").textContent = title;
    this.$("action-detail").textContent = detail;
    const occupied = this.rooms.filter(r => !r.outdoor && Number.isFinite(r.w));
    const avg = occupied.reduce((acc, r) => acc + this.score(r, model, comfortPoly), 0) / Math.max(1, occupied.length);
    this.$("global-score").textContent = `Score ${Math.round(avg)}`;
    this.renderFanModel();
    this.renderFanControl();
    this.renderHitMarkers();
    window.setTimeout(() => this.renderHitMarkers(), 250);
  }

  renderFanModel() {
    const room = this.selectedRoom();
    const model = room.fanModel;
    const panel = this.$("fan-model");
    if (!model) {
      panel.classList.remove("visible");
      return;
    }
    panel.classList.add("visible");
    const signed = this.numericState(model.signed) ?? this.numericState(room.fanCommand) ?? 0;
    const recirculationEntity = signed < 0 ? model.aspirationRecirculation : model.blowRecirculation;
    this.$("fm-volume").textContent = this.entityText(model.volume, 1);
    this.$("fm-airflow").textContent = this.entityText(model.nominalAirflow, 0);
    this.$("fm-annulus").textContent = this.entityText(model.annulusAirSpeed, 2);
    this.$("fm-occupied").textContent = this.entityText(model.occupiedAirSpeed, 2);
    this.$("fm-aspiration").textContent = this.entityText(model.aspirationMixing, 0);
    this.$("fm-recirculation").textContent = this.entityText(recirculationEntity, 0);
    this.$("fm-transfer").textContent = this.entityText(model.transferFactor, 2);
    this.$("fm-aspiration-factor").textContent = this.entityText(model.aspirationFactor, 2);
    this.$("fm-command-source").textContent = this.entityText(model.commandSource, 0);
    this.$("fm-command-relation").textContent = this.entityText(model.commandRelation, 0);
  }

  renderFanControl() {
    const room = this.selectedRoom();
    const control = this.$("fan-control");
    if (!room.fanCommand) {
      control.classList.remove("visible");
      return;
    }
    const actual = room.fanModel ? this.numericState(room.fanModel.signed) : null;
    const command = this.numericState(room.fanCommand);
    const signed = Math.max(-6, Math.min(6, actual ?? command ?? 0));
    control.classList.add("visible");
    this.$("fan-control-name").textContent = `Ventilateur ${room.name}`;
    this.$("fan-command").value = String(Math.round(signed));
    this.updateFanDisplay(signed);
  }

  updateFanDisplay(value) {
    const signed = Math.round(Math.max(-6, Math.min(6, Number(value))));
    this.$("fan-command").value = String(signed);
    this.$("fan-control-value").textContent =
      signed === 0 ? "0 arret" : `${signed > 0 ? "+" : ""}${signed} ${signed > 0 ? "souffle vie" : "aspiration"}`;
    this.updateInstrumentControls();
  }

  sendFanCommand(value) {
    const room = this.selectedRoom();
    if (!room.fanCommand || !this._hass) return;
    const signed = Math.round(Math.max(-6, Math.min(6, Number(value))));
    this.updateFanDisplay(signed);
    const registerIntent = room.fanRoomKey
      ? this._hass.callService("script", "dona_register_fan_command_intent", {
          room: room.fanRoomKey,
          signed_speed: signed,
          source: "dona_panel",
          reason: `panel slider ${room.name}`
        })
      : Promise.resolve();
    registerIntent.then(() => this._hass.callService("input_number", "set_value", {
      entity_id: room.fanCommand,
      value: signed
    })).then(() => {
      this.setNotice(`Commande ${room.name}: ${signed > 0 ? "+" : ""}${signed}`);
    }).catch(error => {
      this.setNotice(`Erreur commande ventilateur: ${error.message || error}`);
    });
  }

  setNotice(message) {
    this.$("notice").textContent = message || "";
  }

  scheduleHistoryLoad(force) {
    if (!this._hass?.callWS) return;
    const key = `${this.state.historyHours}:${CONFIG.rooms.map(room => `${room.temp}|${room.rh}`).join(",")}`;
    if (!force && key === this._historyKey && this.rooms.some(room => room.history.length)) return;
    this._historyKey = key;
    window.clearTimeout(this._historyTimer);
    this._historyTimer = window.setTimeout(() => this.loadHistory(), force ? 80 : 900);
  }

  scheduleComfortHistoryLoad(force) {
    if (!this._hass?.callWS) return;
    const patio = this.patio();
    const key = `${this.state.comfortBasisDays}:${patio.temp}|${patio.rh}`;
    if (!force && key === this._comfortHistoryKey && this.comfortBasis) return;
    this._comfortHistoryKey = key;
    window.clearTimeout(this._comfortHistoryTimer);
    this._comfortHistoryTimer = window.setTimeout(() => this.loadComfortHistory(), force ? 120 : 1200);
  }

  async loadHistory() {
    if (!this._hass?.callWS) return;
    const end = new Date();
    const start = new Date(end.getTime() - this.state.historyHours * 3600 * 1000);
    const entityIds = CONFIG.rooms.flatMap(room => [room.temp, room.rh]);
    try {
      this.setNotice("Chargement historique HA...");
      const response = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        entity_ids: entityIds,
        minimal_response: false,
        no_attributes: true,
        significant_changes_only: false
      });
      const byEntity = this.normalizeHistory(response, entityIds);
      this.rooms.forEach(room => {
        room.history = this.combineHistory(byEntity[room.temp] || [], byEntity[room.rh] || []);
      });
      this.setNotice(`Historique HA: ${this.state.historyHours} h`);
      this.plot();
    } catch (error) {
      this.rooms.forEach(room => { room.history = []; });
      this.setNotice(`Historique indisponible: ${error.message || error}`);
      this.plot();
    }
  }

  async loadComfortHistory() {
    if (!this._hass?.callWS) return;
    const patio = this.patio();
    const end = new Date();
    const start = new Date(end.getTime() - this.state.comfortBasisDays * 24 * 3600 * 1000);
    const entityIds = [patio.temp, patio.rh];
    try {
      const response = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        entity_ids: entityIds,
        minimal_response: false,
        no_attributes: true,
        significant_changes_only: false
      });
      const byEntity = this.normalizeHistory(response, entityIds);
      const points = this.combineHistory(byEntity[patio.temp] || [], byEntity[patio.rh] || []);
      this.outdoorComfortHistory = points;
      if (points.length) {
        const avgT = points.reduce((sum, point) => sum + point.t, 0) / points.length;
        const avgRh = points.reduce((sum, point) => sum + point.rh, 0) / points.length;
        this.comfortBasis = {
          t: avgT,
          rh: avgRh,
          w: mixing(avgT, avgRh, this.state.pressure),
          count: points.length,
          source: `${this.state.comfortBasisDays} j glissants`
        };
      } else {
        this.comfortBasis = null;
      }
      this.plot();
    } catch (error) {
      this.outdoorComfortHistory = [];
      this.comfortBasis = null;
      this.setNotice(`Base confort exterieure indisponible: ${error.message || error}`);
      this.plot();
    }
  }

  normalizeHistory(response, entityIds) {
    const byEntity = {};
    entityIds.forEach(id => { byEntity[id] = []; });
    if (Array.isArray(response)) {
      if (Array.isArray(response[0])) {
        response.forEach((series, index) => {
          const entityId = entityIds[index];
          if (entityId) byEntity[entityId] = series;
        });
      } else {
        response.forEach(item => {
          const entityId = item.entity_id;
          if (entityId && byEntity[entityId]) byEntity[entityId].push(item);
        });
      }
    } else if (response && typeof response === "object") {
      Object.entries(response).forEach(([entityId, series]) => {
        if (byEntity[entityId] && Array.isArray(series)) byEntity[entityId] = series;
      });
    }
    return byEntity;
  }

  historyValue(record) {
    const value = Number(record?.state ?? record?.s);
    const rawTime = record?.last_changed ?? record?.last_updated ?? record?.lc ?? record?.lu;
    let time = rawTime instanceof Date ? rawTime : new Date(rawTime);
    if (typeof rawTime === "number") time = new Date(rawTime > 1e12 ? rawTime : rawTime * 1000);
    return Number.isFinite(value) && Number.isFinite(time.getTime()) ? { value, time } : null;
  }

  combineHistory(tempSeries, rhSeries) {
    const temps = tempSeries.map(record => this.historyValue(record)).filter(Boolean);
    const rhs = rhSeries.map(record => this.historyValue(record)).filter(Boolean);
    const points = [];
    let rhIndex = 0;
    temps.forEach(temp => {
      while (rhIndex + 1 < rhs.length && rhs[rhIndex + 1].time <= temp.time) rhIndex += 1;
      const candidates = [rhs[rhIndex], rhs[rhIndex + 1]].filter(Boolean);
      const nearest = candidates.sort((a, b) => Math.abs(a.time - temp.time) - Math.abs(b.time - temp.time))[0];
      if (!nearest || Math.abs(nearest.time - temp.time) > 10 * 60 * 1000) return;
      points.push({
        t: temp.value,
        rh: nearest.value,
        w: mixing(temp.value, nearest.value, this.state.pressure),
        ts: temp.time.toISOString(),
        hour: temp.time.toLocaleString("fr-FR", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })
      });
    });
    return points;
  }
}

const PANEL_ELEMENT_NAME = "dona-psychro-panel-v202606072039";
if (!customElements.get(PANEL_ELEMENT_NAME)) {
  customElements.define(PANEL_ELEMENT_NAME, DonaPsychroPanel);
}
window.DonaPsychroPanel = { config: CONFIG, element: PANEL_ELEMENT_NAME };
