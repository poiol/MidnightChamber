import {
  ITEMS,
  ROUND_EVENTS,
  TALENTS,
  type ClientMessage,
  type LogEntry,
  type PublicRoom,
  type RoomMessage,
  type SelfState,
  type ActiveEffect,
} from "./shared";
import characters from "./data/characters.json";

interface Env {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace;
}

interface Seat {
  id: string;
  aliasId?: string;
  bot?: boolean;
  ready?: boolean;
  token: string;
  name: string;
  nickname?: string;
  characterKey: string | null;
  host: boolean;
  online: boolean;
  health: number;
  talentId: string | null;
  bonusTalentId: string | null;
  talentChoices: string[];
  privateLogs: LogEntry[];
  items: string[];
  chambers: boolean[];
  chamberIndex: number;
  peek: boolean | null;
  armor: boolean;
  armorSource: "plate" | "smoke" | "ironcoat" | "focus" | null;
  redirect: boolean;
  jammed: boolean;
  reverseNext: boolean;
  mirrorReverseNext: boolean;
  pocketwatchArmed: boolean;
  attackedBy: string[];
  itemUses: number;
  itemUsesThisRound: number;
  paidItemUsesThisRound: number;
  freeItemUsed: boolean;
  freeInspectUsed: boolean;
  freeReloadUsed: boolean;
  talentReloadUsed: boolean;
  duelistUsed: boolean;
  luckyBlankUsed: boolean;
  luckyBreakBlankUsed: boolean;
  luckyBreakHitUsed: boolean;
  luckyGuardUsed: boolean;
  crosswindChecked: boolean;
  lastStandUsed: boolean;
  spotlightTalentUsed: boolean;
  medicUsed: boolean;
  deflectorUsed: boolean;
  burstShotArmed: boolean;
  overchargeArmed: boolean;
  blankNext: boolean;
  liveNext: boolean;
  pierceNext: boolean;
  mirrorArmed: boolean;
  marked: boolean;
  bonusItemUsesThisRound: number;
  itemUnlimitedThisRound: boolean;
  skipNextTurn: boolean;
  steadyhandUsed: boolean;
  frugalUsed: boolean;
  secondWindUsed: boolean;
  berserkerUsed: boolean;
  bodyguardUsed: boolean;
  stalkerUsed: boolean;
  lastShotTargetId: string | null;
  slowburnUsed: boolean;
  watchfulUsed: boolean;
  catlikeUsed: boolean;
  hotbloodArmed: boolean;
  rapidfireUsed: boolean;
  eventShieldUsed: boolean;
  bountyEventUsed: boolean;
  lastDanceUsed: boolean;
  prizefightUsed: boolean;
  pokerUsed: boolean;
}

interface RoomState {
  code: string;
  hostId: string;
  phase: "lobby" | "talent" | "playing" | "ended";
  round: number;
  players: Seat[];
  order: string[];
  turnIndex: number;
  eventId: string;
  firstSpotlightHit: boolean;
  bountyClaimed: boolean;
  talentDraftPlayerId: string | null;
  winnerId: string | null;
  logs: LogEntry[];
  deadlineAt: number | null;
  expiresAt: number;
}

interface SocketAttachment {
  playerId: string | null;
  spectator: boolean;
}

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TURN_SECONDS = 25;
const TALENT_SECONDS = 15;
const MAX_SPECTATORS = 12;
const MAX_LOGS = 120;
const BASE_HEALTH = 3;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function shuffled<T>(values: T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = randomInt(index + 1);
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function newCylinder(): boolean[] {
  return shuffled([true, true, true, false, false, false]);
}

function cleanName(value: unknown): string {
  if (typeof value !== "string") return "夜客";
  const name = value.trim().replace(/\s+/g, " ").slice(0, 12);
  return name || "夜客";
}

function seatLabel(seat: Seat): string {
  return seat.nickname && seat.nickname !== seat.name ? `${seat.name}（${seat.nickname}）` : seat.name;
}

function makeSeat(input: {
  token: string;
  name: string;
  host: boolean;
  nickname?: string;
}): Seat {
  return {
    id: crypto.randomUUID(),
    token: input.token,
    name: cleanName(input.name),
    nickname: cleanName(input.nickname ?? input.name),
    characterKey: null,
    host: input.host,
    online: false,
    health: BASE_HEALTH,
    talentId: null,
    bonusTalentId: null,
    talentChoices: [],
    privateLogs: [],
    items: [],
    chambers: newCylinder(),
    chamberIndex: 0,
    peek: null,
    armor: false,
    armorSource: null,
    redirect: false,
    jammed: false,
    reverseNext: false,
    mirrorReverseNext: false,
    pocketwatchArmed: false,
    attackedBy: [],
    itemUses: 0,
    itemUsesThisRound: 0,
    paidItemUsesThisRound: 0,
    freeItemUsed: false,
    freeInspectUsed: false,
    freeReloadUsed: false,
    talentReloadUsed: false,
    duelistUsed: false,
    luckyBlankUsed: false,
    luckyBreakBlankUsed: false,
    luckyBreakHitUsed: false,
    luckyGuardUsed: false,
    crosswindChecked: false,
    lastStandUsed: false,
    spotlightTalentUsed: false,
    medicUsed: false,
    deflectorUsed: false,
    burstShotArmed: false,
    overchargeArmed: false,
    blankNext: false,
    liveNext: false,
    pierceNext: false,
    mirrorArmed: false,
    marked: false,
    bonusItemUsesThisRound: 0,
    itemUnlimitedThisRound: false,
    skipNextTurn: false,
    steadyhandUsed: false,
    frugalUsed: false,
    secondWindUsed: false,
    berserkerUsed: false,
    bodyguardUsed: false,
    stalkerUsed: false,
    lastShotTargetId: null,
    slowburnUsed: false,
    watchfulUsed: false,
    catlikeUsed: false,
    hotbloodArmed: false,
    rapidfireUsed: false,
    eventShieldUsed: false,
    bountyEventUsed: false,
    lastDanceUsed: false,
    prizefightUsed: false,
    pokerUsed: false,
  };
}

function drawItem(seat: Seat): boolean {
  const capacity = itemCapacity(seat);
  if (seat.items.length >= capacity) return false;
  seat.items.push(ITEMS[randomInt(ITEMS.length)].id);
  return true;
}

function itemCapacity(seat: Seat): number {
  return hasTalent(seat, "packrat") ? 5 : hasTalent(seat, "doublepocket") ? 4 : 3;
}

function itemLimit(room: RoomState, seat: Seat): number {
  return 1 + seat.bonusItemUsesThisRound + Number(room.eventId === "doubletime") +
    Number(hasTalent(seat, "quickdraw") || room.eventId === "static" || room.eventId === "openbar");
}

function freeItemAvailable(room: RoomState, seat: Seat): boolean {
  return !seat.freeItemUsed &&
    (hasTalent(seat, "quickdraw") || room.eventId === "static" || room.eventId === "openbar");
}

function hasTalent(seat: Seat, talentId: string): boolean {
  return seat.talentId === talentId || seat.bonusTalentId === talentId;
}

function healthCap(seat: Seat): number {
  return BASE_HEALTH + Number(hasTalent(seat, "heavyhand"));
}

function activeEffects(seat: Seat): ActiveEffect[] {
  const effects: ActiveEffect[] = [];
  const talentStates: Array<{
    id: string;
    category: ActiveEffect["category"];
    active: boolean;
  }> = [
    { id: "quickdraw", category: "utility", active: !seat.freeItemUsed },
    { id: "ballistician", category: "ammo", active: !seat.talentReloadUsed },
    { id: "spotlight", category: "fortune", active: !seat.spotlightTalentUsed },
    { id: "scavenger", category: "utility", active: true },
    { id: "ironcoat", category: "defense", active: seat.armorSource === "ironcoat" },
    { id: "gambler", category: "ammo", active: true },
    { id: "medic", category: "defense", active: !seat.medicUsed },
    { id: "deflector", category: "defense", active: !seat.deflectorUsed },
    { id: "doublepocket", category: "utility", active: true },
    { id: "duelist", category: "offense", active: !seat.duelistUsed },
    { id: "lucky", category: "fortune", active: !seat.luckyBlankUsed },
    { id: "heavyhand", category: "defense", active: true },
    { id: "fateweaver", category: "fortune", active: true },
    { id: "laststand", category: "defense", active: !seat.lastStandUsed },
    { id: "luckyguard", category: "defense", active: !seat.luckyGuardUsed },
    { id: "steadyhand", category: "fortune", active: !seat.steadyhandUsed },
    { id: "trickreload", category: "ammo", active: !seat.freeReloadUsed },
    { id: "frugal", category: "utility", active: !seat.frugalUsed },
    { id: "packrat", category: "utility", active: true },
    { id: "executioner", category: "fortune", active: true },
    { id: "secondwind", category: "defense", active: !seat.secondWindUsed },
    { id: "berserker", category: "offense", active: !seat.berserkerUsed },
    { id: "bodyguard", category: "defense", active: !seat.bodyguardUsed },
    { id: "stalker", category: "offense", active: !seat.stalkerUsed },
    { id: "bountyhunter", category: "fortune", active: true },
    { id: "slowburn", category: "defense", active: !seat.slowburnUsed },
    { id: "watchful", category: "defense", active: !seat.watchfulUsed },
    { id: "tavernregular", category: "fortune", active: true },
    { id: "catlike", category: "defense", active: !seat.catlikeUsed },
    { id: "hotblood", category: "offense", active: seat.hotbloodArmed },
  ];
  for (const state of talentStates) {
    const talent = TALENTS.find((entry) => entry.id === state.id);
    if (talent && state.active && hasTalent(seat, state.id)) {
      effects.push({
        id: `talent-${talent.id}`,
        name: talent.name,
        description: talent.description,
        category: state.category,
        source: "talent",
      });
    }
  }

  const addItem = (
    id: string,
    name: string,
    description: string,
    category: ActiveEffect["category"],
  ) => effects.push({ id: `item-${id}`, name, description, category, source: "item" });
  if (seat.armor && seat.armorSource !== "ironcoat") {
    const name = seat.armorSource === "smoke" ? "烟雾护幕" : "防弹插板";
    addItem("armor", name, "抵挡下一次实弹命中。", "defense");
  }
  if (seat.redirect) addItem("redirect", "跳弹硬币", "下一次命中你的实弹会跳向其他存活玩家。", "control");
  if (seat.reverseNext) addItem("reverse", "逆命弹", "下一发子弹的弹种将反转。", "offense");
  if (seat.pocketwatchArmed) addItem("pocketwatch", "停摆怀表", "下一次受到致命伤害时，有 50% 概率保留 1 点耐久。", "defense");
  if (seat.skipNextTurn) addItem("handcuffs", "手铐", "下次轮到行动时会跳过。", "control");
  if (seat.burstShotArmed) addItem("burst", "连发装置", "下次开火将追加一发。", "offense");
  if (seat.overchargeArmed) addItem("overcharge", "火药加码", "下一发实弹额外造成 1 点伤害。", "offense");
  if (seat.blankNext) addItem("blankseal", "哑火封条", "下一发子弹必为空弹。", "control");
  if (seat.liveNext) addItem("luckyshot", "银弹预言", "下一发子弹必为实弹。", "offense");
  if (seat.pierceNext) addItem("silverbullet", "穿甲弹", "下一发实弹无视防弹插板。", "offense");
  if (seat.mirrorArmed) addItem("mirrorplate", "镜面护符", "抵挡下一发实弹，并反转攻击者下一发弹种。", "defense");
  if (seat.marked) addItem("marked", "悬赏标记", "下次受到的实弹伤害增加 1 点。", "control");
  if (seat.itemUnlimitedThisRound) addItem("voucher", "续杯券", "本轮可以无限次使用道具。", "utility");
  return effects;
}

function nextBullet(seat: Seat): boolean | null {
  return seat.chambers[seat.chamberIndex] ?? null;
}

function addLog(
  room: RoomState,
  text: string,
  kind: LogEntry["kind"] = "system",
  fx?: LogEntry["fx"],
): void {
  room.logs.push({
    id: crypto.randomUUID(),
    text,
    kind,
    round: room.round,
    at: Date.now(),
    fx,
  });
  room.logs = room.logs.slice(-MAX_LOGS);
}

function addPrivateLog(seat: Seat, room: RoomState, text: string, fx?: LogEntry["fx"]): void {
  seat.privateLogs.push({
    id: crypto.randomUUID(),
    text,
    kind: "item",
    round: room.round,
    at: Date.now(),
    fx,
  });
  seat.privateLogs = seat.privateLogs.slice(-32);
}

function alivePlayers(room: RoomState): Seat[] {
  return room.players.filter((player) => player.health > 0);
}

function currentPlayer(room: RoomState): Seat | undefined {
  return room.players.find((player) => player.id === room.order[room.turnIndex]);
}

// Socket attachments and turn order use permanent IDs. Clients only see a
// per-game identity, including for targeting, effects, results and reconnects.
function publicId(seat: Seat): string {
  return seat.aliasId ?? seat.id;
}

function startDraft(room: RoomState): void {
  const matchCharacters = shuffled(characters).slice(0, room.players.length);
  room.phase = "talent";
  room.round = 0;
  room.eventId = "quiet";
  room.order = [];
  room.logs = [];
  room.winnerId = null;
  room.talentDraftPlayerId = null;
  room.bountyClaimed = false;
  room.expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  room.players = shuffled(room.players).map((old, index) => {
    const character = matchCharacters[index];
    const seat = makeSeat({
      token: old.token,
      host: old.host,
      name: character.name,
      nickname: old.nickname ?? old.name,
    });
    seat.id = old.id;
    seat.aliasId = crypto.randomUUID();
    seat.characterKey = character.key;
    seat.bot = old.bot;
    seat.online = true;
    seat.talentChoices = shuffled(TALENTS.map((talent) => talent.id)).slice(0, 3);
    if (seat.bot) seat.talentId = seat.talentChoices[0];
    return seat;
  });
  room.deadlineAt = Date.now() + TALENT_SECONDS * 1000;
  addLog(room, "座次已重排，天赋已发到每位夜客手中。");
}

function pickEvent(room: RoomState): void {
  room.eventId = ROUND_EVENTS[randomInt(ROUND_EVENTS.length)].id;
  room.firstSpotlightHit = false;
  room.bountyClaimed = false;
  room.talentDraftPlayerId = null;
  const event = ROUND_EVENTS.find((entry) => entry.id === room.eventId);
  if (event) addLog(room, `第 ${room.round} 轮：${event.name}。${event.description}`, "event");

  if (room.eventId === "supply") {
    const candidates = shuffled(alivePlayers(room).filter((player) => player.items.length < itemCapacity(player)));
    const recipient = candidates[0];
    if (recipient && drawItem(recipient)) {
      addLog(room, `${recipient.name} 收到了一件补给。`, "item", { type: "loot", target: publicId(recipient) });
    }
  }

  if (room.eventId === "jackpot") {
    for (const player of shuffled(alivePlayers(room))) {
      if (Math.random() < 0.25 && drawItem(player)) {
        addLog(room, `${player.name} 抽中了酒馆分红，获得一件随机道具。`, "item", {
          type: "loot",
          target: publicId(player),
        });
      }
    }
  }

  if (room.eventId === "tavernstock") {
    for (const player of shuffled(alivePlayers(room))) {
      if (Math.random() < 0.5 && drawItem(player)) {
        addLog(room, `${player.name} 从后厨开仓中拿到一件随机道具。`, "item", {
          type: "loot",
          target: publicId(player),
        });
      }
    }
  }

  if (room.eventId === "awakening") {
    const recipient = shuffled(alivePlayers(room))[0];
    if (recipient) {
      recipient.talentChoices = shuffled(TALENTS.map((talent) => talent.id)
        .filter((id) => id !== recipient.talentId && id !== recipient.bonusTalentId)).slice(0, 3);
      if (recipient.bot) {
        recipient.bonusTalentId = recipient.talentChoices[0] ?? null;
        recipient.talentChoices = [];
        if (recipient.bonusTalentId === "fateweaver") recipient.items.push("fatecoin");
        addLog(room, `${recipient.name} 在灵感迸发中获得了额外天赋。`, "event");
      } else {
        room.talentDraftPlayerId = recipient.id;
        addLog(room, `灵感迸发：${recipient.name} 正在选择一项额外天赋。`, "event");
      }
    }
  }

  for (const player of room.players) {
    if (player.health > 0 && hasTalent(player, "tavernregular") && Math.random() < 0.3 && drawItem(player)) {
      addLog(room, `${player.name} 的酒馆常客天赋带来一件补给。`, "item", {
        type: "loot",
        target: publicId(player),
      });
    }
    player.attackedBy = [];
    player.itemUsesThisRound = 0;
    player.paidItemUsesThisRound = 0;
    player.freeItemUsed = false;
    player.freeInspectUsed = false;
    player.freeReloadUsed = false;
    player.luckyBlankUsed = false;
    player.luckyBreakBlankUsed = false;
    player.luckyBreakHitUsed = false;
    player.luckyGuardUsed = false;
    player.crosswindChecked = false;
    player.bonusItemUsesThisRound = 0;
    player.itemUnlimitedThisRound = false;
    player.steadyhandUsed = false;
    player.frugalUsed = false;
    player.bodyguardUsed = false;
    player.stalkerUsed = false;
    player.slowburnUsed = false;
    player.watchfulUsed = false;
    player.catlikeUsed = false;
    player.rapidfireUsed = false;
    player.eventShieldUsed = false;
    player.bountyEventUsed = false;
    player.lastDanceUsed = false;
    player.prizefightUsed = false;
    player.pokerUsed = false;
    player.berserkerUsed = false;
    player.secondWindUsed = false;
    if (hasTalent(player, "gambler")) player.peek = player.chambers[player.chamberIndex] ?? null;
  }
}

function startMatch(room: RoomState): void {
  room.phase = "playing";
  room.round = 1;
  room.winnerId = null;
  room.order = room.players.map((player) => player.id);
  room.turnIndex = 0;
  room.talentDraftPlayerId = null;
  room.expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  for (const player of room.players) {
    player.talentChoices = [];
    player.armor = hasTalent(player, "ironcoat");
    player.armorSource = player.armor ? "ironcoat" : null;
    player.health = healthCap(player);
    if (hasTalent(player, "berserker")) player.health = 2;
    drawItem(player);
    drawItem(player);
    if (hasTalent(player, "scavenger")) drawItem(player);
    if (hasTalent(player, "fateweaver")) player.items.push("fatecoin");
  }
  pickEvent(room);
  setTurnDeadline(room);
  addLog(room, "所有转轮同时上膛。第一位夜客即将行动。");
}

function setTurnDeadline(room: RoomState): void {
  room.deadlineAt = Date.now() + (room.talentDraftPlayerId ? TALENT_SECONDS * 1000 : currentPlayer(room)?.bot ? 2800 : TURN_SECONDS * 1000);
}

function reloadPlayer(room: RoomState, player: Seat): boolean {
  player.chambers = newCylinder();
  player.chamberIndex = 0;
  player.peek = hasTalent(player, "gambler") && room.eventId !== "blackout" ? player.chambers[0] : null;
  const talentFree = hasTalent(player, "ballistician") && !player.talentReloadUsed;
  const roundFree = !player.freeReloadUsed &&
    (hasTalent(player, "trickreload") || room.eventId === "lastcall");
  if (talentFree) player.talentReloadUsed = true;
  if (roundFree) player.freeReloadUsed = true;
  if (hasTalent(player, "slowburn") && !player.slowburnUsed) {
    player.slowburnUsed = true;
    if (Math.random() < 0.4 && player.health < healthCap(player)) {
      player.health += 1;
      addLog(room, `${player.name} 的余烬天赋在装弹时恢复 1 点耐久。`, "item");
    } else {
      addLog(room, `${player.name} 的余烬天赋没有带来恢复。`, "event");
    }
  }
  addLog(room, `${player.name} 重新装好了转轮。`, "item");
  return talentFree || roundFree;
}

function returnToLobby(room: RoomState): void {
  room.phase = "lobby";
  room.round = 0;
  room.order = [];
  room.turnIndex = 0;
  room.eventId = "quiet";
  room.firstSpotlightHit = false;
  room.bountyClaimed = false;
  room.talentDraftPlayerId = null;
  room.winnerId = null;
  room.deadlineAt = null;
  room.expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  room.players = room.players.map((old) => {
    const lobbySeat = makeSeat({
      token: old.token,
      name: old.nickname ?? old.name,
      nickname: old.nickname ?? old.name,
      host: old.host,
    });
    lobbySeat.id = old.id;
    lobbySeat.bot = old.bot;
    lobbySeat.online = old.online;
    return lobbySeat;
  });
  addLog(room, "牌局结束，仍在房间的夜客回到了大厅。", "system");
}

function advanceTurn(room: RoomState): void {
  if (alivePlayers(room).length <= 1) {
    const winnerId = alivePlayers(room)[0]?.id ?? null;
    const winner = room.players.find((player) => player.id === winnerId);
    addLog(room, winner ? `${seatLabel(winner)} 成为最后一位夜客。` : "所有夜客同时离场，本局平局。", "event");
    returnToLobby(room);
    return;
  }

  let nextIndex = room.turnIndex + 1;
  while (nextIndex < room.order.length) {
    const candidate = room.players.find((player) => player.id === room.order[nextIndex]);
    if (candidate && candidate.health > 0) {
      if (candidate.skipNextTurn) {
        candidate.skipNextTurn = false;
        addLog(room, `${seatLabel(candidate)} 被手铐跳过了这次行动。`, "item", { type: "use", target: publicId(candidate) });
        nextIndex += 1;
        continue;
      }
      break;
    }
    nextIndex += 1;
  }

  if (nextIndex < room.order.length) {
    room.turnIndex = nextIndex;
  } else {
    room.round += 1;
    room.order = [...room.order.slice(1), room.order[0]];
    room.turnIndex = room.order.findIndex((id) => room.players.some((player) => player.id === id && player.health > 0));
    pickEvent(room);
  }
  setTurnDeadline(room);
}

function resolveDeadline(room: RoomState): void {
  if (room.phase === "talent") {
    for (const player of room.players) {
      if (!player.talentId) {
        player.talentId = player.talentChoices[randomInt(player.talentChoices.length)] ?? TALENTS[0].id;
      }
    }
    startMatch(room);
    return;
  }

  if (room.phase !== "playing") {
    room.deadlineAt = null;
    return;
  }

  if (room.talentDraftPlayerId) {
    const drafter = room.players.find((candidate) => candidate.id === room.talentDraftPlayerId);
    if (drafter && !drafter.bonusTalentId) {
      const talentId = drafter.talentChoices[randomInt(drafter.talentChoices.length)] ?? TALENTS[0].id;
      drafter.bonusTalentId = talentId;
      drafter.talentChoices = [];
      if (talentId === "heavyhand") drafter.health += 1;
      if (talentId === "fateweaver") drafter.items.push("fatecoin");
      addLog(room, `${drafter.name} 超时，系统随机选定了一项额外天赋。`, "event");
    }
    room.talentDraftPlayerId = null;
    setTurnDeadline(room);
    return;
  }

  const player = currentPlayer(room);
  if (!player) {
    room.deadlineAt = null;
    return;
  }

  if (player.chamberIndex >= player.chambers.length) {
    addLog(room, `${player.name} 超时且弹匣已空，系统代为重新装弹。`, "system");
    const free = reloadPlayer(room, player);
    if (free) setTurnDeadline(room);
    else advanceTurn(room);
    return;
  }

  const target = shuffled(alivePlayers(room).filter((candidate) => candidate.id !== player.id))[0];
  if (!target) {
    room.deadlineAt = null;
    return;
  }
  if (!player.bot) addLog(room, `${player.name} 超时，系统代为随机开火。`, "system");
  resolveFireAction(room, player, target);
  advanceTurn(room);
}

function chooseRandomOther(room: RoomState, excludedId: string): Seat | undefined {
  const options = shuffled(alivePlayers(room).filter((player) => player.id !== excludedId));
  return options[0];
}

function focusCount(seat: Seat): number {
  // An in-progress room saved before the rule change can include a self-shot.
  return seat.attackedBy.filter((id) => id !== seat.id).length;
}

function resolveHit(room: RoomState, attacker: Seat, initialTarget: Seat): string {
  const bullet = attacker.chambers[attacker.chamberIndex];
  if (bullet === undefined) throw new Error("弹匣已空，请重新装弹。");
  attacker.chamberIndex += 1;
  attacker.peek = null;
  let live = bullet;
  if (attacker.reverseNext || attacker.mirrorReverseNext) {
    const source = attacker.mirrorReverseNext
      ? attacker.reverseNext ? "镜面护符和逆命弹" : "镜面护符"
      : "逆命弹";
    live = !live;
    attacker.reverseNext = false;
    attacker.mirrorReverseNext = false;
    addLog(room, `${source}把 ${attacker.name} 这发子弹反转成了${live ? "实弹" : "空弹"}。`, "item", { type: "use", target: publicId(attacker) });
  }
  if (room.eventId === "crosswind" && !attacker.crosswindChecked) {
    attacker.crosswindChecked = true;
    if (Math.random() < 0.25) {
      live = !live;
      addLog(room, `${attacker.name} 的子弹被偏航气流反转了弹种。`, "event");
    }
  }
  if (room.eventId === "reversehour" && !attacker.crosswindChecked) {
    attacker.crosswindChecked = true;
    live = !live;
    addLog(room, `${attacker.name} 的第一发子弹被逆时针事件反转了弹种。`, "event");
  }
  if (attacker.jammed && live) {
    attacker.jammed = false;
    live = false;
    addLog(room, `${attacker.name} 这发实弹被干扰火花变成了空弹。`, "item", { type: "use", target: publicId(attacker) });
  }
  if (attacker.blankNext) {
    attacker.blankNext = false;
    live = false;
    addLog(room, `${attacker.name} 的哑火封条令这发子弹变为空弹。`, "item");
  } else if (attacker.liveNext) {
    attacker.liveNext = false;
    live = true;
    addLog(room, `${attacker.name} 的银弹预言令这发子弹变为实弹。`, "item");
  }

  let target = initialTarget;
  const repeatedAim = attacker.lastShotTargetId === initialTarget.id;
  attacker.lastShotTargetId = initialTarget.id;
  if (live && hasTalent(initialTarget, "watchful") && !initialTarget.watchfulUsed) {
    initialTarget.watchfulUsed = true;
    if (Math.random() < 0.35) {
      live = false;
      addLog(room, `${initialTarget.name} 的听风天赋令来袭实弹变为空弹。`, "item");
    } else {
      addLog(room, `${initialTarget.name} 的听风天赋没有触发。`, "event");
    }
  }
  if (!live && hasTalent(attacker, "steadyhand") && !attacker.steadyhandUsed) {
    attacker.steadyhandUsed = true;
    if (Math.random() < 0.4) {
      live = true;
      addLog(room, `${attacker.name} 的稳枪天赋将空弹扳回实弹。`, "item");
    } else {
      addLog(room, `${attacker.name} 的稳枪天赋没有触发。`, "event");
    }
  }
  const shot = (damage: number): LogEntry["fx"] => ({
    type: "shot", source: publicId(attacker), aim: publicId(initialTarget), target: publicId(target), live, damage,
  });
  const newAttacker = attacker.id !== initialTarget.id && !initialTarget.attackedBy.includes(attacker.id);
  if (newAttacker) initialTarget.attackedBy.push(attacker.id);
  const count = focusCount(initialTarget);

  if (newAttacker && (count === 2 || count === 3)) {
    addLog(room, `${initialTarget.name} 第 ${count} 次被不同玩家盯上，聚光灯效应触发。`, "event", { type: "focus", target: publicId(initialTarget) });
    const effects = ["plate", "ricochet", "supply", "nothing"];
    const effect = effects[randomInt(effects.length)];
    const talentRedirect =
      live &&
      hasTalent(initialTarget, "deflector") &&
      !initialTarget.deflectorUsed;
    if (talentRedirect) {
      initialTarget.deflectorUsed = true;
      const redirected = chooseRandomOther(room, initialTarget.id);
      if (redirected) {
        target = redirected;
        addLog(room, `${initialTarget.name} 的偏转天赋令攻击跳向 ${target.name}。`, "item");
      }
    }

    if (effect === "plate") {
      initialTarget.armor = true;
      initialTarget.armorSource = "focus";
      addLog(room, "一块防弹插板落入目标手中。", "item");
    } else if (effect === "ricochet" && live) {
      const redirected = chooseRandomOther(room, initialTarget.id);
      if (redirected) {
        target = redirected;
        addLog(room, `跳弹偏转，攻击改指向 ${target.name}。`, "event");
      }
    } else if (effect === "supply" && drawItem(initialTarget)) {
      addLog(room, `${initialTarget.name} 砸坏酒桶，获得一件随机道具。`, "item", { type: "loot", target: publicId(initialTarget) });
    } else if (effect === "nothing") {
      addLog(room, "全场屏息，什么也没发生。", "system");
    }

    if (hasTalent(initialTarget, "spotlight") && !initialTarget.spotlightTalentUsed) {
      initialTarget.spotlightTalentUsed = true;
      if (drawItem(initialTarget)) addLog(room, `${initialTarget.name} 的天赋带来一件额外补给。`, "item", { type: "loot", target: publicId(initialTarget) });
    }
  }

  if (!live) {
    addLog(room, `${attacker.name} 对 ${initialTarget.name} 开火，打出空弹。`, "shot", shot(0));
    if (initialTarget.id === attacker.id) {
      if (Math.random() < 0.75) {
        const before = attacker.health;
        attacker.health = Math.min(healthCap(attacker), attacker.health + 1);
        addLog(
          room,
          attacker.health > before
            ? `${attacker.name} 朝自己开枪打出空弹，命运回响，恢复 1 点耐久。`
            : `${attacker.name} 朝自己开枪打出空弹，回血触发，但耐久已满。`,
          "item",
          { type: "use", target: publicId(attacker) },
        );
      } else {
        addLog(room, `${attacker.name} 朝自己开枪打出空弹，但 75% 回血判定未触发。`, "event");
      }
    }
    if (hasTalent(attacker, "lucky") && !attacker.luckyBlankUsed) {
      attacker.luckyBlankUsed = true;
      if (Math.random() < 0.5 && drawItem(attacker)) {
        addLog(room, `${attacker.name} 的幸运偏差带来一件随机补给。`, "item", { type: "loot", target: publicId(attacker) });
      } else {
        addLog(room, `${attacker.name} 的幸运偏差没有带来补给。`, "event");
      }
    }
    if (room.eventId === "luckybreak" && !attacker.luckyBreakBlankUsed) {
      attacker.luckyBreakBlankUsed = true;
      if (Math.random() < 0.35 && drawItem(attacker)) {
        addLog(room, `${attacker.name} 抓住好运，从空弹中翻出一件道具。`, "item", {
          type: "loot",
          target: publicId(attacker),
        });
      } else {
        addLog(room, `${attacker.name} 的好运连庄没有带来补给。`, "event");
      }
    }
    if (room.eventId === "poker" && !attacker.pokerUsed) {
      attacker.pokerUsed = true;
      if (Math.random() < 0.5 && drawItem(attacker)) {
        addLog(room, `${attacker.name} 在全场梭哈中从空弹里翻出一件道具。`, "item", {
          type: "loot",
          target: publicId(attacker),
        });
      } else {
        addLog(room, `${attacker.name} 的全场梭哈没有翻出补给。`, "event");
      }
    }
    return "空弹";
  }

  if (target.redirect) {
    target.redirect = false;
    const redirected = chooseRandomOther(room, target.id);
    if (redirected) {
      addLog(room, `${target.name} 用跳弹硬币改写了弹道。`, "item");
      target = redirected;
    }
  }

  if (target.mirrorArmed) {
    target.mirrorArmed = false;
    attacker.mirrorReverseNext = true;
    addLog(room, `${target.name} 用防护道具挡下了这发实弹。`, "item", shot(0));
    addPrivateLog(target, room, `镜面护符挡住了 ${attacker.name} 的实弹，下一枪会反转弹种。`);
    return "被防住";
  }

  const piercing = attacker.pierceNext;
  attacker.pierceNext = false;
  if (target.armor && !piercing) {
    target.armor = false;
    const reason = target.armorSource === "smoke"
      ? "烟雾护幕"
      : target.armorSource === "ironcoat"
        ? "铁皮外套"
        : target.armorSource === "focus"
          ? "集火掉落的防弹插板"
        : "防弹插板";
    target.armorSource = null;
    addLog(room, `${target.name} 的${reason}挡下了实弹，没有损失耐久。`, "item", shot(0));
    return "被防住";
  }

  let damage = 1;
  if (room.eventId === "bloodmoon") damage = 2;
  if (room.eventId === "spotlight" && !room.firstSpotlightHit) {
    room.firstSpotlightHit = true;
    damage += 1;
  }
  if (hasTalent(attacker, "duelist") && !attacker.duelistUsed) {
    attacker.duelistUsed = true;
    damage += 1;
  }
  if (hasTalent(attacker, "berserker") && !attacker.berserkerUsed) {
    attacker.berserkerUsed = true;
    damage += 1;
  }
  if (hasTalent(attacker, "stalker") && repeatedAim && !attacker.stalkerUsed) {
    attacker.stalkerUsed = true;
    damage += 1;
  }
  if (room.eventId === "prizefight" && !attacker.prizefightUsed) {
    attacker.prizefightUsed = true;
    damage += 1;
  }
  if (attacker.overchargeArmed) {
    attacker.overchargeArmed = false;
    damage += 1;
  }
  if (attacker.hotbloodArmed) {
    attacker.hotbloodArmed = false;
    damage += 1;
  }
  if (target.marked) {
    target.marked = false;
    damage += 1;
    addLog(room, `${target.name} 的悬赏标记被引爆，额外承受 1 点伤害。`, "event");
  }

  if (hasTalent(target, "luckyguard") && !target.luckyGuardUsed) {
    target.luckyGuardUsed = true;
    if (Math.random() < 0.25) {
      damage = Math.max(0, damage - 1);
      addLog(room, `${target.name} 的幸运护符抵消了 1 点伤害。`, "item");
    } else {
      addLog(room, `${target.name} 的幸运护符这次没有触发。`, "event");
    }
  }
  if (hasTalent(target, "bodyguard") && !target.bodyguardUsed) {
    target.bodyguardUsed = true;
    if (Math.random() < 0.35) {
      damage = Math.max(0, damage - 1);
      addLog(room, `${target.name} 的护桌天赋抵消了 1 点伤害。`, "item");
    } else {
      addLog(room, `${target.name} 的护桌天赋没有触发。`, "event");
    }
  }
  if (room.eventId === "moonshield" && !target.eventShieldUsed) {
    target.eventShieldUsed = true;
    damage = Math.max(0, damage - 1);
    addLog(room, `${target.name} 获得的月光护幕抵消了 1 点伤害。`, "event");
  }

  const healthBefore = target.health;
  target.health = Math.max(0, target.health - damage);
  if (target.health === 0 && hasTalent(target, "laststand") && !target.lastStandUsed) {
    target.lastStandUsed = true;
    if (Math.random() < 0.35) {
      target.health = 1;
      addLog(room, `${target.name} 的绝境翻盘触发，以 1 点耐久躲过淘汰！`, "event");
    } else {
      addLog(room, `${target.name} 的绝境翻盘没有触发。`, "event");
    }
  }
  if (target.health === 0 && target.pocketwatchArmed) {
    target.pocketwatchArmed = false;
    if (Math.random() < 0.5) {
      target.health = 1;
      addLog(room, `${target.name} 的停摆怀表触发，以 1 点耐久躲过淘汰！`, "event");
    } else {
      addLog(room, `${target.name} 的停摆怀表没有触发，伤害生效。`, "event");
    }
  }
  if (target.health === 0 && hasTalent(target, "catlike") && !target.catlikeUsed) {
    target.catlikeUsed = true;
    if (Math.random() < 0.3) {
      target.health = 1;
      addLog(room, `${target.name} 的猫步天赋触发，以 1 点耐久躲过淘汰！`, "event");
    } else {
      addLog(room, `${target.name} 的猫步天赋没有触发。`, "event");
    }
  }
  if (target.health === 0 && room.eventId === "lastdance" && !target.lastDanceUsed) {
    target.lastDanceUsed = true;
    if (Math.random() < 0.2) {
      target.health = 1;
      addLog(room, `${target.name} 在最后一舞中以 1 点耐久活了下来！`, "event");
    } else {
      addLog(room, `${target.name} 没能跳完最后一舞。`, "event");
    }
  }
  if (target.health > 0 && target.health <= 1 && healthBefore > target.health && hasTalent(target, "hotblood")) {
    target.hotbloodArmed = true;
    addLog(room, `${target.name} 进入热血状态，下一发实弹伤害增加。`, "event");
  }
  if (target.health > 0 && target.health <= 1 && healthBefore > target.health &&
    hasTalent(target, "secondwind") && !target.secondWindUsed) {
    target.secondWindUsed = true;
    target.health = Math.min(healthCap(target), target.health + 1);
    addLog(room, `${target.name} 的回光天赋生效，恢复 1 点耐久。`, "item");
  }
  const actualDamage = Math.max(0, healthBefore - target.health);
  const targetDisplay = target.health === 0 ? seatLabel(target) : target.name;
  addLog(
    room,
    actualDamage > 0
      ? `${attacker.name} 打出实弹，${targetDisplay} 损失 ${actualDamage} 点耐久。`
      : `${attacker.name} 打出实弹，但 ${targetDisplay} 没有损失耐久。`,
    target.health === 0 ? "danger" : "shot",
    shot(actualDamage),
  );

  if (room.eventId === "bounty" && actualDamage > 0 && !room.bountyClaimed) {
    room.bountyClaimed = true;
    if (drawItem(attacker)) {
      addLog(room, `${attacker.name} 赢得本轮悬赏，获得一件随机道具。`, "item", { type: "loot", target: publicId(attacker) });
    }
  }

  if (room.eventId === "bountywave" && actualDamage > 0 && !attacker.bountyEventUsed) {
    attacker.bountyEventUsed = true;
    if (drawItem(attacker)) {
      addLog(room, `${attacker.name} 赢得连环悬赏，获得一件随机道具。`, "item", {
        type: "loot",
        target: publicId(attacker),
      });
    }
  }

  if (target.health === 0 && hasTalent(attacker, "executioner") && attacker.health > 0) {
    const beforeHeal = attacker.health;
    attacker.health = Math.min(healthCap(attacker), attacker.health + 1);
    if (attacker.health > beforeHeal) {
      addLog(room, `${attacker.name} 的收割天赋恢复 1 点耐久。`, "item");
    }
  }
  if (target.health === 0 && hasTalent(attacker, "bountyhunter") && Math.random() < 0.5 && drawItem(attacker)) {
    addLog(room, `${attacker.name} 的悬赏天赋带来一件随机道具。`, "item", {
      type: "loot",
      target: publicId(attacker),
    });
  }

  if (target.health === 1 && hasTalent(target, "medic") && !target.medicUsed) {
    target.medicUsed = true;
    target.health = 2;
    addLog(room, `${target.name} 的夜班急救包生效，恢复 1 点耐久。`, "item");
  }

  if (room.eventId === "luckybreak" && actualDamage > 0 && !attacker.luckyBreakHitUsed) {
    attacker.luckyBreakHitUsed = true;
    if (Math.random() < 0.15) {
      const healthCap = BASE_HEALTH + Number(hasTalent(attacker, "heavyhand"));
      if (attacker.health < healthCap) {
        attacker.health += 1;
        addLog(room, `${attacker.name} 的好运连庄生效，恢复 1 点耐久。`, "item");
      } else {
        addLog(room, `${attacker.name} 抽中好运，但耐久已满。`, "event");
      }
    } else {
      addLog(room, `${attacker.name} 的好运连庄没有恢复耐久。`, "event");
    }
  }
  return "实弹";
}

function resolveFireAction(room: RoomState, attacker: Seat, target: Seat): void {
  resolveHit(room, attacker, target);
  const itemBurst = attacker.burstShotArmed;
  const eventBurst = room.eventId === "rapidfire" && !attacker.rapidfireUsed;
  if (eventBurst) attacker.rapidfireUsed = true;
  if (!itemBurst && !eventBurst) return;
  attacker.burstShotArmed = false;
  if (attacker.chamberIndex >= attacker.chambers.length) {
    addLog(room, `${attacker.name} 的连发效果没有剩余弹药可用。`, "event");
    return;
  }
  const followupTarget = target.health > 0 ? target : chooseRandomOther(room, attacker.id);
  if (!followupTarget) return;
  addLog(room, `${attacker.name} 的连发效果追加第二枪，瞄准 ${followupTarget.name}。`, "event");
  resolveHit(room, attacker, followupTarget);
}

function publicRoom(room: RoomState): PublicRoom {
  const alias = (id: string) => publicId(room.players.find((seat) => seat.id === id)!);
  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    players: room.players.map((player) => ({
      id: publicId(player),
      name: player.name,
      ...(player.health <= 0 && player.nickname && { nickname: player.nickname }),
      ...(room.phase !== "lobby" && player.characterKey && { characterKey: player.characterKey }),
      ...(room.phase === "lobby" && { host: player.host }),
      online: player.online,
      health: player.health,
      alive: player.health > 0,
      talentId: room.phase === "talent" ? null : player.talentId,
      bonusTalentId: room.phase === "talent" ? null : player.bonusTalentId,
      inventoryCount: player.items.length,
      shotsFired: player.chamberIndex,
      attackedByCount: focusCount(player),
    })),
    turnPlayerId: room.phase === "playing" ? alias(room.order[room.turnIndex]) : null,
    order: room.order.map(alias),
    eventId: room.eventId,
    logs: room.logs,
    winnerId: room.winnerId ? alias(room.winnerId) : null,
    spectatorCount: 0,
    deadlineAt: room.deadlineAt,
    talentDraftPlayerId: room.talentDraftPlayerId ? alias(room.talentDraftPlayerId) : null,
    readyCount: room.players.filter((seat) => seat.ready || seat.bot).length,
  };
}

function privateState(room: RoomState, player: Seat): SelfState {
  return {
    id: publicId(player),
    ...(room.phase === "lobby" && { host: player.host }),
    ready: !!player.ready,
    talentId: player.talentId,
    health: player.health,
    talentChoices: player.talentChoices,
    bonusTalentId: player.bonusTalentId,
    items: player.items,
    itemUses: player.itemUsesThisRound,
    paidItemUses: player.paidItemUsesThisRound,
    itemLimit: itemLimit(room, player),
    unlimitedItemsThisRound: player.itemUnlimitedThisRound,
    freeItemAvailable: freeItemAvailable(room, player),
    usedItemsThisRound: player.itemUsesThisRound,
    nextBullet: room.eventId === "blackout" ? null : player.peek,
    shotsFired: player.chamberIndex,
    liveRemaining: player.chambers.slice(player.chamberIndex).filter(Boolean).length,
    ammoRemaining: Math.max(0, player.chambers.length - player.chamberIndex),
    blankRemaining: player.chambers.slice(player.chamberIndex).filter((bullet) => !bullet).length,
    bonusPeekUsed: player.freeInspectUsed,
    hasArmor: player.armor,
    hasRedirect: player.redirect,
    activeEffects: activeEffects(player),
    privateLogs: player.privateLogs ?? [],
  };
}

function makeSnapshot(
  room: RoomState,
  attachment: SocketAttachment,
): Extract<RoomMessage, { type: "state" }> {
  const player = room.players.find((candidate) => candidate.id === attachment.playerId);
  const spectatorCount = 0;
  const snapshot = publicRoom(room);
  snapshot.spectatorCount = spectatorCount;
  return {
    type: "state",
    room: snapshot,
    self: player ? privateState(room, player) : null,
    isSpectator: attachment.spectator,
  };
}

function makeRoom(code: string, token: string, name: string): RoomState {
  const host = makeSeat({ token, name, host: true });
  return {
    code,
    hostId: host.id,
    phase: "lobby",
    round: 0,
    players: [host],
    order: [],
    turnIndex: 0,
    eventId: "quiet",
    firstSpotlightHit: false,
    bountyClaimed: false,
    talentDraftPlayerId: null,
    winnerId: null,
    logs: [{ id: crypto.randomUUID(), text: "房间已开好，等朋友入席。", kind: "system", round: 0, at: Date.now() }],
    deadlineAt: null,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((byte) => ROOM_CODE_CHARS[byte % ROOM_CODE_CHARS.length]).join("");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/rooms" && request.method === "POST") {
      let body: { name?: unknown };
      try {
        body = (await request.json()) as { name?: unknown };
      } catch {
        return json({ error: "请求内容无效。" }, 400);
      }
      const token = [...crypto.getRandomValues(new Uint8Array(24))]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      const name = cleanName(body.name);

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = randomCode();
        const id = env.ROOMS.idFromName(code);
        const room = env.ROOMS.get(id);
        const response = await room.fetch("https://room/create", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code, token, name }),
        });
        if (response.status === 201) return json({ code, token });
      }
      return json({ error: "暂时无法开桌，请再试一次。" }, 503);
    }

    const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-HJ-NP-Z2-9]{6})(?:\/(ws|status))?$/);
    if (roomMatch) {
      const code = roomMatch[1];
      const route = roomMatch[2] ?? "status";
      const id = env.ROOMS.idFromName(code);
      return env.ROOMS.get(id).fetch(`https://room/${route}${url.search}`, request);
    }

    return env.ASSETS.fetch(request);
  },
};

export class GameRoom {
  private readonly ctx: DurableObjectState;

  constructor(ctx: DurableObjectState) {
    this.ctx = ctx;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/create" && request.method === "POST") {
      const existing = await this.ctx.storage.get<RoomState>("room");
      if (existing) return json({ error: "房间码已占用。" }, 409);
      const input = (await request.json()) as { code: string; token: string; name: string };
      const created = makeRoom(input.code, input.token, input.name);
      await this.ctx.storage.put("room", created);
      await this.ctx.storage.setAlarm(created.expiresAt);
      return json({ ok: true }, 201);
    }

    const room = await this.ctx.storage.get<RoomState>("room");
    if (!room) return json({ error: "找不到这个房间。" }, 404);
    if (room.phase === "ended") {
      returnToLobby(room);
      await this.ctx.storage.put("room", room);
    }

    if (url.pathname === "/status") {
      return json({ code: room.code, phase: room.phase });
    }

    if (url.pathname === "/ws") {
      if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
        return json({ error: "需要 WebSocket 连接。" }, 426);
      }
      const token = url.searchParams.get("token") ?? "";
      if (!/^[a-f0-9]{48}$/i.test(token)) {
        return json({ error: "连接令牌无效。" }, 400);
      }
      const name = cleanName(url.searchParams.get("name"));
      let player = room.players.find((candidate) => candidate.token === token);
      let spectator = false;

      if (!player && room.phase === "lobby" && room.players.length < 8) {
        player = makeSeat({ token, name, host: false });
        room.players.push(player);
        addLog(room, `${player.name} 坐到了桌边。`);
      } else if (!player) {
        spectator = true;
      }

      if (player) {
        player.online = true;
        if (room.phase === "lobby") {
          player.name = name;
          player.nickname = name;
        }
        await this.ctx.storage.put("room", room);
      }

      const spectators = this.ctx.getWebSockets().filter((socket) => {
        const attachment = socket.deserializeAttachment() as SocketAttachment;
        return attachment.spectator;
      }).length;
      if (spectator && spectators >= MAX_SPECTATORS) {
        return json({ error: "观战席暂时坐满了。" }, 429);
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      const attachment: SocketAttachment = {
        playerId: player?.id ?? null,
        spectator,
      };
      server.serializeAttachment(attachment);
      this.ctx.acceptWebSocket(server);
      await this.broadcast(room);
      return new Response(null, { status: 101, webSocket: client });
    }

    return json({ error: "未知房间接口。" }, 404);
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    let input: ClientMessage;
    try {
      input = JSON.parse(typeof message === "string" ? message : new TextDecoder().decode(message)) as ClientMessage;
    } catch {
      socket.send(JSON.stringify({ type: "error", message: "消息格式无效。" } satisfies RoomMessage));
      return;
    }
    const attachment = socket.deserializeAttachment() as SocketAttachment;
    if (input.type !== "timeout" && (attachment.spectator || !attachment.playerId)) {
      socket.send(JSON.stringify({ type: "error", message: "观战席不能操作。" } satisfies RoomMessage));
      return;
    }

    let kickedPlayerId: string | null = null;
    try {
      await this.ctx.storage.transaction(async (transaction) => {
        const room = await transaction.get<RoomState>("room");
        if (!room) throw new Error("房间已关闭。");
        if (input.type === "timeout") {
          if (!room.deadlineAt || room.deadlineAt > Date.now()) return;
          resolveDeadline(room);
          await transaction.put("room", room);
          await this.setNextAlarm(room);
          return;
        }

        const player = room.players.find((candidate) => candidate.id === attachment.playerId);
        if (!player) throw new Error("没有找到你的座位。");

        if (input.type === "rename") {
          if (room.phase !== "lobby") throw new Error("开局后不能改昵称。");
          const previous = player.name;
          const next = cleanName(input.name);
          player.name = next;
          player.nickname = next;
          if (previous !== next) addLog(room, `${previous} 改名为 ${next}。`, "system");
          await transaction.put("room", room);
          return;
        }

        if (input.type === "kick") {
          if (room.phase !== "lobby") throw new Error("开局后不能请人离席。");
          if (!player.host) throw new Error("只有房主可以请人离席。");
          const target = room.players.find((candidate) => publicId(candidate) === input.targetId);
          if (!target) throw new Error("没有找到要请离的玩家。");
          if (target.id === player.id) throw new Error("房主不能请自己离席。");
          room.players = room.players.filter((candidate) => candidate.id !== target.id);
          room.order = room.order.filter((id) => id !== target.id);
          addLog(room, `${player.name} 请 ${target.name} 离开了准备房间。`, "system");
          kickedPlayerId = target.id;
          await transaction.put("room", room);
          return;
        }

        if (input.type === "start") {
          if (room.phase !== "lobby" && room.phase !== "ended") throw new Error("当前阶段不能开始。");
          if (room.phase === "lobby") {
            if (!player.host) throw new Error("只有房主可以开始。");
            if (input.fill === true) {
              while (room.players.length < 4) {
                room.players.push({ ...makeSeat({ token: "", name: "酒客", host: false }), bot: true, online: true });
              }
            }
          } else {
            player.ready = true;
            if (room.players.some((seat) => !seat.bot && !seat.ready)) {
              await transaction.put("room", room);
              return;
            }
          }
          if (room.players.length < 3 || room.players.length > 8 || room.players.some((seat) => !seat.online)) {
            throw new Error("需要 3–8 位在线玩家才能开局。");
          }
          startDraft(room);
          await transaction.put("room", room);
          await this.setNextAlarm(room);
          return;
        }

        if (input.type === "choose_talent") {
          const initialDraft = room.phase === "talent" && !player.talentId;
          const eventDraft = room.phase === "playing" && room.talentDraftPlayerId === player.id && !player.bonusTalentId;
          if (!initialDraft && !eventDraft) throw new Error("现在不是你的天赋选择阶段。");
          if (!player.talentChoices.includes(input.talentId)) throw new Error("这张天赋不在你的选项里。");
          if (initialDraft) {
            player.talentId = input.talentId;
            if (room.players.every((seat) => seat.talentId)) startMatch(room);
          } else {
            player.bonusTalentId = input.talentId;
            player.talentChoices = [];
            room.talentDraftPlayerId = null;
            if (input.talentId === "heavyhand") player.health += 1;
            if (input.talentId === "fateweaver") player.items.push("fatecoin");
            addLog(room, `${player.name} 在灵感迸发中获得了额外天赋。`, "event");
            setTurnDeadline(room);
          }
          await transaction.put("room", room);
          await this.setNextAlarm(room);
          return;
        }

        if (input.type === "leave") {
          if (room.phase === "lobby") {
            room.players = room.players.filter((seat) => seat.id !== player.id);
            if (player.host && room.players[0]) {
              room.players[0].host = true;
              room.hostId = room.players[0].id;
              addLog(room, `${room.players[0].name} 接管了房间。`);
            }
            if (room.players.length === 0) {
              await transaction.delete("room");
              socket.close(1000, "room empty");
              return;
            }
          } else if (!this.otherConnection(socket, player.id)) {
            player.online = false;
            player.ready = false;
          }
          await transaction.put("room", room);
          socket.close(1000, "left room");
          return;
        }

        if (room.phase !== "playing") throw new Error("当前不能执行对局行动。");
        if (room.talentDraftPlayerId) throw new Error("正在等待夜客完成天赋选择。");
        if (currentPlayer(room)?.id !== player.id) throw new Error("还没轮到你行动。");

        if (input.type === "use_item") {
          const itemIndex = player.items.indexOf(input.itemId);
          if (itemIndex < 0) throw new Error("这件道具不在你的背包里。");
          if (!player.itemUnlimitedThisRound && player.itemUsesThisRound >= itemLimit(room, player)) {
            throw new Error("本轮道具额度已用完。");
          }
          const freeAvailable = freeItemAvailable(room, player);
          const item = ITEMS.find((entry) => entry.id === input.itemId);
          if (!item) throw new Error("道具数据无效。");
          const target = room.players.find((entry) =>
            publicId(entry) === input.targetId && entry.health > 0 && entry.id !== player.id,
          );
          if ((input.itemId === "patch" || input.itemId === "tonic") && player.health >= healthCap(player)) {
            throw new Error("耐久已满，无法恢复。");
          }
          if (["lens", "beer", "shuffle", "reverse", "overcharge", "blankseal", "luckyshot", "silverbullet"].includes(input.itemId) &&
            player.chamberIndex >= player.chambers.length) {
            throw new Error("弹匣已空，请先重新装弹。");
          }
          if (input.itemId === "cigarette" && player.chamberIndex < player.chambers.length) {
            throw new Error("香烟要等弹匣打空后才能抽。");
          }
          if (input.itemId === "burst" && player.chambers.length - player.chamberIndex < 2) {
            throw new Error("连发装置至少需要两发剩余弹药。");
          }
          if (input.itemId === "reserve" && player.chambers.length >= 8) {
            throw new Error("弹膛已满，备用弹壳无法加入。");
          }
          if (["jammer", "handcuffs", "mark", "swindle", "snapshot"].includes(input.itemId) && !target) {
            throw new Error("请选择一位存活的对手。");
          }
          if (input.itemId === "swindle" &&
            (!target?.items.length || player.items.length >= itemCapacity(player))) {
            throw new Error("目标没有可偷取的道具，或你的背包已满。");
          }
          if (input.itemId === "snapshot" && target && target.chamberIndex >= target.chambers.length) {
            throw new Error("目标弹匣已空，没有可窥视的弹种。");
          }
          if (input.itemId === "contract" &&
            (player.health <= 1 || itemCapacity(player) - player.items.length < 2)) {
            throw new Error("血契需要至少 2 点耐久和两个空道具位。");
          }
          if (input.itemId === "voucher" && player.itemUnlimitedThisRound) {
            throw new Error("续杯券已经生效了。");
          }

          let frugalDiscount = false;
          if (!freeAvailable && hasTalent(player, "frugal") && !player.frugalUsed) {
            player.frugalUsed = true;
            if (Math.random() < 0.4) {
              player.bonusItemUsesThisRound += 1;
              frugalDiscount = true;
            }
          }
          player.items.splice(itemIndex, 1);
          player.itemUsesThisRound += 1;
          if (freeAvailable) player.freeItemUsed = true;
          else if (!frugalDiscount) player.paidItemUsesThisRound += 1;

          let privateText = `${item.name} 已使用。`;
          let publicText: string | null = null;
          let publicTarget: string | undefined;
          let publicFx: LogEntry["fx"] | undefined;
          const beforeHealth = player.health;
          if (input.itemId === "plate") {
            player.armor = true;
            player.armorSource = "plate";
          }
          if (input.itemId === "smoke") {
            player.armor = true;
            player.armorSource = "smoke";
          }
          if (input.itemId === "patch") {
            player.health = Math.min(healthCap(player), player.health + 1);
            publicText = `${player.name} 恢复了 1 点耐久。`;
          }
          if (input.itemId === "tonic") {
            const restored = Math.min(2, healthCap(player) - player.health);
            player.health += restored;
            publicText = `${player.name} 恢复了 ${restored} 点耐久。`;
          }
          if (input.itemId === "cigarette") {
            player.health = Math.min(healthCap(player), player.health + 1);
            privateText = `香烟让你恢复了 ${player.health - beforeHealth} 点耐久。`;
          }
          if (input.itemId === "expiredmedicine") {
            if (Math.random() < 0.5) {
              const restored = Math.min(2, healthCap(player) - player.health);
              player.health += restored;
              privateText = `过期药的好结果：恢复了 ${restored} 点耐久。`;
            } else {
              player.health = Math.max(0, player.health - 1);
              privateText = "过期药的坏结果：损失 1 点耐久。";
              publicText = `${player.name} 吃下过期药后损失了 1 点耐久。`;
            }
          }
          if (input.itemId === "lens") {
            player.peek = nextBullet(player);
            privateText = `读弹镜显示：下一发是${player.peek ? "实弹" : "空弹"}。`;
          }
          if (input.itemId === "beer") {
            const ejected = player.chambers.splice(player.chamberIndex, 1)[0];
            player.peek = hasTalent(player, "gambler") && room.eventId !== "blackout" ? nextBullet(player) : null;
            privateText = `退膛啤酒退出了一发${ejected ? "实弹" : "空弹"}。`;
          }
          if (input.itemId === "coin") player.redirect = true;
          if (input.itemId === "jammer") {
            target!.jammed = true;
            privateText = `你悄悄对 ${target!.name} 用了干扰火花。`;
          }
          if (input.itemId === "speedloader") {
            player.chambers = newCylinder();
            player.chamberIndex = 0;
            player.peek = hasTalent(player, "gambler") ? player.chambers[0] : null;
          }
          if (input.itemId === "shuffle") {
            const remaining = player.chambers.slice(player.chamberIndex);
            player.chambers = [
              ...player.chambers.slice(0, player.chamberIndex),
              ...shuffled(remaining),
            ];
            player.peek = hasTalent(player, "gambler") ? nextBullet(player) : null;
          }
          if (input.itemId === "reverse") player.reverseNext = true;
          if (input.itemId === "pocketwatch") player.pocketwatchArmed = true;
          if (input.itemId === "burst") player.burstShotArmed = true;
          if (input.itemId === "overcharge") player.overchargeArmed = true;
          if (input.itemId === "reserve") {
            const additions = Array.from({ length: Math.min(2, 8 - player.chambers.length) }, () => Math.random() < 0.5);
            player.chambers.push(...additions);
            privateText = `备用弹壳加入 ${additions.length} 发弹药。`;
          }
          if (input.itemId === "voucher") {
            player.itemUnlimitedThisRound = true;
            privateText = "续杯券生效：本轮可以无限次使用道具。";
          }
          if (input.itemId === "handcuffs") {
            target!.skipNextTurn = true;
            publicText = `${player.name} 给 ${target!.name} 戴上了手铐；他下次轮到时会跳过行动。`;
            publicFx = { type: "use", target: publicId(target!) };
          }
          if (input.itemId === "mark") {
            target!.marked = true;
            publicText = `${player.name} 对 ${target!.name} 施加了悬赏标记。`;
            publicTarget = publicId(target!);
          }
          if (input.itemId === "swindle") {
            const stolenIndex = randomInt(target!.items.length);
            const stolenId = target!.items.splice(stolenIndex, 1)[0];
            player.items.push(stolenId);
            const stolen = ITEMS.find((entry) => entry.id === stolenId)?.name ?? "一件道具";
            privateText = `扒手袖口得手：偷到了${stolen}。`;
            publicText = `${player.name} 从 ${target!.name} 身上偷走了${stolen}。`;
            publicTarget = publicId(player);
          }
          if (input.itemId === "blankseal") {
            player.blankNext = true;
            player.liveNext = false;
          }
          if (input.itemId === "luckyshot") {
            player.liveNext = true;
            player.blankNext = false;
          }
          if (input.itemId === "silverbullet") player.pierceNext = true;
          if (input.itemId === "mirrorplate") player.mirrorArmed = true;
          if (input.itemId === "snapshot") {
            const bullet = nextBullet(target!);
            privateText = `窥弹符显示：${target!.name} 下一发是${bullet ? "实弹" : "空弹"}。`;
          }
          if (input.itemId === "contract") {
            player.health -= 1;
            const gained = Number(drawItem(player)) + Number(drawItem(player));
            privateText = `血契完成：损失 1 点耐久，获得 ${gained} 件随机道具。`;
            publicText = `${player.name} 以 1 点耐久换取了血契补给。`;
          }
          if (input.itemId === "highroller") {
            const roll = randomInt(4);
            if (roll === 0 && player.health < healthCap(player)) {
              player.health += 1;
              privateText = "豪赌圣杯正面：恢复 1 点耐久。";
              publicText = `${player.name} 从豪赌圣杯中恢复了 1 点耐久。`;
            } else if (roll === 1 || roll === 0) {
              player.armor = true;
              player.armorSource = "plate";
              privateText = roll === 0 ? "耐久已满，圣杯转为提供一层插板。" : "豪赌圣杯带来一层防弹插板。";
            } else if (roll === 2 && drawItem(player)) {
              privateText = "豪赌圣杯带来一件随机道具。";
              publicText = `${player.name} 从豪赌圣杯中获得了随机补给。`;
              publicTarget = publicId(player);
            } else if (roll === 2) {
              player.armor = true;
              player.armorSource = "plate";
              privateText = "背包已满，圣杯转为提供一层插板。";
            } else {
              player.health = Math.max(0, player.health - 1);
              privateText = "豪赌圣杯反噬：损失 1 点耐久。";
              publicText = `${player.name} 的耐久减少了 1 点。`;
            }
          }
          if (input.itemId === "fatecoin") {
            const favorableChance = hasTalent(player, "fateweaver") ? 80 : 50;
            if (randomInt(100) < favorableChance) {
              player.health = Math.min(healthCap(player), player.health + 1);
              privateText = `命运硬币正面：恢复 ${player.health - beforeHealth} 点耐久。`;
              if (player.health > beforeHealth) publicText = `${player.name} 恢复了 1 点耐久。`;
            } else {
              player.health = Math.max(0, player.health - 1);
              privateText = "命运硬币反面：损失 1 点耐久。";
              publicText = `${player.name} 的耐久减少了 1 点。`;
            }
          }
          if (input.itemId === "wilddie") {
            const roll = randomInt(100);
            if (roll < 35) {
              const restored = Math.min(1, healthCap(player) - player.health);
              player.health += restored;
              privateText = `百面骰结果：恢复 ${restored} 点耐久。`;
              if (restored) publicText = `${player.name} 恢复了 1 点耐久。`;
            } else if (roll < 60) {
              player.armor = true;
              player.armorSource = "plate";
              privateText = "百面骰结果：获得一层防弹插板。";
            } else if (roll < 85) {
              const gotItem = drawItem(player);
              if (gotItem) {
                privateText = "百面骰结果：额外获得一件随机道具。";
                publicText = `${player.name} 获得了一件随机补给。`;
                publicTarget = publicId(player);
              } else {
                player.armor = true;
                player.armorSource = "plate";
                privateText = "百面骰结果：背包已满，额外道具转为一层插板。";
              }
            } else {
              player.health = Math.max(0, player.health - 1);
              privateText = "百面骰结果：损失 1 点耐久。";
              publicText = `${player.name} 的耐久减少了 1 点。`;
            }
          }

          addPrivateLog(player, room, privateText, { type: "use", target: publicId(player) });
          if (publicText) addLog(room, publicText, "item", publicFx ?? (publicTarget ? { type: "loot", target: publicTarget } : undefined));
          if (player.health <= 0) {
            addLog(room, `${seatLabel(player)} 死亡。`, "danger");
            advanceTurn(room);
            await this.setNextAlarm(room);
          }
          await transaction.put("room", room);
          return;
        }

        if (input.type === "action") {
          if (input.action === "fire") {
            const target = room.players.find((entry) => publicId(entry) === input.targetId && entry.health > 0);
            if (!target) throw new Error("请选择一位存活玩家。");
            resolveFireAction(room, player, target);
            advanceTurn(room);
            await transaction.put("room", room);
            await this.setNextAlarm(room);
            return;
          }

          if (input.action === "reload") {
            const free = reloadPlayer(room, player);
            if (!free) advanceTurn(room);
            await transaction.put("room", room);
            await this.setNextAlarm(room);
            return;
          }
          throw new Error("未知行动。");
        }
        throw new Error("未知操作。");
      });
      if (kickedPlayerId) {
        const message = JSON.stringify({
          type: "kicked",
          message: "你被房主请出了准备房间。",
        } satisfies RoomMessage);
        for (const connected of this.ctx.getWebSockets()) {
          const connectedAttachment = connected.deserializeAttachment() as SocketAttachment;
          if (connectedAttachment.playerId === kickedPlayerId && connected.readyState === WebSocket.OPEN) {
            connected.send(message);
          }
        }
      }
      await this.broadcast();
    } catch (error) {
      socket.send(JSON.stringify({ type: "error", message: error instanceof Error ? error.message : "操作失败。" } satisfies RoomMessage));
    }
  }

  private otherConnection(socket: WebSocket, id: string): boolean {
    return this.ctx.getWebSockets().some((other) => other !== socket && other.readyState === WebSocket.OPEN &&
      (other.deserializeAttachment() as SocketAttachment).playerId === id);
  }

  async webSocketClose(socket: WebSocket): Promise<void> {
    const attachment = socket.deserializeAttachment() as SocketAttachment;
    if (attachment.playerId && !this.otherConnection(socket, attachment.playerId)) {
      await this.updateOnline(attachment.playerId, false);
    }
    await this.broadcast();
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    await this.webSocketClose(socket);
  }

  async alarm(): Promise<void> {
    let expired = false;
    await this.ctx.storage.transaction(async (transaction) => {
      const room = await transaction.get<RoomState>("room");
      if (!room) return;
      if (room.expiresAt <= Date.now() && room.phase !== "playing" && room.phase !== "talent") {
        await transaction.delete("room");
        expired = true;
        return;
      }
      if (!room.deadlineAt) {
        await this.ctx.storage.setAlarm(room.expiresAt);
        return;
      }
      if (room.deadlineAt > Date.now()) {
        await this.ctx.storage.setAlarm(room.deadlineAt);
        return;
      }

      if (room.phase === "talent" || room.phase === "playing") {
        resolveDeadline(room);
        await transaction.put("room", room);
        await this.setNextAlarm(room);
        return;
      }

      room.deadlineAt = null;
      await transaction.put("room", room);
    });
    if (expired) {
      for (const socket of this.ctx.getWebSockets()) socket.close(1000, "room expired");
      return;
    }
    await this.broadcast();
  }

  private async setNextAlarm(room: RoomState): Promise<void> {
    await this.ctx.storage.setAlarm(room.deadlineAt ?? room.expiresAt);
  }

  private async updateOnline(playerId: string, online: boolean): Promise<void> {
    await this.ctx.storage.transaction(async (transaction) => {
      const room = await transaction.get<RoomState>("room");
      if (!room) return;
      const player = room.players.find((entry) => entry.id === playerId);
      if (player) {
        player.online = online;
        if (!online) player.ready = false;
        await transaction.put("room", room);
      }
    });
  }

  private async broadcast(initial?: RoomState): Promise<void> {
    const room = initial ?? (await this.ctx.storage.get<RoomState>("room"));
    if (!room) return;
    const sockets = this.ctx.getWebSockets().filter((socket) => socket.readyState === WebSocket.OPEN);
    const spectators = sockets.filter((socket) => (socket.deserializeAttachment() as SocketAttachment).spectator).length;
    for (const socket of sockets) {
      try {
        const attachment = socket.deserializeAttachment() as SocketAttachment;
        const snapshot = makeSnapshot(room, attachment);
        snapshot.room.spectatorCount = spectators;
        socket.send(JSON.stringify(snapshot));
      } catch {
        socket.close(1011, "state sync failed");
      }
    }
  }
}
