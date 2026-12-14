import assert from "node:assert/strict";
import { once } from "node:events";
import { chmodSync, mkdtempSync, statSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { Worker } from "node:worker_threads";
import { TeamDB } from "../lib/team-db.js";

function fixture(t) {
  const file = join(mkdtempSync(join(tmpdir(), "team-ledger-")), "private", "teams.db");
  const open = () => {
    const db = new TeamDB(file);
    t.after(() => db.close());
    return db;
  };
  return { file, open };
}

test("private database, WAL and SHM; tighten existing modes, reject symlinks", t => {
  const { file, open } = fixture(t);
  const db = open();
  db.saveRoom({ id: "one" });
  const mode = path => statSync(path).mode & 0o777;
  assert.equal(mode(dirname(file)), 0o700);
  for (const suffix of ["", "-wal", "-shm"]) assert.equal(mode(file + suffix), 0o600);
  db.close(); chmodSync(file, 0o644);
  open().close(); assert.equal(mode(file), 0o600);
  const alias = `${file}.alias`;
  symlinkSync(file, alias);
  assert.throws(() => new TeamDB(alias));
});

test("restart preserves signed payloads, local ordering, clocks, sync progress and delivery claims", t => {
  const { open } = fixture(t);
  let db = open();
  assert.equal(db.room("one"), undefined);
  assert.equal(db.last("one"), 0); assert.equal(db.maxClock("one"), 0);
  const room = { id: "one", name: "团队", members: [{ id: "alice", alias: "小红" }] };
  db.saveRoom({ id: "one" }); db.saveRoom(room); db.saveRoom({ id: "two" });
  const entries = [
    { id: "z", clock: 4, signed: { body: "hello", signature: "abc", nested: [null, "✔"] } },
    { id: "b", clock: 4 }, { id: "c", clock: 1 }, { id: "d", clock: 3 }
  ];
  for (const event of entries) {
    assert.equal(db.append("one", event), true);
    assert.equal(db.append("one", { ...event, clock: 12 }), false);
  }
  assert.equal(db.append("two", entries[0]), true);
  assert.equal(db.cursor("one", "p"), 0); assert.equal(db.ack("one", "p"), 0);
  db.setCursor("one", "p", 2); db.setAck("one", "p", 1);
  db.setCursor("one", "q", 3); db.setAck("two", "p", 7);
  assert.equal(db.claim("one", "z", "alice"), true);
  db.close(); db = open();
  assert.deepEqual(db.rooms(), [room, { id: "two" }]);
  assert.deepEqual(db.room("one"), room);
  assert.equal(db.last("one"), 4); assert.equal(db.last("two"), 1);
  assert.equal(db.maxClock("one"), 4);
  assert.deepEqual(db.events("one"), entries.map((event, i) => ({ seq: i + 1, event })));
  assert.deepEqual(db.events("one", 2, 1), [{ seq: 3, event: entries[2] }]);
  assert.deepEqual(db.recent("one", 3), [entries[3], entries[1], entries[0]]);
  assert.equal(db.cursor("one", "p"), 2); assert.equal(db.ack("one", "p"), 1);
  db.setCursor("one", "p", 0); assert.equal(db.ack("one", "p"), 1);
  db.setAck("one", "p", 0); assert.equal(db.cursor("one", "p"), 0);
  assert.equal(db.ack("one", "p"), 0); assert.equal(db.cursor("one", "q"), 3);
  assert.equal(db.ack("two", "p"), 7);
  assert.equal(db.claim("one", "z", "alice"), false);
  assert.equal(db.claim("one", "z", "bob"), true);
  assert.equal(db.claim("two", "z", "alice"), true);
});

test("transactions rollback all effects; savepoints isolate nested failures", t => {
  const db = fixture(t).open();
  const write = () => {
    db.saveRoom({ id: "a" }); db.append("a", { id: "b", clock: 1 });
    db.claim("a", "b", "s"); db.setCursor("a", "p", 1); db.setAck("a", "p", 2);
    throw new Error("rollback");
  };
  assert.throws(() => db.transaction(write), /rollback/);
  assert.deepEqual(db.rooms(), []); assert.deepEqual(db.events("a"), []);
  assert.equal(db.cursor("a", "p"), 0); assert.equal(db.ack("a", "p"), 0);
  assert.equal(db.transaction(() => {
    db.saveRoom({ id: "outer" });
    assert.throws(() => db.transaction(write), /rollback/);
    assert.throws(() => db.maintenance(), /idle/);
    return db.claim("a", "b", "s");
  }), true);
  assert.deepEqual(db.rooms(), [{ id: "outer" }]);
  assert.throws(() => db.transaction(async () => {}), /synchronous/);
  assert.throws(() => db.transaction(() => { db.saveRoom({ id: "bad" }); return Promise.resolve(); }), /synchronous/);
  assert.equal(db.room("bad"), undefined);
  assert.throws(() => db.append("a", { id: "b", clock: 1.1 }));
  assert.throws(() => db.setAck("a", "p", -1));
  assert.throws(() => db.events("a", 0, -1));
});

test("concurrent writers assign contiguous room-local sequences and claim once", async t => {
  const { file, open } = fixture(t);
  const db = open();
  const url = new URL("../lib/team-db.js", import.meta.url).href;
  const script = `
    import { parentPort, workerData } from 'node:worker_threads';
    import { TeamDB } from ${JSON.stringify(url)};
    const db = new TeamDB(workerData.file);
    parentPort.postMessage('ready');
    parentPort.once('message', () => {
      let won = 0;
      for (let i=0; i<24; i++) {
        db.append('r', {id:'shared'+i,clock:i});
        db.append('r', {id:workerData.prefix+i,clock:i});
        won += Number(db.claim('r','shared'+i,'agent'));
      }
      db.close(); parentPort.postMessage(won);
    });`;
  const workers = ["x", "y"].map(prefix => {
    const worker = new Worker(new URL(`data:text/javascript,${encodeURIComponent(script)}`), { workerData: { file, prefix } });
    t.after(() => worker.terminate());
    return worker;
  });
  await Promise.all(workers.map(worker => once(worker, "message")));
  const results = await Promise.all(workers.map(async worker => {
    worker.postMessage("go");
    const [won] = await once(worker, "message");
    return won;
  }));
  assert.equal(results[0] + results[1], 24);
  assert.deepEqual(db.events("r").map(item => item.seq), Array.from({ length: 72 }, (_, i) => i + 1));
  assert.equal(new Set(db.recent("r").map(item => item.id)).size, 72);
});

test("incremental vacuum honors threshold, page budget and busy writer, releasing actual disk space", t => {
  const { file, open } = fixture(t);
  const db = open();
  db.saveRoom({ id: "big", padding: "x".repeat(1024 * 1024) });
  db.maintenance();
  const size = statSync(file).size;
  db.saveRoom({ id: "big" });
  const idle = db.maintenance({ minFreePages: 10000 });
  assert.equal(idle.autoVacuum, 2); assert.equal(idle.needsOfflineVacuum, false);
  assert.equal(idle.reclaimedPages, 0); assert.ok(idle.freeBefore > 64);
  assert.throws(() => db.maintenance({ maxPages: 0 }));
  assert.throws(() => db.maintenance({ maxPages: 1025 }));
  const other = open();
  other.transaction(() => {
    const result = db.maintenance();
    assert.equal(result.busy, true);
    assert.equal(result.reclaimedPages, 0);
  });
  const batch = db.maintenance({ maxPages: 4 });
  assert.equal(batch.reclaimedPages, 4);
  assert.equal(batch.freeBefore - batch.freeAfter, 4);
  assert.ok(batch.pagesAfter < batch.pagesBefore);
  assert.equal(batch.checkpoint.busy, 0);
  assert.equal(batch.checkpoint.log, batch.checkpoint.checkpointed);
  assert.ok(statSync(file).size < size);
  assert.equal(db.maintenance({ minFreePages: 1, maxPages: 1024 }).freeAfter, 0);
  assert.deepEqual(db.room("big"), { id: "big" });
});

test("opening old files without pointer maps never triggers a full vacuum", t => {
  const path = join(mkdtempSync(join(tmpdir(), "team-legacy-")), "old.db");
  const legacy = new DatabaseSync(path);
  legacy.exec("PRAGMA auto_vacuum=NONE; CREATE TABLE old(a); INSERT INTO old VALUES(zeroblob(524288)); DELETE FROM old;");
  legacy.close();
  const db = new TeamDB(path);
  t.after(() => db.close());
  const stats = db.maintenance({ minFreePages: 1 });
  assert.equal(stats.autoVacuum, 0); assert.equal(stats.needsOfflineVacuum, true);
  assert.ok(stats.freeBefore > 10); assert.equal(stats.freeBefore, stats.freeAfter);
  assert.equal(stats.pagesBefore, stats.pagesAfter);
});
