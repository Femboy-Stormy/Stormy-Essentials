// Stormy Essentials - by ItzStormyDev
// Free script - get it at https://femboystormy.me/ (do not resell).
// Commands, join handling and world events. The features live in the other files:
//   core.js (storage, settings, permissions), sidebar.js, teleport.js, economy.js, moderation.js, modmenu.js
import {
  world, system, Player,
  CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus,
} from "@minecraft/server";
import {
  NS, TAG, BUILTIN, settings, feature, featureOff, isMod, objective, addScore, getMoney, setMoney,
  rememberName, migrateOldData, measureTps, fillVars, info, playerFrom,
} from "./core.js";
import { sidebarTick, sidebarCommand, streaks, removeVanillaSidebar } from "./sidebar.js";
import {
  spawnCommand, setHome, homeCommand, delHome, tpaCommand, tpAccept, tpDeny, tagCombat, cleanupPlayer,
  doTeleport, hasCustomSpawn,
} from "./teleport.js";
import { sellHand, sellAll, sellMenu, payCommand, balanceCommand, baltopCommand } from "./economy.js";
import { reportCommand, checkBan, migrateBans } from "./moderation.js";
import { modMenu, creditsPage } from "./modmenu.js";

// ---------------------------------------------------------------- small player commands
async function discordCommand(player) {
  if (!feature("discord")) return featureOff(player);
  const link = settings().discord;
  player.sendMessage(TAG + `§9Join our Discord: §b${link}`);
  await info(player, "§9Discord", `Join our Discord server!\n\n§b${link}\n\n§7Type the link into your browser or the Discord app. It is also in your chat.`);
}

async function rulesCommand(player) {
  if (!feature("rules")) return featureOff(player);
  await info(player, "§6Server Rules", settings().rules.join("\n") + "\n\n§7Breaking the rules can get you warned, kicked or banned.");
}

const HELP = [
  ["spawn", "/spawn", "go to spawn"],
  ["homes", "/sethome [name]", "save a home"],
  ["homes", "/home [name]", "go to a home"],
  ["homes", "/delhome [name]", "delete a home"],
  ["tpa", "/tpa <player>", "ask to teleport to someone"],
  ["tpa", "/tpahere <player>", "ask someone to come to you"],
  ["tpa", "/tpaccept §7or §f/tpdeny", "answer a request"],
  ["sell", "/sell §7(hand / all)", "sell items for money"],
  ["pay", "/pay <player> <amount>", "send money"],
  [null, "/balance §7or §f/bal", "see your money"],
  [null, "/baltop", "richest players"],
  ["report", "/report", "report a player to staff"],
  ["rules", "/rules", "server rules"],
  ["discord", "/discord", "our Discord"],
  [null, "/sidebar", "hide or show your sidebar"],
];

async function commandsCommand(player) {
  const lines = HELP.filter(([f]) => !f || feature(f)).map(([, c, d]) => `§f${c} §7- ${d}`);
  if (isMod(player)) lines.push("§c/modmenu §7- staff menu");
  await info(player, "§bCommands", lines.join("\n") + "\n\n§8Stormy Essentials - free addon by ItzStormyDev\n§8femboystormy.me");
}

// ---------------------------------------------------------------- command registration
system.beforeEvents.startup.subscribe(({ customCommandRegistry: reg }) => {
  const any = CommandPermissionLevel.Any;
  const needPlayer = { status: CustomCommandStatus.Failure, message: "Only players can use this command." };
  // Command callbacks run in a restricted context, so the real work is deferred with system.run.
  const wrap = (fn) => (origin, ...args) => {
    const player = playerFrom(origin);
    if (!player) return needPlayer;
    system.run(async () => {
      try { await fn(player, ...args); }
      catch (e) { player.sendMessage(TAG + "§cSomething went wrong. Tell staff!"); console.warn(`[Stormy] ${e?.stack ?? e}`); }
    });
    return { status: CustomCommandStatus.Success };
  };
  const cmd = (name, description, fn, optionalParameters) =>
    reg.registerCommand({ name: `${NS}:${name}`, description, permissionLevel: any, cheatsRequired: false, optionalParameters }, wrap(fn));
  const P = CustomCommandParamType;

  cmd("spawn", "Teleport to spawn", spawnCommand);
  cmd("discord", "Get the Discord invite link", discordCommand);
  cmd("modmenu", "Open the staff menu", (p) => modMenu(p));
  cmd("sidebar", "Show or hide your sidebar", sidebarCommand);
  cmd("rules", "Read the server rules", rulesCommand);
  cmd("commands", "List the server's commands", commandsCommand);
  cmd("credits", "Who made this addon", (p) => creditsPage(p, false));
  cmd("report", "Report a player to staff", reportCommand);

  reg.registerEnum(`${NS}:sellmode`, ["hand", "all"]);
  cmd("sell", "Sell items for money (/sell, /sell hand, /sell all)",
    (p, mode) => (mode === "hand" ? sellHand(p) : mode === "all" ? sellAll(p) : sellMenu(p)),
    [{ name: `${NS}:sellmode`, type: P.Enum }]);
  cmd("pay", "Send money to a player", payCommand, [{ name: "player", type: P.PlayerSelector }, { name: "amount", type: P.Integer }]);
  cmd("balance", "See your money", balanceCommand, [{ name: "player", type: P.PlayerSelector }]);
  cmd("bal", "See your money", balanceCommand, [{ name: "player", type: P.PlayerSelector }]);
  cmd("baltop", "The richest players", baltopCommand);

  cmd("sethome", "Save a home where you stand", setHome, [{ name: "name", type: P.String }]);
  cmd("home", "Teleport to a home", homeCommand, [{ name: "name", type: P.String }]);
  cmd("delhome", "Delete a home", delHome, [{ name: "name", type: P.String }]);
  cmd("tpa", "Ask to teleport to a player", (p, t) => tpaCommand(p, t, false), [{ name: "player", type: P.PlayerSelector }]);
  cmd("tpahere", "Ask a player to teleport to you", (p, t) => tpaCommand(p, t, true), [{ name: "player", type: P.PlayerSelector }]);
  cmd("tpaccept", "Accept a teleport request", tpAccept);
  cmd("tpdeny", "Deny a teleport request", tpDeny);
});

// ---------------------------------------------------------------- world events
const safe = (name, fn) => () => { try { fn(); } catch (e) { console.warn(`[Stormy] ${name}: ${e}`); } };

world.afterEvents.worldLoad.subscribe(() => {
  for (const id of Object.keys(BUILTIN)) objective(id);
  migrateOldData();
  migrateBans();
  removeVanillaSidebar();
  for (const p of world.getAllPlayers()) rememberName(p);
  system.runInterval(safe("sidebar", sidebarTick), 10);
  system.runInterval(safe("second", () => {
    measureTps();
    const pt = objective("playtime");
    for (const p of world.getAllPlayers()) { try { pt.setScore(p, (pt.getScore(p) ?? 0) + 1); } catch {} }
  }), 20);
  console.warn("[Stormy Essentials] loaded - free addon by ItzStormyDev (femboystormy.me)");
});

// PvP puts both players in combat (no teleporting away from a fight).
world.afterEvents.entityHurt.subscribe(({ hurtEntity, damageSource }) => {
  try {
    const attacker = damageSource?.damagingEntity;
    if (hurtEntity instanceof Player && attacker instanceof Player && attacker.id !== hurtEntity.id) tagCombat(attacker, hurtEntity);
  } catch {}
});

world.afterEvents.entityDie.subscribe(({ deadEntity, damageSource }) => {
  try {
    if (!(deadEntity instanceof Player)) return;
    addScore("deaths", deadEntity, 1);
    streaks.set(deadEntity.id, 0);
    const killer = damageSource?.damagingEntity;
    if (killer instanceof Player && killer.id !== deadEntity.id) {
      addScore("kills", killer, 1);
      streaks.set(killer.id, (streaks.get(killer.id) ?? 0) + 1);
    }
  } catch {}
});

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn) return;
  try {
    if (checkBan(player)) return;
    const s = settings();
    // Players from before v1.3 have no "joined" flag but already have a money score: they aren't new.
    const known = player.getDynamicProperty(`${NS}:joined`) || world.scoreboard.getObjective("money")?.getScore(player) !== undefined;
    const firstJoin = !known;
    if (firstJoin) {
      player.setDynamicProperty(`${NS}:joined`, true);
      if (getMoney(player) === 0) setMoney(player, s.startMoney);
      if (feature("joinMessages") && s.firstJoinMessage) world.sendMessage(fillVars(s.firstJoinMessage, player));
      if (feature("firstJoinSpawn") && hasCustomSpawn()) system.runTimeout(() => { if (player.isValid) doTeleport(player); }, 20);
      if (feature("rules")) system.runTimeout(() => { if (player.isValid) player.sendMessage(TAG + "§eNew here? Read §6/rules§e and see §6/commands§e!"); }, 60);
    } else {
      if (getMoney(player) === 0) setMoney(player, 0); // make sure they're on the money board
      if (feature("joinMessages") && s.joinMessage) player.sendMessage(fillVars(s.joinMessage, player));
    }
    rememberName(player);
    if (player.hasTag(`${NS}:frozen`)) try { player.runCommand("inputpermission set @s movement disabled"); } catch {}
    if (player.hasTag(`${NS}:vanish`)) try { player.addEffect("invisibility", 20000000, { showParticles: false }); } catch {}
    if (player.hasTag(`${NS}:nv`)) try { player.addEffect("night_vision", 20000000, { showParticles: false }); } catch {}
  } catch (e) { console.warn(`[Stormy] join: ${e}`); }
});

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  cleanupPlayer(playerId);
  streaks.delete(playerId);
});
