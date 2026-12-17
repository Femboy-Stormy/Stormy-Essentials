// Stormy Essentials - teleports: /spawn, homes, /tpa, combat tag.
import { world, system, Player } from "@minecraft/server";
import {
  NS, TAG, settings, feature, featureOff, getJSON, setJSON, getPJSON, setPJSON, isMod, isAdmin, show, others,
  ActionFormData, ModalFormData,
} from "./core.js";

const lastTp = new Map();     // player id -> tick of last teleport
const pending = new Map();    // player id -> interval id of a warmup
const combat = new Map();     // player id -> tick combat ends
const tpaRequests = new Map(); // target id -> { from, here, expires }

export function cleanupPlayer(id) {
  const run = pending.get(id);
  if (run !== undefined) system.clearRun(run);
  pending.delete(id); combat.delete(id); tpaRequests.delete(id);
}

// ---------------------------------------------------------------- combat tag
export function combatLeft(player) {
  const t = combat.get(player.id);
  return t === undefined ? 0 : Math.max(0, Math.ceil((t - system.currentTick) / 20));
}
export function tagCombat(a, b) {
  const secs = settings().combatTime;
  if (!secs) return;
  for (const p of [a, b]) {
    if (!combatLeft(p)) p.sendMessage(TAG + `§cYou are in combat! Teleports are blocked for ${secs}s.`);
    combat.set(p.id, system.currentTick + secs * 20);
  }
}

// ---------------------------------------------------------------- teleport with warmup
// Staff skip the wait, the cooldown and the combat block.
function startTeleport(player, label, go) {
  const s = settings();
  const staff = isMod(player);
  const fight = combatLeft(player);
  if (fight && !staff) { player.sendMessage(TAG + `§cYou can't teleport in combat. Wait §e${fight}s§c.`); return; }
  const last = lastTp.get(player.id);
  const wait = last === undefined ? 0 : Math.ceil((s.spawnCooldown * 20 - (system.currentTick - last)) / 20);
  if (wait > 0 && !staff) { player.sendMessage(TAG + `§cWait §e${wait}s§c before teleporting again.`); return; }
  if (pending.has(player.id)) { player.sendMessage(TAG + "§eYou're already teleporting..."); return; }

  const finish = () => {
    try { go(); } catch (e) { player.sendMessage(TAG + `§cTeleport failed: ${e}`); return; }
    try { player.playSound("mob.endermen.portal"); } catch {}
    lastTp.set(player.id, system.currentTick);
  };
  if (s.spawnDelay <= 0 || staff) { finish(); return; }

  const start = player.location;
  let left = s.spawnDelay;
  player.sendMessage(TAG + `§eTeleporting to ${label} in §6${left}s§e - don't move!`);
  player.onScreenDisplay.setActionBar(`§eTeleporting in §6${left}s`);
  const id = system.runInterval(() => {
    const stop = (why) => { system.clearRun(id); pending.delete(player.id); if (why) player.sendMessage(TAG + why); };
    if (!player.isValid) return stop();
    const p = player.location;
    if (Math.abs(p.x - start.x) > 0.6 || Math.abs(p.y - start.y) > 0.6 || Math.abs(p.z - start.z) > 0.6) return stop("§cTeleport cancelled - you moved.");
    if (combatLeft(player)) return stop("§cTeleport cancelled - you were attacked.");
    left--;
    if (left <= 0) { stop(); finish(); }
    else player.onScreenDisplay.setActionBar(`§eTeleporting in §6${left}s`);
  }, 20);
  pending.set(player.id, id);
}

// ---------------------------------------------------------------- spawn
export function spawnPoint() {
  const saved = getJSON(`${NS}:spawn`, null);
  if (saved) return saved;
  const d = world.getDefaultSpawnLocation();
  return { x: d.x + 0.5, y: d.y, z: d.z + 0.5, dim: "minecraft:overworld", top: d.y > 320 || d.y < -64 };
}
export function hasCustomSpawn() { return getJSON(`${NS}:spawn`, null) !== null; }
export function setSpawnHere(player) {
  const l = player.location, r = player.getRotation();
  setJSON(`${NS}:spawn`, { x: l.x, y: l.y, z: l.z, dim: player.dimension.id, rot: { x: r.x, y: r.y } });
}

// Teleports right away (no wait). Used by /spawn after the wait, staff tools and first join.
export function doTeleport(player) {
  const s = spawnPoint();
  const dim = world.getDimension(s.dim);
  if (s.top) {
    // World spawn has no fixed height: drop the player there, then put them on the surface.
    player.teleport({ x: s.x, y: 200, z: s.z }, { dimension: dim });
    system.runTimeout(() => {
      try { player.runCommand(`spreadplayers ${Math.floor(s.x)} ${Math.floor(s.z)} 0 1 @s`); } catch {}
    }, 2);
  } else {
    player.teleport({ x: s.x, y: s.y, z: s.z }, { dimension: dim, rotation: s.rot });
  }
  player.sendMessage(TAG + "§aTeleported to spawn!");
}

export function spawnCommand(player) {
  if (!feature("spawn")) return featureOff(player);
  startTeleport(player, "spawn", () => doTeleport(player));
}

// ---------------------------------------------------------------- homes (saved on the player)
const HOMES = `${NS}:homes`;
export function homesOf(player) { return getPJSON(player, HOMES, {}); }
function cleanName(n) { return String(n ?? "").toLowerCase().replace(/[^a-z0-9_\-]/g, "").slice(0, 16) || "home"; }
export function maxHomes(player) { return isAdmin(player) ? Math.max(10, settings().maxHomes) : settings().maxHomes; }

export function setHome(player, name) {
  if (!feature("homes")) return featureOff(player);
  const homes = homesOf(player);
  const n = cleanName(name);
  const max = maxHomes(player);
  if (!homes[n] && Object.keys(homes).length >= max) {
    player.sendMessage(TAG + `§cYou can only have §e${max}§c home(s). Delete one with §e/delhome <name>§c.`);
    return;
  }
  const l = player.location, r = player.getRotation();
  homes[n] = { x: l.x, y: l.y, z: l.z, dim: player.dimension.id, rx: r.x, ry: r.y };
  setPJSON(player, HOMES, homes);
  player.sendMessage(TAG + `§aHome §e${n}§a set! Use §e/home${n === "home" ? "" : " " + n}§a to go back. §7(${Object.keys(homes).length}/${max})`);
}

function goHome(player, name, h) {
  startTeleport(player, `home §6${name}§e`, () => {
    player.teleport({ x: h.x, y: h.y, z: h.z }, { dimension: world.getDimension(h.dim), rotation: { x: h.rx ?? 0, y: h.ry ?? 0 } });
    player.sendMessage(TAG + `§aWelcome home! §7(${name})`);
  });
}

async function pickHome(player, title) {
  const names = Object.keys(homesOf(player)).sort();
  const form = new ActionFormData().title(title).body(`§7Your homes (${names.length}/${maxHomes(player)}):`);
  for (const n of names) form.button(`§2${n}`);
  const res = await show(player, form);
  return res.canceled ? undefined : names[res.selection];
}

export async function homeCommand(player, name) {
  if (!feature("homes")) return featureOff(player);
  const homes = homesOf(player);
  const names = Object.keys(homes);
  if (!names.length) { player.sendMessage(TAG + "§cYou don't have a home yet. Stand somewhere and type §e/sethome§c."); return; }
  if (name !== undefined) {
    const n = cleanName(name);
    if (!homes[n]) { player.sendMessage(TAG + `§cNo home called §e${n}§c. Your homes: §f${names.join(", ")}`); return; }
    return goHome(player, n, homes[n]);
  }
  if (names.length === 1) return goHome(player, names[0], homes[names[0]]);
  const pick = await pickHome(player, "§2Your Homes");
  if (pick) goHome(player, pick, homesOf(player)[pick]);
}

export async function delHome(player, name) {
  if (!feature("homes")) return featureOff(player);
  const homes = homesOf(player);
  if (!Object.keys(homes).length) { player.sendMessage(TAG + "§cYou don't have any homes."); return; }
  const n = name !== undefined ? cleanName(name) : await pickHome(player, "§4Delete a Home");
  if (!n) return;
  if (!homes[n]) { player.sendMessage(TAG + `§cNo home called §e${n}§c.`); return; }
  delete homes[n];
  setPJSON(player, HOMES, homes);
  player.sendMessage(TAG + `§eDeleted home §6${n}§e.`);
}

// ---------------------------------------------------------------- /tpa
function single(player, targets) {
  const list = (targets ?? []).filter((t) => t instanceof Player);
  if (list.length !== 1) { player.sendMessage(TAG + "§cPick exactly one player."); return undefined; }
  return list[0];
}

async function pickPlayer(player, title) {
  const list = others(player);
  if (!list.length) { player.sendMessage(TAG + "§cNobody else is online."); return undefined; }
  const res = await show(player, new ModalFormData().title(title).dropdown("Player", list.map((p) => p.name)));
  return res.canceled ? undefined : list[res.formValues[0]];
}

export async function tpaCommand(player, targets, here = false) {
  if (!feature("tpa")) return featureOff(player);
  const target = targets === undefined ? await pickPlayer(player, here ? "§bTeleport Here Request" : "§bTeleport Request") : single(player, targets);
  if (!target?.isValid) return;
  if (target.id === player.id) { player.sendMessage(TAG + "§cYou can't send a request to yourself."); return; }
  const timeout = settings().tpaTimeout;
  tpaRequests.set(target.id, { from: player.id, here, expires: system.currentTick + timeout * 20 });
  player.sendMessage(TAG + `§aRequest sent to §e${target.name}§a. It runs out in ${timeout}s.`);
  target.sendMessage(TAG + (here
    ? `§e${player.name}§b wants you to teleport to them.`
    : `§e${player.name}§b wants to teleport to you.`) + `\n§aType §2/tpaccept§a to accept or §c/tpdeny§a to deny. §7(${timeout}s)`);
  try { target.playSound("random.orb"); } catch {}
}

function takeRequest(player) {
  const req = tpaRequests.get(player.id);
  tpaRequests.delete(player.id);
  if (!req || req.expires < system.currentTick) { player.sendMessage(TAG + "§cYou don't have a teleport request."); return undefined; }
  const from = world.getAllPlayers().find((p) => p.id === req.from);
  if (!from) { player.sendMessage(TAG + "§cThat player has left."); return undefined; }
  return { ...req, from };
}

export function tpAccept(player) {
  if (!feature("tpa")) return featureOff(player);
  const req = takeRequest(player);
  if (!req) return;
  const mover = req.here ? player : req.from;
  const dest = req.here ? req.from : player;
  req.from.sendMessage(TAG + `§a${player.name} accepted your request.`);
  player.sendMessage(TAG + "§aRequest accepted.");
  startTeleport(mover, dest.name, () => {
    if (!dest.isValid) throw "the other player left";
    mover.teleport(dest.location, { dimension: dest.dimension });
    mover.sendMessage(TAG + `§aTeleported to ${dest.name}.`);
  });
}

export function tpDeny(player) {
  if (!feature("tpa")) return featureOff(player);
  const req = takeRequest(player);
  if (!req) return;
  req.from.sendMessage(TAG + `§c${player.name} denied your teleport request.`);
  player.sendMessage(TAG + "§eRequest denied.");
}
