import assert from "node:assert/strict";
import test from "node:test";
import { apply } from "../lib/team-tools.js";

test("team-management tools are registered by the TeamAgent-only module and reject other callers", async () => {
  const definitions = [];
  const calls = [];
  const team = {
    roomId: "room-1", runtime: "agent-1", revision: 7,
    roles: [{ id: "r1", name: "Enetpulse", duties: "Watch" }],
    bindings: [{ roleId: "r1", sessionId: "session-1", workspaceId: "w1", preset: "standard" }],
  };
  const teams = {
    routinesForRuntime: async (sid) => sid === "agent-1" ? { roomId: "room-1", name: "Echo" } : null,
    view: async ({ roomId }) => roomId === "room-1" ? team : null,
    createAbstractMember: async (args) => { calls.push(["create", args]); return team; },
    bindMemberSession: async (args) => { calls.push(["bind", args]); return team; },
    setMemberWorkspace: async (args) => { calls.push(["workspace", args]); return team; },
    renameMember: async (args) => { calls.push(["rename", args]); return team; },
    remoteWorkspaces: async () => [{ hostId: "mac", hostName: "Mac Pro", workspaces: [
      { id: "rw", title: "Enetpulse", sessions: [{ id: "remote-2", title: "Enetpulse 2.0", access: "send" }] },
    ] }],
    proposeRoutine: async (args) => ({ id: "routine-1", title: args.title, status: "pending", revision: 8 }),
  };
  apply({ roomsTeamState: teams, tools: { register(tool) { definitions.push(tool); } } });
  assert.deepEqual(definitions.map(t => t.name).sort(),
    ["routine_create", "team_member_bind", "team_member_create", "team_member_list", "team_member_rename", "team_remote_workspaces"]);

  const byName = Object.fromEntries(definitions.map(t => [t.name, t]));
  const agent = { agent: { session: { id: "agent-1" } } };
  const other = { agent: { session: { id: "ordinary-session" } } };
  assert.deepEqual(await byName.team_member_list.execute({}, agent), {
    revision: 7, members: [{ id: "r1", name: "Enetpulse", duties: "Watch", sessionId: "session-1", workspaceId: "w1" }],
  });
  assert.deepEqual(await byName.team_remote_workspaces.execute({}, agent), {
    remote: [{ hostId: "mac", hostName: "Mac Pro", workspaces: [
      { id: "rw", title: "Enetpulse", sessions: [{ id: "remote-2", title: "Enetpulse 2.0", access: "send" }] },
    ] }],
  });
  await assert.rejects(byName.team_member_list.execute({}, other), /only available to a room TeamAgent/);
  await assert.rejects(byName.team_member_list.execute({}, { agent: { session: { id: "agent-1" } }, signal: AbortSignal.abort(new Error("stop")) }), /stop/);

  await byName.team_member_create.execute({ name: "Enetpulse 2.0", workspaceId: "w1", hostId: "mac" }, agent);
  assert.deepEqual(calls.at(-1), ["create", {
    roomId: "room-1", expectedRevision: 7, name: "Enetpulse 2.0", duties: "",
    workspaceId: "w1", hostId: "mac",
  }]);
  await byName.team_member_bind.execute({ roleId: "r1", sessionId: "session-2", hostId: "mac" }, agent);
  assert.deepEqual(calls.at(-1), ["bind", {
    roomId: "room-1", expectedRevision: 7, roleId: "r1", sessionId: "session-2", hostId: "mac",
  }]);
  await byName.team_member_bind.execute({ roleId: "r1", workspaceId: "w1" }, agent);
  assert.deepEqual(calls.at(-1), ["workspace", {
    roomId: "room-1", expectedRevision: 7, roleId: "r1", workspaceId: "w1", hostId: undefined,
  }]);
  await byName.team_member_rename.execute({ roleId: "r1", name: "Enetpulse 2.0" }, agent);
  assert.deepEqual(calls.at(-1), ["rename", {
    roomId: "room-1", expectedRevision: 7, roleId: "r1", name: "Enetpulse 2.0",
  }]);
});
