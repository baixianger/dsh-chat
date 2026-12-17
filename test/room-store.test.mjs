import assert from "node:assert/strict";
import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DshChatService } from "../lib/index.js";

test("room messages fan out through Bridge and persist", async () => {
  const calls = [];
  const ctx = { get(name) { return name === "dshBridge" ? { deliverExternal(...args) { calls.push(args); } } : undefined; } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-")), "rooms.json") });
  const room = await service.createRoom({ name: "Build", members: [{ kind: "session", sessionId: "alice" }, { kind: "session", sessionId: "bob" }] });
  const message = await service.send({ roomId: room.id, author: "alice", text: "ship it", mentions: ["all"] });
  assert.equal(calls.length, 1); assert.equal(calls[0][1], "bob"); assert.match(calls[0][2], /ship it/);
  assert.match(calls[0][2], /normal assistant reply stays only in this session/);
  assert.match(calls[0][2], /call chat_send/);
  assert.match(calls[0][2], /mentions \["session:alice"\]/);
  assert.equal(message.deliveries[0].status, "delivered"); assert.equal((await service.messages(room.id))[0].text, "ship it");
});

test("room delivery waits for Bridge to resume a cold session", async () => {
  let resumed = false;
  const ctx = { dshBridge: { async deliverExternal() { await new Promise((resolve) => setTimeout(resolve, 5)); resumed = true; }, async status(sessionId) { return { sessionId, state: "offline", live: false }; } } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-cold-")), "rooms.json") });
  const room = await service.createRoom({ name: "Cold", members: [{ kind: "session", sessionId: "alice" }, { kind: "session", sessionId: "cold" }] });
  const message = await service.send({ roomId: room.id, author: "alice", text: "wake", mentions: ["cold"] });
  assert.equal(resumed, true);
  assert.equal(message.deliveries[0].status, "delivered");
  assert.equal((await service.listRooms())[0].members.find((member) => member.sessionId === "cold").state, "offline");
});

test("an agent replies to a human in the room without waking another agent", async () => {
  const calls = [];
  const ctx = { dshBridge: { deliverExternal(...args) { calls.push(args); } } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-human-reply-")), "rooms.json") });
  const room = await service.createRoom({ name: "Support", members: [{ kind: "session", sessionId: "agent", alias: "Helper" }] });
  await service.send({ roomId: room.id, author: "human-browser", authorAlias: "You", text: "Can you help?", mentions: ["Helper"] });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1], "agent");
  assert.match(calls[0][2], /sent by a human room participant/);
  assert.match(calls[0][2], /omit mentions/);
  assert.doesNotMatch(calls[0][2], /mentions \["You"\]/);
});

test("session aliases are presentation metadata while delivery uses stable ids", async () => {
  const calls = [];
  const ctx = { dshBridge: { deliverExternal(...args) { calls.push(args); } } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-alias-")), "rooms.json") });
  const room = await service.createRoom({ name: "Design", members: [
    { kind: "session", sessionId: "session-a1", alias: "Planner" },
    { kind: "session", sessionId: "session-b2", alias: "Builder" }
  ] });
  const quiet = await service.send({ roomId: room.id, author: "session-a1", authorAlias: "Planner", text: "The literal @Builder remains human-readable." });
  assert.deepEqual(quiet.mentions, []);
  assert.equal(calls.length, 0);
  const targeted = await service.send({ roomId: room.id, author: "session-a1", authorAlias: "Planner", text: "@Builder please review", mentions: ["Builder"] });
  assert.equal(targeted.author, "session-a1");
  assert.equal(targeted.authorAlias, "Planner");
  assert.deepEqual(targeted.mentions, ["session:session-b2"]);
  assert.equal(calls[0][1], "session-b2");
});

test("legacy members expose a live session title without changing their stable id", async () => {
  const session = { id: "session-old" };
  const ctx = {
    sessions: { get(id) { return id === session.id ? session : undefined; } },
    sessionTitle: { get(value) { return value === session ? { title: "Recovered alias" } : undefined; } }
  };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-title-")), "rooms.json") });
  const room = await service.createRoom({ name: "Legacy", members: [{ kind: "session", sessionId: session.id }] });
  const listed = await service.listRooms();
  assert.equal(listed[0].members[0].sessionId, session.id);
  assert.equal(listed[0].members[0].alias, "Recovered alias");
  assert.equal(room.members[0].sessionId, session.id);
});

test("Weave backfills aliases for existing remote members without blocking room reads", async () => {
  const service = new DshChatService({ dshWeave: { async sendTo() { return { delivered: true }; }, async remoteSessions() { return [{ hostId: "peer", hostName: "studio-mini", workspaces: [{ id: "work", title: "Release", sessions: [{ id: "session-old-remote", title: "Remote Builder" }] }] }]; } } }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-alias-refresh-")), "rooms.json") });
  await service.createRoom({ name: "Existing", members: [{ kind: "remote", hostId: "peer", sessionId: "session-old-remote" }] });
  assert.equal((await service.listRooms())[0].members[0].alias, undefined);
  await new Promise((resolve) => setTimeout(resolve, 10));
  const member = (await service.listRooms())[0].members[0];
  assert.equal(member.sessionId, "session-old-remote");
  assert.equal(member.alias, "Remote Builder");
  assert.equal(member.workspaceTitle, "Release");
  assert.equal(member.hostName, "studio-mini");
  assert.equal("capability" in member, false);
});

test("remote session selection consumes Weave's workspace catalog", async () => {
  const weave = { async remoteSessions() { return [{ hostId: "peer-one", hostName: "studio-mini", workspaces: [{ id: "workspace-1", title: "Release", sessions: [{ id: "session-remote", title: "Remote build", running: true, updatedAt: 20 }, { id: "dsh-chat-room-v3-hidden", title: "Room", running: false, updatedAt: 1 }] }] }]; } };
  const service = new DshChatService({ dshWeave: weave }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-catalog-")), "rooms.json") });
  assert.deepEqual(await service.remoteSessions(), [{ hostId: "peer-one", hostName: "studio-mini", workspaces: [{ id: "workspace-1", title: "Release", sessions: [{ id: "session-remote", title: "Remote build", running: true, updatedAt: 20 }] }] }]);
});

test("adding a remote room member sends by host id without changing Weave trust", async () => {
  const sent = [];
  const ctx = { dshWeave: { async sendTo(frame) { sent.push(frame); return { delivered: true }; } } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-")), "rooms.json") });
  const room = await service.createRoom({ name: "Remote" });
  const member = await service.addMember(room.id, { kind: "remote", hostId: "host-two", sessionId: "remote-session" });
  assert.equal(member.hostId, "host-two"); assert.equal("ticket" in member, false);
  assert.equal(sent[0].hostId, "host-two"); assert.equal(JSON.parse(sent[0].text).kind, "room.invite");
});

test("room references resolve by name and mentions target only the named members", async () => {
  const calls = [];
  const ctx = { dshBridge: { deliverExternal(...args) { calls.push(args); } } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-")), "rooms.json") });
  const room = await service.createRoom({ name: "Release", members: [{ kind: "session", sessionId: "alice" }, { kind: "session", sessionId: "bob" }, { kind: "session", sessionId: "carol" }] });
  assert.equal((await service.resolveRoom("Release")).id, room.id);
  const message = await service.send({ roomId: room.id, author: "alice", text: "@bob please review", mentions: ["bob"] });
  assert.deepEqual(message.mentions, ["session:bob"]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1], "bob");
});

test("authoritative host exposes cursor reads and only delivers explicit remote mentions", async () => {
  const listeners = { host: new Set(), guest: new Set() }; const deliveries = [];
  const makeWeave = (side) => ({
    subscribe(listener) { listeners[side].add(listener); return () => listeners[side].delete(listener); },
    async sendTo(frame) {
      const target = frame.hostId; let result;
      for (const listener of listeners[target]) { const outcome = await listener({ ...frame, peerId: side, receivedAt: Date.now() }); if (outcome?.result !== undefined) result = outcome.result; }
      return { delivered: true, result };
    }
  });
  const host = new DshChatService({ dshWeave: makeWeave("host"), dshBridge: { deliverExternal() {} } }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-")), "host.json") });
  const guestPath = join(await mkdtemp(join(tmpdir(), "dsh-chat-")), "guest.json");
  const guest = new DshChatService({ dshWeave: makeWeave("guest"), dshBridge: { deliverExternal(...args) { deliveries.push(args); } } }, { path: guestPath });
  host.attachWeave(); guest.attachWeave();
  const room = await host.createRoom({ name: "Owner", members: [{ kind: "session", sessionId: "host-session", alias: "Host Planner" }] });
  await host.addMember(room.id, { kind: "remote", hostId: "guest", sessionId: "guest-session", alias: "Guest Builder", hostName: "studio-mini" });
  const link = await guest.resolveRoom(room.id); assert.equal(link.hostId, "host"); assert.equal(link.linkedSessionId, "guest-session");
  assert.equal(link.members.find((member) => member.sessionId === "guest-session").alias, "Guest Builder");
  assert.equal("capability" in link.members.find((member) => member.sessionId === "guest-session"), false);
  const capability = (await host.resolveRoom(room.id)).members.find((member) => member.kind === "remote").capability;
  delete guest.state.rooms[0].linkedSessionId; delete guest.state.rooms[0].capability;
  const existing = await host.addMember(room.id, { kind: "remote", hostId: "guest", sessionId: "guest-session" });
  assert.equal(existing.capability, capability);
  const repaired = await guest.resolveRoom(room.id); assert.equal(repaired.linkedSessionId, "guest-session"); assert.equal(repaired.capability, capability);
  await host.send({ roomId: room.id, author: "host-session", text: "visible to humans" });
  assert.equal((await guest.messages(room.id))[0].text, "visible to humans");
  assert.equal(deliveries.length, 0);
  const longRead = guest.messages(room.id, 100, 1_000);
  await new Promise((resolve) => setTimeout(resolve, 10));
  await host.send({ roomId: room.id, author: "host-session", text: "appears through cursor long-poll" });
  const afterLongRead = await longRead;
  assert.deepEqual(afterLongRead.map((message) => message.text), ["visible to humans", "appears through cursor long-poll"]);
  const reloadedGuest = new DshChatService({ dshWeave: makeWeave("guest") }, { path: guestPath });
  reloadedGuest.attachWeave();
  assert.deepEqual((await reloadedGuest.messages(room.id)).map((message) => message.text), ["visible to humans", "appears through cursor long-poll"]);
  reloadedGuest.state.rooms[0].messages = [];
  reloadedGuest.state.rooms[0].cursor = 2;
  assert.deepEqual((await reloadedGuest.messages(room.id)).map((message) => message.text), ["visible to humans", "appears through cursor long-poll"]);
  await host.send({ roomId: room.id, author: "host-session", text: "please inspect", mentions: ["guest-session"] });
  assert.equal(deliveries.length, 1); assert.equal(deliveries[0][1], "guest-session");
  const forged = { to: "dsh-chat/2", peerId: "host", text: JSON.stringify({ protocol: "dsh-chat/2", kind: "room.delivery", roomId: room.id, roomName: room.name, recipient: "guest-session", capability: "wrong", message: { id: "forged", author: "attacker", text: "inject" } }) };
  await assert.rejects(async () => { for (const listener of listeners.guest) await listener(forged); }, /capability denied/);
  assert.equal(deliveries.length, 1);
  await guest.send({ roomId: room.id, author: "guest-session", authorAlias: "Spoofed name", text: "acknowledged" });
  const acknowledged = (await host.messages(room.id)).at(-1);
  assert.equal(acknowledged.text, "acknowledged");
  assert.equal(acknowledged.authorAlias, "Guest Builder");
  await guest.send({ roomId: room.id, author: `dsh-chat-room-${room.id}`, authorAlias: "You", text: "sent from the remote room UI" });
  const remoteHuman = (await host.messages(room.id)).at(-1);
  assert.equal(remoteHuman.text, "sent from the remote room UI");
  assert.equal(remoteHuman.authorAlias, "You");
  assert.match(remoteHuman.author, /^dsh-chat-human:guest:/);
  await assert.rejects(() => guest.send({ roomId: room.id, author: "host-session", authorAlias: "Host Planner", text: "spoof" }), /room post author denied/);
});

test("failed remote mentions stay durable until a later acknowledgement", async () => {
  let online = false;
  const weave = {
    async sendTo(frame) {
      if (JSON.parse(frame.text).kind === "room.invite" || online) return { delivered: true };
      throw new Error("peer offline");
    }
  };
  const path = join(await mkdtemp(join(tmpdir(), "dsh-chat-")), "host.json");
  const host = new DshChatService({ dshWeave: weave }, { path });
  const room = await host.createRoom({ name: "Durable", members: [{ kind: "session", sessionId: "host" }] });
  await host.addMember(room.id, { kind: "remote", hostId: "guest-host", sessionId: "guest" });
  const message = await host.send({ roomId: room.id, author: "host", text: "retry me", mentions: ["guest"] });
  assert.equal(message.deliveries[0].status, "failed");
  const first = JSON.parse(await (await import("node:fs/promises")).readFile(path, "utf8"));
  assert.equal(first.rooms[0].pendingDeliveries.length, 1);
  online = true;
  await host.retryPendingDeliveries();
  const second = JSON.parse(await (await import("node:fs/promises")).readFile(path, "utf8"));
  assert.equal(second.rooms[0].pendingDeliveries.length, 0);
});

test("remote mentions use host-qualified identities when session ids collide", async () => {
  const sent = [];
  const weave = { async sendTo(frame) { sent.push(frame); return { delivered: true }; } };
  const service = new DshChatService({ dshWeave: weave }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-collision-")), "rooms.json") });
  const room = await service.createRoom({ name: "Collision", members: [{ kind: "session", sessionId: "local" }] });
  await service.addMember(room.id, { kind: "remote", hostId: "host-one", sessionId: "shared", alias: "One" });
  await service.addMember(room.id, { kind: "remote", hostId: "host-two", sessionId: "shared", alias: "Two" });
  await assert.rejects(() => service.send({ roomId: room.id, author: "local", text: "ambiguous", mentions: ["shared"] }), /ambiguous/);
  const message = await service.send({ roomId: room.id, author: "local", text: "only two", mentions: ["remote:host-two:shared"] });
  assert.deepEqual(message.mentions, ["remote:host-two:shared"]);
  const deliveries = sent.filter((frame) => JSON.parse(frame.text).kind === "room.delivery");
  assert.deepEqual(deliveries.map((frame) => frame.hostId), ["host-two"]);
});

test("a local author does not suppress a same-id remote member", async () => {
  const sent = [];
  const service = new DshChatService({ dshWeave: { async sendTo(frame) { sent.push(frame); return { delivered: true }; } }, dshBridge: { async deliverExternal() {} } }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-local-collision-")), "rooms.json") });
  const room = await service.createRoom({ name: "Same ID", members: [{ kind: "session", sessionId: "shared" }] });
  await service.addMember(room.id, { kind: "remote", hostId: "host-two", sessionId: "shared" });
  await service.send({ roomId: room.id, author: "shared", text: "remote still receives", mentions: ["all"] });
  assert.deepEqual(sent.filter((frame) => JSON.parse(frame.text).kind === "room.delivery").map((frame) => frame.hostId), ["host-two"]);
});

test("room state is private and close removes subscriptions and timers", async () => {
  const root = await mkdtemp(join(tmpdir(), "dsh-chat-private-"));
  const path = join(root, "nested", "rooms.json");
  let unsubscribed = false;
  const service = new DshChatService({ dshWeave: { subscribe() { return () => { unsubscribed = true; }; } } }, { path });
  service.attachWeave();
  await service.createRoom({ name: "Private" });
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  assert.equal((await stat(join(root, "nested"))).mode & 0o777, 0o700);
  await service.close();
  assert.equal(unsubscribed, true);
});

test("legacy room tickets migrate once to stable host ids without trusting them", async () => {
  const { writeFile, readFile } = await import("node:fs/promises");
  const path = join(await mkdtemp(join(tmpdir(), "dsh-chat-migrate-")), "rooms.json");
  await writeFile(path, JSON.stringify({ version: 1, rooms: [{ id: "legacy", name: "Legacy", members: [{ kind: "weave", sessionId: "remote", ticket: "remote-ticket" }], messages: [], pendingDeliveries: [], hostTicket: "host-ticket", cursor: 0 }] }));
  const service = new DshChatService({ dshWeave: { subscribe() { return () => {}; }, identify(ticket) { return ticket === "host-ticket" ? "host-id" : "remote-id"; } } }, { path });
  service.attachWeave(); await service.ready;
  const saved = JSON.parse(await readFile(path, "utf8"));
  assert.equal(saved.rooms[0].hostId, "host-id"); assert.equal("hostTicket" in saved.rooms[0], false);
  assert.deepEqual(saved.rooms[0].members[0], { kind: "remote", sessionId: "remote", hostId: "remote-id" });
});

test("removes a local member durably and drops its pending deliveries", async () => {
  const events = [];
  const ctx = { dshBridge: { deliverExternal() {} } };
  const path = join(await mkdtemp(join(tmpdir(), "dsh-chat-remove-")), "rooms.json");
  const service = new DshChatService(ctx, { path });
  service.subscribe((event) => events.push(event));
  await service.createRoom({ name: "Crew", members: [{ kind: "session", sessionId: "alice" }, { kind: "session", sessionId: "bob" }] });
  const stateRoom = service.state.rooms[0];
  stateRoom.pendingDeliveries = [{ id: "m1", recipient: "bob", message: {}, createdAt: Date.now(), expiresAt: Date.now() + 1000, attempts: 0 }];
  const removed = await service.removeMember(stateRoom.id, { kind: "session", sessionId: "bob" });
  assert.equal(removed.sessionId, "bob");
  assert.deepEqual(stateRoom.members.map((member) => member.sessionId), ["alice"]);
  assert.deepEqual(stateRoom.pendingDeliveries, []);
  assert.equal(events.at(-1).kind, "member-removed");
  assert.equal(events.at(-1).member.sessionId, "bob");
  const reloaded = new DshChatService(ctx, { path });
  const listed = await reloaded.listRooms();
  assert.deepEqual(listed[0].members.map((member) => member.sessionId), ["alice"]);
});

test("removing an absent member resolves without writing", async () => {
  const ctx = { dshBridge: { deliverExternal() {} } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-remove-absent-")), "rooms.json") });
  const room = await service.createRoom({ name: "Crew", members: [{ kind: "session", sessionId: "alice" }] });
  assert.equal(await service.removeMember(room.id, { kind: "session", sessionId: "nobody" }), null);
  assert.deepEqual(room.members.map((member) => member.sessionId), ["alice"]);
});

test("removes a remote member by host id and guards linked rooms", async () => {
  const ctx = { dshWeave: { async sendTo(frame) { return { delivered: true }; } } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-remove-remote-")), "rooms.json") });
  await service.createRoom({ name: "Bridge", members: [{ kind: "remote", hostId: "host-two", sessionId: "remote-session" }] });
  const stateRoom = service.state.rooms[0];
  const removed = await service.removeMember(stateRoom.id, { kind: "remote", hostId: "host-two", sessionId: "remote-session" });
  assert.equal(removed.sessionId, "remote-session");
  assert.equal(stateRoom.members.length, 0);
  assert.equal(await service.removeMember(stateRoom.id, { kind: "remote", hostId: "host-two", sessionId: "remote-session" }), null);
  await assert.rejects(() => service.removeMember(stateRoom.id, { kind: "nope", sessionId: "x" }), /member.kind must be session or remote/);
  stateRoom.hostId = "authoritative-host";
  await assert.rejects(() => service.removeMember(stateRoom.id, { kind: "session", sessionId: "alice" }), /only the room's host can remove members/);
});

test("a duplicate room name is refused so by-name rooms stay unambiguous", async () => {
  const ctx = { get(name) { return name === "dshBridge" ? { deliverExternal() {} } : undefined; } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-")), "rooms.json") });
  const room = await service.createRoom({ name: "Release" });
  await assert.rejects(() => service.createRoom({ name: "Release" }), /already exists/);
  assert.equal((await service.listRooms()).length, 1);
  assert.equal((await service.resolveRoom("Release")).id, room.id);
});

test("cancelled room operations stop before mutation and abort member status probes", async (t) => {
  const entered = Promise.withResolvers();
  let observed;
  const service = new DshChatService({ dshBridge: { status(_id, signal) { observed = signal; entered.resolve(); return new Promise(() => {}); } } }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-abort-")), "rooms.json") });
  t.after(() => service.close());
  const signal = AbortSignal.abort(new Error("cancelled"));
  await assert.rejects(service.createRoom({ name: "never" }, { signal }), /cancelled/);
  assert.deepEqual(await service.listRooms(), []);
  await service.createRoom({ name: "test", members: [{ kind: "session", sessionId: "peer", alias: "Peer" }] });
  const controller = new AbortController();
  const listing = service.listRooms({ signal: controller.signal });
  await entered.promise;
  controller.abort(new Error("stop probe"));
  await assert.rejects(listing, /stop probe/);
  assert.equal(observed.aborted, true);
});

test("cancelling fan-out retains completed delivery and does not contact the next member", async (t) => {
  const controller = new AbortController(); const calls = [];
  const service = new DshChatService({ dshBridge: { async deliverExternal(_from, to, _text, options) { calls.push(to); assert.ok(options.signal); controller.abort(new Error("stop fanout")); } } }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-fanout-")), "rooms.json") });
  t.after(() => service.close());
  const room = await service.createRoom({ name: "test", members: ["one", "two"].map((sessionId) => ({ kind: "session", sessionId })) });
  await assert.rejects(service.send({ roomId: room.id, author: "human", text: "test", mentions: ["all"] }, { signal: controller.signal }), /stop fanout/);
  assert.deepEqual(calls, ["one"]);
  const saved = await service.messages(room.id);
  assert.deepEqual(saved[0].deliveries, [{ member: "one", kind: "session", status: "delivered" }]);
});

test("a cancelled remote mention is removed from the durable retry queue", async (t) => {
  const entered = Promise.withResolvers(); let deliveries = 0;
  const weave = { sendTo(request) { if (JSON.parse(request.text).kind === "room.invite") return Promise.resolve({}); deliveries++; entered.resolve(request.signal); return new Promise(() => {}); } };
  const service = new DshChatService({ dshWeave: weave }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-remote-abort-")), "rooms.json") });
  t.after(() => service.close());
  const room = await service.createRoom({ name: "test", members: [{ kind: "remote", hostId: "host", sessionId: "peer" }] });
  const controller = new AbortController();
  const sending = service.send({ roomId: room.id, author: "human", text: "test", mentions: ["all"] }, { signal: controller.signal });
  const forwarded = await entered.promise;
  controller.abort(new Error("stop send"));
  await assert.rejects(sending, /stop send/);
  assert.equal(forwarded.aborted, true);
  await service.retryPendingDeliveries();
  assert.equal(deliveries, 1);
  assert.equal(service.state.rooms[0].pendingDeliveries.length, 0);
});

test("closing Chat cancels a remote reader and removes its message subscription", async () => {
  let listener;
  const weave = { subscribe(callback) { listener = callback; return () => {}; }, sendTo: async () => ({}) };
  const service = new DshChatService({ dshWeave: weave }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-wait-abort-")), "rooms.json") });
  service.attachWeave();
  const room = await service.createRoom({ name: "test", members: [{ kind: "remote", hostId: "host", sessionId: "peer" }] });
  const waiting = listener({ to: "dsh-chat/2", peerId: "host", text: JSON.stringify({ protocol: "dsh-chat/2", kind: "room.read", roomId: room.id, capability: room.members[0].capability, waitMs: 25_000 }) });
  const rejected = assert.rejects(waiting, { name: "AbortError" });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(service.listeners.size, 1);
  await service.close();
  await rejected;
  assert.equal(service.listeners.size, 0);
});

test("deleting a local room removes it from the list and from disk", async () => {
  const path = join(await mkdtemp(join(tmpdir(), "dsh-chat-")), "rooms.json");
  const service = new DshChatService({}, { path });
  const room = await service.createRoom({ name: "Temp" });
  assert.equal((await service.listRooms()).length, 1);
  assert.deepEqual(await service.deleteRoom(room.id), { id: room.id });
  assert.deepEqual(await service.listRooms(), []);
  await assert.rejects(service.deleteRoom(room.id), /not found/);
  await service.close();
  const reopened = new DshChatService({}, { path });
  assert.deepEqual(await reopened.listRooms(), []);
  await reopened.close();
});

test("a mention of a logical member re-hosts it for local authors only", async () => {
  const calls = [], asked = [];
  const ctx = { dshBridge: { deliverExternal(...args) { calls.push(args); } } };
  const service = new DshChatService(ctx, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-team-")), "rooms.json") });
  service.attachTeams({
    async resolveMention({ roomId, reference }) {
      asked.push([roomId, reference]);
      if (reference === "team:manager") return "session:manager-2";
      if (reference === "team:role:r1") return "session:qa-2";
      return null;
    }
  });
  const room = await service.createRoom({ name: "Release", members: [{ kind: "session", sessionId: "alice" }] });
  // The re-hosted session has to be a member before the mention can resolve.
  await service.addMember(room.id, { kind: "session", sessionId: "manager-2", alias: "TeamAgent" });
  await service.addMember(room.id, { kind: "session", sessionId: "qa-2", alias: "QA" });
  const message = await service.send({ roomId: room.id, author: "dsh-chat-room-release", text: "@TeamAgent @QA", mentions: ["@team:manager", "team:role:r1"] });
  assert.deepEqual(asked, [[room.id, "team:manager"], [room.id, "team:role:r1"]]);
  assert.deepEqual(message.mentions, ["session:manager-2", "session:qa-2"]);
  assert.deepEqual(calls.map(call => call[1]).sort(), ["manager-2", "qa-2"]);

  await assert.rejects(service.send({ roomId: room.id, author: "alice", text: "hi", mentions: ["team:role:gone"] }), /not part of this room's team/);
  // A peer posting through the host cannot make this device create sessions.
  const before = asked.length;
  await assert.rejects(service.send({ roomId: room.id, author: "alice", text: "hi", mentions: ["team:manager"] }, { postingPeer: "peer" }), /does not match a room member/);
  assert.equal(asked.length, before);
});


test("a hosted room's transcript lives in its TeamAgent directory and survives a restart", async () => {
  const root = await mkdtemp(join(tmpdir(), "dsh-chat-transcript-"));
  const path = join(root, "rooms.json");
  const teamAgentsDir = join(root, "team-agents");
  const ctx = { dshBridge: { deliverExternal() {} } };
  const first = new DshChatService(ctx, { path, teamAgentsDir });
  const room = await first.createRoom({ name: "Transcript", members: [{ kind: "session", sessionId: "alice" }] });
  await first.send({ roomId: room.id, author: "alice", text: "hello transcript" });
  await first.close();
  const transcript = join(teamAgentsDir, room.id, "messages.jsonl");
  const lines = (await readFile(transcript, "utf8")).trim().split("\n").map(line => JSON.parse(line));
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, "hello transcript");
  assert.equal(lines[0].deliveries, undefined, "delivery attempts are not part of the transcript");
  const saved = JSON.parse(await readFile(path, "utf8"));
  assert.deepEqual(saved.rooms[0].messages, [], "hosted rooms no longer duplicate their messages in rooms.json");

  const second = new DshChatService(ctx, { path, teamAgentsDir });
  assert.equal((await second.messages(room.id))[0].text, "hello transcript");
  await second.close();
});

test("a pre-transcript room seeds its transcript from rooms.json on load", async () => {
  const root = await mkdtemp(join(tmpdir(), "dsh-chat-transcript-migrate-"));
  const path = join(root, "rooms.json");
  const teamAgentsDir = join(root, "team-agents");
  await writeFile(path, JSON.stringify({ version: 1, rooms: [{ id: "old", name: "Old", createdAt: 1, members: [], messages: [{ id: "m1", roomId: "old", author: "a", text: "legacy", sentAt: 1, mentions: [], deliveries: [] }], pendingDeliveries: [], cursor: 0, messageOffset: 0 }] }) + "\n", { mode: 0o600 });
  const service = new DshChatService({}, { path, teamAgentsDir });
  assert.equal((await service.messages("old"))[0].text, "legacy");
  const lines = (await readFile(join(teamAgentsDir, "old", "messages.jsonl"), "utf8")).trim().split("\n").map(line => JSON.parse(line));
  assert.deepEqual(lines.map(line => line.text), ["legacy"]);
  await service.close();
});

test("the host deletes its room; the guest drops its cache on notice and the TTL sweep records stale caches", async () => {
  const listeners = { host: new Set(), guest: new Set() };
  const makeWeave = (side) => ({
    subscribe(listener) { listeners[side].add(listener); return () => listeners[side].delete(listener); },
    async sendTo(frame) {
      let result;
      for (const listener of listeners[frame.hostId]) { const outcome = await listener({ ...frame, peerId: side, receivedAt: Date.now() }); if (outcome?.result !== undefined) result = outcome.result; }
      return { delivered: true, result };
    }
  });
  const host = new DshChatService({ dshWeave: makeWeave("host"), dshBridge: { deliverExternal() {} } }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-del-")), "host.json") });
  const guest = new DshChatService({ dshWeave: makeWeave("guest"), dshBridge: { deliverExternal() {} } }, { path: join(await mkdtemp(join(tmpdir(), "dsh-chat-del-")), "guest.json") });
  host.attachWeave(); guest.attachWeave();
  const room = await host.createRoom({ name: "Doomed", members: [{ kind: "session", sessionId: "host-session" }] });
  await host.addMember(room.id, { kind: "remote", hostId: "guest", sessionId: "guest-session", alias: "Guest", hostName: "studio-mini" });
  await guest.resolveRoom(room.id);
  await guest.messages(room.id);
  assert.equal(guest.state.rooms.length, 1);
  await host.deleteRoom(room.id);
  assert.equal(guest.state.rooms.length, 0, "the guest drops the cached room when the host deletes it");
  assert.ok(guest.audit().some(entry => entry.kind === "cache-removed" && entry.reason === "host-deleted" && entry.roomId === room.id));
  assert.ok(host.audit().some(entry => entry.kind === "room-deleted" && entry.roomId === room.id));

  const second = await host.createRoom({ name: "Stale", members: [{ kind: "session", sessionId: "host-session" }] });
  await host.addMember(second.id, { kind: "remote", hostId: "guest", sessionId: "guest-session", alias: "Guest", hostName: "studio-mini" });
  await guest.resolveRoom(second.id);
  await guest.messages(second.id);
  guest.state.rooms[0].lastSeenAt = Date.now() - 31 * 24 * 60 * 60 * 1000;
  await guest.retryPendingDeliveries();
  assert.equal(guest.state.rooms.length, 0, "a cache not seen for the TTL is swept");
  assert.ok(guest.audit().some(entry => entry.kind === "cache-removed" && entry.reason === "ttl" && entry.roomId === second.id));
  await host.close(); await guest.close();
});

test("the TeamAgent root directory can be changed before any TeamAgent exists and persists", async () => {
  const root = await mkdtemp(join(tmpdir(), "dsh-chat-team-root-"));
  const path = join(root, "rooms.json");
  const initial = join(root, "agents");
  const next = join(root, "knowledge", "team-agents");
  const first = new DshChatService({}, { path, teamAgentsDir: initial });
  try {
    await first.ready;
    assert.equal(await first.setTeamAgentsDir({ teamAgentsDir: next }), next);
    assert.equal(first.agentsRoot, next);
    assert.equal((await stat(next)).isDirectory(), true);
    await assert.rejects(() => first.setTeamAgentsDir({ teamAgentsDir: "relative/path" }), /absolute path/);
  } finally { await first.close(); }
  const reopened = new DshChatService({}, { path, teamAgentsDir: initial });
  try {
    await reopened.ready;
    assert.equal(reopened.agentsRoot, next);
  } finally { await reopened.close(); }
});
