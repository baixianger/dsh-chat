import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign, verify } from 'node:crypto';
import { mkdtemp, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Context } from '@deepseek-ai/cordis';
import * as plugin from '../lib/index.js';
import { DshChatService } from '../lib/room-store.js';

const profile = { avatar: 15, name: 'Lin', deviceName: 'Studio' };
const human = id => `dsh-chat-room-${id}`;
const dir = () => mkdtemp(join(tmpdir(), 'dsh-human-'));

test('owner profile survives without Weave; room self and sent snapshots use a stable local id', async t => {
  const path = join(await dir(), 'rooms.json');
  const open = () => {
    const chat = new DshChatService({}, {path});
    t.after(() => chat.close());
    return chat;
  };
  const chat = open();
  const {deviceId} = await chat.humanProfile();
  assert.ok(deviceId);
  assert.deepEqual(await chat.setHumanProfile({...profile, deviceId:'forged'}), {deviceId,...profile});
  for (const bad of [{avatar:16},{avatar:-1},{avatar:0.1},{avatar:'3'},{name:'\na'},{deviceName:'x'.repeat(256)}]) {
    await assert.rejects(chat.setHumanProfile({...profile,...bad}));
  }
  const {id} = await chat.createRoom({name:'Chat', members:[{kind:'session',sessionId:'agent'}]});
  await chat.send({roomId:id, author:human(id), text:'hello', deviceId:'forged', human:{avatar:2}});
  await chat.send({roomId:id, author:'agent', text:'ok', human:profile});
  await chat.close();
  const again = open();
  assert.deepEqual(await again.humanProfile(), {deviceId,...profile});
  assert.equal((await again.listRooms())[0].self, deviceId);
  await again.setHumanProfile({avatar:0,name:'',deviceName:''});
  const [user,agent] = await again.messages(id);
  assert.deepEqual(user.human,profile);
  assert.equal(user.deviceId,deviceId);
  assert.equal(agent.deviceId,deviceId);
  assert.equal(agent.human,undefined);
});

test('device name is one shared value for Profile, machine list, and new messages', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'dsh-device-name-'));
  const nameWrites = [];
  let weave;
  let currentWeave;
  const ctx = { get: name => name === 'dshWeave' ? currentWeave : undefined };
  const chat = new DshChatService(ctx, { path: join(folder, 'rooms.json') });
  t.after(() => chat.close());
  await chat.setHumanProfile({ ...profile, deviceName: 'mac-air' });
  weave = {
    hostName: 'Xiangs-MacBook-Air', config: {}, hostNameFile: join(folder, 'hostName.json'),
    subscribe: () => () => {},
    async setHostName(value) {
      nameWrites.push(value); this.hostName = value;
      await writeFile(this.hostNameFile, `${JSON.stringify({ version: 1, hostName: value })}\n`);
      return { hostName: value };
    },
  };
  currentWeave = weave;
  chat.attachWeave(); await chat.ready;
  assert.equal(weave.hostName, 'mac-air', 'a custom Device label from the old store becomes the machine name');
  assert.deepEqual(nameWrites, ['mac-air']);
  const { id } = await chat.createRoom({ name: 'Names' });
  const send = () => chat.send({ roomId: id, author: `dsh-chat-room-${id}`, text: 'hi' });
  await send();
  assert.equal((await chat.messages(id)).at(-1).human.deviceName, 'mac-air');
  await chat.setHumanProfile({ ...profile, name: 'Lin', deviceName: 'Atelier' });
  assert.equal(weave.hostName, 'Atelier');
  assert.equal(nameWrites.at(-1), 'Atelier');
  await send();
  assert.equal((await chat.messages(id)).at(-1).human.deviceName, 'Atelier', 'a Profile save reaches Weave and new messages');
  await weave.setHostName('Renamed');
  assert.equal((await chat.humanProfile()).deviceName, 'Renamed', 'a Weave rename is visible in Profile without another save');
  await send();
  assert.equal((await chat.messages(id)).at(-1).human.deviceName, 'Renamed', 'a Weave rename reaches the next message');
  await chat.close();
  const restarted = new DshChatService(ctx, { path: join(folder, 'rooms.json') });
  t.after(() => restarted.close());
  restarted.attachWeave(); await restarted.ready;
  assert.equal((await restarted.humanProfile()).deviceName, 'Renamed', 'an explicit Weave name wins when reconciling old state on restart');
});

test('a fresh ChatRooms install has a usable default TeamAgent root directory', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'dsh-team-root-'));
  const root = join(folder, 'team-agents');
  const chat = new DshChatService({}, { path: join(folder, 'rooms.json'), teamAgentsDir: root });
  t.after(() => chat.close());
  await chat.ready;
  const info = await stat(root);
  assert.equal(info.isDirectory(), true);
  assert.equal(info.mode & 0o777, 0o700);
});

test('avatar preferences persist by identity, not display name or runtime, without changing human snapshots',async t=>{
  const path=join(await dir(),'avatars.json');
  const chat=new DshChatService({}, {path});t.after(()=>chat.close());
  await chat.setHumanProfile({...profile});
  const {id:roomId}=await chat.createRoom({name:'Portraits',members:[{kind:'session',sessionId:'old'}]});
  await chat.send({roomId,author:human(roomId),text:'hello'});
  const team={managerId:'m',name:'Coordinator',runtime:'ta',bindings:[{roleId:'r',sessionId:'old'}]};
  const teams={view:async()=>team};
  const set=(target,avatar)=>chat.portraits({roomId},{target,avatar},teams);
  for(const [target,avatar] of [['manager',16],['session:old',48],['session:missing',0],['session:old',-1],['session:old',1.5]])await assert.rejects(set(target,avatar));
  await set('manager',0);await set('session:old',47);
  await chat.removeMember(roomId,{kind:'session',sessionId:'old'});
  await chat.addMember(roomId,{kind:'session',sessionId:'new'});
  team.runtime='replacement';team.bindings[0].sessionId='new';
  await chat.close();
  const again=new DshChatService({}, {path});t.after(()=>again.close());
  assert.deepEqual({...await again.humanProfile(),deviceId:undefined},{deviceId:undefined,...profile});
  assert.deepEqual((await again.messages(roomId))[0].human,profile);
  assert.deepEqual((await again.portraits({roomId},null,teams)).avatars,{manager:0,'session:new':47});
  assert.doesNotMatch(JSON.stringify(await again.listRooms()),/portraits/);
});

test('owner controls use Connection Fetch only', async t => {
  const root = new Context();
  t.after(() => root.fiber.dispose());
  let route;
  const tools = [];
  await root.plugin(ctx => {
    ctx.provide('connection',{fetch:{register(r) { route=r; return () => {}; }}});
    ctx.provide('tools',{register(tool) {tools.push(tool);}});
    for (const service of ['workspaceRegistry','sessions','sessionTitle','sessionPersistence','dshBridge']) ctx.provide(service,{});
  });
  await root.plugin(plugin,{path:join(await dir(),'rooms.json')});
  const api = async (endpoint,args={}) => (await route.fetch({json:async()=>({endpoint,args})})).json();
  const saved = await api('setHumanProfile',profile);
  assert.equal(saved.ok,true);
  assert.deepEqual(await api('humanProfile'),saved);
  for (const key of ['humanProfile','setHumanProfile','avatarCatalog','roomPortraits','setRoomPortrait']) assert.equal(root.get('dshChat')[key],undefined);
  assert.equal(tools.length,5);
});

async function paired(t) {
  const folder = await dir(), nodes = {};
  const keys = Object.fromEntries(['owner','peer'].map(id=>[id,generateKeyPairSync('ed25519')]));
  for (const id of Object.keys(keys)) {
    const weave = {
      hostName:'Private hostname', config:{},
      peers:()=>Object.keys(keys).filter(k=>k!==id),
      setSessionPolicy() {return ()=>{};},
      subscribe(fn) {this.receive=fn; return ()=>{};},
      teamIdentity:async()=>({id, sign:s=>sign(null,Buffer.from(s),keys[id].privateKey).toString('hex')}),
      verifyTeam:(origin,s,sig)=>verify(null,Buffer.from(s),keys[origin].publicKey,Buffer.from(sig,'hex')),
      async sendTo(frame) {
        const payload = JSON.parse(frame.text);
        if (payload.kind==='room.post') {payload.deviceId='owner';payload.authorHostId='owner';payload.human={...profile,deviceId:'owner'};}
        return nodes[frame.hostId].weave.receive({...frame,text:JSON.stringify(payload),peerId:id});
      }
    };
    const ws={id:'w1',title:'One',sessionIds:['agent']};
    const chat = new DshChatService({dshWeave:weave,workspaceRegistry:{archivedSessionIds:[],list:()=>[ws],get:x=>x==='w1'?ws:undefined},sessionPersistence:{list:async()=>[{id:'agent'}]},dshBridge:{status:async()=>({state:'idle'})}},{path:join(folder,id+'.json')});
    t.after(()=>chat.close());
    chat.attachWeave(); await chat.ready;
    nodes[id]={chat,weave};
  }
  await nodes.peer.chat.setWorkspaceGrant({hostId:'owner',workspaceId:'w1',access:'send'});
  await nodes.peer.chat.setHumanProfile(profile);
  return nodes;
}
const remote = {kind:'remote',sessionId:'agent',hostId:'peer'};
test('legacy host ignores claimed device and binds both humans and agents to the authenticated peer', async t=>{
  const {owner,peer}=await paired(t);
  const {id}=await owner.chat.createRoom({name:'Hosted',members:[{kind:'session',sessionId:'agent'}]});
  await owner.chat.addMember(id,remote);
  for (const author of [human(id),'agent']) await peer.chat.send({roomId:id,author,text:'hi'});
  await owner.chat.send({roomId:id,author:'agent',text:'hello'});
  const [person,guest,host]=await peer.chat.messages(id);
  assert.equal((await peer.chat.listRooms())[0].self,'peer');
  assert.equal(person.deviceId,'peer');
  assert.deepEqual(person.human,profile);
  assert.equal(guest.deviceId,'peer');
  assert.equal(host.deviceId,'owner');
  assert.equal(guest.human,undefined);
});

test('Team origin is authoritative, old signed messages are projected, unknown imports remain unknown', async t=>{
  const {owner,peer}=await paired(t);
  const {id}=await owner.chat.createRoom({name:'Distributed'});
  await owner.chat.send({roomId:id,author:human(id),text:'historical'});
  const historical=owner.chat.state.rooms[0].messages[0];
  delete historical.deviceId; delete historical.human;
  await owner.chat.send({roomId:id,author:human(id),text:'local'});
  await owner.chat.enableTeam(id);
  await owner.chat.addMember(id,{...remote,shareHistory:true});
  const [unknown,local]=await peer.chat.messages(id);
  assert.equal(unknown.deviceId,undefined);
  assert.equal(local.deviceId,'owner');
  assert.equal(local.human.deviceName,'owner');
  const posted=await peer.chat.send({roomId:id,author:human(id),text:'hello'});
  await peer.chat.syncTeam(id);
  assert.equal(posted.deviceId,'peer');
  assert.deepEqual((await owner.chat.messages(id)).at(-1).human,profile);
  const mesh=owner.chat.teams, policy=mesh.record(id).policy;
  const identity=await peer.weave.teamIdentity();
  const row=peer.chat.teams.db.recent(id,1)[0];
  const inject=async message=>{
    const at=mesh.db.cursor(id,'peer');
    const body={...row.body,message};
    const signature=identity.sign(JSON.stringify(['post',body]));
    const eventId=createHash('sha256').update(JSON.stringify([id,'peer',message.id])).digest('hex');
    const batch={at,through:at+1,rows:[{...row,body,signature,id:eventId}]};
    return owner.weave.receive({to:'dsh-team/1',peerId:'peer',text:JSON.stringify({kind:'sync',id,policy,after:0,batch})});
  };
  await assert.rejects(inject({...posted,deviceId:'owner'}),/identity mismatch/);
  await assert.rejects(inject({...posted,author:'agent'}),/invalid human sender/);
  const old={...posted,id:'old'};
  delete old.deviceId; delete old.human;
  await inject(old);
  assert.equal((await owner.chat.messages(id)).find(m=>m.id==='old').deviceId,'peer');
});
