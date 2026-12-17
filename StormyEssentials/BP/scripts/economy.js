// Stormy Essentials - economy: /sell, /pay, /balance, /baltop.
import { world, system, Player } from "@minecraft/server";
import {
  TAG, feature, featureOff, prices, fmt, getMoney, addMoney, prettyName, show, info, confirm, others,
  sortedScores, participantName, logAction, ActionFormData, MessageFormData, ModalFormData,
} from "./core.js";

// ---------------------------------------------------------------- /sell
export function sellHand(player) {
  if (!feature("sell")) return featureOff(player);
  const inv = player.getComponent("minecraft:inventory").container;
  const slot = player.selectedSlotIndex;
  const item = inv.getItem(slot);
  if (!item) { player.sendMessage(TAG + "§cYou aren't holding anything."); return; }
  const price = prices()[item.typeId];
  if (!price) { player.sendMessage(TAG + `§c${prettyName(item.typeId)} can't be sold.`); return; }
  const total = price * item.amount;
  inv.setItem(slot, undefined);
  addMoney(player, total);
  player.sendMessage(TAG + `§aSold §f${item.amount}x ${prettyName(item.typeId)}§a for §e${fmt(total)}§a. Balance: §e${fmt(getMoney(player))}`);
  try { player.playSound("random.orb"); } catch {}
}

export function sellAll(player) {
  if (!feature("sell")) return featureOff(player);
  const inv = player.getComponent("minecraft:inventory").container;
  const list = prices();
  let total = 0, count = 0;
  for (let i = 0; i < inv.size; i++) {
    const item = inv.getItem(i);
    if (!item) continue;
    const price = list[item.typeId];
    if (!price) continue;
    total += price * item.amount;
    count += item.amount;
    inv.setItem(i, undefined);
  }
  if (!count) { player.sendMessage(TAG + "§cNothing in your inventory can be sold."); return; }
  addMoney(player, total);
  player.sendMessage(TAG + `§aSold §f${count}§a items for §e${fmt(total)}§a. Balance: §e${fmt(getMoney(player))}`);
  try { player.playSound("random.orb"); } catch {}
}

export async function sellMenu(player) {
  if (!feature("sell")) return featureOff(player);
  const held = player.getComponent("minecraft:inventory").container.getItem(player.selectedSlotIndex);
  const p = held ? prices()[held.typeId] : undefined;
  const heldText = held
    ? (p ? `§f${held.amount}x ${prettyName(held.typeId)} §7= §e${fmt(p * held.amount)}` : `§f${prettyName(held.typeId)} §ccan't be sold`)
    : "§7nothing";
  const res = await show(player, new ActionFormData()
    .title("§6Sell")
    .body(`Balance: §e${fmt(getMoney(player))}\n§rHolding: ${heldText}`)
    .button("§2Sell Hand\n§8item you're holding", "textures/items/emerald")
    .button("§2Sell All\n§8every sellable item", "textures/items/gold_ingot")
    .button("§1Price List", "textures/items/paper"));
  if (res.canceled) return;
  if (res.selection === 0) sellHand(player);
  else if (res.selection === 1) {
    const ok = await show(player, new MessageFormData().title("§6Sell All")
      .body("Sell §eevery§r sellable item in your inventory?").button1("§cCancel").button2("§aSell All"));
    if (ok.selection === 1) sellAll(player);
  } else if (res.selection === 2) {
    const lines = Object.entries(prices()).sort((a, b) => b[1] - a[1])
      .map(([id, v]) => `§f${prettyName(id)} §7- §e${fmt(v)}`).join("\n");
    await info(player, "§6Price List", lines || "§7No prices set.");
    return sellMenu(player);
  }
}

// ---------------------------------------------------------------- /pay
const lastPay = new Map();

export async function payCommand(player, targets, amount) {
  if (!feature("pay")) return featureOff(player);
  let target, n;
  if (targets === undefined || amount === undefined) {
    const list = others(player);
    if (!list.length) { player.sendMessage(TAG + "§cNobody else is online."); return; }
    const res = await show(player, new ModalFormData().title("§6Pay")
      .dropdown(`Your balance: ${fmt(getMoney(player))}\n\nPay who?`, list.map((p) => p.name))
      .textField("Amount", "100"));
    if (res.canceled) return;
    target = list[res.formValues[0]];
    n = Math.floor(Number(res.formValues[1]));
  } else {
    const list = targets.filter((t) => t instanceof Player);
    if (list.length !== 1) { player.sendMessage(TAG + "§cPick exactly one player."); return; }
    target = list[0]; n = Math.floor(amount);
  }
  if (!target?.isValid) { player.sendMessage(TAG + "§cThat player isn't online."); return; }
  if (target.id === player.id) { player.sendMessage(TAG + "§cYou can't pay yourself."); return; }
  if (!Number.isFinite(n) || n < 1) { player.sendMessage(TAG + "§cEnter an amount of 1 or more."); return; }
  if (getMoney(player) < n) { player.sendMessage(TAG + `§cYou only have §e${fmt(getMoney(player))}§c.`); return; }
  const last = lastPay.get(player.id) ?? -100;
  if (system.currentTick - last < 40) { player.sendMessage(TAG + "§cSlow down! Wait a moment before paying again."); return; }
  lastPay.set(player.id, system.currentTick);
  addMoney(player, -n);
  addMoney(target, n);
  player.sendMessage(TAG + `§aYou paid §e${fmt(n)}§a to §f${target.name}§a. Balance: §e${fmt(getMoney(player))}`);
  target.sendMessage(TAG + `§aYou received §e${fmt(n)}§a from §f${player.name}§a!`);
  try { target.playSound("random.orb"); } catch {}
  if (n >= 10000) logAction(player, `paid ${fmt(n)} to ${target.name}`); // big payments show in the staff log
}

// ---------------------------------------------------------------- /balance, /baltop
export function balanceCommand(player, targets) {
  const t = targets?.filter((x) => x instanceof Player)[0];
  if (t && t.id !== player.id) player.sendMessage(TAG + `§f${t.name}§a has §e${fmt(getMoney(t))}§a.`);
  else player.sendMessage(TAG + `§aYour balance: §e${fmt(getMoney(player))}`);
}

export async function baltopCommand(player) {
  const all = sortedScores("money");
  const medal = ["§6#1", "§f#2", "§c#3"];
  const lines = all.slice(0, 10).map((s, i) => `${medal[i] ?? `§7#${i + 1}`} §f${participantName(s.participant)} §7- §e${fmt(s.score)}`);
  const myId = player.scoreboardIdentity?.id;
  const mine = all.findIndex((s) => s.participant.id === myId);
  await info(player, "§6Richest Players",
    (lines.join("\n") || "§7Nobody has money yet.") + `\n\n§7You: §f#${mine + 1 || "?"} §7with §e${fmt(getMoney(player))}`);
}
