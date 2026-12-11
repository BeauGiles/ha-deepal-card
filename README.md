# Deepal Vehicle Card

Lovelace card that mirrors the official Deepal app **home** screen for use with [ha-deepal-cloud](https://github.com/BeauGiles/ha-deepal-cloud).

Shows estimated range, last-updated time, charging status, vehicle image, lock / windows / boot / find-car controls, and Temperature + Battery tiles.

## Requirements

- Home Assistant with [HACS](https://hacs.xyz)
- [Changan Deepal Cloud](https://github.com/BeauGiles/ha-deepal-cloud) (`deepal`) integration set up for your car

## Install (HACS)

1. HACS → **Frontend** → ⋮ → **Custom repositories**
2. Add `https://github.com/BeauGiles/ha-deepal-card` as a **Lovelace** repository
3. Download **Deepal Vehicle Card**
4. Restart Home Assistant (or clear frontend cache / hard-refresh)

## Add the card

```yaml
type: custom:deepal-vehicle-card
entity: sensor.my_car_estimated_range
theme: auto          # auto | light | dark
background: soft     # soft | flat | garage | nebula | celestial | eclipse | lunar | sunset | cosmic
# Optional transparent cutout (looks best on gradients):
# image: https://static.wixstatic.com/media/94846b_17c9554e9339404296329e66f7519168~mv2.png
# or copy a PNG into config/www/ and use:
# image: /local/deepal-s07.png
```

`entity` can be **any** entity on your Deepal device. The card resolves siblings from the device registry.

### Theme & background

| Option | Meaning |
| --- | --- |
| `theme: auto` | Follow Home Assistant dark mode |
| `theme: light` / `dark` | Force chrome colours |
| `background: soft` | Cool app-like gradient (default) |
| `background: flat` | Solid fill |
| `background: garage` / `nebula` | Dark olive / Nebula Green studio wash |
| `background: celestial` | Celestial Blue wash |
| `background: eclipse` | Eclipse Black wash |
| `background: lunar` | Lunar Grey wash |
| `background: sunset` | Sunset Orange wash |
| `background: cosmic` | Cosmic Yellow wash |

Paint-named backgrounds are inspired by the S07 exterior colour chart (marketing names only — not official brand assets shipped in this repo).

### Transparent vehicle image

The cloud API image usually has a solid studio backdrop. For gradients, use a transparent PNG via `image:`:

```yaml
image: https://static.wixstatic.com/media/94846b_17c9554e9339404296329e66f7519168~mv2.png
```

Or download a cutout into `config/www/` and set `image: /local/your-file.png` so Home Assistant serves it locally (more reliable than a third-party CDN).

### Optional entity overrides

```yaml
type: custom:deepal-vehicle-card
entity: sensor.my_car_estimated_range
entities:
  range: sensor.my_car_estimated_range
  soc: sensor.my_car_state_of_charge
  charge_status: sensor.my_car_charging_status
  charging: binary_sensor.my_car_charging
  last_updated_at: sensor.my_car_vehicle_data_timestamp
  image: image.my_car_vehicle_image
  lock: lock.my_car_doors
  windows_lower: button.my_car_lower_windows
  windows_raise: button.my_car_raise_windows
  boot_open: button.my_car_open_boot
  boot_close: button.my_car_close_boot
  flash_lights: button.my_car_flash_lights
  honk_horn: button.my_car_honk_horn
  inside_temp: sensor.my_car_inside_temperature
  climate: climate.my_car_cabin_climate
  remain_charge_time_hhmm: sensor.my_car_remaining_charge_time_h_mm
  any_window_open: binary_sensor.my_car_any_window
  trunk: binary_sensor.my_car_boot
```

## Controls

| Control | Behaviour |
| --- | --- |
| Lock | Toggle door lock |
| Windows | Lower if closed, raise if any window open |
| Boot | Open if closed, close if open |
| Find car | Tap = flash lights; hold ≈ 0.5 s = horn |
| Temperature tile | More-info on cabin climate |
| Battery tile | More-info on state of charge |

## Manual install

Copy `deepal-vehicle-card.js` into `config/www/`, then add a Lovelace resource:

- URL: `/local/deepal-vehicle-card.js`
- Type: JavaScript Module

## Notes

- Not affiliated with Changan or Deepal
- Uses Material Design icons; vehicle art comes from your integration image entity or an optional `image` URL you supply
- Companion to [ha-deepal-cloud](https://github.com/BeauGiles/ha-deepal-cloud); keep that integration for telemetry and commands
- After upgrading the card in HACS, hard-refresh the browser (or clear the Companion app cache) so the new JS loads
