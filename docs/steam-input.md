# Steam Input & Gamepad Controls / Controles con mando

TPP Genetta reads standard Linux gamepads directly from `/dev/input/js0` with zero native dependencies.

## Recommended Steam Input Template

When adding TPP Genetta as a non-Steam game, select:
- **Gamepad with Mouse Trackpad** (recommended on Steam Deck so you can use both native gamepad navigation and the right trackpad as a direct mouse if preferred).

## Default Mapping

### In the App UI (Welcome, Profiles, Home, Settings)

| Button | Action |
|---|---|
| D-pad / Left Stick | Move focus across buttons, rows, and inputs |
| `A` | Confirm / activate focused element (opens Steam keyboard on text fields) |
| `B` | Close modal / cancel / go back |
| `Y` | Open Steam on-screen keyboard (`steam://open/keyboard`) |
| `Menu` (Start) | Toggle Settings |

### Inside a Website (`WebContentsView`)

| Button | Action |
|---|---|
| Left Stick | Move virtual cursor (auto-hides after 2.5 s idle) |
| Right Stick (vertical) | Scroll page up / down |
| `A` | Left click at virtual cursor position |
| `B` | Exit fullscreen, or navigate back |
| `X` | Play / pause (`Space`) |
| `Y` | Open Steam on-screen keyboard (`steam://open/keyboard`) |
| `LB` / `RB` | Previous / next open tab |
| `View` (Select) | Toggle fullscreen |
| `Menu` (Start) | Return to Home screen |
| D-pad | Arrow keys (`Up`, `Down`, `Left`, `Right`) |
