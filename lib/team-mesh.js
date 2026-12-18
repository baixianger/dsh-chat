import { createHash, randomUUID } from 'node:crypto';
import { TeamDB } from './team-db.js';

export const TEAM = 'dsh-team/1';
export const TEAM_AGENT_ALIAS = 'TeamAgent';
const human = id => `dsh-chat-room-${id}`;
const ref = member => member.kind === 'remote'
  ? `remote:${encodeURIComponent(member.hostId)}:${encodeURIComponent(member.sessionId)}`
  : `session:${encodeURIComponent(member.sessionId)}`;
const device = (room, member) => member.kind === 'remote' ? member.hostId : room.owner;
const peers = room => [...new Set([room.owner, ...room.members.map(m => device(room, m))])];
const local = (room, id) => room.members.filter(m => device(room, m) === id);
const memberOf = (room, id, sid) => local(room, id).find(m => m.sessionId === sid);
const floor = (room, id) => id === room.owner ? 1 : local(room, id)[0]?.since ?? Infinity;
const bytes = value => Buffer.byteLength(JSON.stringify(JSON.stringify(value)));
const cursor = value => Number.isSafeInteger(value) && value >= 0;
const digest = data => createHash('sha256').update(data).digest('hex');
const assert = (ok, message = 'invalid Team data') => { if (!ok) throw new Error(message); };
const domain = (kind, body) => JSON.stringify([kind, body]);
const eventId = body => digest(JSON.stringify([body.roomId, body.origin, body.message.id]));
const text = value => typeof value === 'string' && value.length > 0 && value.isWellFormed();
const fields = (obj, allowed) => Object.keys(obj).every(k => allowed.includes(k));
export function humanDetails(value) {
  const { avatar, name, deviceName } = value ?? {};
  assert(Number.isInteger(avatar) && avatar >= 0 && avatar < 16, 'avatar must be an integer from 0 to 15');
  for (const [label, v, limit] of [['name',name,80], ['deviceName',deviceName,255]]) {
    assert(typeof v === 'string' && v.isWellFormed() && v.length <= limit && !/[\p{Cc}\p{Bidi_Control}]/u.test(v), `invalid ${label}`);
  }
  return { avatar, name:name.trim(), deviceName:deviceName.trim() };
}
const validateMessage = (message, origin, imported) => {
  assert(fields(message, ['id','roomId','author','authorAlias','authorHostId','deviceId','human','text','mentions','sentAt','deliveries']));
  // Pre-profile messages lack both fields. New fields never override the signer.
  if (message.deviceId !== undefined) assert(message.deviceId === origin, 'Team device identity mismatch');
  if (message.human !== undefined) {
    assert(message.deviceId === origin && (message.author === human(message.roomId) || (imported && message.author === 'human')), 'invalid human sender');
    const details = humanDetails(message.human);
    assert(fields(message.human, Object.keys(details)) && details.deviceName && details.name === message.human.name && details.deviceName === message.human.deviceName);
  }
  assert([message.id,message.author,message.text].every(text) && message.id.length <= 128);
  assert(message.authorAlias === undefined || text(message.authorAlias));
  assert(cursor(message.sentAt) && message.sentAt <= 8640000000000000);
  assert(Array.isArray(message.mentions) && message.mentions.every(text));
  assert(Array.isArray(message.deliveries) && !message.deliveries.length);
};
const signed = (identity, kind, body) => ({ body, signature: identity.sign(domain(kind, body)) });
const verify = (weave, id, kind, record) => {
  assert(record?.body && weave.verifyTeam(id, domain(kind, record.body), record.signature), 'invalid Team signature');
  return record.body;
};

// Every device maintains its own append order. The wire cursor refers to that
// device's log, never a wall clock or the presentation order of the timeline.
export class TeamMesh {
  constructor({ path, weave, grant, wake, collision, signal, notify, warn, transcript }) {
    Object.assign(this, { path, weave, grant, wake, collision, signal, notify, warn, transcript });
    this.online = new Map();
    this.running = new Map();
    this.editing = new Set();
    this.lastActivity = Date.now();
  }
  open() {
    if (this.db) return;
    this.db = new TeamDB(this.path);
    this.timer = setInterval(() => {
      if (this.signal.aborted || !this.weave()?.teamIdentity) return;
      for (const { id, revoked } of this.db.rooms()) if (!revoked) this.kick(id);
    }, 15_000);
    this.timer.unref?.();
    this.vacuum = setInterval(() => {
      if (this.signal.aborted || this.running.size || this.editing.size || Date.now() - this.lastActivity < 5000) return;
      try { this.db.maintenance(); } catch (error) { this.warn(error); }
    }, 15 * 60_000 + 8000);
    this.vacuum.unref?.();
  }
  async close() {
    clearInterval(this.timer); clearInterval(this.vacuum);
    await Promise.allSettled([...this.running.values()]);
    this.db?.close();
  }
  async identity() {
    const transport = this.weave();
    assert(transport?.teamIdentity, 'distributed Teams require Weave 0.1.0-rc.19 or newer');
    const identity = await transport.teamIdentity();
    this.signal.throwIfAborted();
    return identity;
  }
  has(id) { return Boolean(this.db?.room(id)); }
  record(id) {
    const saved = this.db.room(id);
    assert(saved, 'unknown Team');
    return saved;
  }
  view(saved) {
    const { policy: { body: room }, self, revoked } = saved;
    const others = peers(room).filter(p => p !== self);
    const count = this.db.last(room.id);
    const sync = {
      revoked: Boolean(revoked), peers: others.length,
      pending: others.filter(p => this.db.ack(room.id, p) < count).length,
      connected: others.filter(p => Date.now() - this.online.get(`${room.id}:${p}`) < 45000).length
    };
    return { ...room, avatar: Number.isInteger(room.avatar) ? room.avatar : 2,
      self, distributed: true, messageCount: count, sync,
      ...(room.owner !== self ? { hostId: room.owner, links: local(room, self).map(({ sessionId }) => ({ sessionId })) } : {}) };
  }
  list() { return this.db.rooms().map(saved => this.view(saved)); }
  messages(id, limit) {
    return this.db.recent(id, Math.min(500, Math.max(1, Number(limit) || 100))).map(({body}) =>
      body.imported ? body.message : { ...body.message, deviceId:body.origin });
  }
  makePolicy(identity, room) {
    const policy = signed(identity, 'membership', room);
    assert(bytes(policy) < 16_000, 'Team roster exceeds the signed frame limit');
    return policy;
  }
  event(identity, room, message, clock, imported = false) {
    validateMessage(message, identity.id, imported);
    const entry = signed(identity, 'post', { roomId: room.id, origin: identity.id, revision: room.revision, clock, imported, message });
    assert(bytes(entry) < 24_000, 'Team message exceeds the signed frame limit');
    return { ...entry, id: eventId(entry.body), clock };
  }
  create({ id = randomUUID(), name, createdAt = Date.now(), avatar = 2, members = [], messages = [] }, identity) {
    assert(!this.has(id), 'Team already exists');
    assert(Number.isInteger(avatar) && avatar >= 0 && avatar < 16, 'invalid TeamAgent avatar');
    assert(members.every(m => m.kind === 'session'), 'add remote devices after creating the Team');
    const room = { id, owner: identity.id, name, createdAt, revision: 1, avatar,
      members: members.map(({ sessionId, alias, workspaceTitle }) => ({ kind:'session', sessionId, alias, workspaceTitle, joined: 1, since: 1 })) };
    const saved = { id, self: identity.id, policy: this.makePolicy(identity, room) };
    this.db.transaction(() => {
      this.db.saveRoom(saved);
      let clock = 0;
      for (const { id: mid, author, authorAlias, text, mentions, sentAt, deviceId, human:details } of messages) {
        const message = { id:mid, roomId:id, author, authorAlias, text, mentions: mentions ?? [], sentAt, deliveries: [] };
        // A migration signature attests to the import, not to the prior sender.
        if (deviceId === identity.id) {
          message.deviceId = deviceId;
          if (details && (author === human(id) || author === 'human')) message.human = details;
        }
        this.db.append(id, this.event(identity, room, message, ++clock, true));
      }
    });
    return this.view(saved);
  }
  async request(peer, payload, signal) {
    signal.throwIfAborted();
    const sent = await this.weave().sendTo({ hostId: peer, from: TEAM, to: TEAM, text: JSON.stringify(payload), timeoutMs: 4000, signal });
    signal.throwIfAborted();
    return sent.result;
  }
  async edit(id, input, remove, signal) {
    assert(!this.editing.has(id), 'Team membership change already in progress');
    this.editing.add(id);
    try {
      const identity = await this.identity();
      const saved = this.record(id), room = saved.policy.body;
      assert(identity.id === room.owner && !saved.revoked, 'only the Team owner can change membership');
      const peer = device(room, input);
      const existing = memberOf(room, peer, input.sessionId);
      if (remove && !existing) return null;
      if (!remove && input.kind === 'remote') {
        assert(peer !== identity.id && this.weave().peers().includes(peer), 'pair the remote device first');
        const ack = await this.request(peer, { kind:'invite', id, sessionId: input.sessionId }, signal);
        assert(ack?.accepted === true, 'remote device did not authorize this session');
      }
      signal.throwIfAborted();
      const revision = room.revision + 1;
      const members = room.members.filter(m => m !== existing);
      const { kind, sessionId, hostId, alias, hostName, workspaceTitle } = input;
      const member = { kind, sessionId, hostId, alias, hostName, workspaceTitle,
        joined: existing?.joined ?? revision,
        since: peer === room.owner ? 1 : local(room, peer)[0]?.since ?? (input.shareHistory === true ? 1 : revision) };
      if (!remove) members.push(member);
      const next = { ...room, revision, members };
      const policy = this.makePolicy(identity, next);
      const dropped = !peers(next).includes(peer);
      this.db.transaction(() => {
        this.db.saveRoom({ ...saved, policy });
        if (dropped || !peers(room).includes(peer)) {
          this.db.setAck(id, peer, 0); this.db.setCursor(id, peer, 0);
        }
      });
      // The signed ACL is authoritative even when notification fails. A removed
      // device can request only its own tombstone on later reconnection.
      if (dropped) {
        const tombstone = this.revoke(identity, next, peer);
        await this.request(peer, { kind:'sync', id, tombstone }, signal).catch(() => {});
      }
      // An in-flight exchange holds the old roster and cannot bootstrap a new peer.
      await this.running.get(id);
      await this.sync(id);
      return remove ? existing : member;
    } finally { this.editing.delete(id); }
  }
  // The TeamAgent avatar is a shared Team preference rather than a local DSH
  // session avatar. It travels in the owner-signed membership policy, so every
  // replica resolves the same seat to the same image.
  async setTeamAgentAvatar(id, avatar, signal) {
    assert(Number.isInteger(avatar) && avatar >= 0 && avatar < 16, 'invalid TeamAgent avatar');
    assert(!this.editing.has(id), 'Team membership change already in progress');
    this.editing.add(id);
    try {
      const identity = await this.identity();
      const saved = this.record(id), room = saved.policy.body;
      assert(identity.id === room.owner && !saved.revoked, 'only the Team owner can change the shared TeamAgent avatar');
      if ((room.avatar ?? 2) === avatar) return this.view(saved);
      const next = { ...room, revision:room.revision + 1, avatar };
      this.db.saveRoom({ ...saved, policy:this.makePolicy(identity, next) });
      await this.running.get(id);
      await this.sync(id);
      return this.view(this.record(id));
    } finally { this.editing.delete(id); }
  }
  revoke(identity, room, peer) {
    return signed(identity, 'removed', { id:room.id, revision:room.revision, peer });
  }
  revoked(saved, tombstone) {
    const room = saved.policy.body;
    const body = verify(this.weave(), room.owner, 'removed', tombstone);
    assert(body.id === room.id && body.peer === saved.self && body.revision > room.revision);
    this.db.saveRoom({ ...saved, revoked: Math.max(saved.revoked ?? 0, body.revision) });
  }
  forget(id, tombstone) {
    this.db.transaction(() => { this.db.saveTombstone(id, tombstone); this.db.erase(id); });
  }
  deleted(id) { return this.db.tombstone(id); }
  /** Only the owner (the host that created the Team) may delete it. The signed
   * tombstone replaces the room for every peer and for late syncs. */
  async delete(id, signal = this.signal) {
    const identity = await this.identity();
    signal.throwIfAborted();
    const saved = this.record(id), room = saved.policy.body;
    assert(identity.id === room.owner, 'only the Team owner can delete it');
    const tombstone = signed(identity, 'deleted', { id, deletedAt: Date.now() });
    this.forget(id, tombstone);
    for (const peer of peers(room)) {
      if (peer === identity.id || !this.weave().peers().includes(peer)) continue;
      this.request(peer, { kind: 'deleted', id, tombstone }, signal).catch(() => {});
    }
    return { id };
  }
  async send(id, input, mentions, signal) {
    const identity = await this.identity();
    signal.throwIfAborted();
    const saved = this.record(id), room = saved.policy.body;
    assert(saved.self === identity.id && !saved.revoked, 'Team membership revoked');
    const member = memberOf(room, identity.id, input.author);
    assert(member || input.author === human(id) || input.author === 'human', 'not a local Team member');
    const message = { id:randomUUID(), roomId:id, deviceId:identity.id, author:member?.sessionId ?? human(id),
      authorAlias:member?.alias ?? input.authorAlias, text:input.text, mentions:mentions(room), sentAt:Date.now(), deliveries:[] };
    if (!member) message.human = input.human;
    if (room.owner !== identity.id) message.authorHostId = identity.id;
    const event = this.event(identity, room, message, this.db.maxClock(id) + 1);
    assert(this.db.append(id, event));
    this.lastActivity = Date.now();
    if (room.owner === identity.id) await this.transcript?.(id, message);
    this.notify(message);
    this.kick(id);
    return { ...message, deliveries: await this.deliver(event, signal) };
  }
  async deliver(event, signal) {
    const { origin, message, revision, imported } = event.body;
    const saved = this.record(message.roomId), room = saved.policy.body;
    const deliveries = [];
    if (imported || saved.revoked) return deliveries;
    // A room has one TeamAgent: the owner Session seated under the reserved
    // alias. Unmentioned chat is context for that agent; it is not addressed to
    // other members. The author check below keeps the agent's own replies from
    // waking it again. Mixed/@-someone messages keep their explicit recipients.
    const teamAgent = saved.self === room.owner
      ? local(room, saved.self).find(m => m.kind === 'session' && m.alias === TEAM_AGENT_ALIAS)
      : undefined;
    const unmentioned = !message.mentions.length;
    for (const member of local(room, saved.self)) {
      if (member.joined > revision || (origin === saved.self && member.sessionId === message.author)) continue;
      if (unmentioned) {
        if (member !== teamAgent) continue;
      } else if (!message.mentions.includes('all') && !message.mentions.includes(ref(member))) continue;
      if (!this.db.claim(room.id, event.id, member.sessionId)) continue;
      // The Session log already carries every delivered message. Keep only one
      // quoted predecessor for continuity instead of re-injecting the whole thread.
      const context = this.db.recent(room.id, 32).filter(e => e.clock < event.clock && e.body.revision >= member.joined).slice(-2).map(e => e.body.message);
      const target = { member:member.sessionId, kind:member.kind };
      try {
        signal.throwIfAborted();
        const current = this.record(room.id);
        assert(!current.revoked && current.policy.signature === saved.policy.signature, 'Team membership changed');
        await this.wake(room, member, message, context, origin === saved.self ? undefined : origin, signal, { teamAgent: member === teamAgent });
        deliveries.push({ ...target, status:'delivered' });
      } catch (error) { deliveries.push({ ...target, status:'failed', error:String(error.message) }); }
    }
    return deliveries;
  }

  // Only an authenticated owner can bootstrap a room. Afterwards any paired
  // member can relay a newer owner signature, but cannot mint a roster.
  adopt(id, peer, self, policy) {
    const saved = this.db.room(id);
    const owner = saved?.policy.body.owner ?? peer;
    const room = verify(this.weave(), owner, 'membership', policy);
    assert(room.id === id && room.owner === owner && cursor(room.revision) && room.revision > 0);
    assert(fields(room, ['id','name','createdAt','owner','revision','members','avatar']) && text(room.name) && cursor(room.createdAt));
    assert(room.avatar === undefined || (Number.isInteger(room.avatar) && room.avatar >= 0 && room.avatar < 16), 'invalid TeamAgent avatar');
    assert(Array.isArray(room.members) && peers(room).includes(peer) && peers(room).includes(self));
    assert(bytes(policy) < 16_000 && room.members.every(m => ['session','remote'].includes(m.kind)
      && fields(m,['kind','sessionId','hostId','alias','hostName','workspaceTitle','joined','since'])
      && [m.alias,m.hostName,m.workspaceTitle].every(v => v === undefined || text(v))
      && (m.kind === 'remote' ? text(m.hostId) && m.hostId !== owner : m.hostId === undefined)
      && text(m.sessionId) && cursor(m.since) && cursor(m.joined)
      && m.since >= 1 && m.since <= m.joined && m.joined <= room.revision));
    if (saved) {
      assert(saved.self === self && room.revision > (saved.revoked ?? 0), 'Team revoked');
      const current = saved.policy.body;
      if (current.revision >= room.revision) {
        assert(peers(current).includes(peer) && (current.revision !== room.revision || saved.policy.signature === policy.signature));
        return saved;
      }
    } else assert(!this.collision(id), 'room id already in use');
    // The invite frame is only a preflight: membership can also arrive as a
    // signed sync via another peer. Check each local addition at adoption time,
    // but do not require new consent for unchanged members or removals.
    const before = saved && !saved.revoked ? local(saved.policy.body, self) : [];
    const here = local(room, self);
    const added = here.filter(m => !before.some(old => old.sessionId === m.sessionId && old.joined === m.joined));
    if (added.length === here.length) assert(peer === owner, 'Team invitation denied');
    assert(added.every(m => this.grant(owner, m.sessionId)), 'Team invitation denied');
    const next = { id, policy, self };
    this.db.transaction(() => {
      for (const other of peers(room)) {
        if (other !== self && (!saved || saved.revoked || floor(room, other) !== floor(saved.policy.body, other))) {
          this.db.setAck(id, other, 0); this.db.setCursor(id, other, 0);
        }
      }
      this.db.saveRoom(next);
    });
    return next;
  }
  page(room, peer, after) {
    const at = after > this.db.last(room.id) ? 0 : after;
    const rows = [];
    let through = at, size = 0;
    const since = floor(room, peer);
    for (const { seq, event } of this.db.events(room.id, at, 64)) {
      if (event.body.revision >= since) {
        size += bytes(event) + 1;
        if (size > 32_000) break;
        rows.push(event);
      }
      through = seq;
    }
    return { at, through, rows };
  }
  async ingest(saved, peer, batch, signal) {
    const room = saved.policy.body, id = room.id;
    assert(!saved.revoked && this.record(id).policy.signature === saved.policy.signature);
    assert(cursor(batch.at) && cursor(batch.through) && batch.through >= batch.at && batch.through - batch.at <= 64);
    assert(Array.isArray(batch.rows) && batch.rows.length <= batch.through - batch.at);
    const current = this.db.cursor(id, peer);
    if (batch.at !== current) return;
    const fresh = [];
    this.db.transaction(() => {
      for (const entry of batch.rows) {
        const origin = entry.body.origin;
        const body = verify(this.weave(), origin, 'post', entry);
        const { message, clock, revision } = body;
        assert(body.roomId === id && message.roomId === id && entry.id === eventId(body));
        assert(fields(body,['roomId','origin','revision','clock','imported','message']) && typeof body.imported === 'boolean');
        assert(entry.clock === clock && cursor(clock) && clock > 0 && clock < 2 ** 48 && cursor(revision) && revision <= room.revision);
        validateMessage(message, origin, body.imported);
        if (origin === room.owner) assert(message.authorHostId === undefined);
        assert(bytes(entry) < 24_000 && (!body.imported || origin === room.owner));
        if (revision < floor(room, saved.self) || revision < floor(room, origin)) continue;
        if (origin !== room.owner) {
          assert(message.authorHostId === origin);
          if (!local(room, origin).some(m => m.joined <= revision)) continue;
          if (message.author !== human(id) && !(memberOf(room, origin, message.author)?.joined <= revision)) continue;
        }
        if (this.db.append(id, { body, signature:entry.signature, id:entry.id, clock })) fresh.push(entry);
      }
      this.db.setCursor(id, peer, batch.through);
    });
    for (const event of fresh) {
      if (room.owner === saved.self) await this.transcript?.(id, event.body.message);
      this.notify(event.body.message);
      await this.deliver(event, signal);
    }
  }
  async receive(frame, signal) {
    const peer = frame.peerId;
    const { id, kind, policy, tombstone, sessionId, after, batch } = JSON.parse(frame.text);
    assert(typeof id === 'string' && id.length > 0 && id.length <= 128);
    const { id:self, sign } = await this.identity();
    signal.throwIfAborted();
    assert(peer !== self && this.weave().peers().includes(peer));
    this.lastActivity = Date.now();
    const saved = this.db.room(id);
    if (kind === 'deleted') {
      const body = verify(this.weave(), saved ? saved.policy.body.owner : peer, 'deleted', tombstone);
      assert(body?.id === id, 'invalid Team tombstone');
      this.forget(id, tombstone);
      return { removed: true };
    }
    if (!saved) {
      const dead = this.db.tombstone(id);
      if (dead) return { deleted: dead };
    }
    if (kind === 'invite') {
      assert(!this.collision(id) && (!saved || saved.policy.body.owner === peer) && this.grant(peer, sessionId), 'Team invitation denied');
      return { accepted:true };
    }
    assert(kind === 'sync');
    if (tombstone) { this.revoked(this.record(id), tombstone); return { removed:true }; }
    assert(cursor(after));
    if (saved?.policy.body.owner === self && !peers(saved.policy.body).includes(peer)) {
      assert(policy?.body?.id === id && policy.body.revision < saved.policy.body.revision && peers(verify(this.weave(), self, 'membership', policy)).includes(peer), 'not a Team member');
      return { tombstone:this.revoke({ sign }, saved.policy.body, peer) };
    }
    const active = this.adopt(id, peer, self, policy);
    if (active.policy.signature !== policy.signature) return { policy:active.policy };
    if (batch) await this.ingest(active, peer, batch, signal);
    signal.throwIfAborted();
    const latest = this.record(id);
    assert(!latest.revoked && latest.policy.signature === policy.signature && this.weave().peers().includes(peer));
    this.online.set(`${id}:${peer}`, Date.now());
    this.db.setAck(id, peer, Math.min(after, this.db.last(id)));
    return { policy, after:this.db.cursor(id, peer), batch:this.page(active.policy.body, peer, after) };
  }
  async exchange(id, peer, identity, signal) {
    // Two-way, bounded anti-entropy. The first turn establishes the peer's
    // current ACL and cursor before exposing any timeline data to it.
    let outbound;
    for (let turn = 0; turn < 5; turn++) {
      const saved = this.record(id);
      const room = saved.policy.body;
      if (saved.revoked || !peers(room).includes(peer)) return;
      const after = this.db.cursor(id, peer);
      const reply = await this.request(peer, { kind:'sync', id, policy:saved.policy, after, batch:outbound }, signal);
      assert(this.weave().peers().includes(peer));
      const latest = this.record(id);
      if (latest.policy.signature !== saved.policy.signature || latest.revoked) return;
      if (reply?.deleted) { this.forget(id, reply.deleted); return; }
      if (reply?.tombstone) { this.revoked(saved, reply.tombstone); return; }
      if (reply?.policy?.signature !== saved.policy.signature) {
        this.adopt(id, peer, identity.id, reply?.policy);
        outbound = undefined;
        continue;
      }
      assert(cursor(reply.after));
      this.online.set(`${id}:${peer}`, Date.now());
      await this.ingest(saved, peer, reply.batch, signal);
      signal.throwIfAborted();
      const current = this.record(id);
      if (current.revoked || current.policy.signature !== saved.policy.signature) return;
      const last = this.db.last(id);
      this.db.setAck(id, peer, Math.min(reply.after, last));
      if (reply.after === last && this.db.cursor(id, peer) === after) break;
      outbound = this.page(room, peer, reply.after);
    }
  }
  kick(id) { void this.sync(id).catch(error => { if (!this.signal.aborted) this.warn(error); }); }
  async sync(id) {
    const previous = this.running.get(id);
    if (previous) return previous;
    const job = this.round(id);
    this.running.set(id, job);
    try { return await job; } finally { this.running.delete(id); }
  }
  async round(id) {
    const identity = await this.identity();
    const saved = this.record(id);
    assert(identity.id === saved.self && !saved.revoked, 'Team revoked or device identity changed');
    const participants = peers(saved.policy.body).filter(p => p !== identity.id && this.weave().peers().includes(p));
    await Promise.all(participants.map(async peer => {
      try { await this.exchange(id, peer, identity, this.signal); }
      catch (error) {
        this.online.delete(`${id}:${peer}`);
        if (!this.signal.aborted) this.warn(error);
      }
    }));
    this.signal.throwIfAborted();
    const current = this.db.room(id);
    return current ? this.view(current).sync : null;
  }
}
