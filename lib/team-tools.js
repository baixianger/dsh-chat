import { defineTool } from "@deepseek-ai/dsh-tools";

// This module is mounted as a plugin INSIDE the team-agent Agent preset (see
// cordis.patch.yml). Its tools are registered into that preset's tool scope, so
// ordinary sessions do not see them at all. Every tool still re-checks the
// caller's real Session and room; visibility is not authorization.
export const inject = ["tools", "roomsTeamState"];

function memberView(team) {
  const bindings = new Map((team.bindings ?? []).map((binding) => [binding.roleId, binding]));
  return {
    revision: team.revision,
    members: (team.roles ?? []).map((role) => {
      const binding = bindings.get(role.id);
      return {
        id: role.id, name: role.name, duties: role.duties ?? "",
        ...(binding?.sessionId ? { sessionId: binding.sessionId } : {}),
        ...(binding?.workspaceId ? { workspaceId: binding.workspaceId } : {}),
        ...(binding?.hostId ? { hostId: binding.hostId } : {}),
      };
    }),
  };
}

const memberOutput = {
  schema: {
    type: "object", additionalProperties: false,
    properties: {
      revision: { type: "number", required: true },
      members: {
        type: "array", required: true,
        items: {
          type: "object", additionalProperties: false,
          properties: {
            id: { type: "string", required: true },
            name: { type: "string", required: true },
            duties: { type: "string", required: true },
            sessionId: { type: "string" },
            workspaceId: { type: "string" },
            hostId: { type: "string" },
          },
        },
      },
    },
  },
  render: (_args, value) => [{
    type: "text",
    text: value.members.length === 0
      ? "No team members."
      : value.members.map((m) => [
          `- ${m.name} (${m.id})`,
          m.workspaceId ? `workspace ${m.workspaceId}` : "",
          m.sessionId ? `session ${m.sessionId}${m.hostId ? ` on ${m.hostId}` : ""}` : "no bound Session",
        ].filter(Boolean).join(" · ")).join("\n"),
  }],
};

const remoteOutput = {
  schema: {
    type: "object", additionalProperties: false,
    properties: {
      remote: {
        type: "array", required: true,
        items: {
          type: "object", additionalProperties: false,
          properties: {
            hostId: { type: "string", required: true },
            hostName: { type: "string", required: true },
            workspaces: {
              type: "array", required: true,
              items: {
                type: "object", additionalProperties: false,
                properties: {
                  id: { type: "string", required: true },
                  title: { type: "string", required: true },
                  sessions: {
                    type: "array", required: true,
                    items: {
                      type: "object", additionalProperties: false,
                      properties: {
                        id: { type: "string", required: true },
                        title: { type: "string", required: true },
                        access: { type: "string", required: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  render: (_args, value) => [{
    type: "text",
    text: value.remote.length === 0 ? "No remote workspace is shared." :
      value.remote.map(host => `${host.hostName} (${host.hostId})\n` + host.workspaces.map(ws =>
        `  ${ws.title} (${ws.id}): ` + ws.sessions.map(s => `${s.title} [${s.id}, ${s.access}]`).join(", ")).join("\n")).join("\n"),
  }],
};

export function apply(ctx) {
  const teams = ctx.roomsTeamState;
  if (!teams?.routinesForRuntime) throw new Error("room Team state is unavailable");
  const ownTeam = async (exec) => {
    exec?.signal?.throwIfAborted?.();
    if (!exec.agent) throw new Error("team management tools require an owning DSH Session");
    const sessionId = String(exec.agent.session.id);
    const found = await teams.routinesForRuntime(sessionId);
    if (!found) throw new Error("team management tools are only available to a room TeamAgent");
    const team = await teams.view({ roomId: found.roomId });
    if (!team || team.runtime !== sessionId) throw new Error("the calling Session is not this room's current TeamAgent");
    return team;
  };
  const register = (tool) => ctx.tools.register(defineTool(tool));

  register({
    name: "team_remote_workspaces",
    description: "List paired-host workspaces and existing Sessions currently shared with this host. Use before team_member_bind or team_member_create with hostId. Only this room's TeamAgent may call it.",
    parameters: {},
    output: remoteOutput,
    async execute(_args, exec) {
      await ownTeam(exec);
      const hosts = await teams.remoteWorkspaces({ signal: exec?.signal });
      return { remote: (hosts ?? []).map(host => ({
        hostId: String(host.hostId),
        hostName: String(host.hostName || host.hostId),
        workspaces: (host.workspaces ?? []).map(workspace => ({
          id: String(workspace.id), title: String(workspace.title),
          sessions: (workspace.sessions ?? []).map(session => ({
            id: String(session.id), title: String(session.title || session.id),
            access: String(session.access || "none"),
          })),
        })),
      })) };
    },
  });

  register({
    name: "team_member_list",
    description: "List this room's logical @-able members, their workspace bindings and current Sessions. Only this room's TeamAgent may call it.",
    parameters: {},
    output: memberOutput,
    async execute(args, exec) {
      return memberView(await ownTeam(exec));
    },
  });

  register({
    name: "team_member_create",
    description: "Create one durable, @-able logical room member. Optionally bind it to a local workspace (or a paired host's workspace with hostId) without starting a Session yet. A plain role without a workspace is not routable until team_member_bind supplies one.",
    parameters: {
      name: { type: "string", required: true, description: "Member name used for @mentions (max 80 chars)." },
      duties: { type: "string", description: "What this member does." },
      workspaceId: { type: "string", description: "Local or paired-host workspace id to bind before the first Session exists." },
      hostId: { type: "string", description: "Paired device id for a remote workspace binding." },
    },
    output: memberOutput,
    async execute(args, exec) {
      const team = await ownTeam(exec);
      const next = await teams.createAbstractMember({
        roomId: team.roomId, expectedRevision: team.revision,
        name: args.name, duties: args.duties ?? "", workspaceId: args.workspaceId, hostId: args.hostId,
      }, { signal: exec?.signal });
      return memberView(next);
    },
  });

  register({
    name: "team_member_bind",
    description: "Bind an existing logical member to a local workspace (no Session yet) or bind/switch it to an existing local or paired remote Session. Switching keeps the member id and @ route, seats the new Session, and removes the previous seat.",
    parameters: {
      roleId: { type: "string", required: true, description: "Stable member id from team_member_list." },
      workspaceId: { type: "string", description: "Workspace id for a workspace-only binding, or for a paired remote Session." },
      sessionId: { type: "string", description: "Existing local or paired remote Session to bind or switch to." },
      hostId: { type: "string", description: "Paired device id for a remote Session or workspace." },
    },
    output: memberOutput,
    async execute(args, exec) {
      const team = await ownTeam(exec);
      const next = args.sessionId
        ? await teams.bindMemberSession({ roomId: team.roomId, expectedRevision: team.revision,
            roleId: args.roleId, sessionId: args.sessionId, hostId: args.hostId }, { signal: exec?.signal })
        : await teams.setMemberWorkspace({ roomId: team.roomId, expectedRevision: team.revision,
            roleId: args.roleId, workspaceId: args.workspaceId, hostId: args.hostId }, { signal: exec?.signal });
      return memberView(next);
    },
  });

  register({
    name: "team_member_rename",
    description: "Rename one logical room member by its stable id. Keeps its bindings, workspace, Session, @ route and duties; seated Session aliases follow the new name.",
    parameters: {
      roleId: { type: "string", required: true, description: "Stable member id from team_member_list." },
      name: { type: "string", required: true, description: "New @-friendly member name." },
    },
    output: memberOutput,
    async execute(args, exec) {
      const team = await ownTeam(exec);
      const next = await teams.renameMember({ roomId: team.roomId, expectedRevision: team.revision,
        roleId: args.roleId, name: args.name }, { signal: exec?.signal });
      return memberView(next);
    },
  });

  register({
    name: "routine_create",
    description: "Propose a repeating calendar routine for your own room: every day or on chosen weekdays at a local time. The owner must confirm it before it runs. Only a room TeamAgent may call this.",
    parameters: {
      title: { type: "string", required: true, description: "Short routine title." },
      time: { type: "string", required: true, description: "Local wall-clock HH:MM." },
      weekdays: { type: "array", items: { type: "number" }, description: "ISO weekdays 1 (Mon) … 7 (Sun). Omit for every day." },
      details: { type: "string", description: "What the routine should do when it fires." },
      time_zone: { type: "string", description: "IANA zone; defaults to the host's zone." },
    },
    output: {
      schema: { type: "object", additionalProperties: false, properties: { id: { type: "string" }, title: { type: "string" }, status: { type: "string" }, revision: { type: "number" } } },
      render: (_args, value) => [{ type: "text", text: `Routine ${value.title} proposed (${value.id}); waiting for the owner to confirm it.` }],
    },
    async execute(args, exec) {
      const team = await ownTeam(exec);
      const weekdays = Array.isArray(args.weekdays) && args.weekdays.length ? args.weekdays.map(Number) : [1, 2, 3, 4, 5, 6, 7];
      const timeZone = typeof args.time_zone === "string" && args.time_zone.length > 0 ? args.time_zone : Intl.DateTimeFormat().resolvedOptions().timeZone;
      return teams.proposeRoutine({ roomId: team.roomId, expectedRevision: team.revision, title: args.title, details: args.details ?? "", time: args.time, weekdays, timeZone }, { signal: exec?.signal });
    },
  });
}
