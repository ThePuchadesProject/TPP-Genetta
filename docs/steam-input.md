# Steam Input & Gamepad Controls / Controles con mando

TPP Genetta reads standard Linux gamepads directly from `/dev/input/js0`–`js3` simultaneously (with zero native dependencies), so built-in Steam Deck controls and external USB/Bluetooth controllers work together.

## Supported Controllers

- **Through Steam / Steam Input:** Steam Deck, Steam Controller, Xbox, PlayStation (DualShock 4 / DualSense), Nintendo Switch Pro, 8BitDo, and any controller supported by Steam Input.
- **Direct Linux (outside Steam):** automatic profile detection via `/sys/class/input/jsN/device/name`:
  - **Xbox / Steam Input** (default `xpad` layout)
  - **PlayStation** (DualShock 4 / DualSense `hid-playstation` layout)
  - **Nintendo Switch Pro** (`hid-nintendo` layout)

## Recommended Steam Input Template

When adding TPP Genetta as a non-Steam game, select:
- **Gamepad with Mouse Trackpad** (recommended on Steam Deck so you can use both native gamepad navigation and the right trackpad as a direct mouse if preferred).

## Default Mapping

### In the App UI (Welcome, Profiles, Home, Settings)

| Button (Xbox / PS / Switch) | Action |
|---|---|
| D-pad / Left Stick | Move focus across buttons, rows, and inputs |
| `A` / `×` / `A` | Confirm / activate focused element (opens Steam keyboard on text fields) |
| `B` / `○` / `B` | Close modal / cancel / go back |
| `Y` / `△` / `X` | Open Steam on-screen keyboard (`steam://open/keyboard`) |
| `Menu` / `Options` / `+` | Toggle Settings |

### Inside a Website (`WebContentsView`)

| Button (Xbox / PS / Switch) | Action |
|---|---|
| Left Stick | Move virtual cursor (auto-hides after 2.5 s idle) |
| Right Stick (vertical) | Scroll page up / down |
| `A` / `×` / `A` | Left click at virtual cursor position |
| `B` / `○` / `B` | Exit fullscreen, or navigate back |
| `X` / `□` / `Y` | Play / pause (`Space`) |
| `Y` / `△` / `X` | Open Steam on-screen keyboard (`steam://open/keyboard`) |
| `LB` / `RB` (`L1`/`R1`, `L`/`R`) | Previous / next open tab |
| `View` / `Share` / `-` | Toggle fullscreen |
| `Menu` / `Options` / `+` | Return to Home screen |
| D-pad | Arrow keys (`Up`, `Down`, `Left`, `Right`) |
