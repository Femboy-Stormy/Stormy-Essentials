// Stormy Essentials - moderation: bans, warnings, kicks, /report.
import { world, system } from "@minecraft/server";
import {
  NS, TAG, settings, feature, featureOff, getJSON, setJSON, delKey, keysWithPrefix, show, others,
  logAction, notifyStaff, fmtLeft, stamp, ModalFormData,
} from "./core.js";

// ---------------------------------------------------------------- kick
export function kickName(name, reason) {
  const clean = String(reason).replace(/["\n\r\\]/g, "'").slice(0, 200);
  world.getDimension("minecraft:overworld").runCommand(`kick "${name}" ${clean}`);
}

// ---------------------------------------------------------------- bans (one key per ban, so there's no size limit)
const BAN = `${NS}:ban:`;
export const BAN_TIMES = [["1 hour", 3600e3], ["1 day", 86400e3], ["3 days", 3 * 86400e3], ["7 days", 7 * 86400e3], ["30 days", 30 * 86400e3], ["Forever", 0]];

function live(key) {
  const b = getJSON(key, null);
  if (b && b.until && b.until < Date.now()) { delKey(key); return null; }
  return b;
}
export function getBan(name) { return live(BAN + String(name).toLowerCase()); }
export function banList() { return keysWithPrefix(BAN).map(live).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)); }
export function removeBan(name) { delKey(BAN + String(name).toLowerCase()); }
export function banReason(b) { return `You are banned: ${b.reason} (${b.until ? `${fmtLeft(b.until - Date.now())} left` : "permanent"})`; }

export function addBan(staff, name, reason, timeIndex) {
  const [label, ms] = BAN_TIMES[timeIndex];
  const ban = { name, reason, by: staff.name, at: stamp(), until: ms ? Date.now() + ms : 0 };
  setJSON(BAN + name.toLowerCase(), ban);
  logAction(staff, `banned ${name} for ${label}: ${reason}`);
  const online = world.getAllPlayers().find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (online) {
    try { kickName(online.name, banReason(ban)); } catch { staff.sendMessage(TAG + "§cThe ban is saved, but they couldn't be kicked (the world host can't be kicked)."); }
  }
  world.sendMessage(TAG + `§c${name} was banned §7(${label})§c.`);
}

export function migrateBans() {
  const old = getJSON(`${NS}:bans`, null);   // v1.2 kept every ban in one key
  if (!old) return;
  for (const b of Object.values(old)) setJSON(BAN + b.name.toLowerCase(), b);
  delKey(`${NS}:bans`);
}

// Kick banned players when they join.
export function checkBan(player) {
  const ban = getBan(player.name);
  if (!ban) return false;
  system.runTimeout(() => { try { kickName(player.name, banReason(ban)); } catch {} }, 20);
  return true;
}

// ---------------------------------------------------------------- warnings
export function warnsOf(p) { return Number(p.getDynamicProperty(`${NS}:warns`) ?? 0); }

export function warnPlayer(staff, target, reason) {
  const n = warnsOf(target) + 1;
  target.setDynamicProperty(`${NS}:warns`, n);
  const limit = settings().warnKick;
  const count = `${n}${limit ? `/${limit}` : ""}`;
  target.sendMessage(`§c§l[Warning]§r §eYou were warned: §f${reason} §7(${count})`);
  try { target.playSound("note.bass"); } catch {}
  staff.sendMessage(TAG + `§eWarned ${target.name} (${count}).`);
  logAction(staff, `warned ${target.name}: ${reason}`);
  if (limit && n >= limit) {
    target.setDynamicProperty(`${NS}:warns`, 0);
    try { kickName(target.name, `Too many warnings (last: ${reason})`); } catch {}
    world.sendMessage(TAG + `§c${target.name} was kicked for reaching ${limit} warnings.`);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- /report
const REPORTS = `${NS}:reports`;
const lastReport = new Map();
export function reports() { return getJSON(REPORTS, []); }
export function resolveReport(id) { setJSON(REPORTS, reports().filter((r) => r.id !== id)); }
export function clearReports() { setJSON(REPORTS, []); }

export async function reportCommand(player) {
  if (!feature("report")) return featureOff(player);
  const last = lastReport.get(player.id) ?? -99999;
  const wait = Math.ceil((1200 - (system.currentTick - last)) / 20);
  if (wait > 0) { player.sendMessage(TAG + `§cYou can report again in §e${wait}s§c.`); return; }
  const list = others(player);
  const form = new ModalFormData().title("§cReport a Player");
  form.dropdown("Player", ["§7(type the name below)", ...list.map((p) => p.name)], { defaultValueIndex: list.length ? 1 : 0 });
  form.textField("Name §7(only if they're offline)", "Steve");
  form.textField("What did they do?", "Griefing my house at spawn");
  const res = await show(player, form);
  if (res.canceled) return;
  const [pick, typed, why] = res.formValues;
  const target = pick > 0 ? list[pick - 1]?.name : String(typed ?? "").trim();
  const reason = String(why ?? "").trim();
  if (!target) { player.sendMessage(TAG + "§cPick a player or type their name."); return; }
  if (reason.length < 3) { player.sendMessage(TAG + "§cTell staff what happened."); return; }
  const all = reports();
  const l = player.location;
  all.unshift({
    id: Date.now(), by: player.name, target: target.slice(0, 32), reason: reason.slice(0, 200), at: stamp(),
    where: `${Math.floor(l.x)} ${Math.floor(l.y)} ${Math.floor(l.z)} (${player.dimension.id.replace("minecraft:", "")})`,
  });
  setJSON(REPORTS, all.slice(0, 50));
  lastReport.set(player.id, system.currentTick);
  player.sendMessage(TAG + "§aThanks! Your report was sent to staff.");
  notifyStaff(`§c§l[Report]§r §e${player.name}§7 reported §c${target}§7: §f${reason.slice(0, 80)} §8(/modmenu → Reports)`);
}
