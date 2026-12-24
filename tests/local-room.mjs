import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";

const origin = process.env.GAME_ORIGIN ?? "http://127.0.0.1:8787";
const characterRoster = JSON.parse(
  await readFile(new URL("../src/data/characters.json", import.meta.url), "utf8"),
);
assert.equal(characterRoster.length, 32);
assert.ok(characterRoster.every((character) => character.name && character.nameEn && character.usage && character.desc));

function token() {
  return randomBytes(24).toString("hex");
}

function waitUntil(peer, predicate, label, timeout = 5000) {
  if (peer.latest && predicate(peer.latest)) return Promise.resolve(peer.latest);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      peer.waiters = peer.waiters.filter((waiter) => waiter !== check);
      reject(new Error(`Timed out waiting for ${label}; last phase: ${peer.latest?.room.phase}`));
    }, timeout);
    const check = (message) => {
      if (!predicate(message)) return;
      clearTimeout(timer);
      peer.waiters = peer.waiters.filter((waiter) => waiter !== check);
      resolve(message);
    };
    peer.waiters.push(check);
  });
}

async function connect(code, name, roomToken) {
  const url = new URL(`/api/rooms/${code}/ws`, origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("name", name);
  url.searchParams.set("token", roomToken);
  const socket = new WebSocket(url);
  const peer = { socket, token: roomToken, name, latest: null, lastMessage: null, waiters: [] };
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    peer.lastMessage = message;
    if (message.type === "state") peer.latest = message;
    for (const waiter of [...peer.waiters]) waiter(message);
  });
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  await waitUntil(peer, (message) => message.type === "state", `${name} initial state`);
  return peer;
}

function send(peer, message) {
  peer.socket.send(JSON.stringify(message));
}

const response = await fetch(new URL("/api/rooms", origin), {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ name: "房主" }),
});
assert.equal(response.status, 200, "room creation should succeed");
const created = await response.json();
assert.match(created.code, /^[A-HJ-NP-Z2-9]{6}$/);

const peers = [await connect(created.code, "房主", created.token)];
for (let index = 2; index <= 8; index += 1) {
  peers.push(await connect(created.code, `夜客${index}`, token()));
}

await waitUntil(peers[0], message => message.room?.players.length === 8, "eight seats");
assert.ok(peers[0].latest.room.players.every((player) => !player.characterKey), "lobby does not reveal character assignments");
const lobbyIds = peers[0].latest.room.players.map(player => player.id);
const assertMasked = message => {
  const json = JSON.stringify(message);
  for (const value of [...lobbyIds, ...peers.flatMap(peer => [peer.name, peer.token]), '"host"']) {
    assert.ok(!json.includes(value), "no lobby names, identifiers, credentials or host flags");
  }
};
const spectator = await connect(created.code, "观众", token());
assert.equal(spectator.latest.isSpectator, true, "ninth joiner should be a spectator at the eight-seat cap");
send(peers[0], { type: "start" });
await Promise.all(peers.map((peer) => waitUntil(peer, (message) => message.room?.phase === "talent", "talent draft")));

for (const peer of peers) {
  assertMasked(peer.latest);
  assert.ok(peer.latest.room.players.every(p => p.talentId === null));
  const characterKeys = peer.latest.room.players.map((player) => player.characterKey);
  assert.equal(new Set(characterKeys).size, 8, "each match has eight unique characters");
  assert.ok(characterKeys.every((key) => characterRoster.some((character) => character.key === key)));
  assert.ok(peer.latest.room.players.every((player) => {
    const character = characterRoster.find((entry) => entry.key === player.characterKey);
    return character && player.name === character.name;
  }), "in-game identities use the selected operator names");
  assert.equal(new Set(peer.latest.self.talentChoices).size, 3);
  peer.choseFateweaver = peer.latest.self.talentChoices.includes("fateweaver");
  const choice = peer.choseFateweaver ? "fateweaver" : peer.latest.self.talentChoices[0];
  send(peer, { type: "choose_talent", talentId: choice });
}
await Promise.all(peers.map((peer) => waitUntil(peer, (message) => message.room?.phase === "playing", "match start")));
assert.ok(peers.every((peer) => Array.isArray(peer.latest.self.activeEffects)), "private state includes active talent and item effects");
for (const peer of peers.filter(candidate => candidate.choseFateweaver)) {
  assert.ok(peer.latest.self.items.includes("fatecoin"), "Fateweaver directly grants a fate coin");
  assert.ok(peer.latest.self.activeEffects.some(effect => effect.id === "talent-fateweaver"), "Fateweaver appears in the private active effects panel");
}

const firstSnapshot = peers[0].latest;
if (firstSnapshot.room.talentDraftPlayerId) {
  const draftPeer = peers.find((peer) => peer.latest.self?.id === firstSnapshot.room.talentDraftPlayerId);
  assert.ok(draftPeer, "event talent should be private to its recipient");
  assert.equal(draftPeer.latest.self.talentChoices.length, 3);
  send(draftPeer, { type: "choose_talent", talentId: draftPeer.latest.self.talentChoices[0] });
  await Promise.all(peers.map((peer) => waitUntil(peer, (message) => message.room?.talentDraftPlayerId === null, "event talent choice")));
}

const playing = peers[0].latest.room;
assert.deepEqual([...playing.order].sort(), peers.map(p => p.latest.self.id).sort());
assert.ok(playing.players.every((player) =>
  !("ammoRemaining" in player) && !("liveRemaining" in player) && !("blankRemaining" in player),
), "bullet counts must not be exposed to opponents");
assert.ok(peers.every((peer) =>
  peer.latest.self.ammoRemaining === 6 &&
  peer.latest.self.liveRemaining + peer.latest.self.blankRemaining === 6,
), "each player privately sees a complete six-round cylinder");
const activePlayer = playing.players.find((player) => player.id === playing.turnPlayerId);
const activePeer = peers.find((peer) => peer.latest.self?.id === activePlayer.id);
const target = playing.players.find((player) => player.alive && player.id !== activePlayer.id);
assert.ok(activePeer && target, "active player and target should exist");
send(activePeer, { type: "action", action: "fire", targetId: lobbyIds[0] });
await waitUntil(activePeer, message => message.type === "error", "rejection of lobby ID");
send(activePeer, { type: "action", action: "fire", targetId: target.id });
await Promise.all(peers.map((peer) => waitUntil(peer, (message) => message.room?.logs.some((entry) => entry.fx?.type === "shot" && entry.fx.aim === target.id), "shot broadcast")));
assert.equal(activePeer.latest.self.ammoRemaining, 5, "firing consumes one private round");

const reloadId = activePeer.latest.room.turnPlayerId;
const reloaderPeer = peers.find((peer) => peer.latest.self?.id === reloadId);
assert.ok(reloaderPeer, "the next turn has an owner");
const reloadLogId = reloaderPeer.latest.room.logs.at(-1)?.id;
send(reloaderPeer, { type: "action", action: "reload" });
await Promise.all(peers.map((peer) => waitUntil(peer, (message) =>
  message.room?.logs.some((entry) => entry.id !== reloadLogId && entry.text.includes("重新装好了转轮")),
"reload action is broadcast")));
assert.equal(reloaderPeer.latest.self.ammoRemaining, 6, "reload restores a full cylinder");
assert.equal(
  reloaderPeer.latest.self.liveRemaining + reloaderPeer.latest.self.blankRemaining,
  6,
  "reload creates six rounds without revealing their sequence",
);
assert.ok(peers.every((peer) => !("ammoRemaining" in peer.latest.room.players.find(p => p.id === reloadId))),
  "reload state remains private to its owner");

assert.equal(spectator.latest.self, null, "spectator should not receive private player data");
assertMasked(spectator.latest);

const reconnectPeer = peers[1];
const originalPlayerId = reconnectPeer.latest.self.id;
reconnectPeer.socket.close();
await waitUntil(peers[0], (message) => message.room.players.some((player) => player.id === originalPlayerId && !player.online), "offline seat");
const returnedPeer = await connect(created.code, reconnectPeer.name, reconnectPeer.token);
assert.equal(returnedPeer.latest.self.id, originalPlayerId, "reconnect should restore the original seat");
assertMasked(returnedPeer.latest);

const idleTurnId = peers[0].latest.room.turnPlayerId;
const idleTurnPeer = peers.find((peer) => peer.latest.self?.id === idleTurnId);
assert.ok(idleTurnPeer, "the idle-turn player should have an online connection");
const idleDeadline = peers[0].latest.room.deadlineAt;
assert.ok(idleDeadline, "the turn should have a server deadline");
await new Promise((resolve) => setTimeout(resolve, Math.max(0, idleDeadline - Date.now()) + 50));
const timeoutPulse = setInterval(() => send(spectator, { type: "timeout" }), 500);
try {
  send(spectator, { type: "timeout" });
  await waitUntil(peers[0], (message) =>
    message.room?.phase === "ended" || message.room?.turnPlayerId !== idleTurnId || message.room?.deadlineAt !== idleDeadline,
  "idle turn auto-resolution", 5000);
} finally {
  clearInterval(timeoutPulse);
}
assert.ok(
  peers[0].latest.room.phase === "ended" ||
  peers[0].latest.room.turnPlayerId !== idleTurnId ||
  peers[0].latest.room.deadlineAt !== idleDeadline,
  `an expired bot or offline turn can be resolved by a connected spectator (spectator reply: ${JSON.stringify(spectator.lastMessage)})`,
);
assert.ok(peers[0].latest.room.logs.some((entry) => entry.text.includes("超时")),
  "an idle turn is resolved automatically and recorded in the battle log");

for (const peer of [...peers, spectator, returnedPeer]) {
  if (peer.socket.readyState < WebSocket.CLOSING) peer.socket.close();
}

const minResponse = await fetch(new URL("/api/rooms", origin), {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ name: "房主" }),
});
assert.equal(minResponse.status, 200, "minimum-size room creation should succeed");
const minRoom = await minResponse.json();
const minPeers = [await connect(minRoom.code, "房主", minRoom.token)];
for (let index = 2; index <= 3; index += 1) {
  minPeers.push(await connect(minRoom.code, `夜客${index}`, token()));
}
await waitUntil(minPeers[0], message => message.room?.players.length === 3, "three seats");
send(minPeers[0], { type: "start" });
await Promise.all(minPeers.map(peer => waitUntil(peer, message => message.room?.phase === "talent", "three-player talent draft")));
for (const peer of minPeers) {
  send(peer, { type: "choose_talent", talentId: peer.latest.self.talentChoices[0] });
}
await Promise.all(minPeers.map(peer => waitUntil(peer, message => message.room?.phase === "playing", "three-player match start")));
assert.equal(minPeers[0].latest.room.players.length, 3, "three players can start a match");
for (const peer of minPeers) {
  if (peer.socket.readyState < WebSocket.CLOSING) peer.socket.close();
}

console.log(`Room ${created.code}: 8-player cap, masked draft, targeting, shots, spectators and reconnect passed. Minimum-size room ${minRoom.code} also started with 3 players.`);
