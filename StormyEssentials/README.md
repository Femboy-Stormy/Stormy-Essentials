# Stormy Essentials 1.3.0

Free server-essentials add-on for Bedrock **Realms and worlds** (not BDS), with cheats off.
Made by ItzStormyDev (Rainfall Technologies). Free at femboystormy.me.

## Features
- **Commands** under the `stormy:` namespace (custom command API, no cheats needed): homes,
  tpa, pay / bal / baltop, report, rules, commands.
- **Roles:** op or `staff` tag = Admin, `mod` tag = Mod. Staff menu, bans and reports.
- **Sidebar** made with a JSON UI (resource pack), plus a chat prefix with the server name.
- Combat tag, feature toggles, and starting money on a player's first join.

## Install / Use
Download `StormyEssentials.mcaddon` from [femboystormy.me](https://femboystormy.me) (or this repo's Releases),
open it to import, then turn on **both** packs (behavior + resource) in your world or Realm.
The player and admin guide is [`GUIDE.md`](GUIDE.md).

## Configuration
- `BP/scripts/core.js`: `WEBSITE` (shown on Credits, /commands and the sidebar) and the defaults.
- In game, admins turn features on and off from the staff menu.

## Build / Develop
On Windows, run `tools\build.ps1` in PowerShell. It redraws the pack icons and zips `BP/` + `RP/`
into `StormyEssentials.mcaddon` (saved to your `Downloads\StormyEssentials\` folder).

## Project layout
| File | What it is |
|---|---|
| `BP/scripts/main.js` | Entry point, wires up the modules |
| `core.js` | Settings, roles, storage helpers |
| `sidebar.js` | The custom sidebar |
| `teleport.js` | homes, tpa |
| `economy.js` | money, pay, baltop |
| `moderation.js` | bans, reports, combat tag |
| `modmenu.js` | Staff menu |
| `RP/ui/` | JSON UI for the sidebar |

**Storage:** data that grows is stored as one dynamic property per entry (`stormy:ban:*`,
`stormy:n:*`), so no single value gets too big.

## Dependencies
Bedrock 1.21.90+, `@minecraft/server` 2.0.0 (custom commands) and `@minecraft/server-ui`.

## Known issues
- Not made for Bedrock Dedicated Server (BDS).
- The vanilla scoreboard sidebar mode was removed in 1.3 because it was buggy. Don't add it back.

## Changelog
- **1.3.0** (2026-12-11): split into modules; Admin/Mod roles, homes, tpa, economy, reports,
  combat tag, toggles, server-name chat prefix, starting money.

## Roadmap
- None planned yet.

## License
Free Resource License: see `LICENSE.md`. © 2026 Rainfall Technologies (ItzStormyDev).
NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.
