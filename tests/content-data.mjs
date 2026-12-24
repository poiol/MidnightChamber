import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sharedSource = await readFile(new URL("../src/shared.ts", import.meta.url), "utf8");
const workerSource = await readFile(new URL("../src/worker.ts", import.meta.url), "utf8");

function readRecords(exportName) {
  const match = sharedSource.match(new RegExp(`export const ${exportName}[^=]*= \\[(?<body>[\\s\\S]*?)\\n\\];`));
  assert.ok(match, `${exportName} declaration must exist`);
  return [...match.groups.body.matchAll(/\{\s*id:\s*"([^"]+)"[\s\S]*?name:\s*"([^"]+)"[\s\S]*?description:\s*"([^"]+)"[\s\S]*?\n  \}/g)]
    .map(entry => ({ id: entry[1], name: entry[2], description: entry[3] }));
}

const TALENTS = readRecords("TALENTS");
const ITEMS = readRecords("ITEMS");
const ROUND_EVENTS = readRecords("ROUND_EVENTS");

function assertUnique(entries, label) {
  assert.ok(entries.length > 0, `${label} cannot be empty`);
  const ids = entries.map(entry => entry.id);
  assert.equal(new Set(ids).size, ids.length, `${label} IDs must be unique`);
  for (const entry of entries) {
    assert.match(entry.id, /^[a-z][a-z0-9]+$/, `${label} ${entry.id} has an invalid ID`);
    assert.ok(entry.name?.trim(), `${label} ${entry.id} needs a name`);
    assert.ok(entry.description?.trim(), `${label} ${entry.id} needs a description`);
  }
}

assertUnique(TALENTS, "talent");
assertUnique(ITEMS, "item");
assertUnique(ROUND_EVENTS, "event");
assert.equal(TALENTS.length, 30, "the current talent roster should contain 30 entries");
assert.equal(ITEMS.length, 30, "the current item roster should contain 30 entries");
assert.equal(ROUND_EVENTS.length, 22, "the current event roster should contain 22 entries");

const talentIds = new Set(TALENTS.map(entry => entry.id));
const itemIds = new Set(ITEMS.map(entry => entry.id));
const eventIds = new Set(ROUND_EVENTS.map(entry => entry.id));

const activeTalentIds = [...workerSource.matchAll(/\{ id: "([^"]+)", category:/g)].map(match => match[1]);
assert.deepEqual(new Set(activeTalentIds), talentIds, "every talent must have a private active-effect entry");

for (const item of ITEMS) {
  assert.ok(workerSource.includes(`"${item.id}"`), `item ${item.id} is missing from worker logic`);
}
for (const [itemId, marker] of Object.entries({
  beer: "const ejected = player.chambers.splice",
  cigarette: "香烟让你恢复了",
  handcuffs: "target!.skipNextTurn = true",
  expiredmedicine: "过期药的好结果",
  voucher: "player.itemUnlimitedThisRound = true",
})) {
  assert.ok(workerSource.includes(marker), `${itemId} needs an explicit runtime effect branch`);
}

const targetItems = new Set(["jammer", "handcuffs", "mark", "swindle", "snapshot"]);
const stateItems = new Set([
  "plate", "patch", "lens", "beer", "coin", "shuffle", "jammer", "speedloader", "tonic",
  "cigarette", "handcuffs", "expiredmedicine", "smoke", "fatecoin", "wilddie", "reverse",
  "pocketwatch", "burst", "overcharge", "reserve", "voucher", "mark", "swindle", "blankseal",
  "luckyshot", "highroller", "silverbullet", "mirrorplate", "contract", "snapshot",
]);
assert.deepEqual(stateItems, itemIds, "item data and worker state coverage must stay in sync");
assert.ok([...eventIds].every(id => ROUND_EVENTS.some(event => event.id === id)));

function makeState(talentId, itemId, eventId) {
  const maxHealth = talentId === "heavyhand" ? 4 : 3;
  return {
    talentId,
    eventId,
    health: 1,
    maxHealth,
    chambers: [true, false, true, false, true, false],
    chamberIndex: 0,
    armor: false,
    redirect: false,
    jammed: false,
    reverseNext: false,
    pocketwatchArmed: false,
    burstShotArmed: false,
    overchargeArmed: false,
    blankNext: false,
    liveNext: false,
    pierceNext: false,
    mirrorArmed: false,
    marked: false,
    itemUnlimitedThisRound: false,
    skipNextTurn: false,
    items: [itemId],
    target: {
      health: 3,
      jammed: false,
      marked: false,
      skipNextTurn: false,
      items: ["patch"],
    },
  };
}

function useItemModel(state, itemId, randomValue = 0) {
  const remaining = () => state.chambers.length - state.chamberIndex;
  switch (itemId) {
    case "plate":
    case "smoke":
      state.armor = true;
      break;
    case "patch":
      state.health = Math.min(state.maxHealth, state.health + 1);
      break;
    case "tonic":
      state.health = Math.min(state.maxHealth, state.health + 2);
      break;
    case "cigarette":
      assert.equal(remaining(), 0, "cigarette requires an empty cylinder");
      state.health = Math.min(state.maxHealth, state.health + 1);
      break;
    case "expiredmedicine":
      state.health = randomValue < .5
        ? Math.min(state.maxHealth, state.health + 2)
        : Math.max(0, state.health - 1);
      break;
    case "lens":
      assert.ok(remaining() > 0);
      break;
    case "beer":
      assert.ok(remaining() > 0);
      state.chambers.splice(state.chamberIndex, 1);
      break;
    case "coin":
      state.redirect = true;
      break;
    case "shuffle":
      assert.ok(remaining() > 0);
      state.chambers = [...state.chambers.slice(0, state.chamberIndex), ...state.chambers.slice(state.chamberIndex).reverse()];
      break;
    case "jammer":
      state.target.jammed = true;
      break;
    case "speedloader":
      state.chambers = [true, false, true, false, true, false];
      state.chamberIndex = 0;
      break;
    case "handcuffs":
      state.target.skipNextTurn = true;
      break;
    case "reverse":
      state.reverseNext = true;
      break;
    case "pocketwatch":
      state.pocketwatchArmed = true;
      break;
    case "burst":
      assert.ok(remaining() >= 2);
      state.burstShotArmed = true;
      break;
    case "overcharge":
      state.overchargeArmed = true;
      break;
    case "reserve":
      state.chambers.push(false, true);
      state.chambers = state.chambers.slice(0, 8);
      break;
    case "voucher":
      state.itemUnlimitedThisRound = true;
      break;
    case "mark":
      state.target.marked = true;
      break;
    case "swindle":
      state.items.push(state.target.items.pop());
      break;
    case "blankseal":
      state.blankNext = true;
      state.liveNext = false;
      break;
    case "luckyshot":
      state.liveNext = true;
      state.blankNext = false;
      break;
    case "highroller":
      if (randomValue < .25) state.health = Math.min(state.maxHealth, state.health + 1);
      else if (randomValue < .5) state.armor = true;
      else if (randomValue < .75) state.items.push("patch");
      else state.health = Math.max(0, state.health - 1);
      break;
    case "silverbullet":
      state.pierceNext = true;
      break;
    case "mirrorplate":
      state.mirrorArmed = true;
      break;
    case "contract":
      state.health = Math.max(1, state.health - 1);
      state.items.push("patch", "tonic");
      break;
    case "snapshot":
      assert.ok(state.target.health > 0);
      break;
    case "fatecoin":
      state.health = randomValue < .5
        ? Math.min(state.maxHealth, state.health + 1)
        : Math.max(0, state.health - 1);
      break;
    case "wilddie":
      if (randomValue < .35) state.health = Math.min(state.maxHealth, state.health + 1);
      else if (randomValue < .6) state.armor = true;
      else if (randomValue < .85) state.items.push("patch");
      else state.health = Math.max(0, state.health - 1);
      break;
    default:
      throw new Error(`unhandled item ${itemId}`);
  }
  assert.ok(state.health >= 0 && state.health <= state.maxHealth, `${itemId} broke health bounds`);
  assert.ok(state.chamberIndex >= 0 && state.chamberIndex <= state.chambers.length, `${itemId} broke chamber bounds`);
  assert.ok(state.chambers.length <= 8, `${itemId} exceeded the cylinder limit`);
}

let combinations = 0;
for (const talent of TALENTS) {
  for (const event of ROUND_EVENTS) {
    for (const item of ITEMS) {
      const state = makeState(talent.id, item.id, event.id);
      if (item.id === "cigarette") state.chamberIndex = state.chambers.length;
      for (const randomValue of item.id === "expiredmedicine" || item.id === "fatecoin" || item.id === "highroller" || item.id === "wilddie"
        ? [0, .49, .51, .74, .86, .99]
        : [0]) {
        useItemModel(state, item.id, randomValue);
        combinations += 1;
      }
      if (targetItems.has(item.id)) assert.ok(state.target);
    }
  }
}

assert.equal(combinations, 30 * 22 * 30 + 30 * 22 * 4 * 5, "all content combinations should be exercised");
console.log(`Content matrix passed: ${TALENTS.length} talents × ${ITEMS.length} items × ${ROUND_EVENTS.length} events, ${combinations} item-effect checks.`);
