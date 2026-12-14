// A peer is an authenticated identity supplied by the caller, never an address.
// Transport adapters own dialing, authentication, deadlines and ACK validation.
const PREFERENCE_MS = new Map([["lan", 0], ["tailscale", 12], ["iroh", 30]]);
const SOURCES = ["manual", "pair", "ticket", "bonjour"];

function descriptor({ kind, address, port, source, expiresAt }) {
  if (!PREFERENCE_MS.has(kind) || !SOURCES.includes(source)) throw new TypeError("unknown route kind or source");
  if (address !== undefined && (typeof address !== "string" || !address.trim())) throw new TypeError("invalid route address");
  if (port !== undefined && (!Number.isInteger(port) || port < 1 || port > 65535)) throw new TypeError("invalid route port");
  if (expiresAt !== undefined && !Number.isFinite(expiresAt)) throw new TypeError("invalid route expiry");
  const route = { kind, source };
  if (address !== undefined) route.address = address.trim();
  if (port !== undefined) route.port = port;
  if (expiresAt !== undefined) route.expiresAt = expiresAt;
  return route;
}

// Lower is better. A measured route should not oscillate against an unmeasured
// one for a few ms of jitter. Old failures age out even on an unused route.
function score(path, active, now) {
  const penalty = path.failures * 8 * Math.max(0, 1 - (now - path.retryAt) / 30_000);
  return PREFERENCE_MS.get(path.route.kind) + (path.latencyMs ?? 10) + penalty - (path === active ? 6 : 0);
}

export class DeviceRouter {
  #devices = new Map();
  #now;
  constructor({ now = Date.now } = {}) { this.#now = now; }

  add(peerId, route) {
    if (typeof peerId !== "string" || !peerId.trim()) throw new TypeError("a peer id is required");
    const item = descriptor(route);
    const key = JSON.stringify([item.kind, item.address, item.port]);
    const now = this.#now();
    const device = this.#live(peerId, now) ?? { paths: new Map(), lifetime: new AbortController() };
    const path = device.paths.get(key) ?? { key, sources: new Map(), failures: 0, retryAt: -Infinity };
    // Keep independent leases: withdrawing Bonjour must not remove a manual
    // path, and removing manual config may reveal a still-live discovery.
    path.sources.set(item.source, item);
    device.paths.set(key, path);
    this.#devices.set(peerId, device);
    this.#live(peerId, now);
  }

  forget(peerId) {
    const device = this.#devices.get(peerId);
    if (this.#devices.delete(peerId)) device.lifetime.abort(new Error("device forgotten"));
  }

  removeSource(source) {
    const now = this.#now();
    for (const [peerId, device] of this.#devices) {
      for (const path of device.paths.values()) path.sources.delete(source);
      this.#live(peerId, now);
    }
  }

  #live(peerId, now) {
    const device = this.#devices.get(peerId);
    if (!device) return;
    for (const path of device.paths.values()) {
      for (const [source, route] of path.sources) {
        if (route.expiresAt !== undefined && route.expiresAt <= now) path.sources.delete(source);
      }
      path.route = path.sources.get(SOURCES.find(source => path.sources.has(source)));
      if (!path.route) {
        if (device.active === path) device.active = undefined;
        device.paths.delete(path.key);
      }
    }
    if (device.paths.size) return device;
    this.#devices.delete(peerId);
  }

  peers() {
    const now = this.#now();
    return [...this.#devices.keys()].filter(id => this.#live(id, now)).sort();
  }

  routes(peerId) {
    const device = this.#live(peerId, this.#now());
    if (!device) return [];
    return [...device.paths.values()].map(path => ({
      ...path.route, active: path === device.active,
      ...(path.latencyMs === undefined ? {} : { latencyMs: Math.round(path.latencyMs) })
    }));
  }

  async send(peerId, message, { signal, allowed = () => true, attempt }) {
    signal?.throwIfAborted();
    const device = this.#live(peerId, this.#now());
    if (!device) throw new Error("no route for device");
    const guard = signal ? AbortSignal.any([signal, device.lifetime.signal]) : device.lifetime.signal;
    // Snapshot the path objects, not just keys. A replacement in a later
    // configuration is not an implicit authorization to retry this send.
    const remaining = new Set(device.paths.values());
    let failure;
    while (remaining.size) {
      guard.throwIfAborted();
      const start = this.#now();
      if (this.#live(peerId, start) !== device) break;
      const candidates = [...remaining].filter(path => device.paths.get(path.key) === path && allowed({ ...path.route }));
      guard.throwIfAborted();
      const ready = candidates.filter(path => path.retryAt <= start);
      // Do not hammer cooling routes on fallback. When all routes are cooling,
      // allow one probe on a new send so a lone transport can recover promptly.
      const path = ready.length
        ? ready.sort((a, b) => score(a, device.active, start) - score(b, device.active, start))[0]
        : !failure && candidates.sort((a, b) => a.retryAt - b.retryAt)[0];
      if (!path) break;
      remaining.delete(path);
      const source = path.route.source;
      const current = now => this.#live(peerId, now) === device && device.paths.get(path.key) === path && path.route.source === source;
      try {
        const ack = await attempt({ ...path.route }, message, guard);
        guard.throwIfAborted();
        const end = this.#now();
        if (current(end)) {
          const sample = Math.max(0, end - start);
          path.latencyMs = path.latencyMs === undefined ? sample : (3 * path.latencyMs + sample) / 4;
          path.failures = 0;
          path.retryAt = -Infinity;
          device.active = path;
        }
        return ack;
      } catch (error) {
        guard.throwIfAborted();
        // A missing ACK, application rejection or unknown error may follow a
        // write. Only the adapter can certify that no frame has been sent.
        if (error?.preflight !== true) throw error;
        failure = error;
        const end = this.#now();
        if (current(end)) {
          path.failures = Math.min(6, path.failures + 1);
          path.retryAt = end + Math.min(30_000, 1000 * 2 ** (path.failures - 1));
          if (device.active === path) device.active = undefined;
        }
      }
    }
    throw failure ?? new Error("no allowed route for device");
  }
}
