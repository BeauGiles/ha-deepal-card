import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { build } from "../scripts/build.mjs";

const at = (path) => new URL(`../${path}`, import.meta.url);

// The helpers live inside the card's closure, so load them from their source files.
const source = readdirSync(at("src"))
  .filter((name) => /^[0-3]\d-.*\.js$/.test(name))
  .sort()
  .map((name) => readFileSync(at(`src/${name}`), "utf8"))
  .join("")
  .replace("(() => {", "");
const card = new Function(`${source}
return { chargeAnimation, statusButtonShown, parseControls, parseTiles, resolveActiveTiles, parkedInfo, translate, offlineSince, awakeSaysAsleep, stepNumber, nextLevel,
  customItems, customService, editorSchema, isMoving, deriveVehicleStatus, isOldAddress, anchorDeviceId, carAnchor, formatChargingStatus, layoutMode, esc };`)();

const state = (value, attributes = {}) => ({ state: value, attributes });
const hass = { locale: { language: "en-AU", time_format: "12" } };
const away = state("not_home", { latitude: -33.8, longitude: 151.2 });
const street = state("25 Martin Place, Sydney", { parked_since: new Date().toISOString() });

test("the built file matches src/", () => {
  assert.equal(readFileSync(at("deepal-vehicle-card.js"), "utf8"), build());
  assert.equal(readFileSync(at("dist/deepal-vehicle-card.js"), "utf8"), build());
});

test("parked: street address and since when", () => {
  const info = card.parkedInfo({ tracker: away, address: street, hass });
  assert.equal(info.place, "25 Martin Place, Sydney");
  assert.match(info.since, /^Parked since \d/);
  assert.match(card.parkedInfo({ tracker: away, address: street, hass, inUse: true }).since, /^Last parked at/);
});

test("zones only never names a street", () => {
  assert.equal(card.parkedInfo({ tracker: away, address: street, hass, zonesOnly: true }), null);
  // The tracker says Away, so a zone left from the last park isn't shown either.
  const stale = state("Home", { zone: "Home" });
  assert.equal(card.parkedInfo({ tracker: away, address: stale, hass, zonesOnly: true }), null);
  assert.equal(card.parkedInfo({ tracker: state("home"), address: stale, hass, zonesOnly: true }).place, "Home");
});

test("a failed address lookup falls back to the tracker", () => {
  assert.equal(card.parkedInfo({ tracker: away, address: state("unknown"), hass }).place, "Away");
  assert.equal(card.parkedInfo({ tracker: undefined, address: undefined, hass }), null);
});

test("labels replace whole lines or their parts", () => {
  assert.equal(card.translate({ Locked: "Zu" }, "Locked"), "Zu");
  assert.equal(card.translate({ Charging: "Laden" }, "Charging · AC 5 kW"), "Laden · AC 5 kW");
  assert.equal(card.translate(undefined, "Locked"), "Locked");
});

test("offline needs both the car saying so and old data", () => {
  const old = state(new Date(Date.now() - 5 * 3600000).toISOString());
  const fresh = state(new Date().toISOString());
  assert.equal(card.offlineSince(state("off"), old), "5 h ago");
  assert.equal(card.offlineSince(state("off"), fresh), "");
  assert.equal(card.offlineSince(state("on"), old), "");
});

test("awake sensor", () => {
  assert.equal(card.awakeSaysAsleep(state("off")), true);
  assert.equal(card.awakeSaysAsleep(state("unavailable")), null);
});

test("steps and levels stay in range", () => {
  const limit = state("90", { min: 50, max: 100, step: 5 });
  assert.equal(card.stepNumber(limit, 1), 95);
  assert.equal(card.stepNumber(limit, 1, { value: 100 }), 100);
  assert.equal(card.nextLevel(state("3", { max: 3 })), 0);
});

test("charging line", () => {
  assert.equal(card.formatChargingStatus(state("5.4", { unit_of_measurement: "kW" }), state("ac")), "Charging · AC 5.4 kW");
  assert.equal(card.formatChargingStatus(undefined, state("none")), "Charging");
});

test("device: takes a device id or an entity", () => {
  const h = { entities: { "lock.x": { device_id: "abc" } } };
  assert.equal(card.anchorDeviceId(h, "abc"), "abc");
  assert.equal(card.anchorDeviceId(h, "lock.x"), "abc");
  assert.equal(card.carAnchor({ entity: "lock.x" }), "lock.x");
});

test("your own buttons only run what's safe to run", () => {
  assert.deepEqual(card.customService("script.x"), ["script", "turn_on"]);
  assert.equal(card.customService("cover.garage"), null);
  assert.equal(card.customItems(["sensor.a", { entity: "bad" }, 3]).length, 1);
});

test("status works as a button and a tile", () => {
  assert.deepEqual(card.parseControls({ controls: ["lock", "car_status"] }), ["lock", "status"]);
  assert.deepEqual(card.parseTiles({ tiles: ["status", "map"] }), ["status", "location"]);
});

test("keep_map stops the map tile swapping", () => {
  const config = { tiles: ["status", "location"] };
  assert.deepEqual(card.resolveActiveTiles(config, { plugged: true }), ["status", "charge"]);
  assert.deepEqual(card.resolveActiveTiles({ ...config, keep_map: true }, { plugged: true, atHome: true, garageAvailable: true }), ["status", "location"]);
});

test("the picture button steps aside for a status control or tile", () => {
  assert.equal(card.statusButtonShown({}), true);
  assert.equal(card.statusButtonShown({ controls: ["status"] }), false);
  assert.equal(card.statusButtonShown({ tiles: ["status"] }), false);
  assert.equal(card.statusButtonShown({ tiles: ["status"], show_status_button: true }), true);
});

test("the background stays still while the charge bar shows", () => {
  assert.equal(card.chargeAnimation({}), "off");
  assert.equal(card.chargeAnimation({ show_charge_bar: false }), "sweep");
  assert.equal(card.chargeAnimation({ charge_animation: "pulse" }), "pulse");
});

test("state text can't inject markup", () => {
  assert.equal(card.esc('<img src=x onerror="1">'), "&lt;img src=x onerror=&quot;1&quot;&gt;");
});

test("the font matches the dashboard unless another is picked", () => {
  const built = readFileSync(at("deepal-vehicle-card.js"), "utf8");
  assert.match(built, /dashboard: "inherit"/);
  assert.match(built, /config\.font \|\| "dashboard"/);
  assert.match(built, /label: "Match dashboard"/);
});

test("unlocked gives way to In use only while the car is moving", () => {
  const entities = { speed: "sensor.speed" };
  const use = state("In use");
  const at = (speed) => ({ states: { "sensor.speed": state(speed) } });
  const status = (speed, extra = {}) => {
    const moving = card.isMoving(at(speed), entities, use, { unlocked: true, ...extra });
    return [moving, card.deriveVehicleStatus({ moving, lock: state("unlocked"), vehicleStatus: use }).text];
  };
  assert.deepEqual(status("1.0"), [true, "In use"]);
  assert.deepEqual(status("0.0"), [false, "Unlocked"]);
  assert.deepEqual(status("unavailable"), [false, "Unlocked"]);
  assert.deepEqual(status("50", { plugged: true }), [false, "Unlocked"]);
  assert.equal(card.isMoving(at("0.0"), entities, use, { unlocked: false }), true);
});

test("the last parking spot isn't shown once the car has driven off it", () => {
  const address = (parked_since) => state("25 Martin Place, Sydney", { parked_since });
  assert.equal(card.isOldAddress(address(null), state("On")), true);
  assert.equal(card.isOldAddress(address(null), state("Off")), false);
  assert.equal(card.isOldAddress(address(new Date().toISOString()), state("On")), false);
  // Integrations without the time keep showing the address.
  assert.equal(card.isOldAddress(state("25 Martin Place, Sydney"), state("On")), false);
});

test("the editor only shows what the layout uses", () => {
  const full = ["device", "layout", "name", "paint", "status_details", "tap_action", "show_address",
    "tile_left", "tile_extra", "control_1", "theme"].map((name) => ({ name }));
  full.push({ name: "section_button_0", schema: [{ name: "button_name|switch.a" }] });
  const names = (list) => list.flatMap((item) => (item.schema ? names(item.schema) : [item.name]));
  assert.deepEqual(names(card.editorSchema(full, "status")), ["device", "layout", "name", "paint", "status_details", "theme"]);
  assert.ok(names(card.editorSchema(full, "compact")).includes("tap_action"));
  const wide = names(card.editorSchema(full, "wide"));
  for (const name of ["tile_extra", "control_1", "show_address", "button_name|switch.a"]) assert.ok(wide.includes(name), name);
  assert.ok(!wide.includes("status_details") && !wide.includes("tap_action"));
  assert.ok(!names(card.editorSchema(full, "standard")).includes("tile_extra"));
});
