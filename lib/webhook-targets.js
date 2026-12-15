/**
 * Team's contribution to the generic webhook target registry.
 *
 * Chat knows rooms, members and who is live; dsh-webhooks knows nothing about
 * them. The dependency points this way on purpose: chat registers a provider
 * when the webhook service exists, and does nothing at all when it does not.
 *
 * Only local members are offered today. A remote member needs a signed,
 * permission-scoped delivery path, which is a separate piece of work; exposing
 * it here half-done would produce bindings that silently never fire.
 */
export function createRoomTargets({ rooms, isLive, deliver, managedRooms = async () => [] }) {
  return {
    kind: "room-member",
    label: "Team",
    async list() {
      const listed = await rooms.listRooms();
      const items = [];
      for (const room of listed) {
        for (const member of room.members ?? []) {
          if (member.kind !== "session") continue;
          items.push({
            id: `${room.id}:${member.sessionId}`,
            label: `${room.name} / ${member.alias ?? member.sessionId}`,
            status: isLive(member.sessionId) ? "live" : "offline",
            target: { kind: "room-member", roomId: room.id, sessionId: member.sessionId }
          });
        }
      }
      return items;
    },
    /**
     * A room's TeamAgent may create a webhook that wakes itself; nothing else
     * may. The binding targets that session directly, so it survives member
     * changes and cannot be pointed at another room.
     */
    async callerTargets(sessionId) {
      const managed = (await managedRooms()) ?? [];
      return managed
        .filter((room) => room.runtime === String(sessionId))
        .map((room) => ({
          id: `${room.roomId}:${room.runtime}`,
          label: `${room.name} / TeamAgent`,
          status: isLive(room.runtime) ? "live" : "offline",
          target: { kind: "session", sessionId: room.runtime }
        }));
    },
    status(target) {
      if (typeof target?.sessionId !== "string" || target.sessionId.length === 0) return "offline";
      return isLive(target.sessionId) ? "live" : "offline";
    },
    async deliver(target, payload) {
      if (typeof target?.sessionId !== "string" || target.sessionId.length === 0) throw new Error("Team target needs a sessionId");
      return deliver(target.sessionId, payload);
    }
  };
}
