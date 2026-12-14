import { constants, createPrivateKey, createPublicKey, randomBytes, sign } from "node:crypto";
import { isIP } from "node:net";
import { connect, createSecureContext, createServer } from "node:tls";

const ALPN = "dsh-weave/direct/1";
const READY = 1;
const MAX_BYTES = 64 * 1024;
const HANDSHAKE_MS = 5_000;
const decoder = new TextDecoder("utf-8", { fatal: true });
const hex = value => Buffer.from(value, "hex");
const spkiPrefix = hex("302a300506032b6570032100");

// Minimal, fixed-schema Ed25519 X.509 v3 (RFC 8410). No file, external
// process, hostname, CA or serial-derived identity is involved. TLS proves
// possession; only the trusted raw public key identifies the peer.
function sequence(...parts) {
  const body = Buffer.concat(parts);
  const n = body.length;
  if (n > 255) throw new RangeError("invalid direct certificate size");
  return Buffer.concat([Buffer.from(n < 128 ? [0x30, n] : [0x30, 0x81, n]), body]);
}

function credentials(seed) {
  if (!(seed instanceof Uint8Array || Array.isArray(seed)) || seed.length !== 32) throw new TypeError("expected a 32-byte device seed");
  for (const byte of seed) if (!Number.isInteger(byte) || byte < 0 || byte > 255) throw new TypeError("invalid device seed");
  const der = Buffer.alloc(48);
  hex("302e020100300506032b657004220420").copy(der);
  der.set(seed, 16);
  let key;
  try { key = createPrivateKey({ key: der, type: "pkcs8", format: "der" }); }
  finally { der.fill(0); }
  const algorithm = hex("300506032b6570");
  const name = hex("300e310c300a06035504030c03445348"); // CN=DSH
  const validity = sequence(Buffer.from("\x17\x0d200101000000Z\x17\x0d491231235959Z"));
  const serial = randomBytes(16);
  serial[0] = (serial[0] & 0x7f) || 1;
  const tbs = sequence(hex("a0030201020210"), serial, algorithm, name, validity, name,
    createPublicKey(key).export({ type: "spki", format: "der" }));
  const certificate = sequence(tbs, algorithm, hex("034100"), sign(null, tbs, key));
  const cert = `-----BEGIN CERTIFICATE-----\n${certificate.toString("base64")}\n-----END CERTIFICATE-----\n`;
  // Node's TLS API requires PEM, not a private KeyObject. Keep the durable
  // reference as a native handle; clear the transient PEM after each import.
  return make => {
    const pem = Buffer.from(key.export({ type: "pkcs8", format: "pem" }));
    try { return make({ cert, key: pem, minVersion: "TLSv1.3", maxVersion: "TLSv1.3", secureOptions: constants.SSL_OP_NO_TICKET }); }
    finally { pem.fill(0); }
  };
}

function identify(socket) {
  const key = socket.getPeerX509Certificate()?.publicKey;
  if (socket.alpnProtocol !== ALPN || socket.isSessionReused() || key?.asymmetricKeyType !== "ed25519") throw new Error("direct device authentication failed");
  const spki = key.export({ type: "spki", format: "der" });
  if (spki.length !== spkiPrefix.length + 32 || !spki.subarray(0, spkiPrefix.length).equals(spkiPrefix)) throw new Error("invalid direct public key");
  return spki.subarray(spkiPrefix.length).toString("hex");
}

function validateEndpoint(address, port, listen) {
  const family = isIP(address);
  const normalized = family === 6 ? new URL(`http://[${address.split("%")[0]}]`).hostname : address;
  if (!family || ["0.0.0.0", "[::]", "[::ffff:0:0]"].includes(normalized)) throw new TypeError("direct requires an explicit IP address");
  if (!Number.isInteger(port) || port < (listen ? 0 : 1) || port > 65535) throw new TypeError("invalid direct port");
}

function validMessage(m) {
  return m?.kind === "dsh-weave/message" && m.version === 1 && [m.id, m.from, m.to, m.text].every(v => typeof v === "string" && v.length > 0);
}

function encode(message) {
  const body = Buffer.from(JSON.stringify(message));
  if (body.length > MAX_BYTES) throw new RangeError("direct frame exceeds 64 KiB");
  const size = Buffer.alloc(4);
  size.writeUInt32BE(body.length);
  return Buffer.concat([size, body]);
}

// Each connection carries exactly one request and one reply. The size is
// checked before allocating the body; TLS records need not align with frames.
function readFrame(socket, accept, fail) {
  let buffer = Buffer.alloc(4), offset = 0, header = true, done = false;
  socket.on("data", chunk => {
    try {
      while (chunk.length) {
        if (done) throw new Error("unexpected extra direct data");
        const n = chunk.copy(buffer, offset);
        chunk = chunk.subarray(n);
        offset += n;
        if (offset !== buffer.length) continue;
        if (header) {
          const length = buffer.readUInt32BE();
          if (!length || length > MAX_BYTES) throw new Error("invalid direct frame length");
          buffer = Buffer.alloc(length); offset = 0; header = false;
        } else {
          done = true;
          if (chunk.length) throw new Error("unexpected extra direct data");
          accept(JSON.parse(decoder.decode(buffer)));
        }
      }
    } catch (error) { fail(error); }
  });
}

export class DirectTransport {
  #withCredentials;
  #context;
  #trusted;
  #receive;
  #max;
  #servers = new Set();
  #incoming = new Set();
  #outgoing = new Set();
  #lifetime = new AbortController();
  #closing;

  constructor({ seed, trusted, receive, maxConcurrent = 64 }) {
    if (typeof trusted !== "function" || typeof receive !== "function") throw new TypeError("expected trust and receive callbacks");
    if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1) throw new RangeError("invalid direct concurrency limit");
    this.#withCredentials = credentials(seed);
    this.#context = this.#withCredentials(createSecureContext);
    this.#trusted = trusted; this.#receive = receive; this.#max = maxConcurrent;
  }

  async listen({ address, port = 0 }) {
    this.#lifetime.signal.throwIfAborted();
    validateEndpoint(address, port, true);
    // The certificate is self-signed: replace CA checks on BOTH sides with
    // mandatory device-key verification before any application frame is sent.
    const server = this.#withCredentials(options => createServer({ ...options, ALPNProtocols: [ALPN], requestCert: true, rejectUnauthorized: false, handshakeTimeout: HANDSHAKE_MS }, socket => this.#accept(socket)));
    this.#servers.add(server);
    server.on("connection", raw => {
      if (this.#lifetime.signal.aborted || this.#incoming.size >= this.#max) return raw.destroy();
      this.#incoming.add(raw);
      raw.once("close", () => this.#incoming.delete(raw));
    });
    return new Promise((resolve, reject) => {
      server.once("close", () => { this.#servers.delete(server); reject(new Error("direct listener closed")); });
      server.on("error", error => { server.close(); reject(error); });
      server.listen({ host: address, port, exclusive: true }, () => {
        if (this.#lifetime.signal.aborted) return server.close();
        resolve({ address, port: server.address().port });
      });
    });
  }

  #accept(socket) {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, this.#lifetime.signal]);
    const stop = () => { controller.abort(); socket.destroy(); };
    socket.once("error", stop); socket.once("end", stop); socket.once("close", stop);
    const timer = setTimeout(stop, HANDSHAKE_MS);
    socket.once("close", () => clearTimeout(timer));
    try {
      const peerId = identify(socket);
      if (signal.aborted || this.#trusted(peerId) !== true) return stop();
      readFrame(socket, message => {
        if (!validMessage(message) || signal.aborted || this.#trusted(peerId) !== true) return stop();
        clearTimeout(timer);
        socket.setTimeout(125_000, stop);
        const { id } = message;
        const reply = async () => {
          let bytes;
          try {
            const result = await this.#receive(peerId, message, signal);
            bytes = encode({ ok: true, id, result });
          } catch (error) {
            bytes = encode({ ok: false, id, error: String(error?.message ?? "direct request failed").slice(0, 512) });
          }
          if (signal.aborted || this.#trusted(peerId) !== true) return stop();
          socket.end(bytes);
        };
        void reply().catch(stop);
      }, stop);
      socket.write(Buffer.from([READY]));
    } catch { stop(); }
  }

  async send({ address, port, peerId, message, signal, timeoutMs = 10_000, connectTimeoutMs = HANDSHAKE_MS }) {
    validateEndpoint(address, port, false);
    this.#lifetime.signal.throwIfAborted();
    signal?.throwIfAborted();
    if (!/^[0-9a-f]{64}$/.test(peerId) || this.#trusted(peerId) !== true) throw new Error("direct peer is not trusted");
    if (!validMessage(message)) throw new TypeError("invalid dsh-weave frame");
    for (const ms of [timeoutMs, connectTimeoutMs]) if (!Number.isInteger(ms) || ms < 1 || ms > 2_147_483_647) throw new RangeError("invalid direct timeout");
    const { id } = message;
    const frame = encode(message);
    if (this.#outgoing.size >= this.#max) throw Object.assign(new Error("direct concurrency limit"), { preflight: true });
    const cancel = signal ? AbortSignal.any([signal, this.#lifetime.signal]) : this.#lifetime.signal;
    let sent = false;
    try {
      return await new Promise((resolve, reject) => {
        const socket = connect({ host: address, port, secureContext: this.#context, ALPNProtocols: [ALPN], rejectUnauthorized: false });
        this.#outgoing.add(socket);
        let settled = false;
        const finish = (error, ack) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer); clearTimeout(handshake);
          cancel.removeEventListener("abort", abort);
          this.#outgoing.delete(socket);
          socket.destroy();
          if (error) reject(error); else resolve(ack);
        };
        const abort = () => finish(cancel.reason ?? new Error("direct request aborted"));
        const timer = setTimeout(() => finish(new Error("direct acknowledgement timed out")), timeoutMs);
        const handshake = setTimeout(() => finish(new Error("direct handshake timed out")), connectTimeoutMs);
        cancel.addEventListener("abort", abort, { once: true });
        socket.on("error", finish);
        socket.once("close", () => finish(new Error("direct peer disconnected")));
        socket.once("secureConnect", () => {
          try {
            if (identify(socket) !== peerId) throw new Error("direct peer identity mismatch");
            socket.once("data", ready => {
              try {
                if (settled) return;
                if (ready.length !== 1 || ready[0] !== READY || this.#trusted(peerId) !== true) throw new Error("direct handshake rejected");
                clearTimeout(handshake);
                readFrame(socket, ack => {
                  if (ack?.id !== id || typeof ack.ok !== "boolean" || (!ack.ok && typeof ack.error !== "string")) throw new Error("invalid direct acknowledgement");
                  if (this.#trusted(peerId) !== true) throw new Error("direct trust revoked");
                  finish(null, ack);
                }, finish);
                sent = true; // From this point the remote effect may have happened.
                socket.write(frame);
              } catch (error) { finish(error); }
            });
          } catch (error) { finish(error); }
        });
      });
    } catch (error) {
      cancel.throwIfAborted();
      if (!sent) throw Object.assign(new Error(error?.message ?? "direct connection failed", { cause: error }), { preflight: true, code: error?.code });
      throw error;
    }
  }

  async close() {
    if (!this.#closing) {
      this.#lifetime.abort(new Error("direct transport closed"));
      this.#withCredentials = this.#context = undefined;
      for (const socket of this.#incoming) socket.destroy();
      this.#closing = Promise.all([...this.#servers].map(server => new Promise(resolve => server.close(() => resolve()))));
    }
    await this.#closing;
  }
}
