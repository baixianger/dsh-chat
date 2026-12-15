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
