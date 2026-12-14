import { EndpointId, SecretKey, Signature } from '@number0/iroh';
import { DeviceRouter } from './router.js';
import { DirectTransport } from './direct.js';
import { localRoutes, routeKind, startBonjour } from './discovery.js';

const PREFIX = 'dsh-connect:1:';
const flags = ({ lan, tailscale, bonjour } = {}) => ({ lan:lan === true, tailscale:tailscale === true, bonjour:lan === true && bonjour === true });
const signedBytes = body => [...Buffer.from(`dsh-connect/pair/1\0${JSON.stringify(body)}`)];
export const deviceId = id => {
  if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id)) throw new Error('expected a full device public key');
  EndpointId.fromString(id);
  return id;
};
export function privateRoute({ address, port }, source) {
  const kind = typeof address === 'string' && routeKind(address);
  if (!kind || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('expected a private LAN or Tailscale IP and valid port');
  return { kind, address, port, source };
}
export function pairingCode(seed, ticket, local) {
  const key = SecretKey.fromBytes(seed);
  const body = { hostId:key.public().toString(), ticket, routes:local.map(({address,port}) => ({address,port})) };
  const signature = key.sign(signedBytes(body)).toString();
  return { hostId:body.hostId, code:PREFIX + Buffer.from(JSON.stringify({body,signature})).toString('base64url') };
}
export function parsePairing(input, identify) {
  if (typeof input !== 'string' || input.length > 32768) throw new Error('invalid pairing input');
  if (!input.startsWith(PREFIX)) return { hostId:identify(input), ticket:input, routes:[] };
  try {
    const { body, signature } = JSON.parse(Buffer.from(input.slice(PREFIX.length), 'base64url').toString());
    const hostId = deviceId(body.hostId);
    if (!/^[0-9a-f]{128}$/.test(signature) || identify(body.ticket) !== hostId || !Array.isArray(body.routes) || body.routes.length > 32) throw new Error();
    EndpointId.fromString(hostId).verify(signedBytes(body), Signature.fromBytes([...Buffer.from(signature,'hex')]));
    return { hostId, ticket:body.ticket, routes:body.routes.map(r => privateRoute(r,'pair')) };
  } catch { throw new Error('invalid signed device pairing code'); }
}

// Device identity is always a pinned public key. Addresses (including DNS-SD
// records) are replaceable hints and never grant membership or Session access.
export class DeviceRoutes {
  constructor({ seed, trusted, receive, signal, maxConcurrent, save }) {
    Object.assign(this, { trusted, receive, signal, maxConcurrent, save });
    this.#seed = seed;
    this.router = new DeviceRouter();
    this.config = flags();
    this.local = [];
    this.discovered = new Map();
    this.serial = Promise.resolve();
    this.ports = {};
  }
  #seed;
  restore(saved, tickets) {
    for (const id of tickets.keys()) this.router.add(id, { kind:'iroh', source:'ticket' });
    for (const entry of saved?.direct ?? []) {
      try {
        if (this.trusted(entry.hostId)) this.router.add(deviceId(entry.hostId), privateRoute(entry, entry.source === 'manual' ? 'manual' : 'pair'));
      } catch { /* skip a malformed address, never infer trust */ }
    }
    this.config = flags(saved?.config);
    this.ports = saved?.ports ?? {};
    this.savedPorts = this.ports;
  }
  snapshot() {
    const direct = this.router.peers().filter(this.trusted).flatMap(hostId => this.router.routes(hostId)
      .filter(r => ['manual','pair'].includes(r.source)).map(({ address, port, source }) => ({ hostId,address,port,source })));
    return { direct, config:this.config, ports:this.ports };
  }
  status() {
    for (const [id, r] of this.discovered) if (r.expiresAt <= Date.now()) this.discovered.delete(id);
    const discovered = [...this.discovered.values()].filter(r => !this.trusted(r.hostId)).map(({hostId,address,port}) => ({hostId,address,port}));
    return { ...this.config, local:this.local, discovered, error:this.error };
  }
  allowed(route) { return route.kind === 'iroh' || (this.config[route.kind] && Boolean(this.direct)); }
  routes(id) { return this.router.routes(id).filter(r => this.allowed(r)); }
  remember(id, routes, ticket) {
    if (ticket) this.router.add(id, { kind:'iroh', source:'ticket' });
    for (const route of routes) this.router.add(id, route);
    const found = this.discovered.get(id);
    if (found && found.expiresAt > Date.now()) this.router.add(id, found);
  }
  forget(id) { this.router.forget(id); this.discovered.delete(id); }
  async stop() {
    clearInterval(this.timer);
    this.stopBonjour?.(); this.stopBonjour = undefined;
    this.discovered.clear(); this.router.removeSource('bonjour');
    const direct = this.direct; this.direct = undefined; this.local = [];
    await direct?.close();
  }
  async close() { await this.serial; await this.stop(); }
  configure(next, persist = true) {
    const job = this.serial.then(async () => {
      this.signal.throwIfAborted();
      await this.stop();
      this.error = undefined;
      this.config = flags(next);
      if (this.config.lan || this.config.tailscale) {
        const seed = await this.#seed();
        const id = SecretKey.fromBytes(seed).public().toString();
        this.signal.throwIfAborted();
        this.direct = new DirectTransport({seed, trusted:this.trusted, receive:this.receive, maxConcurrent:this.maxConcurrent});
        const candidates = () => localRoutes().filter(r => this.config[r.kind]).slice(0,32);
        const interfaces = candidates();
        const previous = this.ports;
        this.ports = {};
        for (const {kind,address} of interfaces) {
          this.signal.throwIfAborted();
          const port = previous[address];
          try {
            const listener = await this.direct.listen({address, port:Number.isInteger(port) && port > 1023 && port <= 65535 ? port : 0});
            this.local.push({kind,address,port:listener.port}); this.ports[address] = listener.port;
          } catch { this.error = `Cannot listen on ${kind} interface`; }
        }
        const lan = this.local.filter(r => r.kind === 'lan');
        if (this.config.bonjour && lan.length) {
          const direct = this.direct;
          try {
            this.stopBonjour = startBonjour({ id, routes:lan, onRoute: hint => {
              if (this.signal.aborted || this.direct !== direct || hint.peerId === id) return;
              try {
                const hostId = deviceId(hint.peerId);
                const entry = { ...privateRoute(hint, 'bonjour'), hostId, expiresAt:Date.now()+90_000 };
                if (entry.kind !== 'lan') return;
                if (this.trusted(hostId)) this.router.add(hostId, entry);
                else if (this.discovered.size < 128 || this.discovered.has(hostId)) this.discovered.set(hostId,entry);
              } catch { /* Untrusted advertisements are not pairing operations. */ }
            }, onError: () => { if (this.direct === direct) this.error = 'Bonjour discovery unavailable'; } });
          } catch { this.error = 'Bonjour discovery unavailable'; }
        }
        this.timer = setInterval(() => {
          if (JSON.stringify(interfaces) !== JSON.stringify(candidates())) void this.configure(this.config).catch(() => {});
        }, 30000);
        this.timer.unref?.();
      }
      if (persist || JSON.stringify(this.ports) !== JSON.stringify(this.savedPorts)) {
        try { await this.save(); this.savedPorts = this.ports; }
        catch (err) { await this.stop(); this.config = flags(); throw err; }
      }
      return this.status();
    });
    this.serial = job.catch(() => {});
    return job;
  }
  async send(peerId, message, signal, timeoutMs, iroh) {
    const deadline = AbortSignal.timeout(timeoutMs);
    const guard = AbortSignal.any([signal, deadline]);
    return this.router.send(peerId, message, { signal:guard, allowed:route => this.allowed(route), attempt:async (route, frame, attemptSignal) => {
      if (!this.trusted(peerId)) throw new Error('peer no longer trusted');
      if (route.kind === 'iroh') return iroh(attemptSignal);
      const ack = await this.direct.send({ ...route, peerId, message:frame, signal:attemptSignal, timeoutMs, connectTimeoutMs:Math.min(800, Math.max(1, Math.floor(timeoutMs / 3))) });
      if (ack?.ok !== true || ack.id !== frame.id) throw new Error(ack?.error ?? 'peer rejected direct message');
      return {id:frame.id, peerId, delivered:true, result:ack.result};
    } });
  }
}
