import { closeSync, constants, fchmodSync, fstatSync, mkdirSync, openSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS rooms (
    room TEXT PRIMARY KEY, body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS events (
    room TEXT NOT NULL, seq INTEGER NOT NULL, id TEXT NOT NULL,
    clock INTEGER NOT NULL, body TEXT NOT NULL,
    PRIMARY KEY (room, seq), UNIQUE (room, id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS timeline ON events(room, clock, id);
  CREATE TABLE IF NOT EXISTS progress (
    room TEXT NOT NULL, peer TEXT NOT NULL,
    cursor INTEGER NOT NULL DEFAULT 0, ack INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (room, peer)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS claims (
    room TEXT NOT NULL, event TEXT NOT NULL, session TEXT NOT NULL,
    PRIMARY KEY (room, event, session)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS deleted (
    room TEXT PRIMARY KEY, body TEXT NOT NULL
  ) STRICT;
`;

function key(value) {
  if (typeof value !== "string" || !value || value.includes("\0")) throw new TypeError("expected a nonempty identifier");
  return value;
}

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError("expected a nonnegative safe integer");
  return value;
}

function privateFile(path, create) {
  let fd;
  try {
    fd = openSync(path, constants.O_RDWR | constants.O_NOFOLLOW | (create ? constants.O_CREAT : 0), 0o600);
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1) throw new Error("expected a private regular database file");
    fchmodSync(fd, 0o600);
  } catch (error) {
    if (create || error.code !== "ENOENT") throw error;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/** Local durable replica. Sequence is local arrival order, never the signed Lamport clock. */
export class TeamDB {
  #db;
  #depth = 0;
  #statements = new Map();

  constructor(path) {
    const file = path === ":memory:" ? path : resolve(key(path));
    if (file !== ":memory:") {
      // Create with restricted permissions *before* opening SQLite, so new WAL
      // and SHM files inherit them too. Never chmod a supplied shared parent.
      mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
      privateFile(file, true);
      for (const suffix of ["-wal", "-shm", "-journal"]) privateFile(file + suffix, false);
    }
    const db = this.#db = new DatabaseSync(file);
    try {
      db.exec("PRAGMA busy_timeout=5000; PRAGMA trusted_schema=OFF;");
      // Pointer maps must be enabled before creating any table. An old file
      // without them stays usable; opening it must never rebuild the database.
      if (db.prepare("PRAGMA page_count").get().page_count === 0) db.exec("PRAGMA auto_vacuum=INCREMENTAL");
      db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
      this.transaction(() => db.exec(SCHEMA));
    } catch (error) { db.close(); throw error; }
  }

  close() {
    if (this.#depth) throw new Error("cannot close during a transaction");
    if (!this.#db) return;
    this.#statements.clear();
    this.#db.close();
    this.#db = undefined;
  }

  #sql(sql) {
    if (!this.#db) throw new Error("TeamDB is closed");
    if (!this.#statements.has(sql)) this.#statements.set(sql, this.#db.prepare(sql));
    return this.#statements.get(sql);
  }

  transaction(fn) {
    if (!this.#db) throw new Error("TeamDB is closed");
    if (typeof fn !== "function" || fn.constructor?.name === "AsyncFunction") throw new TypeError("transaction requires a synchronous function");
    const nested = this.#depth > 0, name = `team_${this.#depth}`;
    this.#db.exec(nested ? `SAVEPOINT ${name}` : "BEGIN IMMEDIATE");
    this.#depth++;
    try {
      const result = fn();
      if (typeof result?.then === "function") throw new TypeError("transaction must be synchronous");
      this.#db.exec(nested ? `RELEASE ${name}` : "COMMIT");
      return result;
    } catch (error) {
      if (this.#db.isTransaction !== false) this.#db.exec(nested ? `ROLLBACK TO ${name}; RELEASE ${name}` : "ROLLBACK");
      throw error;
    } finally { this.#depth--; }
  }

  rooms() { return this.#sql("SELECT body FROM rooms ORDER BY rowid").all().map(row => JSON.parse(row.body)); }
  room(roomId) {
    const row = this.#sql("SELECT body FROM rooms WHERE room=?").get(key(roomId));
    return row && JSON.parse(row.body);
  }
  saveRoom(room) {
    this.#sql("INSERT INTO rooms(room, body) VALUES(?, ?) ON CONFLICT(room) DO UPDATE SET body=excluded.body")
      .run(key(room.id), JSON.stringify(room));
  }

  append(roomId, event) {
    // One writer statement assigns the next per-room seq atomically across
    // connections. Duplicate delivery consumes no sequence number.
    const sql = `INSERT INTO events(room, seq, id, clock, body)
      VALUES(?, (SELECT COALESCE(MAX(seq),0)+1 FROM events WHERE room=?), ?, ?, ?)
      ON CONFLICT(room,id) DO NOTHING`;
    return this.#sql(sql).run(key(roomId), roomId, key(event.id), count(event.clock), JSON.stringify(event)).changes === 1;
  }
  events(roomId, after = 0, limit = 100) {
    return this.#sql("SELECT seq, body FROM events WHERE room=? AND seq>? ORDER BY seq LIMIT ?")
      .all(key(roomId), count(after), count(limit)).map(({ seq, body }) => ({ seq, event: JSON.parse(body) }));
  }
  last(roomId) { return this.#sql("SELECT MAX(seq) AS n FROM events WHERE room=?").get(key(roomId)).n ?? 0; }
  recent(roomId, limit = 100) {
    return this.#sql("SELECT body FROM events WHERE room=? ORDER BY clock DESC, id DESC LIMIT ?")
      .all(key(roomId), count(limit)).reverse().map(row => JSON.parse(row.body));
  }
  maxClock(roomId) { return this.#sql("SELECT MAX(clock) AS n FROM events WHERE room=?").get(key(roomId)).n ?? 0; }

  cursor(roomId, peerId) {
    return this.#sql("SELECT cursor FROM progress WHERE room=? AND peer=?").get(key(roomId), key(peerId))?.cursor ?? 0;
  }
  setCursor(roomId, peerId, seq) {
    this.#sql("INSERT INTO progress(room,peer,cursor) VALUES(?,?,?) ON CONFLICT(room,peer) DO UPDATE SET cursor=excluded.cursor")
      .run(key(roomId), key(peerId), count(seq));
  }
  ack(roomId, peerId) {
    return this.#sql("SELECT ack FROM progress WHERE room=? AND peer=?").get(key(roomId), key(peerId))?.ack ?? 0;
  }
  setAck(roomId, peerId, seq) {
    this.#sql("INSERT INTO progress(room,peer,ack) VALUES(?,?,?) ON CONFLICT(room,peer) DO UPDATE SET ack=excluded.ack")
      .run(key(roomId), key(peerId), count(seq));
  }
  claim(roomId, eventId, sessionId) {
    return this.#sql("INSERT INTO claims(room,event,session) VALUES(?,?,?) ON CONFLICT DO NOTHING")
      .run(key(roomId), key(eventId), key(sessionId)).changes === 1;
  }

  /** Drop every local trace of a deleted room; its signed tombstone is kept apart. */
  erase(roomId) {
    this.#sql("DELETE FROM claims WHERE room=?").run(key(roomId));
    this.#sql("DELETE FROM events WHERE room=?").run(key(roomId));
    this.#sql("DELETE FROM progress WHERE room=?").run(key(roomId));
    this.#sql("DELETE FROM rooms WHERE room=?").run(key(roomId));
  }
  tombstone(roomId) {
    const row = this.#sql("SELECT body FROM deleted WHERE room=?").get(key(roomId));
    return row && JSON.parse(row.body);
  }
  saveTombstone(roomId, body) {
    this.#sql("INSERT INTO deleted(room, body) VALUES(?, ?) ON CONFLICT(room) DO UPDATE SET body=excluded.body")
      .run(key(roomId), JSON.stringify(body));
  }
  tombstones() {
    return this.#sql("SELECT room FROM deleted ORDER BY rowid").all().map(row => row.room);
  }

  /** Idle only. Never purge events, wait for writers or run a full VACUUM.
   * Legacy databases need an explicit offline backup + auto_vacuum=INCREMENTAL
   * followed by VACUUM outside a transaction with space for a second copy.
   */
  maintenance({ minFreePages = 64, maxPages = 128 } = {}) {
    if (!this.#db || this.#depth) throw new Error("maintenance requires an open, idle database");
    count(minFreePages);
    if (count(maxPages) < 1 || maxPages > 1024) throw new RangeError("maxPages must be 1–1024");
    const db = this.#db;
    const stats = () => ({ ...db.prepare("PRAGMA page_count").get(), ...db.prepare("PRAGMA freelist_count").get() });
    db.exec("PRAGMA busy_timeout=0");
    try {
      const autoVacuum = db.prepare("PRAGMA auto_vacuum").get().auto_vacuum;
      const pageSize = db.prepare("PRAGMA page_size").get().page_size;
      const before = stats();
      let busy = false;
      if (autoVacuum === 2 && before.freelist_count > 0 && before.freelist_count >= minFreePages) {
        try { db.exec(`PRAGMA incremental_vacuum(${maxPages})`); }
        catch (error) {
          if ((error.errcode & 255) !== 5) throw error; // SQLITE_BUSY: retry on a later idle tick.
          busy = true;
        }
      }
      const after = stats();
      const checkpoint = { ...db.prepare("PRAGMA wal_checkpoint(PASSIVE)").get() };
      return { autoVacuum, needsOfflineVacuum: autoVacuum !== 2, pageSize, busy, checkpoint,
        pagesBefore: before.page_count, pagesAfter: after.page_count,
        freeBefore: before.freelist_count, freeAfter: after.freelist_count,
        reclaimedPages: Math.max(0, before.freelist_count - after.freelist_count) };
    } finally { db.exec("PRAGMA busy_timeout=5000"); }
  }
}
