// Only the owner-only Connection Fetch route can change this policy. Neither
// Room membership nor possession of a Weave endpoint is a Session grant.
const DENIED = "session access denied";
const allowed = (value) => value === "read" || value === "send";
const ceiling = (access, direct) => access === 'none' || direct === 'none' ? 'none'
  : access === 'send' && direct === 'send' ? 'send' : 'read';
const validPolicy = value => value && typeof value.invites === 'boolean'
  && (value.direct === 'none' || allowed(value.direct));
const isId = (id) => typeof id === "string" && id.length > 0 && id.length <= 512 && id.trim() === id && !/[\x00-\x1f\x7f]/.test(id);
const validSession = (id) => isId(id) && !id.startsWith("dsh-chat-room-");
const same = (grant, hostId, sessionId) => grant.hostId === hostId && grant.sessionId === sessionId;

export function sendText(text) {
  if (typeof text !== "string" || !text.trim() || text.length > 4000) throw new Error("expected 1–4000 characters");
  return text;
}

// Rebuild the DTO on both sides. Never serialize a host Event or a peer-supplied
// object, even when it happens to contain all the fields a client expects.
export function recentText(rows, project = (row) => row) {
  const messages = [];
  let bytes = 0;
  for (let i = rows.length - 1; i >= 0 && messages.length < 30; --i) {
    const row = project(rows[i]);
    if (!row || !["user", "assistant"].includes(row.role) || typeof row.text !== "string" || !row.text.trim()) continue;
    const message = { role: row.role, text: row.text.slice(0, 2000) };
    bytes += Buffer.byteLength(JSON.stringify(message)) + 1;
    if (bytes > 32 * 1024) break;
    messages.push(message);
  }
  return messages.reverse();
}

function visibleText(event, inherited, peerId) {
  if (event.surfaceOp !== "append" || !(event.seq >= inherited)) return;
  const user = event.type === "user/message";
  if (!user && event.type !== "assistant/message") return;
  const message = user ? event.data : event.data?.message;
  if (message?.role !== (user ? "user" : "assistant") || !Array.isArray(message.content)) return;
  const relay = user && message.source?.kind === "plugin:dsh-bridge";
  if (!relay && message.source?.kind !== (user ? "user" : "model")) return;
  let text = "";
  for (const block of message.content) {
    if (block?.type !== "text" || typeof block.text !== "string") continue;
    text += block.text.slice(0, 3000 - text.length);
    if (text.length >= 3000) break;
  }
  if (relay) {
    // Exclude room prompts, other peers' messages and internal relay instructions.
    const end = text.indexOf("\n");
    if (end < 0 || !text.startsWith("[dsh-bridge chat message ") || !text.slice(0, end).endsWith(` from rooms:${peerId}]`)) return;
    text = text.slice(end + 1);
  }
  return { role: message.role, text };
}

export class SessionAccess {
  constructor(ctx, weave, save) {
    this.ctx = ctx;
    this.weave = weave;
    this.save = save;
    this.grants = [];
    this.local = { direct: 'send', invites: true };
    this.changes = Promise.resolve();
    this.inflight = new Set();
  }

  // Session headers are immutable. Check them before publishing either a new
  // grant or a restored ACL, including detached managers with private history.
  async shareableSessions() {
    const ids = new Set();
    try {
      for (const row of await this.ctx.sessionPersistence.list()) {
        const header = row.header ?? row;
        if (!['team-agent','super-agent'].includes(header.agentPreset)) ids.add(header.id);
      }
    } catch { return new Set(); }
    return ids;
  }

  async load(entries, local) {
    // Missing means a pre-policy store. A malformed stored policy fails closed.
    if (local !== undefined) this.local = validPolicy(local)
      ? { direct: local.direct, invites: local.invites } : { direct: 'none', invites: false };
    if (!Array.isArray(entries) || !entries.length) return;
    const shareable = await this.shareableSessions();
    this.grants = entries.filter((row) => row && isId(row.hostId) && validSession(row.sessionId) && allowed(row.access) && shareable.has(row.sessionId))
      .map(({ hostId, sessionId, access }) => ({ hostId, sessionId, access }));
  }

  paired(hostId) {
    const weave = this.weave();
    return isId(hostId) && typeof weave?.setSessionPolicy === "function" && weave.peers().includes(hostId);
  }

  active(sessionId) {
    const archived = this.ctx.workspaceRegistry?.archivedSessionIds;
    return validSession(sessionId) && Array.isArray(archived) && !archived.includes(sessionId);
  }

  policy(hostId) {
    if (this.local.direct === 'none' || !this.paired(hostId)) return [];
    return this.grants.filter((row) => row.hostId === hostId && this.active(row.sessionId))
      .map(({ sessionId, access }) => ({ sessionId, access: ceiling(access, this.local.direct) }));
  }

  access(hostId, sessionId, group = false) {
    if (!this.paired(hostId) || !this.active(sessionId)) return "none";
    const grant = this.grants.find((row) => same(row, hostId, sessionId))?.access ?? "none";
    return group ? grant : ceiling(grant, this.local.direct);
  }

  permitsInvite(hostId, sessionId) {
    return this.local.invites && this.access(hostId, sessionId, true) === 'send';
  }

  enqueue(change) {
    const operation = this.changes.then(change);
    this.changes = operation.catch(() => {});
    return operation;
  }

  configure(value, signal) {
    if (!validPolicy(value)) throw new TypeError('expected direct: none/read/send and invites: boolean');
    const next = { direct:value.direct, invites:value.invites };
    return this.enqueue(async () => {
      signal?.throwIfAborted();
      // Apply restrictions first. No additional permission can become visible
      // until the rename commits, even on mixed tighten/relax requests.
      const {direct, invites} = this.local;
      this.local = { direct:ceiling(direct, next.direct), invites:invites && next.invites };
      if (this.local.direct !== direct) {
        for (const request of this.inflight) if (!request.group) request.controller.abort(new Error(DENIED));
      }
      await this.save(this.grants, next);
      this.local = next;
      return { ...next };
    });
  }

  // Serialize mutations, publish new grants only after the private state file
  // commits, and cancel pending sends/reads before downgrading or revoking.
  change({ hostId, sessionId, access }, signal, forget = false) {
    return this.enqueue(async () => {
      signal?.throwIfAborted();
      if (!isId(hostId) || (!forget && !validSession(sessionId)) || (access !== "none" && !allowed(access))) throw new Error(DENIED);
      if (access !== "none") {
        if (!this.paired(hostId) || !this.active(sessionId)) throw new Error(DENIED);
        if (!(await this.shareableSessions()).has(sessionId)) throw new Error(DENIED);
        signal?.throwIfAborted();
        const status = await this.ctx.dshBridge.status(sessionId, signal);
        signal?.throwIfAborted();
        if (!status || ["archived", "missing"].includes(status.state) || !this.paired(hostId) || !this.active(sessionId)) throw new Error(DENIED);
      }
      const matches = (entry) => entry.hostId === hostId && (forget || entry.sessionId === sessionId);
      for (const request of this.inflight) if (matches(request)) request.controller.abort(new Error(DENIED));
      this.grants = this.grants.filter((row) => !matches(row));
      const next = [...this.grants];
      if (access !== "none") next.push({ hostId, sessionId, access });
      await this.save(next, this.local);
      this.grants = next;
      return structuredClone(next);
    });
  }

  runMention(hostId, sessionId, signal, fn) {
    return this.run(hostId, sessionId, true, signal, fn, true);
  }

  async run(hostId, sessionId, write, signal, fn, group = false) {
    const access = this.access(hostId, sessionId, group);
    if (access === "none" || (write && access !== "send")) throw new Error(DENIED);
    const request = { hostId, sessionId, group, controller: new AbortController() };
    this.inflight.add(request);
    const guard = AbortSignal.any([signal, request.controller.signal]);
    const stopped = Promise.withResolvers();
    const abort = () => stopped.reject(new Error(DENIED));
    try {
      guard.throwIfAborted();
      guard.addEventListener('abort', abort, { once:true });
      // SessionQuery.readSurface does not take a signal. Stop waiting and do
      // not expose a late result even when a downstream read cannot be stopped.
      const result = await Promise.race([stopped.promise, fn(guard, access)]);
      guard.throwIfAborted();
      if (this.access(hostId, sessionId, group) !== access) throw new Error(DENIED);
      return result;
    } finally { guard.removeEventListener('abort', abort); this.inflight.delete(request); }
  }

  async receive({ peerId, id }, payload, signal) {
    const { sessionId } = payload;
    const write = payload.kind === "session.send";
    return this.run(peerId, sessionId, write, signal, async (guard, access) => {
      try {
        if (write) {
          if (!isId(id)) throw new Error(DENIED);
          await this.ctx.dshBridge.deliverExternal(`rooms:${peerId}`, sessionId, sendText(payload.text), { id, transport: "chat", signal: guard });
          return { delivered: true };
        }
        const query = this.ctx.get ? this.ctx.get("sessionQuery") : this.ctx.sessionQuery;
        if (!query?.readSurface) throw new Error(DENIED);
        const surface = await query.readSurface(sessionId);
        guard.throwIfAborted();
        if (surface.session.id !== sessionId) throw new Error(DENIED);
        const messages = recentText(surface.events, (event) => visibleText(event, surface.inheritedEventCount, peerId));
        return { messages, canSend: access === "send" };
      } catch {
        // Errors cross machine boundaries. Never expose a filesystem path,
        // provider detail, session existence or the source event on failure.
        throw new Error("session operation unavailable");
      }
    });
  }
}
