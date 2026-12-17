// Stormy Essentials - /modmenu. Mods get moderation tools; admins get everything.
import { world, system } from "@minecraft/server";
import {
  NS, TAG, VERSION, AUTHOR, WEBSITE, FEATURES, DEFAULTS, DEFAULT_RULES, DEFAULT_PRICES, BUILTIN,
  settings, saveSettings, prices, savePrices, getJSON, setJSON, isAdmin, isMod, isOp, roleLabel,
  fmt, fmtTime, fmtLeft, prettyName, scoreOf, scoreText, topScores, getMoney, setMoney, addMoney, objective,
  logAction, tps, show, menu, info, confirm, askNumber, BACK, onlinePlayer,
  ActionFormData, ModalFormData,
} from "./core.js";
import {
  sidebarConfig, saveSidebar, cleanSidebar, titleFrames, rankOf, pauseSidebar, DEFAULT_SIDEBAR, SB_MAX_LINES, PLACEHOLDERS,
} from "./sidebar.js";
import { doTeleport, setSpawnHere, homesOf } from "./teleport.js";
import {
  kickName, banList, addBan, removeBan, BAN_TIMES, warnsOf, warnPlayer, reports, resolveReport, clearReports,
} from "./moderation.js";

const ICON = {
  players: "textures/items/name_tag", reports: "textures/items/paper", bans: "textures/blocks/barrier",
  world: "textures/blocks/grass_side_carried", me: "textures/items/diamond_sword", economy: "textures/items/gold_ingot",
  scores: "textures/items/book_written", sidebar: "textures/items/map_empty", log: "textures/items/book_writable",
  settings: "textures/items/redstone_dust", credits: "textures/items/nether_star",
};

// ---------------------------------------------------------------- main menu
export async function modMenu(player) {
  if (!isMod(player)) {
    player.sendMessage(TAG + "§cOnly staff can open the mod menu.");
    return;
  }
  const admin = isAdmin(player);
  const online = world.getAllPlayers().length;
  const bans = banList().length;
  const reps = reports().length;
  const tpsColor = tps >= 18 ? "§a" : tps >= 12 ? "§e" : "§c";
  return menu(player, "§l§cMod Menu",
    `§7Hi §f${player.name} ${roleLabel(player)}\n§7Online: §f${online}   §7Reports: ${reps ? "§c" : "§f"}${reps}   §7Bans: §f${bans}   §7TPS: ${tpsColor}${tps.toFixed(1)}`,
    [
      ["§1Players\n§8manage online players", ICON.players, () => playerList(player)],
      [`§cReports §8(${reps})\n§8from /report`, ICON.reports, () => reportsMenu(player)],
      [`§4Bans §8(${bans})\n§8view, unban, ban offline`, ICON.bans, () => banMenu(player)],
      ["§5Staff Tools\n§8vanish, night vision, heal", ICON.me, () => staffTools(player)],
      admin && ["§2World Tools\n§8spawn, time, weather, lag", ICON.world, () => worldTools(player)],
      admin && ["§6Economy\n§8money, prices, payouts", ICON.economy, () => economyMenu(player)],
      admin && ["§3Scoreboards\n§8leaderboards, scores", ICON.scores, () => scoreboardMenu(player)],
      admin && ["§dSidebar\n§8layout, JSON, on/off", ICON.sidebar, () => sidebarMenu(player)],
      ["§8Staff Log\n§8who did what", ICON.log, () => staffLog(player)],
      admin && ["§8Server Settings\n§8features, rules, messages", ICON.settings, () => settingsMenu(player)],
      ["§5Credits", ICON.credits, () => creditsPage(player)],
    ]);
}

// ---------------------------------------------------------------- players
function playerFlags(p) {
  const f = [roleLabel(p)];
  if (p.hasTag(`${NS}:frozen`)) f.push("§b[frozen]");
  if (p.hasTag(`${NS}:vanish`)) f.push("§7[vanished]");
  return f.filter(Boolean).join(" ");
}

async function playerList(player) {
  const players = world.getAllPlayers().sort((a, b) => a.name.localeCompare(b.name));
  return menu(player, `§1Players §8(${players.length})`, "§7Pick a player.",
    players.map((p) => [`${p.name} §8${rankOf(p)}\n§8${fmt(getMoney(p))} ${playerFlags(p)}`, undefined, () => playerActions(player, p)]),
    () => modMenu(player));
}

function playerInfo(t) {
  const l = t.location;
  let gm = "?"; try { gm = String(t.getGameMode()); } catch {}
  const limit = settings().warnKick;
  return [
    `§7Rank: §r${rankOf(t)}   ${playerFlags(t)}`,
    `§7Money: §e${fmt(getMoney(t))}`,
    `§7Kills / Deaths: §c${scoreOf("kills", t)} §7/ §f${scoreOf("deaths", t)}`,
    `§7Playtime: §b${fmtTime(scoreOf("playtime", t))}`,
    `§7Health: §c${Math.round(t.getComponent("minecraft:health")?.currentValue ?? 0)}   §7Gamemode: §f${gm}`,
    `§7Position: §f${Math.floor(l.x)} ${Math.floor(l.y)} ${Math.floor(l.z)} §8(${t.dimension.id.replace("minecraft:", "")})`,
    `§7Homes: §f${Object.keys(homesOf(t)).length}   §7Warnings: §6${warnsOf(t)}${limit ? `§7/${limit}` : ""}`,
  ].join("\n");
}

async function playerActions(player, target) {
  if (!target.isValid) { player.sendMessage(TAG + "§cThat player left."); return playerList(player); }
  const admin = isAdmin(player);
  const again = () => playerActions(player, target);
  const frozen = target.hasTag(`${NS}:frozen`);
  // Mods can't use punishments on other staff. Admins can on anyone except themselves.
  const protectedTarget = !admin && isMod(target);
  const self = target.id === player.id;
  const run = (fn, punish = false) => () => {
    if (!target.isValid) { player.sendMessage(TAG + "§cThat player left."); return; }
    if (punish && self) { player.sendMessage(TAG + "§cYou can't do that to yourself."); return again(); }
    if (punish && protectedTarget) { player.sendMessage(TAG + "§cMods can't do that to other staff."); return again(); }
    return fn();
  };
  return menu(player, `§1${target.name}`, playerInfo(target), [
    ["§1Teleport To", undefined, run(() => {
      player.teleport(target.location, { dimension: target.dimension });
      player.sendMessage(TAG + `§aTeleported to ${target.name}.`);
    })],
    ["§1Bring Here", undefined, run(() => {
      target.teleport(player.location, { dimension: player.dimension });
      target.sendMessage(TAG + "§eYou were teleported by staff.");
      logAction(player, `brought ${target.name} to them`);
    }, true)],
    ["§3View Inventory", undefined, run(async () => { await viewInventory(player, target); return again(); })],
    [frozen ? "§3Unfreeze" : "§3Freeze", undefined, run(() => {
      if (frozen) { target.removeTag(`${NS}:frozen`); target.runCommand("inputpermission set @s movement enabled"); target.sendMessage(TAG + "§aYou can move again."); }
      else { target.addTag(`${NS}:frozen`); target.runCommand("inputpermission set @s movement disabled"); target.sendMessage(TAG + "§cYou have been frozen by staff."); }
      logAction(player, `${frozen ? "unfroze" : "froze"} ${target.name}`);
      return again();
    }, true)],
    ["§6Warn", undefined, run(() => warnMenu(player, target), true)],
    ["§4Kick", undefined, run(() => kickMenu(player, target), true)],
    ["§4Ban", undefined, run(async () => { await banPrompt(player, target.name); }, true)],
    admin && ["§2Heal & Feed", undefined, run(() => {
      target.getComponent("minecraft:health")?.resetToMaxValue();
      try { target.addEffect("saturation", 20, { amplifier: 20, showParticles: false }); } catch {}
      target.extinguishFire?.();
      player.sendMessage(TAG + `§aHealed ${target.name}.`);
      return again();
    })],
    admin && ["§6Money", undefined, run(async () => { await moneyEditor(player, target); return again(); })],
    admin && ["§dSet Rank", undefined, run(async () => { await rankEditor(player, target); return again(); })],
    admin && ["§cStaff Role", undefined, run(async () => { await roleEditor(player, target); return again(); }, true)],
    admin && ["§5Gamemode", undefined, run(async () => { await gamemodeMenu(player, target); return again(); })],
    admin && ["§4Clear Inventory", undefined, run(async () => {
      if (await confirm(player, "§4Clear Inventory", `Clear §e${target.name}§r's whole inventory?`, "§cClear")) {
        target.getComponent("minecraft:inventory").container.clearAll();
        player.sendMessage(TAG + `§eCleared ${target.name}'s inventory.`);
        logAction(player, `cleared ${target.name}'s inventory`);
      }
      return again();
    }, true)],
  ], () => playerList(player));
}

async function viewInventory(player, target) {
  const lines = [];
  const inv = target.getComponent("minecraft:inventory")?.container;
  const eq = target.getComponent("minecraft:equippable");
  for (const slot of ["Head", "Chest", "Legs", "Feet", "Offhand"]) {
    try { const it = eq?.getEquipment(slot); if (it) lines.push(`§d${slot}: §f${it.amount}x ${prettyName(it.typeId)}`); } catch {}
  }
  for (let i = 0; i < (inv?.size ?? 0); i++) {
    const it = inv.getItem(i);
    if (it) lines.push(`§7${i < 9 ? `Hotbar ${i + 1}` : `Slot ${i + 1}`}: §f${it.amount}x ${prettyName(it.typeId)}${it.nameTag ? ` §8"${it.nameTag}"` : ""}`);
  }
  await info(player, `§3${target.name}'s Inventory`, lines.join("\n") || "§7Empty.");
}

async function moneyEditor(player, target) {
  const res = await show(player, new ModalFormData().title(`§6Money - ${target.name}`)
    .dropdown(`Current: ${fmt(getMoney(target))}`, ["Add", "Remove", "Set to"])
    .textField("Amount", "100"));
  if (res.canceled) return;
  const [mode, raw] = res.formValues;
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < 0) { player.sendMessage(TAG + "§cEnter a positive number."); return; }
  if (mode === 0) addMoney(target, n); else if (mode === 1) addMoney(target, -n); else setMoney(target, n);
  player.sendMessage(TAG + `§a${target.name} now has §e${fmt(getMoney(target))}§a.`);
  logAction(player, `${["gave", "took", "set"][mode]} ${fmt(n)} ${["to", "from", "for"][mode]} ${target.name}`);
}

async function rankEditor(player, target) {
  const current = target.getTags().find((t) => t.startsWith("rank:"))?.slice(5) ?? "";
  const res = await show(player, new ModalFormData().title(`§dRank - ${target.name}`)
    .textField("Rank shown on the sidebar. Leave empty to remove it.\n§7Colour codes work, e.g. §§cAdmin", "§cAdmin", { defaultValue: current }));
  if (res.canceled) return;
  const rank = String(res.formValues[0] ?? "").trim().slice(0, 40);
  for (const t of target.getTags()) if (t.startsWith("rank:")) target.removeTag(t);
  if (rank) target.addTag(`rank:${rank}`);
  player.sendMessage(TAG + (rank ? `§a${target.name}'s rank is now §r${rank}§a.` : `§e${target.name}'s rank was removed.`));
  logAction(player, rank ? `set ${target.name}'s rank to ${rank}` : `removed ${target.name}'s rank`);
}

async function roleEditor(player, target) {
  const roles = ["Player", "§9Mod §7(moderation only)", "§cAdmin §7(everything)"];
  const current = target.hasTag("staff") || target.hasTag("admin") ? 2 : target.hasTag("mod") ? 1 : 0;
  const res = await show(player, new ModalFormData().title(`§cStaff Role - ${target.name}`)
    .dropdown(`Mods can: see players, teleport, freeze, warn, kick, ban, read reports.\nAdmins can do everything.${isOp(target) ? "\n\n§eThis player is an operator, so they are always an admin." : ""}`, roles, { defaultValueIndex: current }));
  if (res.canceled) return;
  const role = res.formValues[0];
  for (const t of ["staff", "admin", "mod"]) target.removeTag(t);
  if (role === 1) target.addTag("mod");
  if (role === 2) target.addTag("staff");
  const name = ["Player", "Mod", "Admin"][role];
  target.sendMessage(TAG + (role ? `§aYou are now §e${name}§a! Use §e/modmenu§a.` : "§eYou are no longer staff."));
  player.sendMessage(TAG + `§a${target.name} is now ${name}.`);
  logAction(player, `set ${target.name}'s role to ${name}`);
}

async function gamemodeMenu(player, target) {
  const modes = ["Survival", "Creative", "Adventure", "Spectator"];
  const form = new ActionFormData().title(`§5Gamemode - ${target.name}`);
  for (const m of modes) form.button(m);
  const res = await show(player, form);
  if (res.canceled) return;
  target.setGameMode(modes[res.selection]);
  player.sendMessage(TAG + `§a${target.name} is now in ${modes[res.selection]}.`);
  logAction(player, `set ${target.id === player.id ? "themselves" : target.name} to ${modes[res.selection]}`);
}

async function warnMenu(player, target) {
  const res = await show(player, new ModalFormData().title(`§6Warn ${target.name}`)
    .textField(`Reason\n§7They have §6${warnsOf(target)}§7 warning(s).`, "Spamming chat")
    .toggle("Reset their warnings instead"));
  if (res.canceled) return playerActions(player, target);
  if (res.formValues[1]) {
    target.setDynamicProperty(`${NS}:warns`, 0);
    player.sendMessage(TAG + `§aReset ${target.name}'s warnings.`);
    logAction(player, `reset ${target.name}'s warnings`);
    return playerActions(player, target);
  }
  const kicked = warnPlayer(player, target, String(res.formValues[0] || "Breaking the rules"));
  if (!kicked) return playerActions(player, target);
}

async function kickMenu(player, target) {
  const res = await show(player, new ModalFormData().title(`§4Kick ${target.name}`).textField("Reason", "Breaking the rules"));
  if (res.canceled) return playerActions(player, target);
  const reason = String(res.formValues[0] || "Kicked by staff");
  try {
    kickName(target.name, reason);
    world.sendMessage(TAG + `§c${target.name} was kicked.`);
    logAction(player, `kicked ${target.name}: ${reason}`);
  } catch { player.sendMessage(TAG + "§cCouldn't kick (the world host can't be kicked)."); }
}

// ---------------------------------------------------------------- bans
async function banPrompt(player, name) {
  if (name.toLowerCase() === player.name.toLowerCase()) { player.sendMessage(TAG + "§cYou can't ban yourself."); return; }
  const online = onlinePlayer(name);
  if (online && !isAdmin(player) && isMod(online)) { player.sendMessage(TAG + "§cMods can't ban other staff."); return; }
  const res = await show(player, new ModalFormData().title(`§4Ban ${name}`)
    .textField("Reason", "Breaking the rules")
    .dropdown("How long", BAN_TIMES.map((t) => t[0]), { defaultValueIndex: 1 }));
  if (res.canceled) return;
  addBan(player, name, String(res.formValues[0] || "Breaking the rules").slice(0, 120), res.formValues[1]);
}

async function banMenu(player) {
  const bans = banList();
  return menu(player, `§4Bans §8(${bans.length})`, bans.length ? "§7Pick a ban to see it or unban." : "§7Nobody is banned.", [
    ["§4Ban a Player by Name\n§8works for offline players", ICON.bans, async () => {
      const r = await show(player, new ModalFormData().title("§4Ban by Name").textField("Exact player name (gamertag)", "Steve"));
      const name = r.canceled ? "" : String(r.formValues[0] ?? "").trim();
      if (name) await banPrompt(player, name.slice(0, 32));
      return banMenu(player);
    }],
    ...bans.map((b) => [`${b.name}\n§8${b.until ? fmtLeft(b.until - Date.now()) + " left" : "permanent"}`, undefined, async () => {
      const ok = await confirm(player, `§4${b.name}`,
        `§7Reason: §f${b.reason}\n§7Banned by: §f${b.by}${b.at ? ` §8(${b.at})` : ""}\n§7Time left: §f${b.until ? fmtLeft(b.until - Date.now()) : "permanent"}\n\nUnban them?`, "§aUnban");
      if (ok) { removeBan(b.name); player.sendMessage(TAG + `§a${b.name} was unbanned.`); logAction(player, `unbanned ${b.name}`); }
      return banMenu(player);
    }]),
  ], () => modMenu(player));
}

// ---------------------------------------------------------------- reports
async function reportsMenu(player) {
  const list = reports();
  return menu(player, `§cReports §8(${list.length})`, list.length ? "§7Newest first. Pick one to handle it." : "§7No reports right now.", [
    list.length && isAdmin(player) && ["§4Clear All Reports", undefined, async () => {
      if (await confirm(player, "§4Clear Reports", "Delete every report?", "§cClear")) { clearReports(); logAction(player, "cleared all reports"); }
      return reportsMenu(player);
    }],
    ...list.map((r) => [`§c${r.target} §8by ${r.by}\n§8${r.reason.slice(0, 30)}`, undefined, () => reportPage(player, r)]),
  ], () => modMenu(player));
}

async function reportPage(player, r) {
  const target = onlinePlayer(r.target);
  return menu(player, `§cReport: ${r.target}`,
    `§7Reported: §c${r.target} ${target ? "§a(online)" : "§8(offline)"}\n§7By: §f${r.by}\n§7When: §f${r.at} UTC\n§7Where: §f${r.where}\n\n§f${r.reason}`, [
    target && ["§1Open Player", undefined, () => playerActions(player, target)],
    ["§4Ban " + r.target, undefined, async () => { await banPrompt(player, r.target); return reportPage(player, r); }],
    ["§aMark as Handled\n§8removes the report", undefined, () => {
      resolveReport(r.id); logAction(player, `handled a report on ${r.target}`);
      return reportsMenu(player);
    }],
  ], () => reportsMenu(player));
}

// ---------------------------------------------------------------- world tools (admin)
async function worldTools(player) {
  const back = () => worldTools(player);
  const ow = () => world.getDimension("minecraft:overworld");
  return menu(player, "§2World Tools", "", [
    ["§2Set Spawn Here\n§8where /spawn takes players", undefined, () => {
      setSpawnHere(player);
      const l = player.location;
      player.sendMessage(TAG + `§aSpawn set to §f${Math.floor(l.x)} ${Math.floor(l.y)} ${Math.floor(l.z)}§a.`);
      logAction(player, `set spawn to ${Math.floor(l.x)} ${Math.floor(l.y)} ${Math.floor(l.z)}`);
    }],
    ["§6Broadcast Message", undefined, () => broadcast(player)],
    ["§eSet Day", undefined, () => { world.setTimeOfDay(1000); logAction(player, "set day"); return back(); }],
    ["§1Set Night", undefined, () => { world.setTimeOfDay(13000); logAction(player, "set night"); return back(); }],
    ["§bClear Weather", undefined, () => { ow().runCommand("weather clear"); logAction(player, "cleared the weather"); return back(); }],
    ["§9Make it Rain", undefined, () => { ow().runCommand("weather rain"); return back(); }],
    ["§4Clear Dropped Items\n§8cuts lag", undefined, () => {
      let n = 0;
      for (const d of ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"])
        for (const e of world.getDimension(d).getEntities({ type: "minecraft:item" })) { e.remove(); n++; }
      world.sendMessage(TAG + `§eCleared §6${n}§e dropped item stacks.`);
      logAction(player, `cleared ${n} dropped items`);
    }],
    ["§4Clear Hostile Mobs\n§8named mobs are kept", undefined, async () => {
      if (!(await confirm(player, "§4Clear Hostile Mobs", "Remove every hostile mob in every dimension?\n§7Mobs with a name tag are kept.", "§cClear"))) return back();
      let n = 0;
      for (const d of ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"])
        for (const e of world.getDimension(d).getEntities({ families: ["monster"] })) if (!e.nameTag) { e.remove(); n++; }
      player.sendMessage(TAG + `§eRemoved §6${n}§e hostile mobs.`);
      logAction(player, `cleared ${n} hostile mobs`);
    }],
  ], () => modMenu(player));
}

async function broadcast(player) {
  const res = await show(player, new ModalFormData().title("§6Broadcast").textField("Message", "Server restarting soon!").toggle("Show as title on screen"));
  if (res.canceled || !res.formValues[0]) return;
  const msg = String(res.formValues[0]);
  world.sendMessage(`§6§l[Announcement]§r §e${msg}`);
  if (res.formValues[1]) {
    pauseSidebar(100); // let the title show before the sidebar comes back
    for (const p of world.getAllPlayers()) p.onScreenDisplay.setTitle("§6Announcement", { subtitle: `§e${msg}`, fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 10 });
  }
  for (const p of world.getAllPlayers()) { try { p.playSound("note.pling"); } catch {} }
  logAction(player, `broadcast: ${msg}`);
}

// ---------------------------------------------------------------- staff tools (yourself)
async function staffTools(player) {
  const back = () => staffTools(player);
  const vanished = player.hasTag(`${NS}:vanish`);
  const nv = player.hasTag(`${NS}:nv`);
  return menu(player, "§5Staff Tools", "§7Things for yourself.", [
    [vanished ? "§5Vanish: §aON" : "§5Vanish: §cOFF", undefined, () => { toggleVanish(player); return back(); }],
    [nv ? "§9Night Vision: §aON" : "§9Night Vision: §cOFF", undefined, () => {
      if (nv) { player.removeTag(`${NS}:nv`); player.removeEffect("night_vision"); }
      else { player.addTag(`${NS}:nv`); player.addEffect("night_vision", 20000000, { showParticles: false }); }
      return back();
    }],
    ["§1Teleport to Spawn", undefined, () => doTeleport(player)],
    isAdmin(player) && ["§2Heal & Feed Me", undefined, () => {
      player.getComponent("minecraft:health")?.resetToMaxValue();
      try { player.addEffect("saturation", 20, { amplifier: 20, showParticles: false }); } catch {}
      player.sendMessage(TAG + "§aHealed.");
    }],
    isAdmin(player) && ["§5My Gamemode", undefined, () => gamemodeMenu(player, player)],
  ], () => modMenu(player));
}

function toggleVanish(player) {
  if (player.hasTag(`${NS}:vanish`)) {
    player.removeTag(`${NS}:vanish`);
    player.removeEffect("invisibility");
    player.sendMessage(TAG + "§aVanish off - you are visible.");
  } else {
    player.addTag(`${NS}:vanish`);
    player.addEffect("invisibility", 20000000, { showParticles: false });
    player.sendMessage(TAG + "§7Vanish on - you are invisible (armor still shows).");
  }
  logAction(player, `turned vanish ${player.hasTag(`${NS}:vanish`) ? "on" : "off"}`);
}

async function staffLog(player) {
  const log = getJSON(`${NS}:log`, []);
  return menu(player, "§8Staff Log", log.length ? log.slice(0, 30).join("\n") : "§7Nothing logged yet.", [
    isAdmin(player) && ["§4Clear Log", undefined, async () => {
      if (await confirm(player, "§4Clear Log", "Delete the whole staff log?", "§cClear")) { setJSON(`${NS}:log`, []); logAction(player, "cleared the log"); }
      return staffLog(player);
    }],
  ], () => modMenu(player));
}

// ---------------------------------------------------------------- economy (admin)
async function economyMenu(player) {
  const back = () => economyMenu(player);
  const total = (world.scoreboard.getObjective("money")?.getScores() ?? []).reduce((a, s) => a + s.score, 0);
  return menu(player, "§6Economy", `§7Money in the world: §e${fmt(total)}\n§7New players start with: §e${fmt(settings().startMoney)}`, [
    ["§6Richest Players", undefined, async () => { await leaderboardPage(player, "money"); return back(); }],
    ["§3Sell Prices", undefined, () => priceEditor(player)],
    ["§2Give Money to Everyone Online", undefined, async () => {
      const n = await askNumber(player, "§2Give Everyone", "Amount for each online player");
      if (n === undefined || n <= 0) return back();
      for (const p of world.getAllPlayers()) { addMoney(p, n); p.sendMessage(TAG + `§aYou received §e${fmt(n)}§a from staff!`); }
      logAction(player, `gave everyone online ${fmt(n)}`);
      return back();
    }],
    ["§4Reset Everyone's Money", undefined, async () => {
      if (await confirm(player, "§4Reset Money", "Set §ceveryone's§r money to 0, including offline players?\n§cThis can't be undone.", "§cReset")) {
        const o = objective("money");
        for (const p of o.getParticipants()) o.setScore(p, 0);
        world.sendMessage(TAG + "§eEveryone's money was reset.");
        logAction(player, "reset everyone's money");
      }
      return back();
    }],
  ], () => modMenu(player));
}

async function priceEditor(player) {
  const held = player.getComponent("minecraft:inventory").container.getItem(player.selectedSlotIndex);
  const list = { ...prices() };
  const back = () => priceEditor(player);
  return menu(player, "§3Sell Prices",
    (held ? `Holding §f${prettyName(held.typeId)}§r - price: §e${list[held.typeId] ? fmt(list[held.typeId]) : "not sellable"}` : "§7Hold an item to set its price.") +
    `\n§7${Object.keys(list).length} sellable items.`, [
    ["§2Set Price of Held Item", undefined, async () => {
      if (!held) { player.sendMessage(TAG + "§cHold the item first."); return; }
      const n = await askNumber(player, `§3Price - ${prettyName(held.typeId)}`, "Price per item", "10");
      if (n === undefined) return back();
      if (n <= 0) { player.sendMessage(TAG + "§cEnter a number above 0."); return back(); }
      list[held.typeId] = n; savePrices(list);
      player.sendMessage(TAG + `§a${prettyName(held.typeId)} now sells for §e${fmt(n)}§a each.`);
      logAction(player, `set ${prettyName(held.typeId)} price to ${fmt(n)}`);
      return back();
    }],
    ["§4Make Held Item Unsellable", undefined, () => {
      if (!held) { player.sendMessage(TAG + "§cHold the item first."); return; }
      delete list[held.typeId]; savePrices(list);
      player.sendMessage(TAG + `§e${prettyName(held.typeId)} can no longer be sold.`);
      return back();
    }],
    ["§1View Price List", undefined, async () => {
      const lines = Object.entries(list).sort((a, b) => b[1] - a[1]).map(([id, v]) => `§f${prettyName(id)} §7- §e${fmt(v)}`).join("\n");
      await info(player, "§6Price List", lines || "§7No prices set.");
      return back();
    }],
    ["§6Reset All Prices to Default", undefined, async () => {
      if (await confirm(player, "§6Reset Prices", "Put every price back to the default?", "§cReset")) {
        savePrices(DEFAULT_PRICES); player.sendMessage(TAG + "§aPrices reset."); logAction(player, "reset sell prices");
      }
      return back();
    }],
  ], () => economyMenu(player));
}

// ---------------------------------------------------------------- scoreboards (admin)
async function leaderboardPage(player, id) {
  const top = topScores(id, 15);
  const medal = ["§6#1", "§f#2", "§c#3"];
  const o = world.scoreboard.getObjective(id);
  await info(player, `§3Top - ${o?.displayName ?? id}`, top.length
    ? top.map((t, i) => `${medal[i] ?? `§7#${i + 1}`} §f${t.name} §7- §e${scoreText(id, t.score)}`).join("\n")
    : "§7Nobody has a score yet.");
}

async function scoreboardMenu(player) {
  const objs = world.scoreboard.getObjectives().sort((a, b) => a.id.localeCompare(b.id));
  return menu(player, "§3Scoreboards", `§7${objs.length} objective(s). Pick one to see its leaderboard and change scores.\n§7Show any of them on the sidebar with §e{score:ID}§7 or §e{top:ID:1}§7.`, [
    ["§2+ Create Objective", undefined, async () => {
      const r = await show(player, new ModalFormData().title("§2New Objective")
        .textField("ID (letters, numbers, _ . -)", "coins")
        .textField("Display name", "§6Coins"));
      if (r.canceled) return scoreboardMenu(player);
      const id = String(r.formValues[0] ?? "").trim();
      if (!/^[A-Za-z0-9_.\-]{1,32}$/.test(id)) { player.sendMessage(TAG + "§cThe ID can only use letters, numbers, _ . and - (max 32)."); return scoreboardMenu(player); }
      if (world.scoreboard.getObjective(id)) { player.sendMessage(TAG + "§cThat objective already exists."); return scoreboardMenu(player); }
      world.scoreboard.addObjective(id, String(r.formValues[1] || id));
      player.sendMessage(TAG + `§aCreated §e${id}§a. Use §e{score:${id}}§a on the sidebar.`);
      logAction(player, `created objective ${id}`);
      return objectivePage(player, id);
    }],
    ...objs.map((o) => [`${o.displayName} §8(${o.id})\n§8${o.getParticipants().length} entries ${BUILTIN[o.id] ? "[built-in]" : ""}`, undefined, () => objectivePage(player, o.id)]),
  ], () => modMenu(player));
}

async function objectivePage(player, id) {
  const o = world.scoreboard.getObjective(id);
  if (!o) { player.sendMessage(TAG + "§cThat objective no longer exists."); return scoreboardMenu(player); }
  const back = () => objectivePage(player, id);
  const top = topScores(id, 5).map((t, i) => `§7#${i + 1} §f${t.name} §7- §e${scoreText(id, t.score)}`).join("\n");
  return menu(player, `§3${o.displayName}`, `§7ID: §f${id}   §7Entries: §f${o.getParticipants().length}\n\n${top || "§7Nobody has a score yet."}`, [
    ["§3Full Leaderboard", undefined, async () => { await leaderboardPage(player, id); return back(); }],
    ["§2Change a Player's Score", undefined, async () => {
      const players = world.getAllPlayers();
      const r = await show(player, new ModalFormData().title(`§2${o.displayName}`)
        .dropdown("Player (online)", players.map((p) => `${p.name} (${o.getScore(p) ?? 0})`))
        .dropdown("Action", ["Add", "Remove", "Set to"])
        .textField("Amount", "10"));
      if (r.canceled) return back();
      const [pi, mode, raw] = r.formValues;
      const target = players[pi], n = Math.floor(Number(raw));
      if (!target?.isValid || !Number.isFinite(n)) { player.sendMessage(TAG + "§cCheck the player and amount."); return back(); }
      const cur = o.getScore(target) ?? 0;
      o.setScore(target, mode === 0 ? cur + n : mode === 1 ? cur - n : n);
      player.sendMessage(TAG + `§a${target.name}'s ${id} is now §e${o.getScore(target)}§a.`);
      logAction(player, `changed ${target.name}'s ${id} to ${o.getScore(target)}`);
      return back();
    }],
    ["§6Reset All Scores", undefined, async () => {
      if (await confirm(player, "§6Reset Scores", `Set every score on §e${id}§r to 0?`, "§cReset")) {
        for (const p of o.getParticipants()) o.setScore(p, 0);
        logAction(player, `reset all ${id} scores`);
      }
      return back();
    }],
    !BUILTIN[id] && ["§4Delete Objective", undefined, async () => {
      if (!(await confirm(player, "§4Delete Objective", `Delete §e${id}§r and every score on it?`, "§cDelete"))) return back();
      world.scoreboard.removeObjective(id);
      player.sendMessage(TAG + `§eDeleted ${id}.`);
      logAction(player, `deleted objective ${id}`);
      return scoreboardMenu(player);
    }],
  ], () => scoreboardMenu(player));
}

// ---------------------------------------------------------------- sidebar (admin)
async function sidebarMenu(player) {
  const s = settings();
  const cfg = sidebarConfig();
  const on = s.sidebarMode === "custom";
  const back = () => sidebarMenu(player);
  return menu(player, "§dSidebar",
    `Sidebar: ${on ? "§aON" : "§cOFF"}\n` +
    `§rLines: §e${cfg.lines.length}§r/${SB_MAX_LINES}   Title frames: §e${titleFrames(cfg).length}   §rRefresh: §e${cfg.refresh / 20}s\n\n` +
    "§7The sidebar needs the Stormy Essentials resource pack on the world. Players can hide theirs with §e/sidebar§7.", [
    [on ? "§cTurn Sidebar OFF" : "§aTurn Sidebar ON", undefined, () => {
      saveSettings({ ...s, sidebarMode: on ? "off" : "custom" });
      logAction(player, `turned the sidebar ${on ? "off" : "on"}`);
      return back();
    }],
    ["§2Edit Lines", undefined, () => sidebarLineEditor(player)],
    ["§6Edit as JSON\n§8paste or copy the whole layout", undefined, () => sidebarJsonEditor(player)],
    ["§3Placeholders", undefined, async () => {
      await info(player, "§3Placeholders", "Use these in the title or any line:\n\n" + PLACEHOLDERS.map(([k, d]) => `§e${k} §7- ${d}`).join("\n") +
        "\n\n§rLeaderboards work with any objective: §e{top:kills:1}§r, §e{top:kills:2}§r...\n" +
        "§rAnimated title: put frames in the title box split by §e||§r.\n\n" +
        "§rColour codes work too (§ then a letter): c = §cred§r, a = §agreen§r, b = §baqua§r, e = §eyellow§r, l = §lbold§r.");
      return back();
    }],
    ["§4Reset to Default", undefined, async () => {
      if (await confirm(player, "§4Reset Sidebar", "Put the sidebar back to the default layout?", "§cReset")) {
        saveSidebar(DEFAULT_SIDEBAR); player.sendMessage(TAG + "§aSidebar reset."); logAction(player, "reset the sidebar");
      }
      return back();
    }],
  ], () => modMenu(player));
}

async function sidebarLineEditor(player) {
  const cfg = sidebarConfig();
  const form = new ModalFormData().title("§2Edit Lines")
    .textField("§eTitle §7(animated: split frames with ||)", "§l§bMy Server", { defaultValue: titleFrames(cfg).join("||") })
    .textField("§eDefault rank §7(players without a rank)", "§7Member", { defaultValue: cfg.defaultRank })
    .slider("§eRefresh / animation speed §7(ticks, 20 = 1 second)", 10, 100, { defaultValue: cfg.refresh, valueStep: 10 });
  for (let i = 0; i < SB_MAX_LINES; i++)
    form.textField(`Line ${i + 1}`, i === 0 ? "§fMoney: §a{money}" : "", { defaultValue: cfg.lines[i] ?? "" });
  const res = await show(player, form);
  if (res.canceled) return sidebarMenu(player);
  const [title, defaultRank, refresh, ...lines] = res.formValues;
  const strLines = lines.map((v) => String(v ?? ""));
  while (strLines.length && strLines[strLines.length - 1] === "") strLines.pop(); // drop empty lines at the end, keep spacers
  const frames = String(title ?? "").split("||");
  try {
    saveSidebar(cleanSidebar({ title: frames.length > 1 ? frames : frames[0], defaultRank: String(defaultRank ?? ""), refresh: Number(refresh), lines: strLines }));
    player.sendMessage(TAG + "§aSidebar saved.");
    logAction(player, "edited the sidebar");
  } catch (e) { player.sendMessage(TAG + `§c${e}`); }
  return sidebarMenu(player);
}

async function sidebarJsonEditor(player) {
  const current = JSON.stringify(sidebarConfig());
  const res = await show(player, new ModalFormData().title("§6Sidebar JSON")
    .textField('Copy this to back it up, or paste a new layout and press Submit.\n§7Format: {"title": "..." or ["frame 1", "frame 2"], "lines": ["..."], "defaultRank": "...", "refresh": 20}', '{"title": ...}', { defaultValue: current }));
  if (res.canceled) return sidebarMenu(player);
  const raw = String(res.formValues[0] ?? "").trim();
  if (!raw || raw === current) return sidebarMenu(player);
  try {
    let parsed;
    try { parsed = JSON.parse(raw); } catch (e) { throw `That isn't valid JSON (${e?.message ?? e}).`; }
    saveSidebar(cleanSidebar(parsed));
    player.sendMessage(TAG + "§aSidebar layout loaded from JSON.");
    logAction(player, "loaded a sidebar layout from JSON");
  } catch (e) {
    player.sendMessage(TAG + `§c${e}`);
  }
  return sidebarMenu(player);
}

// ---------------------------------------------------------------- server settings (admin)
async function settingsMenu(player) {
  const back = () => settingsMenu(player);
  return menu(player, "§8Server Settings", `§7Server name: §r${settings().serverName}`, [
    ["§1General\n§8name, discord, money, messages", undefined, () => generalSettings(player)],
    ["§2Teleports & Homes\n§8wait, cooldown, combat, homes", undefined, () => teleportSettings(player)],
    ["§aFeatures\n§8turn commands on or off", undefined, () => featureSettings(player)],
    ["§6Rules\n§8shown with /rules", undefined, () => rulesEditor(player)],
    ["§4Moderation\n§8auto-kick after warnings", undefined, async () => {
      const s = settings();
      const r = await show(player, new ModalFormData().title("§4Moderation")
        .slider("Warnings before an automatic kick (0 = never)", 0, 10, { defaultValue: s.warnKick, valueStep: 1 }));
      if (!r.canceled) { saveSettings({ ...s, warnKick: Number(r.formValues[0]) }); player.sendMessage(TAG + "§aSaved."); logAction(player, "changed moderation settings"); }
      return back();
    }],
  ], () => modMenu(player));
}

async function generalSettings(player) {
  const s = settings();
  const res = await show(player, new ModalFormData().title("§1General")
    .textField("Server name §7(chat prefix + sidebar {server})", "§bStormy", { defaultValue: s.serverName })
    .textField("Discord invite link", "discord.gg/...", { defaultValue: s.discord })
    .textField("Currency symbol", "$", { defaultValue: s.currency })
    .textField("Starting money for new players", "100", { defaultValue: String(s.startMoney) })
    .textField("Welcome-back message §7({name} {online} {server})", "", { defaultValue: s.joinMessage })
    .textField("First-join message §7(sent to everyone)", "", { defaultValue: s.firstJoinMessage }));
  if (!res.canceled) {
    const [name, discord, currency, start, join, first] = res.formValues;
    const startMoney = Math.max(0, Math.floor(Number(start)) || 0);
    saveSettings({
      ...s,
      serverName: String(name || DEFAULTS.serverName).slice(0, 32),
      discord: String(discord || DEFAULTS.discord).trim(),
      currency: String(currency ?? "").slice(0, 3),
      startMoney, joinMessage: String(join ?? ""), firstJoinMessage: String(first ?? ""),
    });
    player.sendMessage(TAG + "§aSettings saved.");
    logAction(player, "changed general settings");
  }
  return settingsMenu(player);
}

async function teleportSettings(player) {
  const s = settings();
  const res = await show(player, new ModalFormData().title("§2Teleports & Homes")
    .slider("Teleport wait for /spawn /home /tpa (seconds, 0 = instant)", 0, 10, { defaultValue: s.spawnDelay, valueStep: 1 })
    .slider("Cooldown between teleports (seconds)", 0, 120, { defaultValue: s.spawnCooldown, valueStep: 5 })
    .slider("Combat tag: no teleports after PvP (seconds, 0 = off)", 0, 60, { defaultValue: s.combatTime, valueStep: 5 })
    .slider("Max homes per player", 1, 10, { defaultValue: s.maxHomes, valueStep: 1 })
    .slider("/tpa requests run out after (seconds)", 15, 180, { defaultValue: s.tpaTimeout, valueStep: 15 }));
  if (!res.canceled) {
    const [delay, cooldown, combatTime, homes, tpaTimeout] = res.formValues.map(Number);
    saveSettings({ ...s, spawnDelay: delay, spawnCooldown: cooldown, combatTime, maxHomes: homes, tpaTimeout });
    player.sendMessage(TAG + "§aSettings saved.");
    logAction(player, "changed teleport settings");
  }
  return settingsMenu(player);
}

async function featureSettings(player) {
  const s = settings();
  const form = new ModalFormData().title("§aFeatures");
  for (const [k, label] of FEATURES) form.toggle(label, { defaultValue: s.features[k] !== false });
  const res = await show(player, form);
  if (!res.canceled) {
    const features = Object.fromEntries(FEATURES.map(([k], i) => [k, Boolean(res.formValues[i])]));
    saveSettings({ ...s, features });
    player.sendMessage(TAG + "§aFeatures saved.");
    logAction(player, `turned off: ${FEATURES.filter(([k]) => !features[k]).map(([, l]) => l).join(", ") || "nothing"}`);
  }
  return settingsMenu(player);
}

async function rulesEditor(player) {
  const s = settings();
  const form = new ModalFormData().title("§6Rules");
  for (let i = 0; i < 10; i++) form.textField(`Rule line ${i + 1}`, "", { defaultValue: s.rules[i] ?? "" });
  form.toggle("Reset to the default rules", { defaultValue: false });
  const res = await show(player, form);
  if (!res.canceled) {
    const vals = res.formValues;
    const rules = vals[10] ? DEFAULT_RULES : vals.slice(0, 10).map((v) => String(v ?? "")).filter((l) => l.trim());
    saveSettings({ ...s, rules });
    player.sendMessage(TAG + "§aRules saved. Players see them with §e/rules§a.");
    logAction(player, "edited the rules");
  }
  return settingsMenu(player);
}

// ---------------------------------------------------------------- credits
export async function creditsPage(player, fromMenu = true) {
  await info(player, "§5Credits",
    `§l§bStormy Essentials§r §7v${VERSION}\n\n` +
    `§fDeveloped by §d${AUTHOR}\n\n` +
    `§aThis is a FREE script!§r\n§7If you paid for it, you were scammed.\n\n` +
    `§fGet it for free on my website:\n§b§l${WEBSITE}`);
  if (fromMenu) return modMenu(player);
}
