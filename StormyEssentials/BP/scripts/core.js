// Stormy Essentials - core: storage, settings, scoreboards, permissions, form helpers.
// Made by ItzStormyDev. Free script: https://femboystormy.me/
import { world, system, Player } from "@minecraft/server";
import { ActionFormData, ModalFormData, MessageFormData, FormCancelationReason } from "@minecraft/server-ui";

export const NS = "stormy";
export const VERSION = "1.3.0";
export const AUTHOR = "ItzStormyDev";
export const WEBSITE = "femboystormy.me";

// ---------------------------------------------------------------- storage
export function getJSON(key, fallback) {
  try {
    const raw = world.getDynamicProperty(key);
    if (typeof raw === "string") return JSON.parse(raw);
  } catch {}
  return fallback;
}
export function setJSON(key, value) {
  const s = JSON.stringify(value);
  if (s.length > 32000) throw new Error(`Too much data to save in ${key}.`);
  world.setDynamicProperty(key, s);
}
export function delKey(key) { world.setDynamicProperty(key, undefined); }
export function keysWithPrefix(prefix) { return world.getDynamicPropertyIds().filter((k) => k.startsWith(prefix)); }

export function getPJSON(player, key, fallback) {
  try {
    const raw = player.getDynamicProperty(key);
    if (typeof raw === "string") return JSON.parse(raw);
  } catch {}
  return fallback;
}
export function setPJSON(player, key, value) { player.setDynamicProperty(key, JSON.stringify(value)); }

// ---------------------------------------------------------------- settings (cached)
export const FEATURES = [
  ["spawn", "/spawn"], ["homes", "/sethome /home /delhome"], ["tpa", "/tpa /tpahere"],
  ["sell", "/sell"], ["pay", "/pay"], ["discord", "/discord"], ["report", "/report"], ["rules", "/rules"],
  ["firstJoinSpawn", "Send new players to spawn"], ["joinMessages", "Join + welcome messages"],
];

export const DEFAULT_RULES = [
  "§f1. Be respectful to everyone.",
  "§f2. No griefing or stealing.",
  "§f3. No hacks, x-ray or exploits.",
  "§f4. No spamming or advertising.",
  "§f5. Listen to staff.",
];

export const DEFAULTS = {
  serverName: "§bStormy",
  discord: "discord.gg/your-invite",
  currency: "$",
  startMoney: 100,
  spawnDelay: 3,      // teleport wait in seconds for /spawn /home /tpa (0 = instant)
  spawnCooldown: 10,  // seconds between teleports
  combatTime: 10,     // seconds a player can't teleport after PvP (0 = off)
  maxHomes: 3,
  tpaTimeout: 60,
  warnKick: 3,        // warnings before an automatic kick (0 = never)
  sidebarMode: "custom",
  joinMessage: "§7Welcome back, §b{name}§7! §8({online} online)",
  firstJoinMessage: "§eWelcome §b{name}§e to the server for the first time!",
  rules: DEFAULT_RULES,
  features: Object.fromEntries(FEATURES.map(([k]) => [k, true])),
};

let cache = null;
export let TAG = "§8[§bStormy§8]§r ";

export function settings() {
  if (!cache) {
    const saved = getJSON(`${NS}:settings`, {});
    const s = { ...DEFAULTS, ...saved, features: { ...DEFAULTS.features, ...(saved.features ?? {}) } };
    if (saved.sidebar === false && !saved.sidebarMode) s.sidebarMode = "off";   // v1.0
    if (s.sidebarMode !== "off") s.sidebarMode = "custom";                          // vanilla mode removed in 1.3
    delete s.sidebar; delete s.vanillaObjective;
    cache = s;
    TAG = `§8[§r${s.serverName}§8]§r `;
  }
  return cache;
}
export function saveSettings(s) { setJSON(`${NS}:settings`, s); cache = null; settings(); }
export function feature(name) { return settings().features[name] !== false; }
export function featureOff(player) { player.sendMessage(TAG + "§cThat command is turned off on this server."); }

// Fills {name} {online} {server} in staff-written messages.
export function fillVars(text, player) {
  return String(text)
    .replace(/\{name\}/g, player.name)
    .replace(/\{online\}/g, String(world.getAllPlayers().length))
    .replace(/\{server\}/g, settings().serverName);
}

const DEFAULT_PRICES = {
  "minecraft:cobblestone": 1, "minecraft:stone": 2, "minecraft:dirt": 1, "minecraft:sand": 1,
  "minecraft:oak_log": 4, "minecraft:spruce_log": 4, "minecraft:birch_log": 4, "minecraft:jungle_log": 4,
  "minecraft:acacia_log": 4, "minecraft:dark_oak_log": 4, "minecraft:mangrove_log": 4, "minecraft:cherry_log": 4,
  "minecraft:coal": 5, "minecraft:raw_copper": 4, "minecraft:copper_ingot": 6,
  "minecraft:raw_iron": 8, "minecraft:iron_ingot": 10, "minecraft:raw_gold": 15, "minecraft:gold_ingot": 20,
  "minecraft:redstone": 3, "minecraft:lapis_lazuli": 4, "minecraft:quartz": 6,
  "minecraft:diamond": 100, "minecraft:emerald": 50, "minecraft:netherite_scrap": 300, "minecraft:netherite_ingot": 1500,
  "minecraft:wheat": 2, "minecraft:carrot": 1, "minecraft:potato": 1, "minecraft:beetroot": 1,
  "minecraft:pumpkin": 4, "minecraft:melon_slice": 1, "minecraft:sugar_cane": 2, "minecraft:cactus": 2,
  "minecraft:rotten_flesh": 1, "minecraft:bone": 2, "minecraft:string": 2, "minecraft:gunpowder": 4,
  "minecraft:spider_eye": 3, "minecraft:ender_pearl": 15, "minecraft:blaze_rod": 20,
};
export { DEFAULT_PRICES };
let priceCache = null;
export function prices() { return (priceCache ??= getJSON(`${NS}:prices`, DEFAULT_PRICES)); }
export function savePrices(p) { setJSON(`${NS}:prices`, p); priceCache = null; }

// ---------------------------------------------------------------- permissions
export function isOp(player) {
  try { if (player.playerPermissionLevel >= 2) return true; } catch {}   // Operator
  try { if (player.commandPermissionLevel >= 1) return true; } catch {}  // GameDirectors+
  try { if (typeof player.isOp === "function" && player.isOp()) return true; } catch {}
  return false;
}
// Admin: operators, or the "staff"/"admin" tag. Mod: the "mod" tag (moderation tools only).
export function isAdmin(player) { return player.hasTag("staff") || player.hasTag("admin") || isOp(player); }
export function isMod(player) { return isAdmin(player) || player.hasTag("mod"); }
export function roleLabel(player) { return isAdmin(player) ? "§c[Admin]" : player.hasTag("mod") ? "§9[Mod]" : ""; }

// ---------------------------------------------------------------- formatting
export const prettyName = (id) => id.replace(/^minecraft:/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
export function fmt(n) { return settings().currency + Math.floor(n).toLocaleString("en-US"); }
export function short(n) {
  const a = Math.abs(n);
  for (const [v, s] of [[1e9, "B"], [1e6, "M"], [1e3, "K"]])
    if (a >= v) return (n / v).toFixed(a >= v * 100 ? 0 : 1).replace(/\.0$/, "") + s;
  return String(Math.floor(n));
}
export function fmtTime(sec) {
  const d = Math.floor(sec / 86400), h = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}
export function fmtLeft(ms) { return ms <= 0 ? "0m" : fmtTime(Math.ceil(ms / 1000)); }
export function stamp() {
  const d = new Date();
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

// ---------------------------------------------------------------- scoreboards + money
export const BUILTIN = { money: "§aMoney", kills: "§cKills", deaths: "§7Deaths", playtime: "§bPlaytime" };

export function objective(id, display) {
  return world.scoreboard.getObjective(id) ?? world.scoreboard.addObjective(id, display ?? BUILTIN[id] ?? id);
}
export function scoreOf(id, player) {
  try { return world.scoreboard.getObjective(id)?.getScore(player) ?? 0; } catch { return 0; }
}
export function addScore(id, player, n) {
  try { const o = objective(id); o.setScore(player, (o.getScore(player) ?? 0) + n); } catch {}
}
export function scoreText(id, n) { return id === "money" ? fmt(n) : n.toLocaleString("en-US"); }

export function getMoney(player) { return scoreOf("money", player); }
export function setMoney(player, amount) {
  objective("money").setScore(player, Math.max(0, Math.min(2147483647, Math.floor(amount))));
}
export function addMoney(player, amount) { setMoney(player, getMoney(player) + amount); }

// Offline players show on scoreboards as "offline player": remember names, one key per player.
const NAME_PREFIX = `${NS}:n:`;
const nameMem = new Map();
export function rememberName(player) {
  const id = player.scoreboardIdentity?.id;
  if (id === undefined || nameMem.get(id) === player.name) return;
  nameMem.set(id, player.name);
  if (world.getDynamicProperty(NAME_PREFIX + id) !== player.name) world.setDynamicProperty(NAME_PREFIX + id, player.name);
}
export function participantName(p) {
  let n = nameMem.get(p.id);
  if (n === undefined) {
    const saved = world.getDynamicProperty(NAME_PREFIX + p.id);
    if (typeof saved === "string") { nameMem.set(p.id, saved); n = saved; }
  }
  if (n) return n;
  try {
    const d = p.displayName;
    return d.includes("offlinePlayerName") ? "§7(offline player)" : d;
  } catch { return "?"; }
}
export function migrateOldData() {
  const old = getJSON(`${NS}:names`, null);   // v1.2 kept every name in one key
  if (old) { for (const [id, name] of Object.entries(old)) world.setDynamicProperty(NAME_PREFIX + id, name); delKey(`${NS}:names`); }
}

export function sortedScores(id) {
  const o = world.scoreboard.getObjective(id);
  return o ? o.getScores().sort((a, b) => b.score - a.score) : [];
}
export function topScores(id, count = 10) {
  return sortedScores(id).slice(0, count).map((s) => ({ name: participantName(s.participant), score: s.score }));
}

// ---------------------------------------------------------------- staff log
export function logAction(player, text) {
  const log = getJSON(`${NS}:log`, []);
  log.unshift(`§8${stamp()}§r §e${player.name}§7: ${String(text).slice(0, 120)}`);
  setJSON(`${NS}:log`, log.slice(0, 60));
}
export function notifyStaff(text) {
  for (const p of world.getAllPlayers()) if (isMod(p)) { p.sendMessage(text); try { p.playSound("note.pling"); } catch {} }
}

// ---------------------------------------------------------------- server speed
export let tps = 20;
let lastSecond = Date.now();
export function measureTps() {
  const now = Date.now();
  tps = tps * 0.6 + Math.min(20, 20000 / Math.max(1, now - lastSecond)) * 0.4;
  lastSecond = now;
}

// ---------------------------------------------------------------- players + forms
export function playerFrom(origin) {
  const e = origin.sourceEntity ?? origin.initiator;
  return e instanceof Player ? e : undefined;
}
export function onlinePlayer(name) {
  const n = String(name).toLowerCase();
  return world.getAllPlayers().find((p) => p.name.toLowerCase() === n);
}
export function others(player) { return world.getAllPlayers().filter((p) => p.id !== player.id).sort((a, b) => a.name.localeCompare(b.name)); }

// Forms opened from chat fail with "UserBusy" while the chat screen is still closing: retry.
export async function show(player, form) {
  for (let i = 0; i < 40; i++) {
    const res = await form.show(player);
    if (res.cancelationReason !== FormCancelationReason.UserBusy) return res;
    await new Promise((r) => system.runTimeout(r, 5));
    if (!player.isValid) return res;
  }
  return { canceled: true };
}

export const BACK = "§8< Back";

// ActionForm from [label, icon, handler] rows (falsy rows are skipped).
export async function menu(player, title, body, rows, back) {
  rows = rows.filter(Boolean);
  const form = new ActionFormData().title(title).body(body);
  for (const [label, icon] of rows) icon ? form.button(label, icon) : form.button(label);
  if (back) form.button(BACK);
  const res = await show(player, form);
  if (res.canceled) return;
  if (back && res.selection === rows.length) return back();
  const row = rows[res.selection];
  if (!row) return;
  try { return await row[2](); }
  catch (e) { player.sendMessage(TAG + `§cSomething went wrong: ${e}`); console.warn(`[Stormy] ${e?.stack ?? e}`); }
}

export async function info(player, title, body) {
  await show(player, new ActionFormData().title(title).body(body).button(BACK));
}

export async function confirm(player, title, body, yes = "§cConfirm") {
  const r = await show(player, new MessageFormData().title(title).body(body).button1("§aCancel").button2(yes));
  return r.selection === 1;
}

export async function askNumber(player, title, label, placeholder = "100") {
  const r = await show(player, new ModalFormData().title(title).textField(label, placeholder));
  if (r.canceled) return undefined;
  const n = Math.floor(Number(r.formValues[0]));
  if (!Number.isFinite(n)) { player.sendMessage(TAG + "§cThat isn't a number."); return undefined; }
  return n;
}

export { ActionFormData, ModalFormData, MessageFormData };
