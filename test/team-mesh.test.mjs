import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { generateKeyPairSync, sign, verify } from 'node:crypto';
import { DshChatService } from '../lib/room-store.js';

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(),'mesh-'));
  const keys = new Map(['a','b','c'].map(id => [id,generateKeyPairSync('ed25519')]));
  const nodes = {}, calls = [];
  const open = async id => {
    const weave = {
      peers: () => [...keys.keys()].filter(k => k !== id),
      subscribe(fn) { this.incoming = fn; return () => { this.incoming = null; }; },
      setSessionPolicy() {},
      async teamIdentity() { return {id,sign:text => sign(null,Buffer.from(text),keys.get(id).privateKey).toString('hex')}; },
      verifyTeam: (origin,text,sig) => verify(null,Buffer.from(text),keys.get(origin).publicKey,Buffer.from(sig,'hex')),
      async sendTo(frame) {
        const peer = nodes[frame.hostId];
        if (!peer || peer.offline) throw new Error('offline');
        return peer.weave.incoming({...frame,peerId:id});
      }
    };
    const ws={id:'w1',title:'One',sessionIds:['worker']};
    const ctx = {dshWeave:weave,workspaceRegistry:{archivedSessionIds:[],list:()=>[ws],get:x=>x==='w1'?ws:undefined},dshBridge:{status: async () => ({state:'idle'}),deliverExternal(...args) { calls.push([id,...args]); }}};
    ctx.sessionPersistence={list:async()=>[{id:'worker'}]};
    const chat = new DshChatService(ctx,{path:join(dir,`${id}.json`),teamAgentsDir:join(dir,`agents-${id}`)});
    chat.attachWeave(); await chat.ready;
    nodes[id] = {chat,weave};
    t.after(() => chat.close());
    return chat;
  };
  const a = await open('a'), b = await open('b');
  await b.setWorkspaceGrant({hostId:'a',workspaceId:'w1',access:'send'});
  return {a,b,open,calls,nodes};
}
const remote = {kind:'remote',hostId:'b',sessionId:'worker'};
test('explicit upgrade preserves IDs without replay; restart and paginated sync retain ACKs', async t => {
  const {a,b,open,calls,nodes} = await fixture(t);
  const {id} = await a.createRoom({name:'Existing',members:[{kind:'session',sessionId:'owner'}]});
  const original = await a.send({roomId:id,author:'human',text:'before',mentions:['owner']});
  assert.equal(calls.length,1);
  await a.enableTeam(id);
  assert.equal((await a.messages(id))[0].id,original.id);
  await a.addMember(id,remote);
  await assert.rejects(b.removeMember(id,remote),/owner/);
  nodes.b.offline = true;
  for (let n=0;n<75;n++) await a.send({roomId:id,author:'human',text:`${n}${'x'.repeat(800)}`,mentions:n===74?['remote:b:worker']:[]});
  await a.close();
  const restarted = await open('a');
  assert.equal((await restarted.listRooms()).length,1);
  assert.equal((await restarted.messages(id)).length,76);
  nodes.b.offline = false;
  for (let n=0;n<4;n++) await restarted.syncTeam(id);
  assert.equal((await b.messages(id)).length,75);
  assert.equal(calls.length,2);
  await b.close(); const reopened = await open('b');
  await reopened.syncTeam(id);
  assert.equal(calls.length,2);
  assert.equal((await reopened.messages(id)).length,75);
});
test('signed ACL and posts reject tampering; history consent cannot be widened on a second member', async t => {
  const {a,b,nodes} = await fixture(t);
  const {id} = await a.createRoom({name:'Private',distributed:true});
  await a.send({roomId:id,author:'human',text:'private'});
  await a.addMember(id,remote);
  await a.addMember(id,{...remote,shareHistory:true});
  assert.deepEqual(await b.messages(id),[]);
  const saved = a.teams.record(id);
  const inject = data => nodes.b.weave.incoming({to:'dsh-team/1',peerId:'a',text:JSON.stringify({kind:'sync',id,after:0,...data})});
  const fake = structuredClone(saved.policy); fake.body.revision++;
  await assert.rejects(inject({policy:fake}),/signature/);
  const event = a.teams.db.recent(id,1)[0]; event.body.message.text = 'spoofed';
  const at = b.teams.db.cursor(id,'a');
  await assert.rejects(inject({policy:saved.policy,batch:{at,through:at+1,rows:[event]}}),/signature/);
  assert.equal(b.teams.db.cursor(id,'a'),at);
  await a.removeMember(id,remote);
  await assert.rejects(b.send({roomId:id,author:'human',text:'no'}),/revoked/);
});

test('only the Team owner deletes it; an offline peer drops its replica from the tombstone on the next sync', async t => {
  const { a, b, nodes } = await fixture(t);
  const { id } = await a.createRoom({ name: 'Doomed', members: [{ kind: 'session', sessionId: 'owner' }] });
  await a.enableTeam(id);
  await a.addMember(id, remote);
  await a.syncTeam(id);
  assert.equal((await b.listRooms()).length, 1);
  await assert.rejects(b.deleteTeamRoom(id), /owner/);
  nodes.b.offline = true;
  await a.deleteTeamRoom(id);
  assert.equal((await a.listRooms()).length, 0);
  assert.ok(a.teams.deleted(id), 'the owner keeps the signed tombstone');
  nodes.b.offline = false;
  await b.syncTeam(id);
  assert.equal((await b.listRooms()).length, 0, 'the peer drops its replica after the tombstone');
  await assert.rejects(b.syncTeam(id), /unknown Team/);
});


test("the Team owner mirrors its timeline into the room's TeamAgent directory", async t => {
  const { a, b } = await fixture(t);
  const { id } = await a.createRoom({ name: 'Mirror', members: [{ kind: 'session', sessionId: 'owner' }] });
  await a.enableTeam(id);
  await a.addMember(id, remote);
  await a.send({ roomId: id, author: 'human', text: 'owner line', mentions: [] });
  await b.send({ roomId: id, author: 'worker', text: 'peer line', mentions: [] });
  await a.syncTeam(id);
  const lines = (await readFile(join(a.agentsRoot, id, 'messages.jsonl'), 'utf8')).trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(lines.map(line => line.text), ['owner line', 'peer line']);
  await assert.rejects(readFile(join(b.agentsRoot, id, 'messages.jsonl')), 'a peer keeps no transcript of the owner\'s room');
});

test('unmentioned Team posts wake only the single TeamAgent seat, once, and never itself', async t => {
  const { a, calls } = await fixture(t);
  const { id } = await a.createRoom({ name: 'Attendance', members: [{ kind: 'session', sessionId: 'owner' }] });
  await a.enableTeam(id);
  await a.addMember(id, { kind: 'session', sessionId: 'agent', alias: 'TeamAgent' });
  calls.length = 0;
  await a.send({ roomId: id, author: 'human', text: 'no mention', mentions: [] });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][2], 'agent');
  await a.send({ roomId: id, author: 'agent', text: 'self note', mentions: [] });
  assert.equal(calls.length, 1, 'the TeamAgent does not wake itself with an unmentioned reply');
  const beforeOwner = calls.length;
  await a.send({ roomId: id, author: 'human', text: 'owner only', mentions: ['session:owner'] });
  assert.equal(calls.length, beforeOwner + 1);
  assert.equal(calls.at(-1)[2], 'owner', 'an explicit other-recipient message is not also sent to the TeamAgent');
  const latest = a.teams.db.recent(id, 1)[0];
  await a.teams.deliver(latest, new AbortController().signal);
  assert.equal(calls.length, beforeOwner + 1, 'the event claim prevents duplicate wakes');
});

test('the TeamAgent avatar is owner-signed and consistent on every replica', async t => {
  const { a, b } = await fixture(t);
  const { id } = await a.createRoom({ name: 'Avatar', members: [{ kind: 'session', sessionId: 'owner' }] });
  await a.enableTeam(id);
  await a.addMember(id, remote);
  await a.syncTeam(id);
  assert.equal((await b.listRooms())[0].avatar, 2);
  await a.teams.setTeamAgentAvatar(id, 7);
  assert.equal(a.teams.record(id).policy.body.avatar, 7);
  assert.equal((await b.listRooms())[0].avatar, 7);
  await assert.rejects(b.teams.setTeamAgentAvatar(id, 8), /owner/);
});

test('remote Session creation requires the explicit writable grant and is idempotent per request id', async t => {
  const { a, b, nodes } = await fixture(t);
  const created = [], agents = new Map();
  let next = 0;
  b.ctx.sessionController = { async create(request) {
    created.push(request);
    const sessionId = `remote-${++next}`;
    agents.set(sessionId, { session: { header: { id:sessionId, agentPreset:'standard' } } });
    return { sessionId };
  } };
  b.ctx.agents = { get: id => agents.get(id) };
  b.ctx.sessions = { async flush() {} };
  const request = { hostId:'b', workspaceId:'w1', requestId:'create-1' };
  const one = await a.remoteCreateSession(request);
  const two = await a.remoteCreateSession(request);
  assert.deepEqual(one, { sessionId:'remote-1', hostId:'b' });
  assert.deepEqual(two, one);
  assert.equal(created.length, 1, 'a duplicate request id reuses the created Session');
  await b.setWorkspaceGrant({ hostId:'a', workspaceId:'w1', access:'none' });
  await assert.rejects(a.remoteCreateSession({ ...request, requestId:'create-2' }), /session create denied/);
  await b.setWorkspaceGrant({ hostId:'a', workspaceId:'w1', access:'read' });
  await assert.rejects(a.remoteCreateSession({ ...request, requestId:'create-3' }), /session create denied/);
  await b.setWorkspaceGrant({ hostId:'a', workspaceId:'w1', access:'send' });
  await b.setLocalPolicy({ direct:'send', invites:false });
  await assert.rejects(a.remoteCreateSession({ ...request, requestId:'create-4' }), /session create denied/);
});

test('a remote TeamAgent seat reports its owner live state and recovers after reconnect', async t => {
  const { a, b, nodes } = await fixture(t);
  const { id } = await a.createRoom({ name: 'Presence', members: [{ kind: 'session', sessionId: 'owner' }] });
  await a.enableTeam(id);
  await a.addMember(id, { kind: 'session', sessionId: 'agent', alias: 'TeamAgent' });
  await a.addMember(id, remote);
  a.ctx.dshBridge.status = async (sessionId) => ({ state: sessionId === 'agent' ? 'running' : 'idle' });
  a.attachTeams({ view: async ({ roomId }) => roomId === id ? { runtime: 'agent' } : null });
  const read = async () => (await b.listRooms()).find(room => room.id === id).members.find(m => m.sessionId === 'agent');
  assert.equal((await read()).state, 'running', 'the owner answers the private TeamAgent seat status');
  nodes.a.offline = true;
  b.teamAgentStatusCache.clear();
  assert.notEqual((await read()).state, 'running');
  nodes.a.offline = false;
  b.teamAgentStatusCache.clear();
  assert.equal((await read()).state, 'running', 'reconnect restores the current owner state');
});
