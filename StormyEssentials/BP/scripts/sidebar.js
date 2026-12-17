// Stormy Essentials - custom sidebar (needs the resource pack's ui/hud_screen.json).
// Every refresh the script sends each player a title that starts with SB_MARK. The JSON UI hides
// the normal title text when it sees the marker and draws the text in a panel on the right instead.
import { world, system } from "@minecraft/server";
import {
  NS, TAG, settings, getJSON, setJSON, delKey, getMoney, scoreOf, fmtTime, short, scoreText, topScores, tps,
} from "./core.js";

export const SB_MARK = "§s§b§r";
export const SB_MAX_LINES = 15;
const SB_MAX_FRAMES = 20;

export const DEFAULT_SIDEBAR = {
  title: ["§l§bStormy §fServer", "§l§3Stormy §fServer", "§l§fStormy §bServer"],
  lines: [
    "§7{date}",
    "",
    "§fName: §b{name}",
    "§fRank: {rank}",
    "§fMoney: §a{money}",
    "",
    "§fKills: §c{kills}  §fDeaths: §7{deaths}",
    "§fPlaytime: §b{playtime}",
    "§fOnline: §e{online}",
    "",
    "§6Richest: §f{top:money:1}",
    "§7femboystormy.me",
  ],
  defaultRank: "§7Member",
  refresh: 20,
};

let cfgCache = null;
export function sidebarConfig() { return (cfgCache ??= { ...DEFAULT_SIDEBAR, ...getJSON(`${NS}:sidebar`, {}) }); }
export function saveSidebar(cfg) { setJSON(`${NS}:sidebar`, cfg); cfgCache = null; }
export const titleFrames = (cfg) => (Array.isArray(cfg.title) ? cfg.title : [cfg.title]);

// Checks a config (e.g. pasted JSON) and returns a clean copy, or throws a readable error.
export function cleanSidebar(cfg) {
  if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) throw 'The JSON must be an object: {"title": "...", "lines": [...]}';
  let title = cfg.title ?? DEFAULT_SIDEBAR.title;
  if (Array.isArray(title)) {
    if (!title.length || title.some((t) => typeof t !== "string")) throw '"title" must be text, or a list of text for an animated title.';
    if (title.length > SB_MAX_FRAMES) throw `Too many title frames (max ${SB_MAX_FRAMES}).`;
    if (title.length === 1) title = title[0];
  } else if (typeof title !== "string") throw '"title" must be text, or a list of text for an animated title.';
  const lines = cfg.lines ?? [];
  if (!Array.isArray(lines) || lines.some((l) => typeof l !== "string")) throw '"lines" must be a list of text, like ["line 1", "line 2"].';
  if (lines.length > SB_MAX_LINES) throw `Too many lines (max ${SB_MAX_LINES}).`;
  const defaultRank = cfg.defaultRank ?? DEFAULT_SIDEBAR.defaultRank;
  if (typeof defaultRank !== "string") throw '"defaultRank" must be text.';
  const refresh = Number(cfg.refresh ?? DEFAULT_SIDEBAR.refresh);
  if (!Number.isFinite(refresh) || refresh < 10 || refresh > 100) throw '"refresh" must be a number of ticks from 10 to 100 (20 = 1 second).';
  return { title, lines, defaultRank, refresh: Math.round(refresh / 10) * 10 };
}

export function rankOf(player, cfg = sidebarConfig()) {
  const tag = player.getTags().find((t) => t.startsWith("rank:"));
  return tag ? tag.slice(5) : cfg.defaultRank;
}

export const streaks = new Map(); // player id -> kills since last death

export const PLACEHOLDERS = [
  ["{name}", "player name"], ["{rank}", "rank (set it in Players)"],
  ["{money}", "balance"], ["{money_short}", "balance as 1.2K"],
  ["{kills} {deaths}", "kills and deaths"], ["{kdr}", "kills / deaths"], ["{streak}", "kill streak"],
  ["{playtime}", "time played"], ["{online}", "players online"],
  ["{x} {y} {z}", "position"], ["{dimension}", "overworld/nether/end"],
  ["{time}", "in-game time"], ["{day}", "in-game day"], ["{date}", "real date (UTC)"],
  ["{tps}", "server speed (20 = perfect)"], ["{discord}", "discord link"], ["{server}", "server name"],
  ["{score:NAME}", "a player's score on any objective"],
  ["{top:NAME:1}", "#1 on a leaderboard, e.g. {top:money:1}"],
  ["{topname:NAME:1}", "just the name of #1"], ["{topscore:NAME:1}", "just the score of #1"],
];

function topEntry(ctx, arg) {
  const m = /^(.+):(\d+)$/.exec(arg ?? "");
  if (!m) return undefined;
  const [, id, pos] = m;
  ctx.tops[id] ??= topScores(id, 10);
  return { id, entry: ctx.tops[id][Number(pos) - 1] };
}

function renderLine(line, player, ctx) {
  return line.replace(/\{(\w+)(?::([\w:.\-]+))?\}/g, (m, key, arg) => {
    switch (key) {
      case "name": return player.name;
      case "rank": return rankOf(player, ctx.cfg);
      case "money": return ctx.currency + Math.floor(getMoney(player)).toLocaleString("en-US");
      case "money_short": return ctx.currency + short(getMoney(player));
      case "kills": return String(scoreOf("kills", player));
      case "deaths": return String(scoreOf("deaths", player));
      case "kdr": return (scoreOf("kills", player) / Math.max(1, scoreOf("deaths", player))).toFixed(2);
      case "streak": return String(streaks.get(player.id) ?? 0);
      case "playtime": return fmtTime(scoreOf("playtime", player));
      case "online": return String(ctx.online);
      case "x": return String(Math.floor(player.location.x));
      case "y": return String(Math.floor(player.location.y));
      case "z": return String(Math.floor(player.location.z));
      case "dimension": return player.dimension.id.replace("minecraft:", "").replace("the_", "");
      case "time": return ctx.time;
      case "day": return String(ctx.day);
      case "date": return ctx.date;
      case "tps": return tps.toFixed(1);
      case "discord": return ctx.discord;
      case "server": return ctx.server;
      case "score": return arg ? String(scoreOf(arg, player)) : m;
      case "top": case "topname": case "topscore": {
        const t = topEntry(ctx, arg);
        if (!t) return m;
        if (!t.entry) return "§7---";
        if (key === "topname") return t.entry.name;
        if (key === "topscore") return scoreText(t.id, t.entry.score);
        return `${t.entry.name} §7- §f${scoreText(t.id, t.entry.score)}`;
      }
      default: return m;
    }
  });
}

function sidebarText(player, ctx) {
  const body = ctx.cfg.lines.map((l) => renderLine(l, player, ctx) + "§r").join("\n");
  return SB_MARK + renderLine(ctx.title, player, ctx) + "§r" + (body ? "\n" + body : "");
}

let pauseUntil = 0;
let active = false;
let wait = 0, frame = 0;

export function pauseSidebar(ticks) { pauseUntil = system.currentTick + ticks; }
export function clearSidebar(player) { try { player.onScreenDisplay.clearTitle(); } catch {} }

// Runs every 10 ticks; redraws when the layout's refresh time has passed.
export function sidebarTick() {
  const s = settings();
  const players = world.getAllPlayers();
  if (s.sidebarMode !== "custom") {
    if (active) { for (const p of players) clearSidebar(p); active = false; }
    return;
  }
  active = true;
  if (system.currentTick < pauseUntil) return;
  const cfg = sidebarConfig();
  wait += 10;
  if (wait < cfg.refresh) return;
  wait = 0;
  const frames = titleFrames(cfg);
  frame = (frame + 1) % frames.length;
  const t = world.getTimeOfDay(); // 0 = 6:00
  const now = new Date();
  const ctx = {
    cfg, title: frames[frame], online: players.length, currency: s.currency, discord: s.discord, server: s.serverName, tops: {},
    time: `${String((Math.floor(t / 1000) + 6) % 24).padStart(2, "0")}:${String(Math.floor((t % 1000) * 0.06)).padStart(2, "0")}`,
    day: world.getDay(),
    date: `${now.getUTCDate()}/${now.getUTCMonth() + 1}/${now.getUTCFullYear()}`,
  };
  for (const p of players) {
    if (p.hasTag(`${NS}:nosb`)) continue;
    try { p.onScreenDisplay.setTitle(sidebarText(p, ctx), { fadeInDuration: 0, stayDuration: cfg.refresh + 40, fadeOutDuration: 0 }); } catch {}
  }
}

export function sidebarCommand(player) {
  if (settings().sidebarMode !== "custom") { player.sendMessage(TAG + "§cThe sidebar is turned off on this server."); return; }
  if (player.hasTag(`${NS}:nosb`)) { player.removeTag(`${NS}:nosb`); player.sendMessage(TAG + "§aSidebar shown."); }
  else { player.addTag(`${NS}:nosb`); clearSidebar(player); player.sendMessage(TAG + "§7Sidebar hidden. Type §e/sidebar§7 to show it again."); }
}

// v1.1/1.2 could put an objective on Minecraft's own sidebar. That mode is gone: take it off once.
export function removeVanillaSidebar() {
  try {
    const last = world.getDynamicProperty(`${NS}:vsb`);
    const shown = world.scoreboard.getObjectiveAtDisplaySlot("Sidebar")?.objective?.id;
    if (last !== undefined || shown === "money") {
      if (shown === last || shown === "money") world.scoreboard.clearObjectiveAtDisplaySlot("Sidebar");
      delKey(`${NS}:vsb`);
    }
  } catch {}
}
