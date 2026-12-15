import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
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
  const sessions = [session('a'), session('b'), session('c'), session('wrong',{agentPreset:'standard'}), session('fork',{isSeeded:true})];
  try {
    await ctx.plugin(Storage);
    await ctx.plugin(json,{root});
    await ctx.plugin(domain,{backend:'json'});
    await ctx.plugin(c => {
      c.provide('workspaceRegistry',{archivedSessionIds});
      c.provide('sessionPersistence',{list:async()=>sessions});
    });
    await fn(ctx,archivedSessionIds);
  } finally { await ctx.fiber.dispose(); }
}
const temp = () => mkdtemp(join(tmpdir(),'team-state-'));
const chat = {teams:{has:()=>false},state:{rooms:[{id:'one'},{id:'two'},{id:'linked',hostId:'remote'}]}};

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
    assert.deepEqual(await api('teamRoles',{roomId}),[{id:record.roles[0].id,name:'Review',sessionId:null}]);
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

test('TeamAgent and SuperAgent start in their own memory directories, titled and reusable', async () => {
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
    const chat = { ready: Promise.resolve(), teams: { has: () => false }, state: { rooms: [{ id: 'one', name: 'Echo' }] }, access: { grants: [] } };
    const store = new TeamState(ctx, chat, { teamAgentsDir: join(root, 'agents') });
    try {
      await store.save({ roomId: 'one', expectedRevision: 0, changes: { name: 'Echo' } });
      const team = await store.createRuntime({ roomId: 'one', expectedRevision: 1 });
      assert.equal(team.runtime, 'm1');
      assert.deepEqual(created[0], { agentPreset: 'team-agent', cwd: join(root, 'agents', 'team-agents', 'one') });
      assert.deepEqual(titles, [['m1', 'TeamAgent - Echo']]);
      const memoryFile = join(root, 'agents', 'team-agents', 'one', 'AGENTS.md');
      assert.match(await readFile(memoryFile, 'utf8'), /TeamAgent memory/);

      // A re-created session reuses the same directory and never overwrites memory.
      await writeFile(memoryFile, 'custom memory');
      await store.save({ roomId: 'one', expectedRevision: 2, changes: { runtime: null } });
      const again = await store.createRuntime({ roomId: 'one', expectedRevision: 3 });
      assert.equal(again.runtime, 'm2');
      assert.deepEqual(created[1], { agentPreset: 'team-agent', cwd: join(root, 'agents', 'team-agents', 'one') });
      assert.equal(await readFile(memoryFile, 'utf8'), 'custom memory');
      assert.deepEqual(titles[1], ['m2', 'TeamAgent - Echo']);

      const supervisor = await store.createSupervisor({ expectedRevision: 0 });
      assert.equal(supervisor.runtime, 'm3');
      assert.deepEqual(created[2], { agentPreset: 'super-agent', cwd: join(root, 'agents', 'super-agent') });
      assert.deepEqual(titles[2], ['m3', 'SuperAgent']);
      assert.match(await readFile(join(root, 'agents', 'super-agent', 'AGENTS.md'), 'utf8'), /SuperAgent memory/);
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
    const room = await api('createRoom', { request: { name: 'Echo' } });
    assert.equal(created.length, 1);
    assert.deepEqual(created[0], { agentPreset: 'team-agent', cwd: join(root, 'agents', 'team-agents', room.id) });
    assert.deepEqual(titles, [['m1', 'TeamAgent - Echo']]);
    assert.equal((await api('teamState', { roomId: room.id })).runtime, 'm1');
    const settings = await api('teamSettings');
    assert.equal(settings.root, join(root, 'agents'));
    assert.deepEqual(settings.teamAgents.map(agent => agent.dir), [join(root, 'agents', 'team-agents', room.id)]);
    assert.equal(settings.superAgent.dir, join(root, 'agents', 'super-agent'));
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
