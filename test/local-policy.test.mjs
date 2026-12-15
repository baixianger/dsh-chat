import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, verify } from 'node:crypto';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Context } from '@deepseek-ai/cordis';
import * as plugin from '../lib/index.js';
import { DshChatService } from '../lib/room-store.js';

const defaults = {direct:'send', invites:true};
const restricted = {direct:'none', invites:false};
const grant = {hostId:'a', workspaceId:'w1', access:'send'};
const secondGrant = {hostId:'a', workspaceId:'w2', access:'read'};
const remote = {kind:'remote', hostId:'b', sessionId:'worker'};
const directory = () => mkdtemp(join(tmpdir(), 'dsh-local-policy-'));

async function setup(t) {
  const dir = await directory(), nodes = {};
  const keys = new Map(['a','b'].map(id => [id,generateKeyPairSync('ed25519')]));
  async function open(id) {
    const calls = [];
    const weave = {
      peers: () => [...keys.keys()].filter(k => k !== id),
      subscribe(fn) { this.incoming = fn; return () => { this.incoming = null; }; },
      setSessionPolicy(list, forget, run) { Object.assign(this,{list, forget, run}); },
      async teamIdentity() { return {id, sign:text => sign(null,Buffer.from(text),keys.get(id).privateKey).toString('hex')}; },
      verifyTeam: (origin,text,sig) => verify(null,Buffer.from(text),keys.get(origin).publicKey,Buffer.from(sig,'hex')),
      sendTo(frame) { return nodes[frame.hostId].weave.incoming({id:crypto.randomUUID(), ...frame,peerId:id}); }
    };
    const ctx = {
      dshWeave:weave, workspaceRegistry:{archivedSessionIds:[],
        list:()=>[{id:'w1',title:'One',sessionIds:['worker']},{id:'w2',title:'Two',sessionIds:['second']}],
        get:id=>['w1','w2'].includes(id)?{id,title:id,sessionIds:id==='w1'?['worker']:['second']}:undefined},
      sessionPersistence:{list:async()=>[{id:'worker'},{id:'second'}]},
      dshBridge:{status: async () => ({state:'idle'}),deliverExternal(...args) { calls.push(args); }},
      sessionQuery:{readSurface:async id => ({session:{id},events:[],inheritedEventCount:0})}
    };
    const chat = new DshChatService(ctx,{path:join(dir,`${id}.json`)});
    chat.attachWeave(); await chat.ready;
    t.after(() => chat.close());
    nodes[id] = {chat,ctx,weave,calls};
    return chat;
  }
  const a = await open('a'), b = await open('b');
  return {a,b,nodes,open};
}

test('only owner Fetch exposes local policy; inputs are strict and no grant is implicit', async t => {
  const dir = await directory(), root = new Context();
  t.after(() => root.fiber.dispose());
  let route;
  await root.plugin(ctx => {
    ctx.provide('connection',{fetch:{register(r) { route=r; return () => {}; }}});
    ctx.provide('tools',{register(){}});
    for (const service of ['workspaceRegistry','sessions','sessionTitle','sessionPersistence','dshBridge']) ctx.provide(service,{});
  });
  await root.plugin(plugin,{path:join(dir,'rooms.json')});
  const api = async (endpoint,args={}) => (await route.fetch({json:async()=>({endpoint,args})})).json();
  for (const key of ['localPolicy','setLocalPolicy']) assert.equal(root.get('dshChat')[key],undefined);
  assert.deepEqual(await api('localPolicy'), {ok:true,value:defaults});
  for (const args of [{direct:'send'}, {invites:true}, {direct:'owner',invites:true}, {direct:'read',invites:'false'}]) {
    assert.equal((await api('setLocalPolicy',args)).ok,false);
  }
  assert.deepEqual(await api('setLocalPolicy',restricted),{ok:true,value:restricted});
  assert.deepEqual(await api('localPolicy'),{ok:true,value:restricted});
  assert.deepEqual(await api('workspaceGrants'),{ok:true,value:[]});
});

test('direct cap persists independently of grants, applies to Weave and survives concurrent edits', async t => {
  const {a,b,nodes,open} = await setup(t);
  const {weave,calls} = nodes.b;
  assert.deepEqual(await b.localPolicy(),defaults);
  assert.deepEqual(await weave.list('a'),[]);
  await Promise.all([b.setWorkspaceGrant(grant), b.setLocalPolicy({direct:'read', invites:true})]);
  assert.deepEqual(await weave.list('a'),[{sessionId:'worker',access:'read'}]);
  assert.equal((await a.remoteHistory(remote)).canSend,false);
  await assert.rejects(a.remoteSend({...remote,text:'no'}),/denied/);
  await assert.rejects(weave.run('a','worker',undefined,()=>calls.push('raw')),/denied/);
  assert.equal(calls.length,0);
  await Promise.all([b.setLocalPolicy(restricted), b.setWorkspaceGrant(secondGrant)]);
  assert.deepEqual(await weave.list('a'),[]);
  await assert.rejects(a.remoteHistory(remote),/denied/);
  await assert.rejects(a.remoteSend({...remote,text:'no'}),/denied/);
  await b.close();
  const restored = await open('b');
  assert.deepEqual(await restored.localPolicy(),restricted);
  assert.equal((await restored.workspaceGrants()).length,2);
  await assert.rejects(a.remoteHistory(remote),/denied/);
  await restored.setLocalPolicy(defaults);
  assert.equal((await a.remoteHistory(remote)).canSend,true);
  assert.equal((await a.remoteHistory({...remote,sessionId:'second'})).canSend,false);
  await nodes.b.weave.forget('a');
  assert.deepEqual(await restored.workspaceGrants(),[]);
});

test('failed permission writes never relax the direct or invitation ceiling', async t => {
  const {a,b,open} = await setup(t);
  await b.setWorkspaceGrant(grant);
  await b.setLocalPolicy(restricted);
  const original = b.path;
  const blocker = join(await directory(),'not-a-directory');
  await writeFile(blocker,'');
  b.path = join(blocker,'denied.json');
  await assert.rejects(b.setLocalPolicy(defaults));
  b.path = original;
  assert.deepEqual(await b.localPolicy(),restricted);
  await b.createRoom({name:'unrelated save'});
  await b.close();
  const restored = await open('b');
  assert.deepEqual(await restored.localPolicy(),restricted);
  await assert.rejects(a.remoteHistory(remote),/denied/);
});

test('tightening stops in-flight reads, chat writes and raw Bridge delivery', async t => {
  const {a,b,nodes} = await setup(t);
  await b.setWorkspaceGrant(grant);
  const {ctx,weave} = nodes.b;
  const read = Promise.withResolvers(), write = Promise.withResolvers(), raw = Promise.withResolvers();
  const delayed = Promise.withResolvers();
  ctx.sessionQuery.readSurface = () => { read.resolve(); return delayed.promise; };
  ctx.dshBridge.deliverExternal = (...args) => { write.resolve(args.at(-1).signal); return delayed.promise; };
  const pending = [
    assert.rejects(a.remoteHistory(remote)),
    assert.rejects(a.remoteSend({...remote,text:'pending'})),
    assert.rejects(weave.run('a','worker',undefined,guard=>{raw.resolve(guard);return delayed.promise;}))
  ];
  await Promise.all([read.promise,write.promise,raw.promise]);
  await b.setLocalPolicy(restricted);
  assert.ok((await raw.promise).aborted && (await write.promise).aborted);
  await Promise.all(pending);
  delayed.resolve();
});

for (const distributed of [false,true]) test(`${distributed?'Team':'legacy'}: existing mentions survive, new session invitations require opt-in and grant`, async t => {
  const {a,b,nodes} = await setup(t);
  const {id} = await a.createRoom({name:'Group',distributed});
  await b.setWorkspaceGrant(grant);
  await b.setWorkspaceGrant({...grant,workspaceId:'w2'});
  await b.setLocalPolicy(restricted);
  await assert.rejects(a.addMember(id,remote),/denied/);
  assert.deepEqual(await b.listRooms(),[]);
  await b.setLocalPolicy({direct:'none',invites:true});
  await a.addMember(id,remote);
  await b.setLocalPolicy(restricted);
  const second = {...remote,sessionId:'second'};
  await assert.rejects(a.addMember(id,second),/denied/);
  const post = async text => {
    await a.send({roomId:id,author:'human',mentions:['remote:b:worker'],text});
    if (distributed) await a.syncTeam(id);
  };
  await post('group only');
  assert.deepEqual(nodes.b.calls.map(row=>row[1]),['worker']);
  if (distributed) {
    const {policy} = a.teams.record(id);
    const body = structuredClone(policy.body);
    body.revision++;
    body.members.push({...second,joined:body.revision,since:body.members[0].since});
    const forged = a.teams.makePolicy(await nodes.a.weave.teamIdentity(),body);
    const inject = () => nodes.b.weave.incoming({peerId:'a',to:'dsh-team/1',text:JSON.stringify({kind:'sync',id,policy:forged,after:0})});
    await assert.rejects(inject(),/invitation denied/);
    await b.setWorkspaceGrant(secondGrant);
    await b.setLocalPolicy({direct:'none',invites:true});
    await assert.rejects(inject(),/invitation denied/);
    assert.equal(b.teams.record(id).policy.signature,policy.signature);
    await b.setLocalPolicy(restricted);
    await a.addMember(id,{kind:'session',sessionId:'local-a'});
    assert.ok(b.teams.record(id).policy.body.members.some(m=>m.sessionId==='local-a'));
  }
  await b.setWorkspaceGrant({...grant,access:'none'});
  await post('revoked');
  assert.equal(nodes.b.calls.length,1);
  await a.removeMember(id,remote);
  if (distributed) assert.ok(b.teams.record(id).revoked);
});
