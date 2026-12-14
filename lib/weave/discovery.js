import { createSocket } from "node:dgram";
import { BlockList, isIP } from "node:net";
import { networkInterfaces } from "node:os";
import packet from "dns-packet";

const LAN = new BlockList();
LAN.addSubnet("10.0.0.0", 8);
LAN.addSubnet("172.16.0.0", 12);
LAN.addSubnet("192.168.0.0", 16);
const TAIL = new BlockList();
TAIL.addSubnet("100.64.0.0", 10);
TAIL.addSubnet("fd7a:115c:a1e0::", 48, "ipv6");

/** Parse literals only. Classification is a routing hint, never a trust decision. */
export function routeKind(address) {
  if (typeof address !== "string" || address.includes("%")) return;
  const family = isIP(address);
  if (family === 4) {
    if (LAN.check(address)) return "lan";
    if (TAIL.check(address)) return "tailscale";
  } else if (family === 6 && !address.includes(".") && /^fd7a:/i.test(address) && TAIL.check(address, "ipv6")) return "tailscale";
}

function candidates(interfaces) {
  const result = new Map();
  for (const [name, rows] of Object.entries(interfaces)) {
    if (/^(lo\d*$|loopback|docker|br-|bridge|veth|virbr|vmnet|vboxnet|cni|podman|awdl|llw|vethernet)|docker|virtualbox|vmware/i.test(name)) continue;
    for (const row of rows ?? []) {
      const { address, internal, netmask } = row;
      const kind = routeKind(address);
      if (internal || !kind || (kind === "lan" && /^(utun|tun|tap|wg|tailscale|ppp)/i.test(name))) continue;
      result.set(address, { kind, netmask });
    }
  }
  return result;
}

export function localRoutes(interfaces = networkInterfaces()) {
  return Array.from(candidates(interfaces), ([address, { kind }]) => ({ kind, address }));
}

const GROUP = "224.0.0.251";
const PORT = 5353;
const SERVICE = "_dsh-weave._tcp.local";
const validId = id => typeof id === "string" && /^[0-9a-f]{64}$/.test(id);
const validPort = port => Number.isInteger(port) && port > 0 && port <= 65535;
const names = id => ({ instance: `${id.slice(0, 24)}.${SERVICE}`, target: `weave-${id.slice(0, 24)}.local` });
const ipv4 = value => value.split(".").reduce((n, octet) => (n << 8) | Number(octet), 0);

function subnet(address, netmask) {
  if (isIP(netmask) !== 4) return;
  const mask = ipv4(netmask), hostMask = ~mask >>> 0;
  if (!mask || (hostMask & (hostMask + 1))) return;
  const network = ipv4(address) & mask;
  return source => {
    const ip = ipv4(source);
    return (ip & mask) === network && (hostMask <= 1 || (ip !== network && ip !== (network | hostMask)));
  };
}

function announcement(id, { address, port }) {
  const { instance, target } = names(id);
  return packet.encode({
    type: "response", flags: packet.AUTHORITATIVE_ANSWER,
    answers: [{ name: SERVICE, type: "PTR", ttl: 120, data: instance }],
    additionals: [
      { name: instance, type: "TXT", ttl: 120, data: [Buffer.from(`id=${id}`)] },
      { name: instance, type: "SRV", ttl: 120, data: { port, target, weight: 0, priority: 0 } },
      { name: target, type: "A", ttl: 120, data: address }
    ]
  });
}

// Only consume our complete, single-datagram DNS-SD profile. Never resolve a
// supplied hostname, combine records across packets, or dial an indirect IP.
function hint(reply, source, self) {
  const records = [...reply.answers, ...reply.additionals].filter(r => r.ttl > 0 && r.class === "IN");
  const has = (name, type, data) => records.some(r => r.name === name && r.type === type && r.data === data);
  for (const txt of records) {
    if (txt.type !== "TXT" || txt.data.length !== 1) continue;
    const field = txt.data[0].toString("utf8");
    const peerId = field.slice(3);
    if (!field.startsWith("id=") || !validId(peerId) || peerId === self) continue;
    const { instance, target } = names(peerId);
    if (txt.name !== instance || !has(SERVICE, "PTR", instance) || !has(target, "A", source)) continue;
    const srv = records.find(r => r.type === "SRV" && r.name === instance && r.data.target === target);
    if (validPort(srv?.data.port)) return { peerId, kind: "lan", address: source, port: srv.data.port };
  }
}

/** Opt-in LAN discovery only. Callers must authenticate peerId on the transport. */
export function startBonjour({ id, routes, onRoute, onError = () => {} }, io = { networkInterfaces, createSocket }) {
  if (!validId(id) || typeof onRoute !== "function" || !Array.isArray(routes)) throw new TypeError("invalid Bonjour configuration");
  const interfaces = io.networkInterfaces();
  const local = candidates(interfaces);
  const own = new Set(Object.values(interfaces).flat().map(row => row?.address));
  const listeners = new Map();
  const query = packet.encode({ type: "query", questions: [{ type: "PTR", name: SERVICE }] });
  for (const { kind, address, port } of routes) {
    const row = local.get(address);
    if (kind !== "lan" || row?.kind !== "lan" || !validPort(port) || listeners.has(address)) continue;
    const contains = subnet(address, row.netmask);
    if (!contains) continue;
    const response = announcement(id, { address, port });
    let socket, timer, stopped = false, lastReply = 0;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      listeners.delete(address);
      try { socket?.close(); } catch (error) { if (error.code !== "ERR_SOCKET_DGRAM_NOT_RUNNING") onError(error); }
    };
    const fail = error => { if (!stopped) { stop(); onError(error); } };
    const send = bytes => {
      if (stopped) return;
      try { socket.send(bytes, PORT, GROUP, error => { if (error) fail(error); }); }
      catch (error) { fail(error); }
    };
    const publish = () => { lastReply = Date.now(); send(response); send(query); };
    try {
      socket = io.createSocket({ type: "udp4", reuseAddr: true });
      listeners.set(address, stop);
      socket.on("error", fail);
      socket.on("message", (bytes, remote) => {
        const source = remote.address;
        if (stopped || remote.port !== PORT || own.has(source) || routeKind(source) !== "lan" || !contains(source)) return;
        if (bytes.length < 12 || bytes.length > 4096) return;
        // Bound record counts before the decoder allocates its arrays.
        if ([4, 6, 8, 10].some(offset => bytes.readUInt16BE(offset) > 64)) return;
        let dns;
        try { dns = packet.decode(bytes); } catch { return; }
        if (dns.type === "query") {
          if (Date.now() - lastReply >= 1000 && dns.questions.some(q => q.name.toLowerCase() === SERVICE && ["PTR", "ANY"].includes(q.type))) {
            lastReply = Date.now(); send(response);
          }
          return;
        }
        const route = hint(dns, source, id);
        if (route) {
          try { Promise.resolve(onRoute(route)).catch(onError); } catch (error) { onError(error); }
        }
      });
      socket.bind(PORT, () => {
        if (stopped) return;
        try {
          socket.setMulticastInterface(address);
          socket.setMulticastTTL(255);
          socket.addMembership(GROUP, address);
          socket.unref();
          timer = setInterval(publish, 60_000);
          timer.unref();
          publish();
        } catch (error) { fail(error); }
      });
    } catch (error) { fail(error); }
  }
  return () => { for (const stop of listeners.values()) stop(); };
}
