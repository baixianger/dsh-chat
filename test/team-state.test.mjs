import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Context } from '@deepseek-ai/cordis';
import Storage from '@deepseek-ai/dsh-storage';
import * as json from '@deepseek-ai/dsh-storage-json';
import * as domain from '@deepseek-ai/dsh-storage-domain';
import { TeamState } from '../lib/team-state.js';
import * as plugin from '../lib/index.js';

const session = (id, ext={}) => ({id,header:{id,agentPreset:'team-agent',isSeeded:false,...ext}});
async function host(root, fn) {
  const ctx = new Context();
  const archivedSessionIds = [];
  const workspaces = new Map([['w1',{id:'w1',archived:false,sessionIds:[]}]]);
  const sessions = [session('a'), session('b'), session('c'), session('wrong',{agentPreset:'standard'}), session('fork',{isSeeded:true})];
  try {
    await ctx.plugin(Storage);
    await ctx.plugin(json,{root});
    await ctx.plugin(domain,{backend:'json'});
    await ctx.plugin(c => {
      c.provide('workspaceRegistry',{archivedSessionIds,workspaces,list:()=>[...workspaces.values()],get:id=>workspaces.get(id)});
      c.provide('sessionPersistence',{list:async()=>sessions});
    });
    await fn(ctx,archivedSessionIds,workspaces);
  } finally { await ctx.fiber.dispose(); }
}
const temp = () => mkdtemp(join(tmpdir(),'team-state-'));
// A local room store double: the roster lives in `state.rooms[].members`.
const chat = {
  teams:{has:()=>false},
  state:{rooms:[{id:'one',members:[]},{id:'two',members:[]},{id:'linked',hostId:'remote',members:[]}]},
  async addMember(roomId,member) {
    const room=this.state.rooms.find(r=>r.id===roomId);
    if(!room) throw new Error('Room not found');
    room.members??=[];
    const existing=room.members.find(m=>m.kind===member.kind&&m.sessionId===member.sessionId&&(m.hostId??null)===(member.hostId??null));
    if(existing){Object.assign(existing,member);return {...existing};}
    room.members.push({...member}); return member;
  },
  async removeMember(roomId,member) {
    const room=this.state.rooms.find(r=>r.id===roomId);
    const index=room?.members?.findIndex(m=>m.kind===member.kind&&m.sessionId===member.sessionId)??-1;
    return index<0?null:room.members.splice(index,1)[0];
  }
};
const freshChat = () => ({ ...chat, state: { rooms: [{ id: 'one', members: [] }, { id: 'two', members: [] }] } });
const membersOf = (store, roomId='one') => store.chat.state.rooms.find(r=>r.id===roomId).members;
// Native automation double with the catalog fields the reconciler reads.
function fakeSchedule(scheduledAt = '2030-01-02T09:00:00.000Z') {
  let seq = 0;
  const entries = new Map();
  return {
    entries,
    async create(request) {
      const entry = { ...request, id:'sched-'+(++seq), updatedAt:'v1', status:'active', scheduledAt };
      entries.set(entry.id, entry); return entry;
    },
    async view({ id }) { return entries.get(id) ?? { code:'schedule_not_found' }; },
    async list({ offset = 0, limit = 100 } = {}) {
      const items = [...entries.values()];
      return { items:items.slice(offset, offset + limit), total:items.length };
    },
    async edit(request) {
      const entry = entries.get(request.id);
      if (!entry) return { code:'schedule_not_found' };
      if (request.expectedUpdatedAt !== undefined && request.expectedUpdatedAt !== entry.updatedAt) return { code:'schedule_conflict' };
      if (request.action === 'delete') { entries.delete(request.id); return { deleted:true, id:request.id }; }
      const next = { ...entry, ...request.patch, updatedAt:'v'+(++seq) };
      if ('active' in (request.patch ?? {})) next.status = request.patch.active ? 'active' : 'paused';
      entries.set(request.id, next);
      return next;
    }
  };
}
// Session creation double for manager and member presets.
function fakeSessions(ctx, workspaces) {
  const agents = new Map(), created = [];
  const service = {
    agents, created,
    async install() {
      await ctx.plugin(c => {
        c.provide('sessionController', { create: async request => {
          created.push(request);
          const id = (request.agentPreset === 'standard' ? 's' : 'm') + created.length;
          const agent = { session:{ id, header:{ id, agentPreset:request.agentPreset, isSeeded:false } }, inject() {} };
          agents.set(id, agent);
          if (request.workspaceId) workspaces?.get(request.workspaceId)?.sessionIds.push(id);
          return { sessionId:id };
        } });
        c.provide('agents', { get:id => agents.get(id) });
        c.provide('agentPresets', { presetForSession:s => s.header.agentPreset });
        c.provide('sessions', { flush:async()=>{} });
        c.provide('sessionTitle', { rename:()=>({}) });
      });
      ctx.get('sessionPersistence').list = async () => [...agents.values()].map(agent => agent.session);
      return service;
    }
  };
  return service;
}

test('dispatch gates on confirmation, membership and archive; a late receipt cannot undo cancellation',async()=>{
  await host(await temp(),async (ctx,archived)=>{
    const entered=Promise.withResolvers(),release=Promise.withResolvers();let sent=0;
    await ctx.plugin(c=>{c.provide('dshBridge',{deliverExternal:async(_from,sid)=>{
      assert.equal(sid,'a');sent++;entered.resolve();await release.promise;
    }});});
    const roomId='one';
    const store=new TeamState(ctx,{...chat,state:{rooms:[{id:roomId,members:[{kind:'session',sessionId:'a'}]}]}});
    try {
      await store.save({roomId,expectedRevision:0,changes:{}});
      const {tasks}=await store.updateTask({roomId,expectedRevision:1,action:{type:'add',fields:{title:'Review'}}});
      const args={roomId,expectedRevision:2,taskId:tasks[0].id,recipient:'session:a',confirmExecution:true};
      await assert.rejects(store.dispatchTask({...args,confirmExecution:false}),/confirmation/);
      await assert.rejects(store.dispatchTask({...args,recipient:'session:b'}),/member/);
      archived.push('a');await assert.rejects(store.dispatchTask(args),/archived/);archived.pop();
      assert.equal(sent,0);
      const pending=store.dispatchTask(args);
      await entered.promise;
      await assert.rejects(store.dispatchTask(args),/conflict/);
      await store.updateTask({roomId,expectedRevision:3,action:{type:'transition',id:tasks[0].id,status:'cancelled'}});
      release.resolve();
      assert.equal((await pending).tasks[0].status,'cancelled');
      assert.equal(sent,1);
    } finally {release.resolve();await store.close();}
  });
});

// No real scheduler is mounted. Model the service boundary including lost acknowledgements.
for (const lost of [false,true]) test(`coordination is opt-in and reconciles on archive after restart (lost receipt: ${lost})`,async()=>{
  const root = await temp(), roomId = 'one';
  const grants = [];
  let entry, creates = 0, edits = 0, conflict = true;
  const schedule = {
    create:async request=>{
      creates++;
      assert.deepEqual(request.target,{kind:'session',sessionId:'a'});
      assert.deepEqual(request.timing,{kind:'every',every_seconds:3600});
      assert.ok(!JSON.stringify(request).includes('secret-project'));
      entry = {...request,id:'schedule-1',updatedAt:'v1',status:'active',lastDelivery:{private:'private'}};
      if (lost) throw new Error('lost receipt');
      return entry;
    },
    view:async ({id})=>{ assert.equal(id,entry.id); return entry; },
    list:async()=>{ assert.ok(lost); return {items:[{...entry,id:'other',title:'private'},entry],total:2}; },
    edit:async request=>{
      assert.deepEqual(request,{id:entry.id,action:'update',patch:{active:false},expectedUpdatedAt:'v1'});
      if (conflict) return {code:'schedule_conflict'};
      edits++; entry.status='paused'; return entry;
    }
  };
  const services = async ctx=>{
    await ctx.plugin(c=>{
      c.provide('schedule',schedule);
      c.provide('agents',{get:sid=>({session:session(sid)})});
      c.provide('agentPresets',{presetForSession:s=>s.header.agentPreset});
    });
    return new TeamState(ctx,{...chat,access:{grants,isShared:sid=>grants.some(g=>g.sessionId===sid)}});
  };
  await host(root,async ctx=>{
    const store = await services(ctx);
    try {
      await store.save({roomId,expectedRevision:0,changes:{runtime:'a',summary:'secret-project'}});
      const request = {roomId,expectedRevision:1,minutes:60,confirmExecution:true};
      await assert.rejects(store.setCoordination({...request,confirmExecution:false}),/approval/);
      await assert.rejects(store.setCoordination({...request,minutes:0}));
      grants.push({sessionId:'a'});
      await assert.rejects(store.setCoordination(request),/Private/);
      grants.pop(); assert.equal(creates,0);
      if (lost) await assert.rejects(store.setCoordination(request),/lost receipt/);
      else await store.setCoordination(request);
      const current = await store.view({roomId});
      await assert.rejects(store.setCoordination({...request,expectedRevision:current.revision}),/unscheduled/);
      await assert.rejects(store.save({roomId,expectedRevision:current.revision,changes:{runtime:null}}),/Stop/);
      assert.equal(creates,1);
    } finally {await store.close();}
  });
  await host(root,async ctx=>{
    const store = await services(ctx);
    try {
      assert.deepEqual(await store.coordinationStatus({roomId}),{status:'active',executionActive:false,delivered:true});
      await assert.rejects(store.archived('a'),/review and retry/);
      conflict=false;
      await store.archived('a'); await store.archived('a');
      assert.equal(edits,1);
      const stopped = await store.view({roomId});
      assert.equal(stopped.runtime,null);assert.equal(stopped.coordination,null);
      await store.save({roomId,expectedRevision:stopped.revision,changes:{runtime:'b'}});
      assert.deepEqual(await store.coordinationStatus({roomId}),{status:'off'});
      assert.equal(creates,1);
    } finally {await store.close();}
  });
});

test('calendar persists after archive with scoped roles, optimistic revisions and no scheduled execution',async()=>{
  const root = await temp();
  const roomId = 'one';
  await host(root,async ctx=>{
    const store = new TeamState(ctx,chat);
    try {
      const start = await store.save({roomId,expectedRevision:0,changes:{runtime:'a',roles:[{name:'QA',duties:'Review'}]}});
      const action = {type:'add',fields:{title:'Review',roleId:start.roles[0].id,dueAt:12345}};
      const saved = await store.updateTask({roomId,expectedRevision:1,action});
      await assert.rejects(store.updateTask({roomId,expectedRevision:1,action}),/revision/);
      await assert.rejects(store.save({roomId,expectedRevision:2,changes:{roles:[]}}),/assigned/);
      await store.save({roomId:'two',expectedRevision:0,changes:{}});
      await assert.rejects(store.updateTask({roomId:'two',expectedRevision:1,action}),/Role/);
      await assert.rejects(store.updateTask({roomId:'two',expectedRevision:1,action:{type:'edit',id:saved.tasks[0].id,fields:{title:'Wrong'}}}),/Unknown/);
      await store.archived('a');
    } finally { await store.close(); }
  });
  await host(root,async ctx=>{
    const store = new TeamState(ctx,chat);
    try {
      const next = await store.save({roomId,expectedRevision:3,changes:{runtime:'b'}});
      assert.equal(next.tasks.length,1);
      assert.equal(next.tasks[0].roleId,next.roles[0].id);
      assert.equal(next.tasks[0].status,'planned');
      assert.equal((await store.contextFor(session('b'))).tasks.next[0].dueAt,12345);
    } finally { await store.close(); }
  });
});

test('native domain: archive -> restart -> replacement keeps identity, roles and decisions isolated', async () => {
  const root = await temp(); let saved;
  await host(root,async (ctx, archived) => {
    const store = new TeamState(ctx,chat);
    try {
      assert.equal(await store.view({roomId:'one'}),null);
      saved = await store.save({roomId:'one',expectedRevision:0,changes:{name:'Echo',summary:'Plan',decisions:'Approved',roles:[{name:'QA',duties:'Review'}],runtime:'a'}});
      assert.equal((await store.contextFor(session('a'))).summary,'Plan');
      await assert.rejects(store.contextFor(session('b')),/Unbound/);
      await assert.rejects(store.save({roomId:'two',expectedRevision:0,changes:{runtime:'a'}}),/already used/);
      archived.push('a');
      await assert.rejects(store.contextFor(session('a')),/Unbound/);
      assert.equal((await store.view({roomId:'one'})).runtime,null);
    } finally { await store.close(); }
  });
  await host(root,async ctx => {
    const store = new TeamState(ctx,chat);
    try {
      await assert.rejects(store.save({roomId:'two',expectedRevision:0,changes:{runtime:'a'}}),/already used/);
      const next = await store.save({roomId:'one',expectedRevision:2,changes:{runtime:'b'}});
      assert.equal(next.managerId,saved.managerId);
      assert.deepEqual(next.roles,saved.roles);
      const context = await store.contextFor(session('b'));
      assert.equal(context.decisions,'Approved'); assert.equal(context.summary,'Plan');
      assert.equal(context.retired,undefined);
      assert.equal(await store.view({roomId:'two'}),null);
    } finally { await store.close(); }
  });
});

test('owner scope, revision conflicts and rejected writes do not corrupt the domain', async () => {
  await host(await temp(),async (ctx, archived) => {
    const store = new TeamState(ctx,chat);
    const save = changes => store.save({roomId:'one',expectedRevision:0,changes});
    try {
      await assert.rejects(store.view({roomId:'linked'}),/owner/);
      await assert.rejects(store.view({roomId:'unused'}),/owner/);
      archived.push('c');
      for (const runtime of ['fork','wrong','missing','c']) await assert.rejects(save({runtime}));
      await assert.rejects(save({managerId:'forged'}));
      await assert.rejects(save({summary:'a'.repeat(16001)}));
      const results = await Promise.allSettled([save({summary:'first'}),save({summary:'second'})]);
      assert.equal(results[0].status,'fulfilled');assert.match(results[1].reason.message,/conflict/);
      results[0].value.summary = 'tampered';
      assert.equal((await store.view({roomId:'one'})).summary,'first');
    } finally { await store.close(); }
  });
});

test('Chat owner route receives the native archive event without a model activation', async () => {
  const root = await temp();
  await host(root,async ctx => {
    let route;
    await ctx.plugin(c => {
      c.provide('connection',{fetch:{register(r) {route=r;return ()=>{};}}});
      c.provide('tools',{register(){}});
      for (const key of ['sessions','sessionTitle','dshBridge']) c.provide(key,{});
    });
    await ctx.plugin(plugin,{path:join(root,'chat.json')});
    const api = async (endpoint,args) => {
      const data = await (await route.fetch({json:async()=>({endpoint,args})})).json();
      assert.equal(data.ok,true,data.error?.message);return data.value;
    };
    const {id:roomId} = await api('createRoom',{request:{name:'Release'}});
    const record = await api('saveTeamState',{roomId,expectedRevision:0,changes:{runtime:'a',roles:[{name:'Review',duties:'private'}]}});
    assert.deepEqual(await api('teamRoles',{roomId}),[{id:record.roles[0].id,name:'Review',sessionId:null,workspaceId:null}]);
    const roster=await api('teamRoles',{roomId,includeManager:true});
    assert.deepEqual(roster.manager,{name:record.name,runtime:'a'});
    assert.doesNotMatch(JSON.stringify(roster),/private/);
    const portraits=await api('setRoomPortrait',{roomId,target:'manager',avatar:9});
    assert.equal(portraits.manager.runtime,'a');
    assert.equal(portraits.avatars.manager,9);
    assert.doesNotMatch(JSON.stringify(portraits),/private/);
    assert.equal(record.runtime,'a');
    await ctx.parallel('workspace/session-archived',{sessionId:'a'});
    assert.equal((await api('teamState',{roomId})).runtime,null);
    assert.equal((await api('roomPortraits',{roomId})).avatars.manager,9);
    assert.equal(ctx.get('dshChat').saveTeamState,undefined);
  });
});

test('TeamAgent starts in its own memory directory, titled and reusable', async () => {
  const root = await temp();
  await host(root, async ctx => {
    const agents = new Map(), titles = [], created = [];
    await ctx.plugin(c => {
      c.provide('sessionController', { create: async request => {
        created.push(request);
        const id = 'm' + created.length;
        agents.set(id, { session: { id, header: { id, agentPreset: request.agentPreset, isSeeded: false } }, agentPreset: request.agentPreset });
        return { sessionId: id };
      } });
      c.provide('agents', { get: id => agents.get(id) });
      c.provide('agentPresets', { presetForSession: session => session.header.agentPreset });
      c.provide('sessions', { flush: async () => {} });
      c.provide('sessionTitle', { rename: (session, title) => { titles.push([session.id, title]); return {}; } });
    });
    ctx.get('sessionPersistence').list = async () => [...agents.values()].map(agent => agent.session);
    const rooms = { ...chat, ready: Promise.resolve(), state: { rooms: [{ id: 'one', name: 'Echo', members: [] }] }, access: { grants: [] } };
    const store = new TeamState(ctx, rooms, { teamAgentsDir: join(root, 'agents') });
    try {
      await store.save({ roomId: 'one', expectedRevision: 0, changes: { name: 'Echo' } });
      const team = await store.createRuntime({ roomId: 'one', expectedRevision: 1 });
      assert.equal(team.runtime, 'm1');
      assert.deepEqual(membersOf(store), [{ kind: 'session', sessionId: 'm1', alias: 'TeamAgent' }]);
      assert.deepEqual(created[0], { agentPreset: 'team-agent', cwd: join(root, 'agents', 'one') });
      assert.deepEqual(titles, [['m1', 'TeamAgent - Echo']]);
      const memoryFile = join(root, 'agents', 'one', 'AGENTS.md');
      assert.match(await readFile(memoryFile, 'utf8'), /TeamAgent memory/);

      // A re-created session reuses the same directory and never overwrites memory.
      await writeFile(memoryFile, 'custom memory');
      await store.save({ roomId: 'one', expectedRevision: 2, changes: { runtime: null } });
      assert.deepEqual(membersOf(store), [], 'detaching the session frees its seat in the room');
      const again = await store.createRuntime({ roomId: 'one', expectedRevision: 3 });
      assert.equal(again.runtime, 'm2');
      assert.deepEqual(membersOf(store), [{ kind: 'session', sessionId: 'm2', alias: 'TeamAgent' }]);
      assert.deepEqual(created[1], { agentPreset: 'team-agent', cwd: join(root, 'agents', 'one') });
      assert.equal(await readFile(memoryFile, 'utf8'), 'custom memory');
      assert.deepEqual(titles[1], ['m2', 'TeamAgent - Echo']);
      assert.equal(store.createSupervisor, undefined);
    } finally { await store.close(); }
  });
});

test('a new room comes with its TeamAgent and teamSettings lists the manager directories', async () => {
  const root = await temp();
  await host(root, async ctx => {
    let route;
    const agents = new Map(), created = [], titles = [];
    await ctx.plugin(c => {
      c.provide('connection', { fetch: { register(r) { if (r.path === '/api/dsh-chat') route = r; return () => {}; } } });
      c.provide('tools', { register() {} });
      c.provide('sessions', { flush: async () => {} });
      c.provide('sessionTitle', { rename: (session, title) => { titles.push([session.id, title]); return {}; } });
      c.provide('dshBridge', { status: async () => ({ state: 'idle' }) });
      c.provide('sessionController', { create: async request => {
        created.push(request);
        const id = 'm' + created.length;
        agents.set(id, { session: { id, header: { id, agentPreset: request.agentPreset, isSeeded: false } }, agentPreset: request.agentPreset });
        return { sessionId: id };
      } });
      c.provide('agents', { get: id => agents.get(id) });
      c.provide('agentPresets', { presetForSession: session => session.header.agentPreset });
    });
    ctx.get('sessionPersistence').list = async () => [...agents.values()].map(agent => agent.session);
    await ctx.plugin(plugin, { path: join(root, 'chat.json'), teamAgentsDir: join(root, 'agents') });
    const api = async (endpoint, args) => {
      const data = await (await route.fetch({ json: async () => ({ endpoint, args }) })).json();
      assert.equal(data.ok, true, data.error?.message); return data.value;
    };
    assert.equal((await api('teamSettings')).root, join(root, 'agents'));
    const customRoot = join(root, 'custom-agents');
    const changed = await api('setTeamAgentsDir', { teamAgentsDir: customRoot });
    assert.equal(changed.root, customRoot);
    assert.deepEqual(changed.teamAgents, []);
    const room = await api('createRoom', { request: { name: 'Echo' } });
    assert.equal(created.length, 1);
    assert.deepEqual(created[0], { agentPreset: 'team-agent', cwd: join(customRoot, room.id) });
    assert.deepEqual(titles, [['m1', 'TeamAgent - Echo']]);
    assert.equal((await api('teamState', { roomId: room.id })).runtime, 'm1');
    const settings = await api('teamSettings');
    assert.equal(settings.root, customRoot);
    assert.deepEqual(settings.teamAgents.map(agent => agent.dir), [join(customRoot, room.id)]);
    const blocked = await (await route.fetch({ json: async () => ({ endpoint: 'setTeamAgentsDir', args: { teamAgentsDir: join(root, 'other-agents') } }) })).json();
    assert.equal(blocked.ok, false);
    assert.match(blocked.error.message, /before the first TeamAgent/);
    assert.equal(settings.superAgent, undefined);
  });
});

test('removeRoom deletes the team record and its coordination', async () => {
  await host(await temp(), async ctx => {
    const store = new TeamState(ctx, chat);
    try {
      await store.save({ roomId: 'one', expectedRevision: 0, changes: { name: 'Echo' } });
      await store.removeRoom({ roomId: 'one' });
      assert.equal(await store.view({ roomId: 'one' }), null);
      await assert.rejects(store.removeRoom({ roomId: 'linked' }), /owner/);
    } finally { await store.close(); }
  });
});

test('routines arm native schedules and agent proposals wait for owner confirmation', async () => {
  const root = await temp(), roomId = 'one';
  let seq = 0;
  const schedules = new Map();
  const schedule = {
    async create(request) {
      const entry = { ...request, id: 'sched-' + (++seq), updatedAt: 'v1', status: 'active' };
      schedules.set(entry.id, entry); return entry;
    },
    async view({ id }) { return schedules.get(id) ?? { code: 'schedule_not_found' }; },
    async list({ offset = 0, limit = 100 } = {}) {
      const items = [...schedules.values()];
      return { items: items.slice(offset, offset + limit), total: items.length };
    },
    async edit(request) {
      const entry = schedules.get(request.id);
      if (!entry) return { code: 'schedule_not_found' };
      if (request.expectedUpdatedAt !== undefined && request.expectedUpdatedAt !== entry.updatedAt) return { code: 'schedule_conflict' };
      if (request.action === 'delete') { schedules.delete(request.id); return { deleted: true, id: request.id }; }
      const next = { ...entry, ...request.patch, updatedAt: 'v' + (++seq) };
      if ('active' in (request.patch ?? {})) next.status = request.patch.active ? 'active' : 'paused';
      schedules.set(request.id, next);
      return next;
    }
  };
  await host(root, async (ctx, archived) => {
    await ctx.plugin(c => {
      c.provide('schedule', schedule);
      c.provide('agents', { get: sid => ({ session: session(sid) }) });
      c.provide('agentPresets', { presetForSession: s => s.header.agentPreset });
    });
    const store = new TeamState(ctx, { ...chat, access: { grants: [], isShared: () => false } }, { teamAgentsDir: join(root, 'agents') });
    try {
      await store.save({ roomId, expectedRevision: 0, changes: { name: 'Echo', runtime: 'a' } });
      const armed = await store.addRoutine({ roomId, expectedRevision: 1, title: 'Daily review', time: '09:00', weekdays: [1,2,3,4,5,6,7], timeZone: 'UTC' });
      assert.equal(armed.routines.length, 1);
      assert.equal(armed.routines[0].confirmed, true);
      assert.equal(schedules.size, 1);
      const first = [...schedules.values()][0];
      assert.deepEqual(first.timing, { kind: 'daily', daily: { time: '09:00:00', time_zone: 'UTC' } });
      assert.deepEqual(first.target, { kind: 'session', sessionId: 'a' });
      assert.match(first.title, /^Room routine · /);
      assert.match(first.prompt, /Daily review/);

      const proposed = await store.proposeRoutine({ roomId, expectedRevision: armed.revision, title: 'Standup', time: '10:30', weekdays: [1,2,3,4,5], timeZone: 'Asia/Shanghai' });
      assert.equal(proposed.status, 'pending');
      assert.equal(schedules.size, 1, 'an agent proposal arms nothing before confirmation');
      await store.confirmRoutine({ roomId, expectedRevision: proposed.revision, routineId: proposed.id });
      assert.equal(schedules.size, 2);
      const weekly = [...schedules.values()].find(item => item.timing?.kind === 'weekly');
      assert.deepEqual(weekly.timing.weekly, { time: '10:30:00', time_zone: 'Asia/Shanghai', weekdays: [1,2,3,4,5] });

      archived.push('a');
      const retired = await store.view({ roomId });
      assert.equal(retired.runtime, null);
      assert.ok([...schedules.values()].every(item => item.status === 'paused'), 'retiring the TeamAgent pauses its routines');
      assert.equal(retired.routines.length, 2);

      const deleted = await store.deleteRoutine({ roomId, expectedRevision: retired.revision, routineId: retired.routines[0].id });
      assert.equal(deleted.routines.length, 1);
      assert.equal(schedules.size, 1);
    } finally { await store.close(); }
  });
});

test('a lost member session is rebuilt in its own project on the next dispatch or mention', async () => {
  const root = await temp();
  await host(root, async (ctx, archived, workspaces) => {
    const sessions = await fakeSessions(ctx, workspaces).install();
    const sent = [];
    await ctx.plugin(c => { c.provide('dshBridge', { deliverExternal: async (_from, sid) => { sent.push(sid); } }); });
    const store = new TeamState(ctx, { ...freshChat(), access: { grants: [] } }, { teamAgentsDir: join(root, 'agents') });
    try {
      const team = await store.save({ roomId: 'one', expectedRevision: 0, changes: { roles: [{ name: 'QA', duties: 'Review' }] } });
      const roleId = team.roles[0].id;
      const bound = await store.createMember({ roomId: 'one', roleId, expectedRevision: 1, workspaceId: 'w1', confirmInvite: true });
      assert.deepEqual(bound.bindings, [{ roleId, sessionId: 's1', workspaceId: 'w1', preset: 'standard' }]);
      assert.deepEqual(membersOf(store), [{ kind: 'session', sessionId: 's1', alias: 'QA' }]);

      // The session is archived: the role keeps its project and preset, and leaves the room.
      archived.push('s1');
      await store.archived('s1');
      const lost = await store.view({ roomId: 'one' });
      assert.deepEqual(lost.bindings, [{ roleId, sessionId: null, workspaceId: 'w1', preset: 'standard' }]);
      assert.deepEqual(membersOf(store), []);

      // The next dispatch to the role re-hosts it in the same project, then delivers.
      const planned = await store.updateTask({ roomId: 'one', expectedRevision: lost.revision, action: { type: 'add', fields: { title: 'Review', roleId } } });
      const dispatched = await store.dispatchTask({ roomId: 'one', expectedRevision: planned.revision, taskId: planned.tasks[0].id, recipient: `team:role:${roleId}`, confirmExecution: true });
      assert.deepEqual(sessions.created.at(-1), { agentPreset: 'standard', workspaceId: 'w1' });
      assert.equal(dispatched.bindings[0].sessionId, 's2');
      assert.equal(dispatched.tasks[0].dispatch.recipient, 'session:s2');
      assert.equal(dispatched.tasks[0].dispatch.acknowledged, true);
      assert.deepEqual(sent, ['s2']);
      assert.deepEqual(membersOf(store), [{ kind: 'session', sessionId: 's2', alias: 'QA' }]);

      // A mention of a lost role, and of the room's TeamAgent, re-hosts as well.
      archived.push('s2');
      assert.equal(await store.resolveMention({ roomId: 'one', reference: `team:role:${roleId}` }), 'session:s3');
      assert.equal(await store.resolveMention({ roomId: 'one', reference: 'team:manager' }), 'session:m4');
      assert.deepEqual(sessions.created.at(-1), { agentPreset: 'team-agent', cwd: join(root, 'agents', 'one') });
      assert.deepEqual(membersOf(store).map(m => m.sessionId).sort(), ['m4', 's3']);
      assert.equal(await store.resolveMention({ roomId: 'one', reference: 'team:role:00000000-0000-4000-8000-000000000000' }), null);

      // The owner can rebuild now; removing a live member from the room vacates its role.
      archived.push('s3');
      const current = await store.view({ roomId: 'one' });
      const rebuilt = await store.rehostMember({ roomId: 'one', roleId, expectedRevision: current.revision });
      assert.equal(rebuilt.bindings[0].sessionId, 's5');
      await store.chat.removeMember('one', { kind: 'session', sessionId: 's5' });
      await store.memberRemoved('one', 's5');
      assert.deepEqual((await store.view({ roomId: 'one' })).bindings, []);
      assert.deepEqual(membersOf(store).map(m => m.sessionId), ['m4']);
    } finally { await store.close(); }
  });
});

test('an abstract member binds a workspace without a Session, creates once, and can switch Sessions and rename', async () => {
  const root = await temp();
  await host(root, async (ctx, archived, workspaces) => {
    const sessions = await fakeSessions(ctx, workspaces).install();
    sessions.agents.set('a', { session: session('a') });
    const store = new TeamState(ctx, { ...freshChat(), access: { grants: [] } }, { teamAgentsDir: join(root, 'agents') });
    try {
      const initial = await store.save({ roomId:'one', expectedRevision:0, changes:{} });
      const created = await store.createAbstractMember({
        roomId:'one', expectedRevision:initial.revision, name:'Enetpulse 1.0', duties:'Watch events', workspaceId:'w1',
      });
      const roleId = created.roles[0].id;
      assert.equal(created.roles[0].name, 'Enetpulse 1.0');
      assert.deepEqual(created.bindings, [{ roleId, sessionId:null, workspaceId:'w1', preset:'standard' }]);
      assert.deepEqual(membersOf(store), [], 'an abstract member has no roster seat or Session yet');

      const [first, second] = await Promise.all([
        store.resolveMention({ roomId:'one', reference:`team:role:${roleId}` }),
        store.resolveMention({ roomId:'one', reference:`team:role:${roleId}` }),
      ]);
      assert.equal(first, 'session:s1');
      assert.equal(second, 'session:s1');
      assert.equal(sessions.created.length, 1, 'concurrent first mentions create one Session');
      assert.deepEqual(sessions.created[0], { agentPreset:'standard', workspaceId:'w1' });
      assert.deepEqual(membersOf(store), [{ kind:'session', sessionId:'s1', alias:'Enetpulse 1.0' }]);

      const afterMention = await store.view({ roomId:'one' });
      const renamed = await store.renameMember({
        roomId:'one', roleId, expectedRevision:afterMention.revision, name:'Enetpulse Event',
      });
      assert.equal(renamed.roles[0].id, roleId, 'rename keeps identity');
      assert.equal(renamed.roles[0].name, 'Enetpulse Event');
      assert.equal(renamed.roles[0].duties, 'Watch events');
      assert.deepEqual(renamed.bindings, afterMention.bindings, 'rename keeps the binding');
      assert.deepEqual(membersOf(store), [{ kind:'session', sessionId:'s1', alias:'Enetpulse Event' }]);
      assert.equal(await store.resolveMention({ roomId:'one', reference:`team:role:${roleId}` }), 'session:s1');

      await assert.rejects(
        store.bindMemberSession({ roomId:'one', expectedRevision:renamed.revision, roleId, sessionId:'a' }),
        /TeamAgent Sessions cannot be member Sessions/,
      );
      const { sessionId } = await ctx.sessionController.create({ agentPreset:'standard', workspaceId:'w1' });
      assert.equal(sessionId, 's2');
      const switched = await store.bindMemberSession({
        roomId:'one', expectedRevision:renamed.revision, roleId, sessionId,
      });
      assert.deepEqual(switched.bindings, [{ roleId, sessionId:'s2', workspaceId:'w1', preset:'standard' }]);
      assert.deepEqual(membersOf(store), [{ kind:'session', sessionId:'s2', alias:'Enetpulse Event' }]);
      assert.equal(await store.resolveMention({ roomId:'one', reference:`team:role:${roleId}` }), 'session:s2');
    } finally { await store.close(); }
  });
});

test('a remote workspace binding uses the granted host and retries one idempotent Session request', async () => {
  const root = await temp();
  await host(root, async ctx => {
    const base = freshChat(), calls = [], added = [];
    let failOnce = true;
    const chat = {
      ...base,
      async remoteSessions() {
        return [{ hostId:'mac', hostName:'Mac Pro', workspaces:[
          { id:'rw', title:'Enetpulse', sessions:[{ id:'remote-old', access:'send' }] },
        ] }];
      },
      async remoteCreateSession(args) {
        calls.push(args);
        if (failOnce) { failOnce = false; throw new Error('response lost'); }
        return { sessionId:'remote-new', hostId:'mac' };
      },
      async addMember(roomId, member) { added.push(member); return base.addMember.call(chat, roomId, member); },
    };
    const store = new TeamState(ctx, chat, { teamAgentsDir: join(root, 'agents') });
    try {
      const initial = await store.save({ roomId:'one', expectedRevision:0, changes:{} });
      const created = await store.createAbstractMember({
        roomId:'one', expectedRevision:initial.revision, name:'Enetpulse 2.0', workspaceId:'rw', hostId:'mac',
      });
      const roleId = created.roles[0].id;
      assert.deepEqual(created.bindings, [{ roleId, sessionId:null, workspaceId:'rw', preset:'standard', hostId:'mac' }]);
      assert.deepEqual(added, []);
      await assert.rejects(store.resolveMention({ roomId:'one', reference:`team:role:${roleId}` }), /response lost/);
      const pending = await store.view({ roomId:'one' });
      assert.ok(pending.bindings[0].createRequestId, 'the idempotency key is durable before the remote call');
      const resolved = await store.resolveMention({ roomId:'one', reference:`team:role:${roleId}` });
      assert.equal(resolved, 'remote:mac:remote-new');
      assert.equal(calls.length, 2);
      assert.equal(calls[0].hostId, 'mac');
      assert.equal(calls[0].workspaceId, 'rw');
      assert.equal(calls[0].requestId, calls[1].requestId, 'a retry reuses one request id');
      assert.equal(added.at(-1).kind, 'remote');
      assert.equal(added.at(-1).hostId, 'mac');
      assert.equal(added.at(-1).sessionId, 'remote-new');
      assert.equal(await store.resolveMention({ roomId:'one', reference:`team:role:${roleId}` }), 'remote:mac:remote-new');
      assert.equal(calls.length, 2, 'an existing remote Session is not created again');
    } finally { await store.close(); }
  });
});

test('nightly worklogs skip empty days, are idempotent across retries, cross midnight, and survive recovery', async () => {
  const root = await temp();
  await host(root, async (ctx, archived) => {
    const sessions = await fakeSessions(ctx).install();
    const messages = [{ id:'m1', authorAlias:'Alice', author:'alice', text:'Finished the import', sentAt:new Date(2026,0,15,12,0).getTime() }];
    const store = new TeamState(ctx, { ...freshChat(), access:{ grants:[] }, messages:async()=>messages }, { teamAgentsDir:join(root,'agents') });
    try {
      await store.save({ roomId:'one', expectedRevision:0, changes:{ name:'Echo' } });
      await store.createRuntime({ roomId:'one', expectedRevision:1 });
      assert.match(await readFile(join(root,'agents','one','AGENTS.md'),'utf8'), /durable identity/);
      const wrote = await store.nightly({ now:new Date(2026,0,16,9,0).getTime() });
      assert.equal(wrote.length, 1);
      assert.equal(wrote[0].date, '2026-01-15');
      const file = join(root,'agents','one','2026-01-15-工作日志.md');
      const text = await readFile(file, 'utf8');
      assert.match(text, /^---\n/);
      assert.match(text, /\nsummary: /);
      assert.match(text, /Finished the import/);
      const first = await store.worklogs({ roomId:'one' });
      assert.equal(first.length, 1);
      assert.equal(first[0].title, '工作日志');
      assert.equal(first[0].readOnly, true);
      assert.deepEqual(await store.nightly({ now:new Date(2026,0,16,9,1).getTime() }), [], 'a retry does not duplicate the same day');
      assert.deepEqual(await store.nightly({ now:new Date(2026,0,17,9,0).getTime() }), [], 'a day without work creates no file');
      messages.push({ id:'m2', authorAlias:'Bob', author:'bob', text:'Late handoff', sentAt:new Date(2026,0,16,23,59).getTime() });
      assert.equal((await store.nightly({ now:new Date(2026,0,17,9,2).getTime() })).length, 1, 'the previous local day includes a 23:59 message');
      assert.equal((await store.worklogs({ roomId:'one' })).length, 2);
      archived.push('m1');
      await store.archived('m1');
      assert.equal((await store.view({ roomId:'one' })).runtime, 'm2', 'the TeamAgent is recovered by the system');
      assert.equal((await store.worklogs({ roomId:'one' })).length, 2, 'the new Session can read the existing worklogs');
    } finally { await store.close(); }
  });
});

test('an archived TeamAgent is replaced automatically and only its held routine is resumed', async () => {
  const root = await temp(), roomId = 'one';
  const due = Date.parse('2030-01-02T09:00:00.000Z');
  const schedule = fakeSchedule(new Date(due).toISOString());
  await host(root, async (ctx, archived) => {
    const sessions = await fakeSessions(ctx).install();
    sessions.agents.set('a', { session: session('a') });
    await ctx.plugin(c => { c.provide('schedule', schedule); });
    const store = new TeamState(ctx, { ...freshChat(), access: { grants: [], isShared: () => false } }, { teamAgentsDir: join(root, 'agents') });
    const id = 'sched-1';
    try {
      await store.save({ roomId, expectedRevision: 0, changes: { name: 'Echo', runtime: 'a' } });
      await store.addRoutine({ roomId, expectedRevision: 1, title: 'Daily review', time: '09:00', weekdays: [1, 2, 3, 4, 5, 6, 7], timeZone: 'UTC' });
      assert.equal(schedule.entries.get(id).status, 'active');

      // The archive event itself re-hosts in the same memory directory. No old
      // Session code runs, and the same held automation follows the new seat.
      archived.push('a');
      await store.archived('a');
      const revived = await store.view({ roomId });
      assert.equal(revived.runtime, 'm1');
      assert.deepEqual(sessions.created, [{ agentPreset: 'team-agent', cwd: join(root, 'agents', roomId) }]);
      assert.equal(schedule.entries.get(id).status, 'active');
      assert.deepEqual(schedule.entries.get(id).target, { kind: 'session', sessionId: 'm1' });
      assert.equal(revived.routines[0].hold, null);
      assert.deepEqual(membersOf(store), [{ kind: 'session', sessionId: 'm1', alias: 'TeamAgent' }]);

      // A pause the owner made in DSH is not undone when the next Session is
      // replaced. Recovery must not blindly re-arm every confirmed routine.
      schedule.entries.get(id).status = 'paused';
      schedule.entries.get(id).updatedAt = 'owner';
      archived.push('m1');
      await store.archived('m1');
      const paused = await store.view({ roomId });
      assert.equal(paused.runtime, 'm2');
      assert.equal(schedule.entries.get(id).status, 'paused');
      assert.equal(sessions.created.length, 2);

      // A deleted automation is never re-created by the automatic recovery.
      schedule.entries.delete(id);
      archived.push('m2');
      await store.archived('m2');
      assert.equal((await store.view({ roomId })).runtime, 'm3');
      assert.equal(sessions.created.length, 3);

      // Deleting the room removes the automations that would keep waking the old session.
      const again = await store.addRoutine({ roomId, expectedRevision: (await store.view({ roomId })).revision, title: 'Standup', time: '10:00', weekdays: [1, 2, 3, 4, 5], timeZone: 'UTC' });
      assert.equal(again.runtime, 'm3');
      assert.equal(schedule.entries.size, 1);
      await store.removeRoom({ roomId });
      assert.equal(schedule.entries.size, 0);
      assert.equal(await store.view({ roomId }), null);
    } finally { await store.close(); }
  });
});

test('an event bound to a retired TeamAgent reaches the re-hosted one', async () => {
  const root = await temp();
  await host(root, async (ctx, archived) => {
    const sessions = await fakeSessions(ctx).install();
    sessions.agents.set('a', { session: session('a') });
    const store = new TeamState(ctx, { ...freshChat(), access: { grants: [] } }, { teamAgentsDir: join(root, 'agents') });
    try {
      await store.save({ roomId: 'one', expectedRevision: 0, changes: { name: 'Echo', runtime: 'a' } });
      assert.equal(await store.resolveRuntime('a'), 'a');
      assert.equal(await store.resolveRuntime('unknown'), null);

      archived.push('a');
      await store.archived('a');
      assert.equal(await store.resolveRuntime('a'), 'm1');
      const view = await store.view({ roomId: 'one' });
      assert.equal(view.runtime, 'm1');
      assert.equal(store.shareSummaries, undefined);
      assert.equal(store.supervisorState, undefined);
    } finally { await store.close(); }
  });
});


test('a legacy nested team-agents directory is moved to the per-room directory', async () => {
  const root = await temp();
  const legacy = join(root, 'agents', 'team-agents', 'one');
  await mkdir(legacy, { recursive: true });
  await writeFile(join(legacy, 'AGENTS.md'), 'legacy memory');
  await writeFile(join(legacy, 'worklog.md'), '- old entry');
  await host(root, async ctx => {
    const agents = new Map(), created = [];
    await ctx.plugin(c => {
      c.provide('sessionController', { create: async request => {
        created.push(request);
        const id = 'm' + created.length;
        agents.set(id, { session: { id, header: { id, agentPreset: request.agentPreset, isSeeded: false } }, agentPreset: request.agentPreset });
        return { sessionId: id };
      } });
      c.provide('agents', { get: id => agents.get(id) });
      c.provide('agentPresets', { presetForSession: session => session.header.agentPreset });
      c.provide('sessions', { flush: async () => {} });
      c.provide('sessionTitle', { rename: () => ({}) });
    });
    ctx.get('sessionPersistence').list = async () => [...agents.values()].map(agent => agent.session);
    const rooms = { ...chat, ready: Promise.resolve(), state: { rooms: [{ id: 'one', name: 'Echo', members: [] }] }, access: { grants: [] } };
    const store = new TeamState(ctx, rooms, { teamAgentsDir: join(root, 'agents') });
    try {
      await store.save({ roomId: 'one', expectedRevision: 0, changes: { name: 'Echo' } });
      await store.createRuntime({ roomId: 'one', expectedRevision: 1 });
      assert.deepEqual(created[0], { agentPreset: 'team-agent', cwd: join(root, 'agents', 'one') });
      assert.equal(await readFile(join(root, 'agents', 'one', 'AGENTS.md'), 'utf8'), 'legacy memory');
      assert.equal(await readFile(join(root, 'agents', 'one', 'worklog.md'), 'utf8'), '- old entry');
      assert.deepEqual((await store.settings()).teamAgents.map(agent => agent.dir), [join(root, 'agents', 'one')]);
      await assert.rejects(readFile(join(legacy, 'AGENTS.md')), 'the legacy directory is gone');
    } finally { await store.close(); }
  });
});


test('the memory file list leaves the chat transcript out', async () => {
  const root = await temp();
  await host(root, async ctx => {
    const agents = new Map(), created = [];
    await ctx.plugin(c => {
      c.provide('sessionController', { create: async request => {
        created.push(request); const id = 'm' + created.length;
        agents.set(id, { session: { id, header: { id, agentPreset: request.agentPreset, isSeeded: false } }, agentPreset: request.agentPreset });
        return { sessionId: id };
      } });
      c.provide('agents', { get: id => agents.get(id) });
      c.provide('agentPresets', { presetForSession: session => session.header.agentPreset });
      c.provide('sessions', { flush: async () => {} });
      c.provide('sessionTitle', { rename: () => ({}) });
    });
    ctx.get('sessionPersistence').list = async () => [...agents.values()].map(agent => agent.session);
    const rooms = { ...chat, ready: Promise.resolve(), state: { rooms: [{ id: 'one', name: 'Echo', members: [] }] }, access: { grants: [] } };
    const store = new TeamState(ctx, rooms, { teamAgentsDir: join(root, 'agents') });
    try {
      await store.save({ roomId: 'one', expectedRevision: 0, changes: { name: 'Echo' } });
      await store.createRuntime({ roomId: 'one', expectedRevision: 1 });
      await writeFile(join(root, 'agents', 'one', 'messages.jsonl'), '{"id":"m"}\n');
      await writeFile(join(root, 'agents', 'one', 'worklog.md'), '- entry\n');
      const files = await store.memoryFiles({ roomId: 'one' });
      assert.ok(files.some(file => file.name === 'AGENTS.md'));
      assert.ok(files.some(file => file.name === 'worklog.md'));
      assert.ok(!files.some(file => file.name === 'messages.jsonl'), 'the transcript is not a document');
    } finally { await store.close(); }
  });
});
