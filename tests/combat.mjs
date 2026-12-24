import assert from "node:assert/strict";
import { test } from "node:test";
import { runnerImport } from "vite";
import { ROUND_EVENTS } from "../src/shared.ts";

const { module: { GameRoom } } = await runnerImport("./src/worker.ts");

// Exercise the Worker message handler and the actual JSON sent to each seat.
async function match() {
  let room;
  const storage = {
    get: async () => structuredClone(room),
    put: async (_, state) => { room = structuredClone(state); },
    transaction: async (callback) => callback(storage),
    setAlarm: async () => {},
  };
  const sockets = ["A", "B", "C", "D", "E", null].map((id) => ({
    readyState: WebSocket.OPEN,
    deserializeAttachment: () => ({ playerId: id, spectator: !id }),
    send(data) { this.latest = JSON.parse(data); },
  }));
  const game = new GameRoom({ storage, getWebSockets: () => sockets });
  await game.fetch(new Request("https://room/create", {
    method: "POST", body: JSON.stringify({ code: "ABCDEF", name: "A", token: "test" }),
  }));
  room.phase = "playing";
  room.round = 1;
  room.logs = [];
  room.order = ["A", "B", "C", "D", "E"];
  room.players = room.order.map((id) => ({
    ...structuredClone(room.players[0]), name: id, id, aliasId: `seat-${id}`, chambers: [false, true],
  }));
  async function send(id, message) {
    const socket = sockets.find((peer) => peer.deserializeAttachment().playerId === id);
    await game.webSocketMessage(socket, JSON.stringify(message));
    assert.equal(socket.latest.type, "state", socket.latest.message);
  }
  return {
    seats: room.players,
    sockets,
    fire: (id, to) => send(id, { type: "action", action: "fire", targetId: `seat-${to}` }),
    use: (id, itemId, to) => send(id, { type: "use_item", itemId, targetId: `seat-${to}` }),
  };
}

test("干扰火花仅使用者可见，空弹不消耗，实弹触发后公开一次", async () => {
  const { seats, sockets, use, fire } = await match();
  seats[0].items = ["jammer"];
  seats[1].burstShotArmed = true;
  seats[1].peek = false;
  await use("A", "jammer", "B");
  assert.match(sockets[0].latest.self.privateLogs.at(-1).text, /B.*干扰火花/);
  assert.equal(sockets[1].latest.self.nextBullet, false);
  for (const socket of sockets.slice(1)) {
    assert.doesNotMatch(JSON.stringify(socket.latest), /jammed|jammer|干扰火花/);
    assert.equal(socket.latest.room.logs.length, 0);
  }
  await fire("A", "C");
  await fire("B", "C");
  for (const socket of sockets) {
    const logs = socket.latest.room.logs;
    const shots = logs.filter((log) => log.fx?.source === "seat-B");
    assert.deepEqual(shots.map((log) => log.fx.live), [false, false]);
    const triggers = logs.filter((log) => log.text.includes("干扰火花"));
    assert.equal(triggers.length, 1);
    assert.ok(logs.indexOf(shots[0]) < logs.indexOf(triggers[0]));
    assert.ok(logs.indexOf(triggers[0]) < logs.indexOf(shots[1]));
  }
});

test("镜面护符先公开挡枪，反转在下一枪揭晓", async (t) => {
  const { seats, sockets, use, fire } = await match();
  seats[0].items = ["mirrorplate"];
  seats[1].chambers = [true, false];
  await use("A", "mirrorplate");
  await fire("A", "C");
  await fire("B", "A");
  for (const socket of sockets.slice(1)) {
    assert.doesNotMatch(JSON.stringify(socket.latest), /mirror|镜面护符|逆命弹|反转/i);
    assert.equal(socket.latest.room.logs.at(-1).fx.damage, 0);
  }
  await fire("C", "D");
  await fire("D", "E");
  const quiet = ROUND_EVENTS.findIndex((event) => event.id === "quiet");
  t.mock.method(Math, "random", () => (quiet + 0.5) / ROUND_EVENTS.length);
  await fire("E", "B");
  assert.equal(sockets[1].latest.room.eventId, "quiet");
  assert.doesNotMatch(JSON.stringify(sockets[1].latest), /mirror|镜面护符|逆命弹|反转/i);
  await fire("B", "C");
  const logs = sockets.at(-1).latest.room.logs;
  assert.equal(logs.filter((log) => log.text.includes("镜面护符")).length, 1);
  assert.equal(logs.findLast((log) => log.fx?.source === "seat-B").fx.live, true);
});

test("自射空弹仍能回血，之后第一名对手开枪不触发集火", async (t) => {
  const { seats, sockets, fire } = await match();
  seats[0].health = 2;
  t.mock.method(Math, "random", () => 0.5);
  await fire("A", "A");
  const state = () => sockets.at(-1).latest.room;
  assert.equal(state().players[0].health, 3);
  assert.equal(state().players[0].attackedByCount, 0);
  await fire("B", "A");
  assert.equal(state().players[0].attackedByCount, 1);
  assert.ok(!state().logs.some((log) => log.fx?.type === "focus"));
});

test("自射连发不参与集火，只有第二、第三名不同对手触发", async () => {
  const { seats, sockets, fire } = await match();
  seats[1].talentId = "spotlight";
  seats[1].bonusTalentId = "deflector";
  seats[1].burstShotArmed = true;
  seats[2].burstShotArmed = true;
  seats[2].chambers = [false, false];
  const state = () => sockets.at(-1).latest.room;
  const focus = () => state().logs.filter((log) => log.fx?.type === "focus").length;
  await fire("A", "B");
  await fire("B", "B");
  assert.equal(state().players[1].attackedByCount, 1);
  assert.equal(state().players[1].health, 2);
  assert.equal(state().players[1].inventoryCount, 0);
  assert.equal(focus(), 0);
  await fire("C", "B");
  assert.equal(state().players[1].attackedByCount, 2);
  assert.equal(focus(), 1);
  assert.ok(state().players[1].inventoryCount >= 1);
  await fire("D", "B");
  assert.equal(state().players[1].attackedByCount, 3);
  assert.equal(focus(), 2);
});
