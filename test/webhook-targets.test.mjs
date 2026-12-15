import assert from "node:assert/strict";
import test from "node:test";
import { createRoomTargets } from "../lib/webhook-targets.js";

const rooms = {
  async listRooms() {
    return [
      {
        id: "room-1",
        name: "Release",
        members: [
          { kind: "session", sessionId: "s-local", alias: "Builder" },
          { kind: "remote", sessionId: "s-remote", hostId: "peer-1", alias: "Remote" }
        ]
      },
      { id: "room-2", name: "Ops", members: [{ kind: "session", sessionId: "s-ops" }] }
    ];
  }
};

test("only local members become targets, with room-qualified labels", async () => {
  const provider = createRoomTargets({ rooms, isLive: () => true, deliver: async () => {} });
  assert.equal(provider.kind, "room-member");
  assert.deepEqual(await provider.list(), [
    {
      id: "room-1:s-local",
      label: "Release / Builder",
      status: "live",
      target: { kind: "room-member", roomId: "room-1", sessionId: "s-local" }
    },
    {
      id: "room-2:s-ops",
      label: "Ops / s-ops",
      status: "live",
      target: { kind: "room-member", roomId: "room-2", sessionId: "s-ops" }
    }
  ]);
});

test("an archived member is listed offline and flagged by status", async () => {
  const provider = createRoomTargets({ rooms, isLive: (id) => id === "s-ops", deliver: async () => {} });
  const listed = await provider.list();
  assert.equal(listed[0].status, "offline");
  assert.equal(provider.status({ kind: "room-member", roomId: "room-1", sessionId: "s-local" }), "offline");
  assert.equal(provider.status({ kind: "room-member", roomId: "room-2", sessionId: "s-ops" }), "live");
  assert.equal(provider.status({ kind: "room-member" }), "offline");
});

test("delivery hands the session to the bridge contract", async () => {
  const delivered = [];
  const provider = createRoomTargets({
    rooms,
    isLive: () => true,
    deliver: async (sessionId, payload) => delivered.push({ sessionId, payload })
  });
  await provider.deliver({ kind: "room-member", roomId: "room-1", sessionId: "s-local" }, { text: "event", id: "p1" });
  assert.equal(delivered[0].sessionId, "s-local");
  assert.equal(delivered[0].payload.text, "event");
  await assert.rejects(provider.deliver({ kind: "room-member" }, {}), /sessionId/);
});

test("only a room's TeamAgent can create a webhook, targeting its own session", async () => {
  const provider = createRoomTargets({
    rooms, isLive: (id) => id === "ta-1", deliver: async () => {},
    managedRooms: async () => [{ roomId: "room-1", name: "Release", runtime: "ta-1" }, { roomId: "room-2", name: "Ops", runtime: "ta-2" }]
  });
  assert.deepEqual(await provider.callerTargets("ta-1"), [
    { id: "room-1:ta-1", label: "Release / TeamAgent", status: "live", target: { kind: "session", sessionId: "ta-1" } }
  ]);
  assert.deepEqual(await provider.callerTargets("s-local"), []);
  assert.deepEqual(await provider.callerTargets("ta-2"), [
    { id: "room-2:ta-2", label: "Ops / TeamAgent", status: "offline", target: { kind: "session", sessionId: "ta-2" } }
  ]);
});
