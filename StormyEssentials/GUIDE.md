# Stormy Essentials v1.3.0: Server Essentials Addon

Made by **ItzStormyDev**. **This is a free addon.** You can get it at **https://femboystormy.me/**.

It has everything a Bedrock server needs: spawn, homes, /tpa, money with /sell and /pay, a custom sidebar, and a full staff menu with mod and admin roles, bans, warnings and reports.

- Works on **Realms** and on **single-player or LAN worlds**.
- **Cheats do NOT need to be on.**
- Needs Bedrock **1.21.90 or newer**.
- It isn't made for BDS or dedicated servers.

---

## Install
The `.mcaddon` has **2 packs**. Turn on **both**.

### Single-player world
1. Double-click **StormyEssentials.mcaddon**. On a phone, open it with Minecraft.
2. Edit the world, then:
   - **Behavior Packs**: activate **Stormy Essentials (Commands)**.
   - **Resource Packs**: activate **Stormy Essentials (Sidebar UI)**.
3. You don't need Beta APIs or experiments.

### Realm
1. Make a local world with both packs on.
2. In the Realm settings, use **Replace World** and pick that world. You can also add both packs in the Realm's settings.

### Updating from an older version
Remove the old packs from the world, then add the new ones. These are all kept: money, prices, spawn, settings, the sidebar layout, bans, ranks and the staff log. Players who joined before don't get the first-join welcome again.

---

## First-time setup (5 minutes)
1. **Make yourself admin.** World and Realm operators are admins automatically. Otherwise an op types `/tag YourName add staff`.
2. `/modmenu` → **Server Settings** → **General**: set your **server name**, which is used in the chat prefix, and your **Discord link**.
3. Stand where spawn should be, then `/modmenu` → **World Tools** → **Set Spawn Here**.
4. `/modmenu` → **Server Settings** → **Rules**: write your rules.
5. `/modmenu` → **Sidebar** → **Edit Lines**: change the title to your server's name.
6. Give your staff roles: `/modmenu` → **Players** → (player) → **Staff Role** → Mod or Admin.
7. Optional: **Server Settings** → **Features** turns off anything you don't want, such as `/tpa` or `/pay`.

---

## Player commands

| Command | What it does |
|---|---|
| `/commands` | Lists every command that's turned on |
| `/spawn` | Teleport to spawn |
| `/sethome [name]` | Save a home where you stand (default limit: 3) |
| `/home [name]` | Teleport home. With several homes and no name, you get a list. |
| `/delhome [name]` | Delete a home |
| `/tpa <player>` | Ask to teleport to someone |
| `/tpahere <player>` | Ask someone to teleport to you |
| `/tpaccept` / `/tpdeny` | Answer a teleport request |
| `/sell` | Sell menu. `/sell hand` and `/sell all` work too. |
| `/pay <player> <amount>` | Send money. With no player or amount, a form opens. |
| `/balance` or `/bal` | Your money. `/bal <player>` shows theirs. |
| `/baltop` | The richest players and your own place |
| `/report` | Report a player to staff. Works for offline players too. |
| `/rules` | Server rules |
| `/discord` | Discord invite |
| `/sidebar` | Hide or show your own sidebar |
| `/credits` | Who made the addon |

If another addon uses the same name, use the full name, such as `/stormy:home`.

### Teleport rules (applies to /spawn, /home and /tpa)
- **Wait**: players stand still for 3 seconds. Moving cancels the teleport.
- **Cooldown**: 10 seconds between teleports.
- **Combat tag**: getting hit by a player, or hitting one, blocks teleports for 10 seconds, so nobody can escape a fight with /spawn. Getting hit during the wait also cancels it.
- **Staff** skip all three.

You can change all of these in **Server Settings → Teleports & Homes**.

---

## Staff roles

| Role | How to give it | What they can do |
|---|---|---|
| **Admin** | Operators, or the `staff` tag | Everything |
| **Mod** | The `mod` tag, or **Staff Role → Mod** in the menu | See players, teleport to or bring them, view inventory, freeze, warn, kick, ban, handle reports, view the staff log, vanish, night vision |

**Mods can't punish other staff.** That means no freeze, warn, kick, ban or bring on another mod or an admin. Nobody can punish themselves.

## Mod menu (`/modmenu`)
The top of the menu shows players online, open reports, bans, and server TPS (20 = no lag).

| Section | Who | What's in it |
|---|---|---|
| **Players** | Mod+ | Player info: rank, money, kills and deaths, playtime, health, gamemode, position, homes, warnings. Actions: teleport to, bring here, view inventory, freeze, warn, kick, ban. **Admin only:** heal, money, set rank, staff role, gamemode, clear inventory. |
| **Reports** | Mod+ | Reports from `/report`, newest first. Shows who, why, when and where. You can open the player, ban them, or mark the report handled. Staff online get a chat ping for each new report. |
| **Bans** | Mod+ | Every ban and its time left. Tap one to unban. **Ban by name** works for offline players. |
| **Staff Tools** | Mod+ | Vanish, night vision, teleport to spawn. **Admin only:** heal yourself, change your gamemode. |
| **World Tools** | Admin | Set spawn, broadcast, day, night, weather, clear dropped items, clear hostile mobs (named mobs are kept) |
| **Economy** | Admin | Richest players, sell prices, give money to everyone online, reset all money |
| **Scoreboards** | Admin | Every objective: leaderboard, change scores, create or delete objectives |
| **Sidebar** | Admin | Turn it on or off, edit lines, edit as JSON, placeholders, reset |
| **Staff Log** | Mod+ | The last 60 staff actions, with time (UTC) and who did them. Admins can clear it. |
| **Server Settings** | Admin | General, Teleports & Homes, Features, Rules, Moderation |
| **Credits** | Everyone | Who made the addon and where to get it free |

### Warnings
A warned player gets a red chat message. At **3 warnings** they're kicked automatically and their count resets. Change the number in **Server Settings → Moderation**, where 0 turns auto-kick off.

### Bans
You can ban for 1 hour, 1 day, 3 days, 7 days, 30 days, or forever. A banned player is kicked every time they join and is told how long their ban has left. Bans end on their own. The world host can't be kicked, so the ban is saved but the host stays in.

---

## Server Settings

| Page | Settings |
|---|---|
| **General** | Server name (chat prefix, e.g. `[Stormy]`), Discord link, currency symbol, **starting money** for new players (default 100), welcome-back message, first-join message. The messages can use `{name}`, `{online}` and `{server}`. |
| **Teleports & Homes** | Teleport wait, cooldown, combat tag time, max homes per player (admins get at least 10), how long /tpa requests last |
| **Features** | Turn on or off: /spawn, homes, /tpa, /sell, /pay, /discord, /report, /rules, sending new players to spawn, join messages |
| **Rules** | Up to 10 rule lines for `/rules`. You can also reset to the defaults. |
| **Moderation** | Warnings before an auto-kick |

### When a new player joins
- Everyone sees the first-join message.
- They get the starting money.
- They're sent to spawn, if you set one.
- They're told to read `/rules` and `/commands`.

---

## Custom sidebar
A panel on the right side of the screen. Each player sees their own stats. **It needs the resource pack.**

> The old **vanilla scoreboard sidebar mode was removed** in 1.3 because it was buggy. Leaderboards now go inside the custom sidebar with `{top:money:1}` and similar placeholders.

### The layout is JSON
```json
{
  "title": ["§l§bStormy §fServer", "§l§3Stormy §fServer"],
  "lines": [
    "§fName: §b{name}",
    "§fRank: {rank}",
    "§fMoney: §a{money}",
    "",
    "§6Richest: §f{top:money:1}",
    "§7femboystormy.me"
  ],
  "defaultRank": "§7Member",
  "refresh": 20
}
```
- `title` is text, or a list of frames to **animate** it. In **Edit Lines**, split the frames with `||`.
- `lines` can hold up to 15. Use `""` for a blank spacer line.
- `defaultRank` is shown for players without a rank.
- `refresh` sets the update and animation speed, in ticks from 10 to 100 (20 = 1 second).

Edit it in **Sidebar → Edit Lines** (one box per line), or **Edit as JSON** to copy or paste the whole layout. If pasted JSON is wrong, you get an error and nothing changes.

### Placeholders

| Placeholder | Shows |
|---|---|
| `{name}` / `{rank}` | Name and rank (set the rank in Players → Set Rank) |
| `{money}` / `{money_short}` | Balance ($1,250) or short balance ($1.2K) |
| `{kills}` `{deaths}` `{kdr}` `{streak}` | PvP stats |
| `{playtime}` | Time played, such as 3h 12m |
| `{online}` / `{server}` / `{discord}` | Players online, server name, Discord link |
| `{x}` `{y}` `{z}` / `{dimension}` | Position |
| `{time}` / `{day}` / `{date}` | In-game time, in-game day, real date (UTC) |
| `{tps}` | Server speed |
| `{score:NAME}` | The player's score on any objective |
| `{top:NAME:N}` | #N on any leaderboard, as "Name - score". E.g. `{top:kills:1}` |
| `{topname:NAME:N}` / `{topscore:NAME:N}` | Just the name, or just the score |

If big title text shows in the middle of the screen, the resource pack isn't on.

---

## Scoreboards the addon keeps
`money`, `kills`, `deaths`, `playtime` (seconds). Command blocks and other addons can use them, e.g. `/scoreboard players add @p money 50`. Money can't go below 0.

## Notes
- **Built for big servers.** Bans and player names are each saved separately, so the number of players doesn't hit a storage limit. Homes and warnings are saved on each player. Settings, prices and the sidebar are cached, so they aren't reread every tick.
- **Kicking** doesn't work on the world host. It works on everyone on a Realm.
- **Vanish** uses Invisibility, so armor you're wearing still shows.
- Payments of $10,000 or more show in the staff log.

## Source (for editing)
`C:\Users\sincl\Documents\StormyEssentials\`

| File | What's in it |
|---|---|
| `BP\scripts\main.js` | Commands, joining, events |
| `BP\scripts\core.js` | Settings, storage, permissions, version and website |
| `BP\scripts\modmenu.js` | All the staff menus |
| `BP\scripts\teleport.js` | Spawn, homes, tpa, combat tag |
| `BP\scripts\economy.js` | Sell, pay, balance |
| `BP\scripts\moderation.js` | Bans, warnings, reports |
| `BP\scripts\sidebar.js` | The sidebar |
| `RP\ui\hud_screen.json` | The sidebar's look (JSON UI) |

To rebuild, run `tools\build.ps1`.
