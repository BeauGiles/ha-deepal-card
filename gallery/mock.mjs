// A pretend Home Assistant with one Deepal: used by the gallery and the tests.
const DEVICE = "deepal-demo";
const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();

const ENTITIES = [
  // [domain, object id, unique id key, state, attributes]
  ["sensor", "range", "drv_mileage", "312", { unit_of_measurement: "km" }],
  ["sensor", "soc", "soc", "66", { unit_of_measurement: "%" }],
  ["sensor", "charge_status", "charge_status", "Not charging"],
  ["binary_sensor", "charging", "charge_status", "off"],
  ["sensor", "timestamp", "last_updated_at", hoursAgo(0.1)],
  ["lock", "doors", "doors_lock", "locked"],
  ["button", "lower_windows", "windows_lower", "unknown"],
  ["button", "raise_windows", "windows_raise", "unknown"],
  ["button", "open_boot", "boot_open", "unknown"],
  ["button", "close_boot", "boot_close", "unknown"],
  ["button", "flash", "flash_lights", "unknown"],
  ["button", "horn", "honk_horn", "unknown"],
  ["button", "refresh", "refresh", "unknown"],
  ["sensor", "inside", "inside_temp", "28", { unit_of_measurement: "°C" }],
  ["climate", "climate", "cabin_climate", "off", { temperature: 21, current_temperature: 28, min_temp: 18, max_temp: 32, target_temp_step: 1, hvac_modes: ["off", "heat_cool"] }],
  ["switch", "wheel", "steering_wheel_heating_control", "off"],
  ["number", "driver_heat", "driver_seat_heating_control", "0", { min: 0, max: 3, step: 1 }],
  ["number", "driver_vent", "driver_seat_ventilation_control", "0", { min: 0, max: 3, step: 1 }],
  ["number", "passenger_heat", "front_passenger_seat_heating_control", "0", { min: 0, max: 3, step: 1 }],
  ["number", "passenger_vent", "front_passenger_seat_ventilation_control", "0", { min: 0, max: 3, step: 1 }],
  ["sensor", "remaining", "remain_charge_time_hhmm", "unknown"],
  ["sensor", "finish", "charge_finish_time", "unknown"],
  ["sensor", "power_kw", "charging_power", "0", { unit_of_measurement: "kW" }],
  ["sensor", "charging_type", "charging_type", "none"],
  ["number", "limit", "charge_limit_control", "90", { unit_of_measurement: "%", min: 50, max: 100, step: 5 }],
  ["switch", "schedule", "charge_schedule_control", "off"],
  ["time", "schedule_start", "charge_schedule_start_time", "00:00:00"],
  ["time", "schedule_end", "charge_schedule_end_time", "06:00:00"],
  ["sensor", "power_status", "power_status", "Off"],
  ["binary_sensor", "any_window", "any_window_open", "off"],
  ["binary_sensor", "any_door", "any_door_open", "off"],
  ...["front_left", "front_right", "rear_left", "rear_right"].flatMap((p, i) => [
    ["binary_sensor", `${p}_door`, `${p}_door_open`, "off"],
    ["binary_sensor", `${p}_window`, `${p}_window_open`, "off"],
    ["sensor", `${p}_tyre`, `tire_${p}_pressure`, ["270", "280", "270", "280"][i], { unit_of_measurement: "kPa" }],
    ["binary_sensor", `${p}_tyre_warning`, `tire_${p}_warning`, "off"],
  ]),
  ["binary_sensor", "boot", "trunk", "off"],
  ["binary_sensor", "bonnet", "hood", "off"],
  ["binary_sensor", "cable", "charge_con_status", "off"],
  ["binary_sensor", "dc_gun", "dc_charge_gun_connect_status", "off"],
  ["binary_sensor", "low_tyre", "tire_low_pressure", "off"],
  ["binary_sensor", "online", "connect_status", "on"],
  ["binary_sensor", "awake", "awake", "off"],
  ["sensor", "vehicle_status", "vehicle_status", "Parked"],
  ["sensor", "speed", "speed", "0"],
  ["sensor", "odometer", "total_mileage", "12345", { unit_of_measurement: "km" }],
  ["sensor", "humidity", "inside_humidity", "21", { unit_of_measurement: "%" }],
  ["update", "firmware", "firmware_update", "off", { installed_version: "1.2.3" }],
  ["device_tracker", "location", "location", "not_home", { latitude: -33.8688, longitude: 151.2093 }],
  ["sensor", "parked_address", "parked_address", "25 Martin Place, Sydney, 2000", { road: "Martin Place", parked_since: hoursAgo(2) }],
];

export const SCENARIOS = {
  parked: {},
  home: {
    "device_tracker.location": ["home"],
    "sensor.parked_address": ["Home", { zone: "Home", parked_since: hoursAgo(5) }],
  },
  charging: {
    "binary_sensor.cable": ["on"],
    "binary_sensor.charging": ["on"],
    "sensor.charge_status": ["Charging"],
    "sensor.charging_type": ["ac"],
    "sensor.power_kw": ["5.4"],
    "sensor.remaining": ["3:36"],
    "sensor.finish": [new Date(Date.now() + 216 * 60000).toISOString()],
  },
  open: {
    "lock.doors": ["unlocked"],
    "binary_sensor.front_left_door": ["on"],
    "binary_sensor.any_door": ["on"],
    "binary_sensor.rear_right_window": ["on"],
    "binary_sensor.any_window": ["on"],
    "binary_sensor.boot": ["on"],
    "binary_sensor.bonnet": ["on"],
    "binary_sensor.rear_left_tyre_warning": ["on"],
    "binary_sensor.low_tyre": ["on"],
  },
  driving: {
    "sensor.vehicle_status": ["In use"],
    "sensor.power_status": ["On"],
    "binary_sensor.awake": ["on"],
  },
  offline: {
    "binary_sensor.online": ["off"],
    "sensor.timestamp": [hoursAgo(5)],
    "sensor.soc": ["14"],
  },
};

// Home Assistant names read like "Cabin humidity", not like the entity id.
const friendlyName = (name) =>
  name === "humidity" ? "Cabin humidity" : (name[0].toUpperCase() + name.slice(1)).replaceAll("_", " ");

export function mockHass(scenario = "parked", { dark = true, onCall } = {}) {
  const states = {};
  const entities = {};
  const registry = {};
  const overrides = SCENARIOS[scenario] || {};
  for (const [domain, name, key, state, attributes] of ENTITIES) {
    const id = `${domain}.${name}`;
    const [value, attrs] = overrides[id] || [];
    states[id] = {
      entity_id: id,
      state: value ?? state,
      attributes: { friendly_name: friendlyName(name), ...(attributes || {}), ...(attrs || {}) },
      last_changed: hoursAgo(0.5),
      last_updated: hoursAgo(0.1),
    };
    entities[id] = { entity_id: id, device_id: DEVICE, platform: "deepal" };
    registry[id] = { entity_id: id, unique_id: `123_${key}` };
  }
  return {
    states,
    entities,
    devices: { [DEVICE]: { id: DEVICE, name: "Cosmic" } },
    themes: { darkMode: dark },
    locale: { language: "en-AU", time_format: "12" },
    callWS: async ({ entity_ids }) => Object.fromEntries(entity_ids.map((id) => [id, registry[id]])),
    callService: async (...args) => onCall && onCall(...args),
  };
}
export const DEVICE_ID = DEVICE;
