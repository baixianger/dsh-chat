import { DshChatService } from "./room-store.js";
import { TeamState, activityProjection } from './team-state.js';
import { createRoomTargets } from './webhook-targets.js';
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { defineTool } from "@deepseek-ai/dsh-tools";
import Schema from "@deepseek-ai/schemastery";
import { homedir } from "node:os";
import { join } from "node:path";
import * as embeddedWeave from "./weave/index.js";

/** The initial public contract version for dsh-chat. */
export const DSH_CHAT_PROTOCOL_VERSION = 1;

/** dsh-chat has a host identity; its interactive client is the next milestone. */
export const DSH_CHAT_STAGE = "room-sessions";

export const name = "dsh-chat";
/** Default state directory: an explicit configured path, then `$DSH_HOME`, then `~/.dsh`. */
const DEFAULT_HOME = process.env.DSH_HOME || join(homedir(), ".dsh");
export const Config = Schema.object({
  path: Schema.string().default(join(DEFAULT_HOME, "dsh-chat", "rooms.json")).description("Durable room state file."),
  teamAgentsDir: Schema.string().default(join(DEFAULT_HOME, "team-agents")).description("Root directory for TeamAgent memory directories.")
});
// `dshWeave` is deliberately absent: cross-host rooms are optional, and the store
// attaches to Weave whenever it appears (see DshChatService.attachWeave). Only the
// local delivery layer and the session/workspace services are load prerequisites.
export const inject = ["connection", "tools", "dshBridge", "sessions", "workspaceRegistry", "sessionTitle", "sessionPersistence"];

function exposeRemote(instance, method) {
  Remote(method)(instance[method], {
    private: false,
    static: false,
    name: method,
    addInitializer(initializer) { initializer.call(instance); }
  });
}

/** Failure envelope for one logical RPC endpoint. */
function rpcFailure(code, message) {
  return { ok: false, error: { code, message, details: {} } };
}

/**
 * Build the `/api/dsh-chat` endpoint handler.
 *
 * A non-200 answer reaches the browser as an opaque transport failure, so
 * business failures travel as the RpcResult error branch, and only an unknown
 * endpoint or a malformed `args` envelope is a caller error.
 * @param handlers - endpoint table keyed by the wire endpoint name.
 * @returns an endpoint handler returning an RpcResult for every input.
 */
export function createRpcHandler(handlers) {
  return async (endpoint, payload, options = {}) => {
    const handler = Object.hasOwn(handlers, endpoint) ? handlers[endpoint] : undefined;
    if (handler === undefined) return rpcFailure("bad-request", `unknown dsh-chat endpoint: ${endpoint}`);
    const args = payload?.args;
    if (args !== undefined && (typeof args !== "object" || args === null || Array.isArray(args))) {
      return rpcFailure("bad-request", `dsh-chat endpoint ${endpoint} requires an args object`);
    }
    try {
      options.signal?.throwIfAborted();
      return { ok: true, value: await handler(args ?? {}, options) };
    } catch (error) {
      return rpcFailure("internal", error?.message ?? String(error));
    }
  };
}

/** JSON response carrying one RpcResult envelope. */
function envelopeResponse(envelope) {
  return new Response(JSON.stringify(envelope), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}

/**
 * Answer one room UI POST on `/api/dsh-chat`.
 *
 * Connection applies the browser fence to everything under `/api`, so this only
 * has to decode the envelope, dispatch the endpoint, and always answer 200 with
 * an RpcResult — a body that is not JSON, a missing endpoint, or a throwing
 * handler would otherwise surface in the browser as an opaque transport
 * failure rather than a message a human can act on.
 * @param handler - the endpoint handler built by `createRpcHandler`.
 * @param request - the incoming request.
 * @returns the response carrying the RpcResult.
 */
export async function handleChatRequest(handler, request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return envelopeResponse(rpcFailure("bad-request", "request body is not JSON"));
  }
  const endpoint = payload?.endpoint;
  if (typeof endpoint !== "string" || endpoint === "") {
    return envelopeResponse(rpcFailure("bad-request", "endpoint must be a non-empty string"));
  }
  try {
    return envelopeResponse(await handler(endpoint, payload, { signal: request.signal }));
  } catch (error) {
    return envelopeResponse(rpcFailure("internal", error?.message ?? String(error)));
  }
}

/** Host Remote. The source-mode Typert gateway derives JSON request shapes. */
export class DshChatRemote extends TypertRemoteService {
  constructor(ctx, config) {
    super(ctx, "dshChat");
    this.chat = new DshChatService(ctx, config);
    for (const method of ["listRooms", "messages", "remoteSessions", "createRoom", "addMember", "removeMember", "send"]) exposeRemote(this, method);
  }
  async listRooms() { return this.chat.listRooms(); }
  async messages(roomId, limit, waitMs) { return this.chat.messages(roomId, limit, waitMs); }
  async remoteSessions() { return this.chat.remoteSessions(); }
  async createRoom(request) { return this.chat.createRoom(request); }
  async addMember(roomId, member) { return this.chat.addMember(roomId, member); }
  async removeMember(roomId, member) { return this.chat.removeMember(roomId, member); }
  async send(request) { return this.chat.send(request); }
}

/** Host entrypoint. */
export function apply(ctx, config) {
  // Rooms is self-contained: ship the device transport with Chat. A separately
  // installed dsh-weave still wins, so an existing host keeps one endpoint.
  if (!ctx.get?.("dshWeave") && typeof ctx.plugin === "function") {
    ctx.plugin({ name: embeddedWeave.name, inject: embeddedWeave.inject, Config: embeddedWeave.Config, apply: embeddedWeave.apply }, { tools: false })
      .catch?.(() => {});
  }
  const remote = new DshChatRemote(ctx, config);
  let roomTeams;
  remote.chat.attachWeave();
  ctx.effect(() => async () => remote.chat.close());
  // Optional: contribute Team members as webhook targets. Without the webhook
  // plugin this never runs, and Chat is unchanged by its absence.
  ctx.inject(["dshWebhooks"], (scope) => {
    scope.effect(() => scope.dshWebhooks.targets.register(createRoomTargets({
      rooms: { listRooms: () => remote.chat.listRooms() },
      managedRooms: () => roomTeams?.managedRooms?.() ?? [],
      isLive: (sessionId) => ctx.get?.("sessions")?.get?.(sessionId) !== undefined,
      deliver: async (sessionId, { text, id, binding }) => {
        const bridge = ctx.dshBridge ?? ctx.get?.("dshBridge");
        if (bridge === undefined) throw new Error("dshBridge is unavailable");
        // The binding keeps waking this room's TeamAgent after its session was replaced.
        const current = await roomTeams?.resolveRuntime?.(sessionId).catch(() => null) ?? sessionId;
        await bridge.deliverExternal(`webhooks:${binding.id}`, current, text, { id, transport: "webhooks" });
      }
    })), "dsh-chat: webhook target provider");
  });
  const handlers = {
    listRooms: (_args, options) => remote.chat.listRooms(options),
    messages: ({ roomId, limit, waitMs }, options) => remote.chat.messages(roomId, limit, waitMs, options),
    remoteSessions: (_args, options) => remote.chat.remoteSessions(options),
    // Exact Connection Fetch routes are owner-only. Keep these out of the
    // Typert remote descriptor, agent tools and the Weave control plane.
    avatarCatalog: async () => (await import('./avatars.json', { with: { type: 'json' } })).default,
    humanProfile: (_args, options) => remote.chat.humanProfile(options),
    setHumanProfile: (args, options) => remote.chat.setHumanProfile(args, options),
    roomPortraits: (args, options) => remote.chat.portraits(args,null,ctx.get('roomsTeamState'),options),
    setRoomPortrait: (args, options) => remote.chat.portraits(args,args,ctx.get('roomsTeamState'),options),
    localPolicy: (_args, options) => remote.chat.localPolicy(options),
    setLocalPolicy: (args, options) => remote.chat.setLocalPolicy(args, options),
    workspaceGrants: (_args, options) => remote.chat.workspaceGrants(options),
    setWorkspaceGrant: (args, options) => remote.chat.setWorkspaceGrant(args, options),
    remoteHistory: (args, options) => remote.chat.remoteHistory(args, options),
    remoteSend: (args, options) => remote.chat.remoteSend(args, options),
    createRoom: ({ request }, options) => remote.chat.createRoom(request, options),
    enableTeam: ({ roomId }, options) => remote.chat.enableTeam(roomId, options),
    syncTeam: ({ roomId }, options) => remote.chat.syncTeam(roomId, options),
    addMember: ({ roomId, member }, options) => remote.chat.addMember(roomId, member, options),
    removeMember: async ({ roomId, member }, options) => {
      const removed = await remote.chat.removeMember(roomId, member, options);
      // A role-bound member gives up its logical member; the TeamAgent seat is derived.
      if (removed?.kind === "session") await roomTeams?.memberRemoved?.(roomId, removed.sessionId).catch(() => {});
      return removed;
    },
    send: ({ request }, options) => remote.chat.send(request, options)
  };
  ctx.inject(['storageDomain'], scope => {
    const teams = new TeamState(scope, remote.chat, config);
    roomTeams = teams;
    remote.chat.attachTeams(teams);
    teams.startReconciler();
    scope.inject(['sessionProjections'], async active => {
      const handle = await active.sessionProjections.register(activityProjection);
      active.effect(() => {
        teams.activity = handle;
        return () => { if (teams.activity === handle) teams.activity = undefined; };
      });
    });
    scope.provide('roomsTeamState', teams);
    scope.effect(() => {
      handlers.deleteRoom = async ({ roomId }, options) => {
        if (remote.chat.teams?.has?.(roomId)) {
          // The owner deletes its Team (a signed tombstone removes every replica).
          await teams.removeRoom({ roomId });
          return remote.chat.deleteTeamRoom(roomId, options);
        }
        await teams.removeRoom({ roomId }).catch(() => {});
        return remote.chat.deleteRoom(roomId, options);
      };
      handlers.teamSettings = () => teams.settings();
      handlers.setTeamAgentsDir = async (args, options) => {
        const current = await teams.settings();
        if (current.teamAgents.length > 0) throw new Error("teamAgentsDir can only be changed before the first TeamAgent is created");
        await remote.chat.setTeamAgentsDir(args, options);
        return await teams.settings();
      };
      // A new room comes with its TeamAgent: the manager record is created and
      // a session opens in its own memory directory, without a model call.
      const originalCreateRoom = handlers.createRoom;
      handlers.createRoom = async (args, options) => {
        const room = await originalCreateRoom(args, options);
        if (ctx.get('sessionController') && ctx.get('agents')) {
          try {
            let record = await teams.view({ roomId: room.id });
            if (!record) record = await teams.save({ roomId: room.id, expectedRevision: 0, changes: { name: room.name ?? args?.request?.name ?? 'Team' } });
            if (record && !record.runtime) await teams.createRuntime({ roomId: room.id, expectedRevision: record.revision }, options);
          } catch (error) {
            ctx.logger?.warn?.(`dsh-chat could not create the default TeamAgent: ${String(error?.message ?? error)}`);
          }
        }
        return room;
      };
      handlers.teamState = args => teams.view(args);
      handlers.teamRoles = async args => {
        const team = await teams.view(args);
        const roles=(team?.roles ?? []).map(({id,name})=>{
          const bound=team.bindings.find(b=>b.roleId===id);
          return {id,name,sessionId:bound?.sessionId??null,workspaceId:bound?.workspaceId??null};
        });
        if(args.includeManager!==true)return roles;
        return {roles,revision:team?.revision??0,manager:team?{name:team.name,runtime:team.runtime}:null};
      };
      handlers.saveTeamState = (args, options) => teams.save(args, options);
      handlers.addRoutine = (args, options) => teams.addRoutine(args, options);
      handlers.confirmRoutine = (args, options) => teams.confirmRoutine(args, options);
      handlers.deleteRoutine = (args, options) => teams.deleteRoutine(args, options);
      handlers.createTeamRuntime = (args, options) => teams.createRuntime(args, options);
      handlers.createTeamMember = (args, options) => teams.createMember(args, options);
      handlers.rehostTeamMember = (args, options) => teams.rehostMember(args, options);
      handlers.injectTeamSnapshot = (args, options) => teams.injectSnapshot(args, options);
      handlers.teamProgress = args => teams.progress(args);
      handlers.teamMemoryFiles = args => teams.memoryFiles(args);
      handlers.updateTeamTask = (args, options) => teams.updateTask(args, options);
      handlers.dispatchTeamTask = (args, options) => teams.dispatchTask(args, options);
      handlers.teamCoordination = args => teams.coordinationStatus(args);
      handlers.setTeamCoordination = (args, options) => teams.setCoordination(args, options);
      return async () => {
        handlers.createRoom = originalCreateRoom; delete handlers.teamSettings; delete handlers.deleteRoom;
        delete handlers.setTeamAgentsDir;
        delete handlers.teamProgress; delete handlers.teamMemoryFiles;
        delete handlers.updateTeamTask;
        delete handlers.dispatchTeamTask;
        delete handlers.teamCoordination; delete handlers.setTeamCoordination;
        delete handlers.teamState; delete handlers.saveTeamState;
        delete handlers.addRoutine; delete handlers.confirmRoutine; delete handlers.deleteRoutine;
        delete handlers.teamRoles;
        delete handlers.createTeamRuntime; delete handlers.injectTeamSnapshot;
        delete handlers.createTeamMember; delete handlers.rehostTeamMember;
        remote.chat.attachTeams(undefined);
        await teams.close();
      };
    });
    scope.on('workspace/session-archived', ({sessionId}) => teams.archived(sessionId));
  });
  // The room UI's transport is a Connection Fetch route under `/api` — the one
  // path this deployment mounts and fences for browser callers — not a
  // per-plugin RPC channel: `connection.rpc.handle("/dsh-chat", …)` produced no
  // reachable route here, so every call fell through to the web carrier's static
  // fallback, which answers a non-GET request with 405.
  ctx.inject(["connection"], (connectionCtx) => {
    connectionCtx.effect(() => connectionCtx.connection.fetch.register({
      path: "/api/dsh-chat",
      methods: ["POST"],
      requestBody: "buffered",
      fetch: (request) => handleChatRequest(createRpcHandler(handlers), request)
    }), "dsh-chat: room route");
  });
  const owningSession = (exec) => {
    if (!exec.agent) throw new Error("dsh-chat tools require an owning DSH session");
    return String(exec.agent.session.id);
  };
  const owningAlias = (exec) => exec.agent ? ctx.sessionTitle?.get?.(exec.agent.session)?.title : undefined;
  const roomOutput = {
    schema: { type: "object", additionalProperties: false, properties: {
      id: { type: "string", required: true }, name: { type: "string", required: true }
    } },
    render: (_args, value) => [{ type: "text", text: `${value.name} (${value.id})` }]
  };
  ctx.tools.register(defineTool({
    name: "chat_create",
    description: "Create a DSH group chat and join the current session to it. Use when the user asks to create a group chat by name.",
    parameters: { name: { type: "string", required: true, description: "Human-readable room name." } }, output: roomOutput,
    async execute(args, exec) {
      const sessionId = owningSession(exec);
      const room = await remote.chat.createRoom({ name: args.name, members: [{ kind: "session", sessionId, alias: owningAlias(exec) }] }, { signal: exec.signal });
      return { id: room.id, name: room.name };
    }
  }));
  ctx.tools.register(defineTool({
    name: "chat_join",
    description: "Join the current DSH session to an existing local group chat. Use when the user asks to join a named group chat.",
    parameters: { room: { type: "string", required: true, description: "Exact room name or room id." } }, output: roomOutput,
    async execute(args, exec) {
      const room = await remote.chat.resolveRoom(args.room, { signal: exec.signal });
      await remote.chat.addMember(room.id, { kind: "session", sessionId: owningSession(exec), alias: owningAlias(exec) }, { signal: exec.signal });
      return { id: room.id, name: room.name };
    }
  }));
  ctx.tools.register(defineTool({
    name: "chat_invite",
    description: "Add another live local DSH session to a group chat. Use only with an exact session id; the target receives subsequent group messages.",
    parameters: {
      room: { type: "string", required: true, description: "Exact room name or room id." },
      sessionId: { type: "string", required: true, description: "Target local DSH session id." }
    }, output: roomOutput,
    async execute(args, exec) {
      const room = await remote.chat.resolveRoom(args.room, { signal: exec.signal });
      const status = await ctx.dshBridge.status(args.sessionId, exec.signal);
      if (!status || status.state === "archived") throw new Error(`session ${args.sessionId} is not live`);
      await remote.chat.addMember(room.id, { kind: "session", sessionId: args.sessionId }, { signal: exec.signal });
      return { id: room.id, name: room.name };
    }
  }));
  ctx.tools.register(defineTool({
    name: "chat_send",
    description: "Send a message to a DSH group chat as the current session. Omit mentions for a human-only room message; use an exact member alias or session id to target sessions, or [\"all\"] for broadcast.",
    parameters: {
      room: { type: "string", required: true, description: "Exact room name or room id." },
      text: { type: "string", required: true, description: "Message body." },
      mentions: { type: "array", items: { type: "string" }, description: "Optional exact member aliases or stable session ids, or all. Message text is never parsed for delivery." }
    },
    output: { schema: { type: "object", additionalProperties: false, properties: { id: { type: "string", required: true }, delivered: { type: "number", required: true } } }, render: (_args, value) => [{ type: "text", text: `Sent ${value.id} to ${value.delivered} member(s).` }] },
    async execute(args, exec) {
      const room = await remote.chat.resolveRoom(args.room, { signal: exec.signal });
      const sessionId = owningSession(exec);
      const joined = room.hostId
        ? (room.links ?? [{ sessionId: room.linkedSessionId }]).some((link) => link.sessionId === sessionId)
        : room.members.some((member) => member.kind === "session" && member.sessionId === sessionId);
      if (!joined) throw new Error("the current session is not a member of this room");
      const message = await remote.chat.send({ roomId: room.id, author: sessionId, authorAlias: owningAlias(exec), text: args.text, mentions: args.mentions }, { signal: exec.signal });
      return { id: message.id, delivered: message.deliveries.filter((item) => item.status === "delivered").length };
    }
  }));
  ctx.tools.register(defineTool({
    name: "routine_create",
    description: "Propose a repeating calendar routine for your own room: every day or on chosen weekdays at a local time. The owner must confirm it before it runs. Only a room TeamAgent may call this.",
    parameters: {
      title: { type: "string", required: true, description: "Short routine title." },
      time: { type: "string", required: true, description: "Local wall-clock HH:MM." },
      weekdays: { type: "array", items: { type: "number" }, description: "ISO weekdays 1 (Mon) … 7 (Sun). Omit for every day." },
      details: { type: "string", description: "What the routine should do when it fires." },
      time_zone: { type: "string", description: "IANA zone; defaults to the host's zone." }
    },
    output: {
      schema: { type: "object", additionalProperties: false, properties: { id: { type: "string" }, title: { type: "string" }, status: { type: "string" }, revision: { type: "number" } } },
      render: (_args, value) => [{ type: "text", text: `Routine ${value.title} proposed (${value.id}); waiting for the owner to confirm it.` }]
    },
    async execute(args, exec) {
      exec?.signal?.throwIfAborted?.();
      const sessionId = owningSession(exec);
      const room = await roomTeams?.routinesForRuntime?.(sessionId);
      if (!room) throw new Error("routine_create is only available to a room TeamAgent");
      const team = await roomTeams.view({ roomId: room.roomId });
      const weekdays = Array.isArray(args.weekdays) && args.weekdays.length ? args.weekdays.map(Number) : [1, 2, 3, 4, 5, 6, 7];
      const timeZone = typeof args.time_zone === "string" && args.time_zone.length > 0 ? args.time_zone : Intl.DateTimeFormat().resolvedOptions().timeZone;
      return roomTeams.proposeRoutine({ roomId: room.roomId, expectedRevision: team.revision, title: args.title, details: args.details ?? "", time: args.time, weekdays, timeZone }, { signal: exec?.signal });
    }
  }));
}

export { DshChatService, Remote };
