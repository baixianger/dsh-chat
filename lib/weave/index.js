// Stop waiting promptly while still observing a late upstream rejection.
function withSignal(promise, signal) {
  if (!signal) return Promise.resolve(promise);
  return new Promise((resolve, reject) => {
    const abort = () => { signal.removeEventListener("abort", abort); reject(signal.reason ?? new DOMException("Aborted", "AbortError")); };
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
    Promise.resolve(promise).then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

import { Endpoint, EndpointId, EndpointTicket, RelayMode, SecretKey, Signature } from "@number0/iroh";
import { defineTool } from "@deepseek-ai/dsh-tools";
import Schema from "@deepseek-ai/schemastery";
import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir, hostname } from "node:os";
import { dirname, join } from "node:path";
import { DeviceRoutes, deviceId, pairingCode, parsePairing, privateRoute } from "./device-routes.js";

export const DSH_WEAVE_ALPN = "dsh-weave/1";
export const DSH_WEAVE_PROTOCOL_VERSION = 1;
export const DSH_WEAVE_STAGE = "transport-mvp";
// Embedded copy of dsh-weave so Rooms works with only dsh-chat installed.
export const name = "dsh-chat-weave";
export const inject = ["connection", "tools", "agents", "sessions", "sessionTitle", "sessionPersistence", "workspaceRegistry"];
export const Config = Schema.object({
  trustedPeers: Schema.array(Schema.string()).default([]),
  secretKey: Schema.array(Schema.number()),
  identityPath: Schema.string(),
  peersPath: Schema.string(),
  persistIdentity: Schema.boolean().default(true),
  persistPeers: Schema.boolean().default(true),
  relayMode: Schema.union(["default", "disabled"]).default("default"),
  hostName: Schema.string(),
  acknowledgementTimeoutMs: Schema.number().min(100).max(120_000).default(10_000),
  shutdownTimeoutMs: Schema.number().min(1).max(30_000).default(1_000),
  maxConcurrentInbound: Schema.number().min(1).max(1_024).default(64),
  recentMessageLimit: Schema.number().min(100).max(100_000).default(10_000),
  recentMessageTtlMs: Schema.number().min(1_000).max(3_600_000).default(300_000),
  tools: Schema.boolean().default(true),
});

const ALPN_BYTES = [...new TextEncoder().encode(DSH_WEAVE_ALPN)];
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const MAX_FRAME_BYTES = 64 * 1024;
// A settled duplicate marker is only useful while a retry of the same message
// id can still arrive, so old markers are dropped instead of accumulating.
const DEFAULT_RECENT_MESSAGE_TTL_MS = 5 * 60 * 1000;
const SYSTEM_TARGET = "dsh-weave/system/1";
const TEAM_TARGET = "dsh-team/1";
function teamBytes(payload) {
  // UTF-8 would silently replace isolated surrogates, making distinct payloads sign identically.
  if (typeof payload !== "string" || !payload.isWellFormed()) throw new TypeError("expected a well-formed Team payload string");
  return [...encoder.encode(`${TEAM_TARGET}\0${payload}`)];
}
const encode = (value) => [...encoder.encode(JSON.stringify(value))];
const decode = (bytes) => JSON.parse(decoder.decode(Uint8Array.from(bytes)));
/** Default state directory: `$DSH_HOME`, then `~/.dsh` (explicit config wins). */
const DEFAULT_HOME = process.env.DSH_HOME || join(homedir(), ".dsh");

export class DshWeaveTransport {
  #seed;
  constructor(ctx, config = {}) {
    this.ctx = ctx;
    this.config = config;
    this.identityPath = config.identityPath ?? join(DEFAULT_HOME, "dsh-weave", "identity.json");
    this.peersPath = config.peersPath ?? join(DEFAULT_HOME, "dsh-weave", "peers.json");
    this.hostNameFile = config.hostNameFile ?? join(dirname(this.identityPath), "hostName.json");
    this.hostName = config.hostName ?? hostname();
    this.endpoint = undefined;
    this.starting = undefined;
    this.trustedPeers = new Set();
    this.peerLifetimes = new Map();
    this.pendingRevocations = new Set();
    this.revoking = new Map();
    this.peerTickets = new Map();
    this.hostStates = new Map();
    this.remoteSessionStates = new Map();
    this.listeners = new Set();
    this.recentMessages = new Map();
    // In-flight accept task -> AbortController, so close() can abort and await them.
    this.inbound = new Map();
    this.saveTail = Promise.resolve();
    this.closed = false;
    this.lifetime = new AbortController();
    this.routes = new DeviceRoutes({ seed: () => this.#secretKey(), trusted: id => this.trustedPeers.has(id),
      signal: this.lifetime.signal, maxConcurrent: config.maxConcurrentInbound ?? 64,
      receive: (id, message, signal) => this.#incoming(id, message, signal), save: () => this.#savePeers() });
    this.ready = this.#loadPeers(config.trustedPeers ?? []).then(() => this.#loadHostName());
  }
  start() {
    if (this.closed) return Promise.reject(new Error("dsh-weave transport is closed"));
    if (this.endpoint) return Promise.resolve(this.endpoint);
    // The guard must run synchronously: a caller must never pass the check and
    // then await while another caller binds a second endpoint.
    if (!this.starting) this.starting = this.#start().catch((error) => { this.starting = undefined; throw error; });
    return this.starting;
  }
  async #start() {
    await this.ready;
    if (this.closed) throw new Error("dsh-weave transport is closed");
    const builder = Endpoint.builder();
    builder.applyN0(); builder.alpns([ALPN_BYTES]);
    if (this.config.relayMode === "disabled") builder.relayMode(RelayMode.disabled());
    builder.secretKey(await this.#secretKey());
    const endpoint = await builder.bind();
    if (this.closed) { await endpoint.close(); throw new Error("dsh-weave transport closed while starting"); }
    this.endpoint = endpoint; void this.#acceptLoop(); return endpoint;
  }
  async #loadHostName() {
    try {
      const saved = JSON.parse(await readFile(this.hostNameFile, "utf8"));
      if (typeof saved?.hostName === "string" && saved.hostName.trim()) this.hostName = saved.hostName.trim();
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  /** Rename this machine (what paired devices show). Only the local name is ever editable. */
  async setHostName(value) {
    const hostName = typeof value === "string" ? value.trim() : "";
    if (!hostName || hostName.length > 80 || /[\u0000-\u001f\u007f]/.test(hostName)) throw new Error("hostName must be 1-80 printable characters");
    await this.ready;
    await mkdir(dirname(this.hostNameFile), { recursive: true, mode: 0o700 });
    await chmod(dirname(this.hostNameFile), 0o700);
    const temporary = `${this.hostNameFile}.${crypto.randomUUID()}.tmp`;
    await writeFile(temporary, `${JSON.stringify({ version: 1, hostName })}\n`, { encoding: "utf8", mode: 0o600 });
    await rename(temporary, this.hostNameFile); await chmod(this.hostNameFile, 0o600);
    this.hostName = hostName;
    return { hostName };
  }
  #secretKey() { return this.#seed ??= this.#loadSeed(); }
  async #loadSeed() {
    if (Array.isArray(this.config.secretKey) && this.config.secretKey.length === 32) return this.config.secretKey;
    if (this.config.persistIdentity === false) return SecretKey.generate().toBytes();
    let saved;
    try {
      saved = JSON.parse(await readFile(this.identityPath, "utf8"));
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    if (saved !== undefined) {
      if (!Array.isArray(saved?.secretKey) || saved.secretKey.length !== 32 || !saved.secretKey.every((byte) => Number.isInteger(byte) && byte >= 0 && byte <= 255)) {
        throw new Error(`dsh-weave identity ${this.identityPath} is invalid: expected 32 secret-key bytes; delete that file only to create a new peer identity`);
      }
      await chmod(dirname(this.identityPath), 0o700); await chmod(this.identityPath, 0o600);
      return saved.secretKey;
    }
    const secretKey = SecretKey.generate().toBytes();
    await mkdir(dirname(this.identityPath), { recursive: true, mode: 0o700 });
    await chmod(dirname(this.identityPath), 0o700);
    const temporary = `${this.identityPath}.${crypto.randomUUID()}.tmp`;
    await writeFile(temporary, `${JSON.stringify({ version: 1, secretKey })}\n`, { encoding: "utf8", mode: 0o600 });
    await rename(temporary, this.identityPath); await chmod(this.identityPath, 0o600);
    return secretKey;
  }
  async #loadPeers(configuredPeers) {
    for (const peerId of configuredPeers) if (typeof peerId === "string" && peerId) this.trustedPeers.add(peerId);
    if (this.config.persistPeers === false) return;
    let saved;
    try {
      saved = JSON.parse(await readFile(this.peersPath, "utf8"));
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
      return;
    }
    if (Array.isArray(saved?.peerIds)) for (const peerId of saved.peerIds) if (typeof peerId === "string" && peerId) this.trustedPeers.add(peerId);
    if (Array.isArray(saved?.pendingRevocations)) for (const id of saved.pendingRevocations) if (typeof id === "string") this.pendingRevocations.add(id);
    if (Array.isArray(saved?.tickets)) for (const entry of saved.tickets) {
      if (!entry || typeof entry.peerId !== "string" || typeof entry.ticket !== "string") continue;
      try {
        const ticketPeer = EndpointTicket.fromString(entry.ticket).endpointAddr().id().toString();
        if (ticketPeer !== entry.peerId) continue;
        this.trustedPeers.add(entry.peerId); this.peerTickets.set(entry.peerId, entry.ticket);
      } catch {
        // A malformed persisted ticket leaves the peer trusted but unaddressed: it stays
        // in `trustedPeers` above only when the entry named a peer id, and pairing again
        // writes a fresh ticket from the Weave settings page.
      }
    }
    this.routes.restore(saved?.routes, this.peerTickets);
    if (!this.closed && (this.routes.config.lan || this.routes.config.tailscale)) {
      await this.routes.configure(this.routes.config, false).catch(() => { this.routes.error = "Direct routes unavailable"; });
    }
    // Re-hardening an already readable file is best effort: a filesystem that
    // rejects chmod must not abort startup.
    try { await chmod(dirname(this.peersPath), 0o700); await chmod(this.peersPath, 0o600); } catch {}
  }
  async #savePeers() {
    if (this.config.persistPeers === false) return;
    const save = this.saveTail.then(async () => {
      await mkdir(dirname(this.peersPath), { recursive: true, mode: 0o700 });
      await chmod(dirname(this.peersPath), 0o700);
      const temporary = `${this.peersPath}.${crypto.randomUUID()}.tmp`;
      await writeFile(temporary, `${JSON.stringify({ version: 2, peerIds: this.peers(), tickets: this.endpoints(), routes: this.routes.snapshot(), pendingRevocations: [...this.pendingRevocations] })}\n`, { encoding: "utf8", mode: 0o600 });
      await rename(temporary, this.peersPath); await chmod(this.peersPath, 0o600);
    });
    this.saveTail = save.catch(() => {});
    return save;
  }
  async close() {
    this.closed = true;
    this.lifetime.abort();
    await this.routes.close();
    this.starting = undefined;
    const endpoint = this.endpoint;
    this.endpoint = undefined;
    for (const controller of this.inbound.values()) controller.abort();
    if (endpoint && !endpoint.isClosed()) await endpoint.close();
    if (this.inbound.size) {
      let timer;
      await Promise.race([
        Promise.allSettled([...this.inbound.keys()]),
        new Promise((resolve) => { timer = setTimeout(resolve, this.config.shutdownTimeoutMs ?? 1_000); timer.unref?.(); })
      ]).finally(() => clearTimeout(timer));
    }
    this.inbound.clear();
    this.peerLifetimes.clear();
    this.sessionPolicy = undefined;
    this.recentMessages.clear();
    this.hostStates.clear();
    this.remoteSessionStates.clear();
  }
  async ticket() { return EndpointTicket.fromAddr((await this.start()).addr()).toString(); }
  async teamIdentity() {
    // Signing is local: no network interface or relay is needed to post offline.
    if (this.closed) throw new Error("dsh-weave transport is closed");
    const key = SecretKey.fromBytes(await this.#secretKey());
    this.lifetime.signal.throwIfAborted();
    return Object.freeze({
      id: key.public().toString(),
      sign: (payload) => {
        this.lifetime.signal.throwIfAborted();
        return key.sign(teamBytes(payload)).toString();
      },
    });
  }
  verifyTeam(peerId, payload, signature) {
    if (typeof peerId !== "string" || !/^[0-9a-f]{64}$/.test(peerId) || typeof signature !== "string" || !/^[0-9a-f]{128}$/.test(signature)) return false;
    try {
      EndpointId.fromString(peerId).verify(teamBytes(payload), Signature.fromBytes([...Buffer.from(signature, "hex")]));
      return true;
    } catch { return false; }
  }
  async pairCode() {
    const ticket = await this.ticket();
    return pairingCode(await this.#secretKey(), ticket, this.routes.local);
  }
  async configureRoutes(settings) {
    await this.ready;
    if (![settings?.lan, settings?.tailscale, settings?.bonjour].every(v => typeof v === 'boolean') || (settings.bonjour && !settings.lan)) throw new Error('invalid route configuration');
    return this.routes.configure(settings);
  }
  async trustDirect({ hostId, address, port }) {
    await this.ready;
    const route = privateRoute({ address, port }, 'manual');
    if (!this.routes.allowed(route)) throw new Error(`enable ${route.kind} before pairing`);
    return this.#trust({ hostId:deviceId(hostId), routes:[route] });
  }
  async trust(input) {
    await this.ready;
    return this.#trust(parsePairing(input, ticket => this.identify(ticket)));
  }
  async #trust({ hostId:id, ticket, routes }) {
    if (id === SecretKey.fromBytes(await this.#secretKey()).public().toString()) throw new Error('cannot pair this device with itself');
    if (this.pendingRevocations.has(id)) await this.#clearGrants(id);
    this.trustedPeers.add(id);
    if (ticket) this.peerTickets.set(id, ticket);
    this.routes.remember(id, routes, ticket);
    await this.#savePeers(); return id;
  }
  /** Chat owns grants. A stale effect disposer cannot unregister its replacement. */
  setSessionPolicy(list, clear, runDirect) {
    if (typeof list !== "function" || typeof clear !== "function") throw new TypeError("session policy requires list and clear callbacks");
    if (runDirect !== undefined && typeof runDirect !== 'function') throw new TypeError('invalid direct delivery guard');
    const policy = { list, clear, runDirect };
    this.sessionPolicy = policy;
    return () => { if (this.sessionPolicy === policy) this.sessionPolicy = undefined; };
  }
  async #sessionGrants(peerId, signal) {
    const policy = this.sessionPolicy;
    const grants = new Map();
    if (!policy || !this.trustedPeers.has(peerId) || this.pendingRevocations.has(peerId)) return grants;
    const rows = await withSignal(policy.list(peerId), signal);
    if (policy !== this.sessionPolicy || !Array.isArray(rows) || !this.trustedPeers.has(peerId)) return grants;
    for (const row of rows) {
      if (typeof row?.sessionId === "string" && (row.access === "read" || row.access === "send")) grants.set(row.sessionId, row.access);
    }
    return grants;
  }
  // Persist the revocation before invoking the other plugin. If Chat is absent
  // or its write fails, retry before accepting this peer under a policy again.
  async #clearGrants(peerId) {
    if (this.revoking.has(peerId)) return this.revoking.get(peerId);
    const policy = this.sessionPolicy;
    if (!policy) return;
    const clearing = Promise.resolve().then(() => policy.clear(peerId)).then(async () => {
      this.pendingRevocations.delete(peerId);
      await this.#savePeers();
    }).finally(() => this.revoking.delete(peerId));
    this.revoking.set(peerId, clearing);
    await clearing;
  }
  async untrust(peerId) {
    await this.ready;
    if (typeof peerId !== "string" || !peerId) throw new Error("a peer id is required");
    const removed = this.trustedPeers.delete(peerId);
    this.routes.forget(peerId);
    this.peerTickets.delete(peerId); this.hostStates.delete(peerId);
    this.peerLifetimes.get(peerId)?.abort(); this.peerLifetimes.delete(peerId);
    this.#forgetSessionStates(peerId);
    for (const key of this.recentMessages.keys()) if (key.startsWith(`${peerId}:`)) this.recentMessages.delete(key);
    if (removed) this.pendingRevocations.add(peerId);
    await this.#savePeers();
    if (this.pendingRevocations.has(peerId)) await this.#clearGrants(peerId);
    return removed;
  }
  #forgetSessionStates(peerId) {
    for (const key of this.remoteSessionStates.keys()) if (key.startsWith(`${peerId}:`)) this.remoteSessionStates.delete(key);
  }
  /** Parse a legacy endpoint ticket without changing trust. Migration use only. */
  identify(ticket) { return EndpointTicket.fromString(ticket).endpointAddr().id().toString(); }
  peers() { return [...this.trustedPeers].sort(); }
  endpoints() { return [...this.peerTickets].map(([peerId, ticket]) => ({ peerId, ticket })).sort((a, b) => a.peerId.localeCompare(b.peerId)); }
  hosts() { return this.peers().map(hostId => {
    const routes = this.routes.routes(hostId).map(({kind, active, latencyMs}) => ({kind, active, latencyMs}));
    return { hostId, routes, addressKnown: routes.length > 0, state: routes.length ? this.hostStates.get(hostId) ?? 'unknown' : 'unpaired' };
  }); }
  sessionStatus(hostId, sessionId) {
    const hostState = this.hostStates.get(hostId) ?? "unknown";
    if (hostState === "offline") return { sessionId: String(sessionId), state: "host-offline", live: false };
    const state = this.remoteSessionStates.get(`${hostId}:${sessionId}`) ?? "unknown";
    return { sessionId: String(sessionId), state, live: state === "idle" || state === "running" };
  }
  subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  async sendTo({ hostId, from, to, text, id = crypto.randomUUID(), timeoutMs = this.config.acknowledgementTimeoutMs ?? 10_000, signal }) {
    signal = AbortSignal.any([this.lifetime.signal, ...(signal ? [signal] : [])]);
    await withSignal(this.ready, signal);
    signal.throwIfAborted();
    const ticket = this.peerTickets.get(hostId);
    if (!this.trustedPeers.has(hostId) || !this.routes.routes(hostId).length) throw new Error(`trusted host ${hostId} has no current endpoint ticket or direct route; pair it again in Weave settings`);
    if (!this.peerLifetimes.has(hostId)) this.peerLifetimes.set(hostId,new AbortController());
    signal = AbortSignal.any([signal,this.peerLifetimes.get(hostId).signal]);
    const frame = { kind:'dsh-weave/message', version:1, id, from, to, text };
    if (![id, from, to, text].every(v => typeof v === 'string' && v.trim()) || encode(frame).length > MAX_FRAME_BYTES) throw new Error('invalid or oversized Weave frame');
    const previousState = this.hostStates.get(hostId);
    this.hostStates.set(hostId, "connecting");
    try {
      const result = await this.routes.send(hostId, frame, signal, timeoutMs, guard => this.send({ ticket, from, to, text, id, timeoutMs, signal:guard }));
      signal.throwIfAborted();
      this.hostStates.set(hostId, "online");
      return result;
    } catch (error) {
      if (!this.closed && this.trustedPeers.has(hostId)) this.hostStates.set(hostId, signal.aborted ? (previousState ?? "unknown") : "offline");
      throw error;
    }
  }
  async sessionCatalog() { return this.#catalog(); }
  async #catalog(peerId, signal) {
    const grants = peerId === undefined ? undefined : await this.#sessionGrants(peerId, signal);
    if (grants?.size === 0) return { hostName: this.hostName, workspaces: [] };
    const agents = this.ctx?.get?.("agents") ?? this.ctx?.agents;
    const sessions = this.ctx?.get?.("sessions") ?? this.ctx?.sessions;
    const persistence = this.ctx?.get?.("sessionPersistence") ?? this.ctx?.sessionPersistence;
    const titles = this.ctx?.get?.("sessionTitle") ?? this.ctx?.sessionTitle;
    const registry = this.ctx?.get?.("workspaceRegistry") ?? this.ctx?.workspaceRegistry;
    const archived = new Set(registry?.archivedSessionIds ?? []);
    const live = new Map((sessions?.list?.() ?? []).map((session) => [String(session.id), session]));
    const liveAgents = new Map((agents?.list?.() ?? []).map((agent) => [String(agent.id), agent]));
    const snapshots = persistence ? await persistence.list() : [...live.values()].map((session) => session.header);
    const headers = snapshots.map((snapshot) => snapshot.header ?? snapshot);
    const items = [];
    for (const header of headers ?? []) {
      const id = String(header.id); const active = live.get(id);
      signal?.throwIfAborted();
      if (archived.has(id) || (grants && !grants.has(id))) continue;
      let title = active ? titles?.get?.(active)?.title : undefined;
      let updatedAt = header.createdAt ?? 0;
      if (!title && persistence) {
        try {
          let events;
          if (typeof persistence.inspect === "function") {
            events = (await persistence.inspect(header.id)).events;
          } else {
            const handle = await persistence.open(header.id, "read");
            try { events = (await handle.read()).events; }
            finally { await handle.close(); }
          }
          title = [...events].reverse().find((event) => event.type === "session/title")?.data?.title;
          updatedAt = events.at(-1)?.time ?? updatedAt;
        } catch {
          // A listing row still belongs to the catalog without a readable title or
          // timestamp: this peer's log is unreadable, which the row shows as `offline`.
        }
      }
      const activeAgent = liveAgents.get(id);
      items.push({ id, title: title || id, state: activeAgent?.status ?? "offline", running: Boolean(activeAgent), updatedAt, ...(grants && { access: grants.get(id) }) });
    }
    // Cold title reads can outlive a policy change. Never disclose a row
    // revoked while the catalog was being assembled.
    const current = grants && items.length ? await this.#sessionGrants(peerId, signal) : undefined;
    const sessionsById = new Map();
    for (const session of items) {
      if (current && !current.has(session.id)) continue;
      if (current) session.access = current.get(session.id);
      sessionsById.set(session.id, session);
    }
    const workspaces = (registry?.list?.() ?? []).filter((workspace) => workspace.archived !== true).map((workspace) => ({
      id: String(workspace.id), title: String(workspace.title),
      sessions: workspace.sessionIds.map((id) => sessionsById.get(String(id))).filter(Boolean)
    })).filter((workspace) => workspace.sessions.length > 0);
    return { hostName: this.hostName, workspaces };
  }
  async remoteSessions(timeoutMs = 3_000, { signal } = {}) {
    signal?.throwIfAborted();
    const catalogs = await Promise.all(this.peers().map(async peerId => {
      try {
        const sent = await this.sendTo({ hostId: peerId, from: "weave-session-catalog", to: SYSTEM_TARGET, text: JSON.stringify({ kind: "session.catalog" }), timeoutMs, signal });
        if (!this.trustedPeers.has(peerId) || !sent?.result || !Array.isArray(sent.result.workspaces)) return undefined;
        this.#forgetSessionStates(peerId);
        for (const workspace of sent.result.workspaces) for (const session of workspace.sessions ?? []) this.remoteSessionStates.set(`${peerId}:${session.id}`, session.state ?? (session.running ? "idle" : "offline"));
        return { hostId: peerId, hostName: String(sent.result.hostName || peerId.slice(0, 8)), state: "online", workspaces: sent.result.workspaces };
      } catch { signal?.throwIfAborted(); return undefined; }
    }));
    return catalogs.filter(Boolean);
  }
  async send({ ticket, from, to, text, id = crypto.randomUUID(), timeoutMs = this.config.acknowledgementTimeoutMs ?? 10_000, signal }) {
    if (typeof text !== "string" || text.trim() === "") throw new Error("dsh-weave text must not be empty");
    const deadline = new AbortController();
    signal = AbortSignal.any([this.lifetime.signal, deadline.signal, ...(signal ? [signal] : [])]);
    signal.throwIfAborted();
    const frame = encode({ kind: "dsh-weave/message", version: 1, id, from, to, text });
    if (frame.length > MAX_FRAME_BYTES) throw new Error("dsh-weave request exceeds 64 KiB");
    const timer = setTimeout(() => deadline.abort(new Error(`dsh-weave acknowledgement timed out after ${timeoutMs}ms`)), timeoutMs);
    timer.unref?.();
    let connection, writing = false;
    const close = () => connection?.close(0n, []);
    signal.addEventListener("abort", close, { once: true });
    try {
      const endpoint = await withSignal(this.start(), signal);
      signal.throwIfAborted();
      const address = EndpointTicket.fromString(ticket).endpointAddr(); const peerId = address.id().toString();
      if (!this.trustedPeers.has(peerId)) throw new Error(`peer ${peerId} is not trusted; call trust(ticket) first`);
      await withSignal(endpoint.connect(address, ALPN_BYTES).then((connected) => {
        connection = connected;
        if (signal.aborted) close();
      }), signal);
      signal.throwIfAborted();
      const stream = await withSignal(connection.openBi(), signal);
      signal.throwIfAborted();
      writing = true;
      await withSignal(stream.send.writeAll(frame), signal);
      await withSignal(stream.send.finish(), signal);
      const acknowledgement = decode(await withSignal(stream.recv.readToEnd(MAX_FRAME_BYTES), signal));
      signal.throwIfAborted();
      if (acknowledgement?.ok !== true || acknowledgement.id !== id) throw new Error(acknowledgement?.error ?? "peer rejected message");
      return { id, peerId, delivered: true, result: acknowledgement.result };
    } catch (error) {
      if (!writing && !signal.aborted && error instanceof Error) error.preflight = true;
      throw error;
    } finally { clearTimeout(timer); signal.removeEventListener("abort", close); close(); }
  }
  async #acceptLoop() {
    const endpoint = this.endpoint; if (!endpoint) return;
    try { while (!endpoint.isClosed()) {
      const maximum = this.config.maxConcurrentInbound ?? 64;
      if (this.inbound.size >= maximum) await Promise.race(this.inbound.keys());
      const incoming = await endpoint.acceptNext(); if (!incoming) return;
      const controller = new AbortController();
      const task = this.#accept(incoming, controller.signal).finally(() => this.inbound.delete(task));
      this.inbound.set(task, controller);
    } }
    catch (error) { if (!endpoint.isClosed()) console.warn("dsh-weave accept loop stopped", error); }
  }
  async #accept(incoming, signal) {
    let connection; let stream; let messageId;
    try {
      connection = await (await incoming.accept()).connect();
      const disconnected = new AbortController();
      connection.closed().then(() => disconnected.abort(), () => disconnected.abort());
      signal = AbortSignal.any([signal, disconnected.signal]);
      const peerId = connection.remoteId().toString(); stream = await connection.acceptBi();
      if (signal.aborted) return;
      if (!this.trustedPeers.has(peerId)) throw new Error(`peer ${peerId} is not trusted`);
      const message = decode(await stream.recv.readToEnd(MAX_FRAME_BYTES));
      messageId = message?.id;
      const result = await this.#incoming(peerId, message, signal);
      if (signal.aborted) return;
      const ack = encode({ ok: true, id: message.id, result });
      if (ack.length > MAX_FRAME_BYTES) throw new Error("dsh-weave acknowledgement exceeds 64 KiB");
      await stream.send.writeAll(ack); await stream.send.finish();
    } catch (error) {
      if (signal.aborted) return;
      this.ctx?.logger?.warn?.("dsh-weave rejected incoming frame", error);
      if (stream && typeof messageId === "string") {
        try { await stream.send.writeAll(encode({ ok: false, id: messageId, error: String(error?.message ?? error) })); await stream.send.finish(); }
        catch {
          // The failure ack is best effort: the peer already lost this stream, so there
          // is no second channel on which the rejection could be reported.
        }
      }
    }
    finally {
      if (connection) {
        // QUIC discards unread stream data when a connection closes, so let the
        // peer read the acknowledgement and close first. The wait is bounded so
        // a peer that never closes cannot hold an inbound slot forever.
        if (!signal.aborted) {
          // Only the fact that the peer closed matters here, not its close reason.
          const peerClosed = connection.closed().catch(() => undefined);
          let closeTimer;
          await withSignal(Promise.race([
            peerClosed,
            new Promise((resolve) => { closeTimer = setTimeout(resolve, this.config.acknowledgementTimeoutMs ?? 10_000); closeTimer.unref?.(); }),
          ]), signal).catch(() => {}).finally(() => clearTimeout(closeTimer));
        }
        connection.close(0n, []);
      }
    }
  }
  async #incoming(peerId, message, signal) {
    if (!this.trustedPeers.has(peerId)) throw new Error('untrusted peer');
    if (!this.peerLifetimes.has(peerId)) this.peerLifetimes.set(peerId, new AbortController());
    signal = AbortSignal.any([signal, this.lifetime.signal, this.peerLifetimes.get(peerId).signal]);
    if (message?.kind !== 'dsh-weave/message' || message.version !== 1 || ![message.id, message.from, message.to, message.text].every(value => typeof value === 'string' && value)) throw new Error('invalid dsh-weave frame');
    signal.throwIfAborted();
    if (this.pendingRevocations.has(peerId)) await this.#clearGrants(peerId);
    this.hostStates.set(peerId, 'online');
    const result = await this.#receive(Object.freeze({ ...message, peerId, receivedAt:Date.now() }), signal);
    signal.throwIfAborted();
    return result;
  }
  async #receive(message, signal) {
    signal.throwIfAborted();
    let payload;
    try { payload = JSON.parse(message.text); } catch { /* Ordinary messages need not be JSON. */ }
    // Team owns durable event identity. Every retry must re-check current membership.
    if (message.to === TEAM_TARGET) {
      if (payload?.kind !== "sync" && payload?.kind !== "invite") throw new Error("invalid Team request");
      return (await this.#dispatch(message, signal)).result;
    }
    // Reads must always consult current authorization, even on an id retry.
    // Neither their results nor in-flight reads belong in the delivery cache.
    if (message.to === SYSTEM_TARGET && payload?.kind === "session.catalog") {
      return this.#catalog(message.peerId, signal);
    }
    if (payload?.kind === "session.history" || payload?.kind === "room.read" || payload?.kind === "session.catalog") {
      return (await this.#dispatch(message, signal)).result;
    }
    // Legacy Chat sends one id to several members via the same protocol target.
    const scope = [payload?.kind, payload?.roomId, payload?.recipient, payload?.sessionId].map((value) => typeof value === "string" ? value : null);
    const key = `${message.peerId}:${JSON.stringify([message.to, message.id, ...scope])}`;
    this.#evictRecentMessages();
    const cached = this.recentMessages.get(key);
    if (cached) {
      const outcome = await withSignal(cached, signal);
      if (outcome.bridge) await this.#requireSend(message, signal);
      return outcome.result;
    }
    const processing = this.#dispatch(message, signal);
    this.recentMessages.set(key, processing);
    try {
      const outcome = await processing;
      if (this.recentMessages.get(key) === processing) this.recentMessages.set(key, { ...outcome, settledAt: Date.now() });
      this.#evictRecentMessages();
      return outcome.result;
    } catch (error) {
      if (this.recentMessages.get(key) === processing) this.recentMessages.delete(key);
      throw error;
    }
  }
  #evictRecentMessages() {
    const now = Date.now();
    for (const [key, entry] of this.recentMessages) {
      if (typeof entry.then === "function") continue;
      if (now - entry.settledAt >= (this.config.recentMessageTtlMs ?? DEFAULT_RECENT_MESSAGE_TTL_MS)) this.recentMessages.delete(key);
    }
    const limit = this.config.recentMessageLimit ?? 10_000;
    while (this.recentMessages.size > limit) {
      const next = this.recentMessages.entries().next().value;
      if (!next || typeof next[1].then === "function") return;
      this.recentMessages.delete(next[0]);
    }
  }
  async #requireSend(message, signal) {
    const grants = await this.#sessionGrants(message.peerId, signal);
    signal.throwIfAborted();
    if (grants.get(message.to) !== "send") throw new Error("session send access denied");
  }
  async #dispatch(received, signal) {
      signal?.throwIfAborted();
      const message = received;
      let claimed = false; let result;
      for (const listener of this.listeners) {
        signal?.throwIfAborted();
        const outcome = await withSignal(listener(received, { signal }), signal);
        if (outcome === true) claimed = true;
        else if (outcome && typeof outcome === "object" && outcome.claimed === true) { claimed = true; result = outcome.result; }
      }
      if (claimed) return { result };
      if (message.to === TEAM_TARGET) throw new Error("no handler claimed Team request");
      const bridge = typeof this.ctx?.get === "function" ? this.ctx.get("dshBridge") : this.ctx?.dshBridge;
      if (!bridge) throw new Error(`no handler claimed Weave target ${message.to} and dsh-bridge is unavailable`);
      const policy = this.sessionPolicy;
      await this.#requireSend(message, signal);
      if (!policy || policy !== this.sessionPolicy) throw new Error('session send access denied');
      const deliver = guard => bridge.deliverExternal(`weave:${message.peerId}:${message.from}`, message.to, message.text, { id: message.id, transport: 'weave', signal: guard });
      if (policy.runDirect) await policy.runDirect(message.peerId, message.to, signal, deliver);
      else await deliver(signal);
      return { bridge: true };
  }
}

/**
 * Build the `/api/dsh-weave` endpoint handler over one transport.
 * @param weave - the transport the settings card reads and mutates.
 * @returns the handler answering one decoded settings request.
 */
export function createWeaveHandler(weave) {
  return async (endpoint, payload) => {
    if (endpoint === 'routes') { await weave.ready; return { ok:true, value:weave.routes.status() }; }
    if (endpoint === 'configureRoutes') return { ok:true, value:await weave.configureRoutes(payload?.args) };
    if (endpoint === 'pairCode') return { ok:true, value:await weave.pairCode() };
    if (endpoint === 'trustDirect') return { ok:true, value:{peerId:await weave.trustDirect(payload?.args)} };
    if (endpoint === "ticket") return { ok: true, value: { ticket: await weave.ticket() } };
    if (endpoint === "peers") return { ok: true, value: { peers: weave.peers() } };
    if (endpoint === "endpoints") return { ok: true, value: { endpoints: weave.hosts() } };
    if (endpoint === "status") return { ok: true, value: { relayMode: weave.config.relayMode ?? "default", peerCount: weave.peers().length } };
    if (endpoint === "trust") return { ok: true, value: { peerId: await weave.trust(payload?.args?.ticket) } };
    if (endpoint === "untrust") return { ok: true, value: { removed: await weave.untrust(payload?.args?.peerId) } };
    if (endpoint === "hostName") { await weave.ready; return { ok: true, value: { hostName: weave.hostName } }; }
    if (endpoint === "setHostName") return { ok: true, value: await weave.setHostName(payload?.args?.hostName) };
    throw new Error(`unknown dsh-weave endpoint: ${endpoint}`);
  };
}

/** JSON response carrying one RPC result envelope. */
function envelopeResponse(envelope) {
  return new Response(JSON.stringify(envelope), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}

/** One RPC failure envelope; the shape the settings card reads. */
function failure(code, message) {
  return { ok: false, error: { code, message, details: {} } };
}

/**
 * Answer one settings-card POST.
 *
 * Connection's `/api` route has already applied the browser fence, so this only
 * has to decode the envelope, dispatch the endpoint, and always answer 200 with
 * an RPC result: a thrown handler would surface in the browser as an opaque
 * transport failure instead of a message a human can act on.
 * @param handler - the endpoint handler.
 * @param request - the incoming request.
 * @returns the response carrying the RPC result.
 */
export async function handleWeaveRequest(handler, request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return envelopeResponse(failure("bad-request", "request body is not JSON"));
  }
  const endpoint = payload?.endpoint;
  if (typeof endpoint !== "string" || endpoint === "") {
    return envelopeResponse(failure("bad-request", "endpoint must be a non-empty string"));
  }
  try {
    return envelopeResponse(await handler(endpoint, payload));
  } catch (error) {
    return envelopeResponse(failure("internal", error?.message ?? String(error)));
  }
}

export function apply(ctx, config) {
  const weave = new DshWeaveTransport(ctx, config);
  // This must be a Cordis service, rather than a plain accessor.  Consumers
  // such as dsh-chat use inject(["dshWeave"]) so their protocol listeners
  // are active even when no UI has been opened yet.
  ctx.provide("dshWeave", weave);
  const handler = createWeaveHandler(weave);
  // The settings route lives under `/api`, the one prefix Connection mounts and
  // fences for the browser: a per-plugin `connection.rpc.handle("/dsh-weave")`
  // produces no reachable route here and falls through to the static carrier's
  // 405.  Tickets include live addressing information and must not be recovered
  // from an old room record after an endpoint restart.
  ctx.inject(["connection"], (connectionCtx) => {
    connectionCtx.effect(() => connectionCtx.connection.fetch.register({
      path: "/api/dsh-weave",
      methods: ["POST"],
      requestBody: "buffered",
      fetch: (request) => handleWeaveRequest(handler, request)
    }), "dsh-weave: settings route");
  });
  // Embedded inside dsh-chat: keep the Chat tool surface unchanged unless asked.
  if (config?.tools === false) {
    ctx.effect(() => async () => weave.close(), "dsh-weave.transport");
    return;
  }
  ctx.tools.register(defineTool({
    name: "weave_ticket",
    description: "Create the local DSH Weave Iroh ticket for an out-of-band peer pairing.",
    parameters: {},
    output: { schema: { type: "object", additionalProperties: false, properties: { ticket: { type: "string", required: true } } }, render: (_args, value) => [{ type: "text", text: value.ticket }] },
    async execute() { return { ticket: await weave.ticket() }; }
  }));
  ctx.tools.register(defineTool({
    name: "weave_trust",
    description: "Explicitly trust a DSH Weave peer ticket before sending that node a message.",
    parameters: { ticket: { type: "string", required: true, description: "The peer's Iroh endpoint ticket received out of band." } },
    output: { schema: { type: "object", additionalProperties: false, properties: { peerId: { type: "string", required: true } } }, render: (_args, value) => [{ type: "text", text: `Trusted ${value.peerId}` }] },
    async execute(args) { return { peerId: await weave.trust(args.ticket) }; }
  }));
  ctx.tools.register(defineTool({
    name: "weave_peers",
    description: "List trusted DSH Weave peer identities in this host.",
    parameters: {},
    output: { schema: { type: "array", items: { type: "string" } }, render: (_args, value) => [{ type: "text", text: value.join("\n") || "No trusted peers." }] },
    async execute() { return weave.peers(); }
  }));
  ctx.effect(() => async () => weave.close(), "dsh-weave.transport");
}
