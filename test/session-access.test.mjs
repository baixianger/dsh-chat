import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Context } from "@deepseek-ai/cordis";
import * as plugin from "../lib/index.js";
import { DshChatService } from "../lib/room-store.js";

const address = { hostId: "B", sessionId: "s" };
const grant = { hostId: "A", sessionId: "s" };
const project = { hostId: "A", workspaceId: "w1" };
const block = (text) => ({ type: "text", text });
const user = (seq, text, kind = "user") => ({ seq, type: "user/message", surfaceOp: "append", data: { role: "user", source: { kind }, content: [block(text)] } });

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "rooms-access-"));
  const network = {};
  for (const [id, other] of [["A", "B"], ["B", "A"]]) {
    const weave = {
      trusted: new Set([other]), peers() { return [...this.trusted]; },
      subscribe(fn) { this.incoming = fn; return () => { this.incoming = null; }; },
      setSessionPolicy(list, forget) { this.policy = list; this.forget = forget; return () => { this.policy = null; }; },
      sessionStatus() { return { state: "running" }; },
      async remoteSessions() { return [{ hostId: other, hostName: other, workspaces: [] }]; },
      async sendTo(frame) {
        const peer = network[frame.hostId];
        const result = await peer.weave.incoming({ id: crypto.randomUUID(), ...frame, peerId: id });
        return { delivered: true, result: result.result };
      }
    };
    const deliveries = [];
    const archivedSessionIds = [];
    const workspaces = [{ id: "w1", title: "One", sessionIds: ["s"] }, { id: "w2", title: "Two", sessionIds: ["other", "one", "two"] }];
    const surface = { session: { id: "s" }, inheritedEventCount: 0, events: [] };
    const ctx = {
      dshWeave: weave, workspaceRegistry: { archivedSessionIds, list: () => workspaces, get: id => workspaces.find(w => w.id === id) },
      sessionPersistence: { list: async () => ['s','one','two'].map(id=>({id,agentPreset:'standard'})) },
      dshBridge: {
        status: async (target) => ({ state: target === "unknown" ? "missing" : "idle" }),
        deliverExternal(...args) { deliveries.push(args); }
      },
      sessionQuery: { async readSurface() { return surface; } }
    };
    const open = () => {
      const store = new DshChatService(ctx, { path: join(dir, `${id}.json`) });
      store.attachWeave();
      t.after(() => store.close());
      return store;
    };
    network[id] = { open, chat: open(), ctx, weave, deliveries, archivedSessionIds, surface };
  }
  return network;
}

test('manager presets cannot gain direct or invitation access, including restored legacy grants',async t=>{
  const {A,B}=await setup(t);
  await B.chat.setWorkspaceGrant({...project,access:'send'});
  await B.chat.close();
  B.ctx.sessionPersistence.list=async()=>[{header:{id:'s',agentPreset:'team-agent'}},{id:'super',agentPreset:'super-agent'}];
  B.chat=B.open();
  assert.deepEqual(await B.weave.policy('A'),[]);
  for(const sessionId of ['s','super']) assert.equal(B.chat.access.permitsInvite('A',sessionId),false);
  for(const access of ['read','send']) await assert.rejects(B.chat.setWorkspaceGrant({...project,access}),/denied/);
  await assert.rejects(A.chat.remoteHistory(address),/denied/);
  B.ctx.sessionPersistence.list=async()=>{throw new Error('unavailable');};
  await assert.rejects(B.chat.setWorkspaceGrant({...project,access:'read'}),/denied/);
  assert.deepEqual(await B.chat.setWorkspaceGrant({...project,access:'none'}),[]);
});

test("paired devices start empty; grants persist, are exact, and are erased on unpair", async (t) => {
  const { A, B } = await setup(t);
  assert.deepEqual(await A.chat.remoteSessions(), [{ hostId: "B", hostName: "B", workspaces: [] }]);
  A.weave.remoteSessions = async () => [{ hostId: "B", workspaces: [{ title: "work", sessions: [
    { id: "legacy" }, { id: "wrong", access: "owner" }, { id: "yes", access: "read" }
  ] }] }];
  assert.deepEqual((await A.chat.remoteSessions())[0].workspaces[0].sessions, [{ id: "yes", access: "read" }]);
  assert.deepEqual(await B.weave.policy("A"), []);
  await assert.rejects(A.chat.remoteHistory(address), /denied/);
  await assert.rejects(B.chat.setWorkspaceGrant({ ...project, access: "owner" }), /denied/);
  await assert.rejects(B.chat.setWorkspaceGrant({ ...project, workspaceId: "unknown", access: "send" }), /denied/);
  await assert.rejects(B.chat.setWorkspaceGrant({ ...project, hostId: "C", access: "read" }), /denied/);
  await B.chat.setWorkspaceGrant({ ...project, access: "read" });
  assert.deepEqual(await B.weave.policy("A"), [{ sessionId: "s", access: "read" }]);
  B.weave.trusted.add("C");
  await assert.rejects(B.weave.incoming({ to: "dsh-chat/2", peerId: "C", text: JSON.stringify({ protocol: "dsh-chat/2", kind: "session.history", ...grant, peerId: "A" }) }), /denied/);
  await assert.rejects(A.chat.remoteHistory({ ...address, sessionId: "other" }), /denied/);
  await assert.rejects(A.chat.remoteSend({ ...address, text: "inject" }), /denied/);
  assert.equal(B.deliveries.length, 0);
  await B.chat.close();
  assert.equal(B.weave.policy, null);
  B.chat = B.open();
  assert.deepEqual(await B.chat.workspaceGrants(), [{ ...project, access: "read" }]);
  B.weave.trusted.delete("A");
  await B.weave.forget("A");
  B.weave.trusted.add("A");
  assert.deepEqual(await B.chat.workspaceGrants(), []);
  await assert.rejects(A.chat.remoteHistory(address), /denied/);
});

test("history uses only current user and model text plus the requesting peer's relay", async (t) => {
  const { A, B } = await setup(t);
  await B.chat.setWorkspaceGrant({ ...project, access: "read" });
  B.surface.inheritedEventCount = 1;
  B.surface.events = [user(0, "parent"), user(1, "question"), user(2, "private context", "session-reference"),
    { ...user(3, "summary"), surfaceOp: { op: "replace" } },
    { ...user(4, "secret"), type: "tool/result" },
    { type: "assistant/message", seq: 5, surfaceOp: "append", data: { stream: ["private"], message: {
      role: "assistant", source: { kind: "model", extra: "secret" }, content: [{ type: "reasoning", text: "private" }, block("answer"), { type: "image", path: "/tmp/private" }, { type: "tool-call", text: "tools" }] } } },
    user(6, "[dsh-bridge chat message x from rooms:C]\nother peer", "plugin:dsh-bridge"),
    user(7, "[dsh-bridge chat message x from rooms:A]\nmy reply", "plugin:dsh-bridge")];
  assert.deepEqual(await A.chat.remoteHistory(address), { canSend: false, messages: [
    { role: "user", text: "question" }, { role: "assistant", text: "answer" }, { role: "user", text: "my reply" }
  ] });
  B.surface.events = Array.from({ length: 60 }, (_, i) => user(i, String(i)));
  const { messages } = await A.chat.remoteHistory(address);
  assert.equal(messages.length, 30); assert.equal(messages[0].text, "30");
  B.surface.events = Array.from({ length: 40 }, (_, i) => user(i, "字".repeat(5000)));
  const big = await A.chat.remoteHistory(address);
  assert.ok(Buffer.byteLength(JSON.stringify(big)) < 33 * 1024);
  assert.equal(big.messages.at(-1).text.length, 2000);
  B.ctx.sessionQuery.readSurface = async () => { throw new Error("/private/file"); };
  await assert.rejects(A.chat.remoteHistory(address), { message: "session operation unavailable" });
});

test("send checks archive state and revocation also stops in-flight reads", async (t) => {
  const { A, B } = await setup(t);
  await B.chat.setWorkspaceGrant({ ...project, access: "send" });
  assert.equal((await A.chat.remoteHistory(address)).canSend, true);
  assert.deepEqual(await A.chat.remoteSend({ ...address, text: "hello", from: "owner", to: "another" }), { delivered: true });
  assert.deepEqual(B.deliveries[0].slice(0, 3), ["rooms:A", "s", "hello"]);
  await assert.rejects(A.chat.remoteSend({ ...address, text: "x".repeat(4001) }));
  B.archivedSessionIds.push("s");
  assert.deepEqual(await B.weave.policy("A"), []);
  await assert.rejects(A.chat.remoteHistory(address), /denied/);
  await assert.rejects(A.chat.remoteSend({ ...address, text: "no" }), /denied/);
  assert.equal(B.deliveries.length, 1);
  B.archivedSessionIds.pop();
  const started = Promise.withResolvers(); const unblock = Promise.withResolvers();
  B.ctx.sessionQuery.readSurface = () => { started.resolve(); return unblock.promise; };
  const pending = assert.rejects(A.chat.remoteHistory(address));
  await started.promise;
  await B.chat.setWorkspaceGrant({ ...project, access: "none" });
  unblock.resolve(B.surface);
  await pending;
  await assert.rejects(A.chat.remoteSend({ ...address, text: "no" }), /denied/);
});

test("room invitations and delivery require send; history/context stay after join and retain authoritative member state", async (t) => {
  const { A, B } = await setup(t);
  const room = await A.chat.createRoom({ name: "room", members: [{ kind: "session", sessionId: "host", alias: "all" }] });
  const post = (text, mentions) => A.chat.send({ roomId: room.id, author: "host", text, mentions });
  await post("before joining");
  const member = { kind: "remote", ...address };
  await B.chat.setWorkspaceGrant({ ...project, access: "read" });
  await assert.rejects(A.chat.addMember(room.id, member), /denied/);
  assert.equal((await A.chat.listRooms())[0].members.length, 1);
  await B.chat.setWorkspaceGrant({ ...project, access: "send" });
  await A.chat.addMember(room.id, member);
  await post("quoted @all");
  assert.deepEqual((await B.chat.messages(room.id)).map((row) => row.text), ["quoted @all"]);
  const [{ members }] = await B.chat.listRooms();
  assert.deepEqual(members.map(({ kind, state }) => [kind, state]), [["session", "idle"], ["remote", "running"]]);
  assert.equal(B.deliveries.length, 0);
  await post("current", ["remote:B:s"]);
  assert.match(B.deliveries[0][2], /quoted @all/);
  assert.match(B.deliveries[0][2], /mentions \["session:host"\]/);
  assert.doesNotMatch(B.deliveries[0][2], /before joining/);
  const reply = await B.chat.send({ roomId: room.id, author: "s", text: "host", mentions: ["session:host"] });
  assert.equal(reply.deliveries[0].status, "failed");
  assert.equal(A.deliveries.length, 0);
  await B.chat.setWorkspaceGrant({ ...project, access: "none" });
  assert.equal((await post("revoked", ["all"])).deliveries[0].status, "failed");
  assert.equal(B.deliveries.length, 1);
});

test("broadcast to two grants on one device uses distinct recipient ids and bounded context", async (t) => {
  const { A, B } = await setup(t);
  const room = await A.chat.createRoom({ name: "group" });
  await B.chat.setWorkspaceGrant({ hostId: "A", workspaceId: "w2", access: "send" });
  for (const sessionId of ["one", "two"]) await A.chat.addMember(room.id, { kind: "remote", ...address, sessionId });
  const ids = []; const send = A.weave.sendTo;
  A.weave.sendTo = (frame) => { ids.push(frame.id); return send(frame); };
  for (let i = 0; i < 7; ++i) await A.chat.send({ roomId: room.id, author: "human", text: `row${i}` + "-".repeat(310) + "TAIL" });
  await A.chat.send({ roomId: room.id, author: "human", text: "current", mentions: ["all"] });
  assert.equal(new Set(ids).size, 2);
  assert.deepEqual(B.deliveries.map((args) => args[1]), ["one", "two"]);
  assert.doesNotMatch(B.deliveries[0][2], /row1|TAIL/);
  assert.match(B.deliveries[0][2], /row2.*row6/);
});

test("Cordis exposes owner Fetch controls, not agent tools or Typert grant methods", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rooms-owner-"));
  const root = new Context();
  t.after(() => root.fiber.dispose());
  const tools = [];
  let fetchRoute, receive;
  await root.plugin((ctx) => {
    ctx.provide("connection", { fetch: { register(route) { fetchRoute = route; return () => {}; } } });
    ctx.provide("tools", { register(tool) { tools.push(tool); } });
    ctx.provide("workspaceRegistry", { archivedSessionIds: [], list: () => [{ id: "w1", title: "One", sessionIds: ["s"] }], get: id => id === "w1" ? { id: "w1", title: "One", sessionIds: ["s"] } : undefined });
    ctx.provide("sessions", {}); ctx.provide("sessionTitle", {}); ctx.provide("sessionPersistence", {list:async()=>[{id:'s',agentPreset:'standard'}]});
    ctx.provide("sessionQuery", { readSurface: async () => ({ session: { id: "s" }, events: [user(0, "hello")], inheritedEventCount: 0 }) });
    ctx.provide("dshBridge", { status: async () => ({ state: "idle" }) });
    ctx.provide("dshWeave", {
      peers: () => ["A"], setSessionPolicy: () => () => {},
      subscribe(fn) { receive = fn; return () => {}; }
    });
  });
  await root.plugin(plugin, { path: join(dir, "rooms.json") });
  assert.equal(root.get("dshChat").setSessionGrant, undefined);
  assert.equal(root.get("dshChat").setWorkspaceGrant, undefined);
  assert.equal(tools.length, 5);
  const api = async (endpoint, args) => (await fetchRoute.fetch({ json: async () => ({ endpoint, args }) })).json();
  const frame = (kind) => ({ peerId: "A", to: "dsh-chat/2", text: JSON.stringify({ protocol: "dsh-chat/2", kind, ...grant, access: "send" }) });
  assert.equal(await receive(frame("setSessionGrant")), false);
  assert.deepEqual(await api("workspaceGrants"), { ok: true, value: [] });
  const row = { ...project, access: "read" };
  assert.deepEqual(await api("setWorkspaceGrant", row), { ok: true, value: [row] });
  assert.deepEqual((await receive(frame("session.history"))).result, { canSend: false, messages: [{ role: "user", text: "hello" }] });
  assert.deepEqual(await api("setWorkspaceGrant", { ...project, access: "none" }), { ok: true, value: [] });
  await assert.rejects(receive(frame("session.history")), /denied/);
});
