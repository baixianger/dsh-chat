import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const requireClient = react => id => {
  if (id === "react") return react;
  assert.equal(id, "@deepseek-ai/dsh-client-ui-primitives/client");
  return { StateDot: "dot", MarkdownText: "markdown", UserMessageBubble: "bubble", SegmentedTabs: "segmentedTabs" };
};

test("client contributes a left-rail rooms panel instead of hijacking a session", async () => {
  let plugin;
  globalThis.window = { __ModuleLoader__: { load(entry) { plugin = entry.factory(requireClient({})); } } };
  try { await import(`../lib/client.js?test=${Date.now()}`); } finally { delete globalThis.window; }
  assert.equal(plugin.inject.includes("slots"), true);
  assert.equal(plugin.inject.includes("workspaces"), true);
  assert.equal(plugin.inject.includes("uiConversation"), false, "no session-scoped conversation contribution remains");
  assert.equal(plugin.inject.includes("uiWorkspace"), true, "the panel needs the native navigator to open bound sessions");
  assert.equal(plugin.inject.includes("shortcuts"), true, "quick search registers through the native shortcut service");
  const registrations = [];
  const disposed = [];
  const cleanups = [];
  plugin.apply({
    connection: {},
    locale: { register: () => () => {}, bind: () => (key) => key },
    sessions: { list: { getSnapshot: () => ({ byId: {} }) } },
    workspaces: { list: { getSnapshot: () => ({ items: [], archivedSessionIds: [] }) } },
    shortcuts: { register: () => () => {}, catalog: { getSnapshot: () => [] } },
    effect: (callback) => { cleanups.push(callback()); },
    slots: {
      inject(name, mount) { mount(); return () => disposed.push(name); },
      register(options, component) { registrations.push({ options, component }); }
    }
  });
  const rail = registrations.find(({ options }) => options.name === "sidebar.panellist");
  const page = registrations.find(({ options }) => options.name === "main");
  assert.equal(rail.options.id, "dsh-chat-rooms");
  assert.equal(page.options.key, "dsh-chat-rooms", "the rail icon and its page share one identity");
  assert.equal(registrations.some(({ options }) => options.name.startsWith("conversation.")), false);
  for (const run of cleanups.reverse()) if (typeof run === "function") run();
  assert.deepEqual([...disposed].sort(), ["main", "sidebar.panellist"]);
});

test("rooms UI stays on DSH theme tokens", async () => {
  const source = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  assert.match(source, /--dsw-alias-border-l2/);
  assert.match(source, /--dsw-alias-label-primary/);
  assert.match(source, /--dsw-alias-bg-layer-2/);
  assert.match(source, /--dsw-alias-button-primary-fill/);
  assert.doesNotMatch(source, /zGbnIq_|qSYn7G_|At1oFq_/);
});

test("the rooms page lists rooms through the host's /api route", async () => {
  const react = fakeReact();
  let plugin;
  globalThis.window = { __ModuleLoader__: { load(entry) { plugin = entry.factory(requireClient(react)); } } };
  try { await import(`../lib/client.js?test=${Date.now()}`); } finally { delete globalThis.window; }
  const registrations = [];
  const previousFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (path, init) => {
    seen.push({ path, body: JSON.parse(init.body) });
    return { ok: true, status: 200, json: async () => ({ ok: true, value: [{ id: "room-1", name: "Release", members: [{ kind: "session", sessionId: "session-2", alias: "Peer", state: "idle" }] }] }) };
  };
  let rendered;
  try {
    plugin.apply({
      connection: {},
      locale: { register: () => () => {}, bind: () => (key) => key },
      sessions: { list: { getSnapshot: () => ({ byId: {} }) } },
      workspaces: { list: { getSnapshot: () => ({ items: [], archivedSessionIds: [] }) } },
      shortcuts: { register: () => () => {}, catalog: { getSnapshot: () => [] } },
      effect: (callback) => callback(),
      slots: { inject: (_name, mount) => (mount(), () => {}), register(options, component) { registrations.push({ options, component }); } }
    });
    const page = registrations.find(({ options }) => options.name === "main");
    rendered = react.render(page.component, {});
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(seen[0].path, "/api/dsh-chat");
    assert.deepEqual(seen[0].body, { endpoint: "listRooms", args: {} });
    const next = react.render(page.component, {});
    assert.ok(findByAriaLabel(next.tree, "Release"), "room rows render after the first read");
  } finally {
    rendered?.unmount();
    if (previousFetch === undefined) delete globalThis.fetch; else globalThis.fetch = previousFetch;
  }
});

function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree?.type) return [];
  return [tree, ...nodes(tree.children)];
}

async function harness(t, overrides = {}) {
  let react = fakeReact(), plugin, page;
  const requests = [], original = globalThis.fetch, opened=[], archivedSessionIds=[], directoryPickerCalls = [];
  const sessionsById = { same: { id: "same", title: "Alice" } };
  const shortcutCommands = [];
  const members = [
    { kind: "session", sessionId: "same", alias: "Alice", state: "idle" },
    { kind: "remote", hostId: "mac", sessionId: "same", alias: "Alice", state: "running" },
    { kind: "session", sessionId: "other", alias: "Bob", state: "offline" }
  ];
  const responses = {
    listRooms: [{ id: "one", name: "One", members }], messages: [],
    localPolicy: { direct: "send", invites: true }, status: { relayMode: "default", peerCount: 2 },
    endpoints: { endpoints: [{ hostId: "mac" }, { hostId: "cold", state: "offline" }] },
    remoteSessions: [{ hostId: "mac", hostName: "Mini", workspaces: [{ id: "w", title: "Project", sessions: [{ id: "same", title: "Remote", access: "send" }] }] }],
    remoteHistory: { canSend: true, messages: [{ role: "user", text: "hello" }, { role: "assistant", text: "response" }] },
    pairCode: { code: "fixture", hostId: "1".repeat(64) }, routes: { lan: false, tailscale: false, bonjour: false, local: [], discovered: [] }, workspaceGrants: [], setWorkspaceGrant: []
  };
  Object.assign(responses, overrides);
  globalThis.window = { __ModuleLoader__: { load(entry) { plugin = entry.factory(requireClient(new Proxy({}, { get: (_, key) => react[key] }))); } } };
  try { await import(`../lib/client.js?fixture=${Math.random()}`); } finally { delete globalThis.window; }
  globalThis.fetch = async (path, init) => {
    const body = JSON.parse(init.body); requests.push({ path, ...body });
    return { ok: true, json: async () => ({ ok: true, value: responses[body.endpoint] }) };
  };
  const renderFactorySlot = (name, props) => {
    if (name !== 'directory.browser') return null;
    directoryPickerCalls.push(props);
    return props.open ? { type: 'directoryBrowser', props, children: [] } : null;
  };
  plugin.apply({ uiWorkspace:{openSession:id=>opened.push(id)}, locale: { register() {}, bind: () => key => key }, sessions: { list: { getSnapshot: () => ({ byId: sessionsById }) } },
    shortcuts: { register(command) { shortcutCommands.push(command); return () => {}; }, catalog: { getSnapshot: () => [{ id: 'chatrooms.search', keys: ['⌘ K'] }] } },
    workspaces: { list: { getSnapshot: () => ({ items: [{ workspaceId: "w", title: "Local", sessionIds: ["same"] }], archivedSessionIds }) } },
    effect: fn => fn(), slots: { inject: (_, fn) => fn(), factory: name => name === 'directory.browser' ? {} : undefined,
      register: (options, component) => { if (options.name === "main") page = component; } } });
  const mount = (component, props) => {
    const instance = fakeReact(); let view;
    t.after(() => view?.unmount());
    return () => { react = instance; view = instance.render(component, props); return view.tree; };
  };
  t.after(() => { globalThis.fetch = original; });
  const render = mount(page, { renderFactorySlot });
  render(); await new Promise(resolve => setImmediate(resolve));
  const child = (name, parent = render) => { const el = nodes(parent()).find(n => n.type.name === name); assert.ok(el, name); return mount(el.type, el.props); };
  return { render, child, requests, responses, members, opened, archivedSessionIds, shortcutCommands, directoryPickerCalls, sessionsById };
}

test('group rail opens matching native and remote sessions without same-id fallback or eager history',async t=>{
  const {child,requests,opened,render,responses}=await harness(t);
  responses.teamRoles=[{id:'one',name:'Local reviewer',sessionId:'same'},{id:'two',name:'Vacant QA',sessionId:null}];
  const chat=child('RoomChat');
  chat();await new Promise(resolve=>setImmediate(resolve));
  // The member tab is the default, so the pane is present without a click.
  const pane=child('MemberPane',chat);
  pane();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(nodes(pane()).filter(n=>n.children.includes('Local reviewer')).length,1);
  assert.ok(nodes(pane()).some(n=>n.children.includes('roleAwaiting: Vacant QA')));
  const buttons=nodes(pane()).filter(n=>n.type==='button'&&n.children.includes('openBound'));
  assert.equal(buttons.length,2);
  assert.ok(!requests.some(r=>r.endpoint==='remoteHistory'));
  buttons[0].props.onClick();assert.deepEqual(opened,['same']);
  buttons[1].props.onClick();assert.deepEqual(opened,['same']);
  const target=nodes(render()).find(n=>n.type.name==='DirectSession');
  assert.equal(target.props.host.hostId,'mac');assert.equal(target.props.session.id,'same');
  tabsOf(chat()).props.onChange('memory');
  assert.ok(!nodes(chat()).some(n=>n.type.name==='MemberPane'));
});

test('the room sidebar is three tabs: members, calendar and memory; settings is a dialog from the gear', async t => {
  const { child, responses } = await harness(t);
  responses.teamState = { revision: 1, roles: [], tasks: [], runtime: null };
  const chat = child('RoomChat');
  assert.deepEqual(tabsOf(chat()).props.items.map(tab => tab.value), ['overview', 'members', 'agenda', 'memory']);
  const pane = child('MemberPane', chat); pane(); await settle();
  assert.ok(findByAriaLabel(pane(), 'addMember'), 'the add-member button sits in the members pane');
  assert.equal(findByAriaLabel(chat(), 'addMember'), undefined, 'not in the tab bar');
  tabsOf(chat()).props.onChange('agenda');
  const calendar = child('TeamCalendar', chat); calendar(); await settle();
  assert.ok(nodes(calendar()).some(n => n.type === 'select'), 'tasks keep their status filter inside the calendar tab');
  tabsOf(chat()).props.onChange('memory');
  const memory = child('MemoryPane', chat); memory(); await settle();
  assert.ok(nodes(memory()).some(n => n.type.name === 'TeamManagement'), 'the memory tab holds the project memory form');
  findByAriaLabel(chat(), 'roomSettings').props.onClick();
  const settings = child('RoomsSettings'); settings();
  assert.ok(nodes(settings()).some(n => n.type.name === 'RoomConfig'), 'the gear opens the room settings section');
});


test('a TeamAgent-proposed routine waits for the owner to confirm it', async t => {
  const { child, requests, responses } = await harness(t);
  responses.teamState = { revision: 3, roles: [], tasks: [], runtime: 'same', routines: [{ id: 'r1', title: 'Standup', time: '09:00', weekdays: [1, 2, 3, 4, 5], confirmed: false }] };
  const chat = child('RoomChat');
  tabsOf(chat()).props.onChange('agenda');
  const calendar = child('TeamCalendar', chat); calendar(); await settle();
  await nodes(calendar()).find(n => n.type === 'button' && n.children.includes('routineConfirm')).props.onClick();
  assert.deepEqual(requests.find(r => r.endpoint === 'confirmRoutine').args, { roomId: 'one', expectedRevision: 3, routineId: 'r1' });
});

test('the calendar switches between week and month grids', async t => {
  const { child, responses } = await harness(t);
  responses.teamState = { revision: 1, roles: [], tasks: [{ id: 'a', title: 'Review', requires: [], status: 'planned', dueAt: Date.now() }], runtime: null };
  const chat = child('RoomChat');
  tabsOf(chat()).props.onChange('agenda');
  const calendar = child('TeamCalendar', chat); calendar(); await settle();
  const dayButtons = () => nodes(calendar()).filter(n => n.type === 'button' && n.children.some(c => c?.type === 'b'));
  assert.equal(dayButtons().length, 7);
  nodes(calendar()).find(n => n.type === 'button' && n.children.includes('agendaViewMonth')).props.onClick();
  assert.equal(dayButtons().length, 42);
  nodes(calendar()).find(n => n.type === 'button' && n.children.includes('agendaViewWeek')).props.onClick();
  assert.equal(dayButtons().length, 7);
  assert.ok(nodes(calendar()).some(n => n.props?.['aria-label'] === 'agendaFilter'), 'the status filter is labelled without a visible label');
  const all = nodes(calendar());
  const taskAt = all.findIndex(n => n.type === 'bdi' && n.children[0] === 'Review');
  const routinesAt = all.findIndex(n => n.children.includes('routines · 0'));
  assert.ok(taskAt >= 0 && routinesAt > taskAt, 'tasks come before routines');
  assert.equal(all.some(n => n.type === 'button' && n.children.includes('agendaAll')), false, 'no second "all tasks" control');
});

test('manager navigation rechecks the local registry at click time and never recreates archived sessions',async t=>{
  const {child,requests,opened,responses,archivedSessionIds}=await harness(t);
  responses.teamRoles={roles:[],revision:7,manager:{name:'Manager',runtime:'same'}};
  responses.teamState={roomId:'one',revision:7,name:'Manager',summary:'',decisions:'',roles:[],tasks:[],runtime:'same'};
  const chat=child('RoomChat');chat();await settle();
  const pane=child('MemberPane',chat);pane();await settle();
  const buttons=nodes(pane()).filter(n=>n.type==='button'&&n.children.includes('openBound'));
  assert.ok(buttons.length>=1);
  buttons[0].props.onClick();archivedSessionIds.push('same');buttons[0].props.onClick();
  assert.deepEqual(opened,['same']);
  assert.ok(!requests.some(r=>r.endpoint.startsWith('create')));
});

test('task status filter does not count unconfirmed delivery as receipt',async t=>{
  const {child,responses}=await harness(t);
  const chat=child('RoomChat');
  responses.teamState={revision:1,roles:[],tasks:[true,false].map((acknowledged,i)=>({id:String(i),title:`Task ${i}`,requires:[],status:'dispatched',dispatch:{acknowledged,recipient:'session:a'},dueAt:null}))};
  tabsOf(chat()).props.onChange('agenda');
  const tasks=child('TeamCalendar',chat);tasks();await new Promise(resolve=>setImmediate(resolve));
  const select=nodes(tasks()).find(n=>n.type==='select');
  for(const [value,title] of [['dispatched','Task 0'],['unconfirmed','Task 1']]){
    select.props.onChange({target:{value}});
    assert.deepEqual(nodes(tasks()).filter(n=>n.type==='bdi').map(n=>n.children[0]),[title]);
  }
});

test('calendar stays inside the owned room, reads on demand and writes only the selected task revision',async t=>{
  const {child,requests,responses}=await harness(t);
  const render=child('RoomChat');
  assert.ok(tabsOf(render()).props.items.some(tab=>tab.value==='agenda'));
  responses.teamState={revision:3,roles:[],tasks:[{id:'a',title:'Review',requires:[],status:'planned',dueAt:null}]};
  responses.updateTeamTask={...responses.teamState,revision:4,tasks:[]};
  tabsOf(render()).props.onChange('agenda');
  const calendar=child('TeamCalendar',render);
  calendar();await new Promise(resolve=>setImmediate(resolve));
  const buttons=()=>nodes(calendar()).filter(n=>n.type==='button');
  assert.equal(buttons().filter(n=>n.children.some(c=>c?.type==='b')).length,7);
  await buttons().find(n=>n.children.includes('moveWorking')).props.onClick();
  assert.deepEqual(requests.find(r=>r.endpoint==='updateTeamTask').args,{roomId:'one',expectedRevision:3,action:{type:'transition',id:'a',status:'working',note:''}});
  assert.ok(!requests.some(r=>r.endpoint==='setTeamCoordination'));
  responses.listRooms[0].hostId='foreign';
  assert.ok(!tabsOf(render()).props.items.some(tab=>tab.value==='agenda'));
});

test('TeamAgent actions sit in its member row, stay read-only on open and only run on a click',async t=>{
  const {child,requests,responses}=await harness(t);
  responses.teamState={roomId:'one',revision:7,name:'Echo',summary:'Project',decisions:'local',roles:[],tasks:[],runtime:'a'};
  responses.teamRoles={roles:[],revision:7,manager:{name:'Echo',runtime:'a'}};
  responses.teamCoordination={status:'off'};
  responses.teamProgress={turns:2};
  const chat=child('RoomChat'); chat(); await settle();
  const pane=child('MemberPane',chat); pane(); await settle();
  const btn=key=>nodes(pane()).find(n=>n.type==='button'&&n.children.includes(key));
  assert.ok(!requests.some(r=>['createTeamRuntime','injectTeamSnapshot','setTeamCoordination'].includes(r.endpoint)));
  assert.equal(btn('superNew'),undefined);
  assert.equal(btn('superShare'),undefined);
  assert.ok(!requests.some(r=>r.endpoint.includes('supervisor')||r.endpoint==='shareSummaries'));
  assert.equal(btn('managerNew'),undefined,'a live TeamAgent has no create button');
  const approval=nodes(pane()).find(n=>n.props?.name==='approval');
  assert.equal(approval.props.required,true); assert.ok(!approval.props.defaultChecked);
  await btn('managerInject').props.onClick();
  assert.deepEqual(requests.filter(r=>r.endpoint==='injectTeamSnapshot').at(-1).args,{roomId:'one',expectedRevision:7});
  assert.equal(requests.some(r=>r.endpoint==='teamProgress'),true);
  assert.ok(!requests.some(r=>r.endpoint==='setTeamCoordination'));
  // memory editing lives on its own tab and only saves on submit
  tabsOf(chat()).props.onChange('memory');
  const memory=child('MemoryPane', chat); memory(); await settle();
  const panel=child('TeamManagement', memory); panel(); await settle();
  const pbtn=key=>nodes(panel()).find(n=>n.type==='button'&&n.children.includes(key));
  assert.equal(pbtn('projectSave').props.disabled,true);
  pbtn('projectAdd').props.onClick();
  assert.equal(pbtn('projectSave').props.disabled,false);
  pbtn('projectUndo').props.onClick();
  assert.equal(pbtn('projectSave').props.disabled,true);
  // the TeamAgent row is the only place for its actions, so the team block has no second TeamAgent
  assert.equal(nodes(pane()).filter(n=>n.type==='details').length>=1,true);
});
function apiHas(requests, endpoint) { return requests.some(r => r.endpoint === endpoint); }

test("badge selection is a set of member references, independent of all draft text", async t => {
  const { child, requests, members } = await harness(t);
  const render = child("RoomChat");
  const badges = () => nodes(findByAriaLabel(render(), "mentionSession")).filter(n => n.type === "button");
  const submit = text => {
    findByAriaLabel(render(), "message").props.onChange({ target: { value: text } });
    return nodes(render()).find(n => n.type === "form").props.onSubmit({ preventDefault() {} });
  };
  const sent = () => requests.filter(r => r.endpoint === "send").map(r => r.args.request.mentions);
  assert.equal(badges()[2].props.disabled, true);
  await submit("@Alice @Bob @all");
  badges()[0].props.onClick(); badges()[1].props.onClick();
  assert.equal(badges()[1].props["aria-pressed"], true);
  await submit("no names here");
  badges()[0].props.onClick(); badges()[1].props.onClick(); badges()[0].props.onClick();
  members[1].state = "offline";
  await submit("must not go to anyone");
  members[1].state = "idle";
  await submit("@Bob");
  assert.deepEqual(sent(), [[], ["session:same", "remote:mac:same"], ["remote:mac:same"]]);
});

test('the mention chooser shows one short TeamAgent name, not the session title with the room suffix', async t => {
  const { child, responses, sessionsById } = await harness(t);
  responses.teamRoles = { roles: [], revision: 3, manager: { name: 'Echo', runtime: 'same' } };
  sessionsById.same = { id: 'same', displayTitle: 'TeamAgent - Echo' };
  const chat = child('RoomChat'); chat(); await settle();
  const labels = nodes(findByAriaLabel(chat(), 'mentionSession')).filter(n => n.type === 'button')
    .map(n => (Array.isArray(n.children) ? n.children.join('') : String(n.children ?? '')));
  assert.deepEqual(labels.filter(label => label.includes('@TeamAgent')), ['@TeamAgent'],
    'one TeamAgent candidate, without “ - Echo”');
});

test('a member with unknown state stays selectable and is not called offline', async t => {
  const { child, members, requests } = await harness(t);
  members[2].state = 'unknown';
  const chat = child('RoomChat'); chat(); await settle();
  const choice = () => nodes(findByAriaLabel(chat(), 'mentionSession')).filter(n => n.type === 'button')
    .find(n => (Array.isArray(n.children) ? n.children.join('') : String(n.children ?? '')).includes('@Bob'));
  assert.equal(choice().props.disabled, false);
  assert.ok(!JSON.stringify(choice()).includes('offline'), 'unknown is not rendered as offline');
  choice().props.onClick();
  findByAriaLabel(chat(), 'message').props.onChange({ target: { value: 'hello' } });
  await nodes(chat()).find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.deepEqual(requests.find(r => r.endpoint === 'send').args.request.mentions, ['session:other']);
});

test('the composer keeps Enter as a newline and sends only on Shift+Enter outside IME composition', async t => {
  const { child, requests } = await harness(t);
  const chat = child('RoomChat'); chat(); await settle();
  const field = () => findByAriaLabel(chat(), 'message');
  const sends = () => requests.filter(r => r.endpoint === 'send').length;
  field().props.onChange({ target: { value: 'hello' } });
  let prevented = 0;
  field().props.onKeyDown({ key: 'Enter', shiftKey: false, preventDefault() { prevented++; } });
  assert.equal(prevented, 0);
  assert.equal(sends(), 0);
  field().props.onKeyDown({ key: 'Enter', shiftKey: true, isComposing: true, preventDefault() { prevented++; } });
  assert.equal(prevented, 0);
  assert.equal(sends(), 0);
  await field().props.onKeyDown({ key: 'Enter', shiftKey: true, preventDefault() { prevented++; } });
  await settle();
  assert.ok(prevented >= 1);
  assert.equal(sends(), 1);
});

test("device selection scopes history and sends to the remote host, without a local session binding", async t => {
  const { render, child, requests, responses } = await harness(t);
  assert.ok(findByAriaLabel(render(), "One"));
  assert.ok(nodes(render()).some(n => n.children.includes("cold")));
  assert.ok(!requests.some(r => ["pairCode", "ticket", "routes"].includes(r.endpoint)));
  findByAriaLabel(render(), "Remote").props.onClick();
  const direct = child("DirectSession"); direct(); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(nodes(direct()).filter(n => ["bubble", "markdown"].includes(n.type)).map(n => n.type), ["bubble", "markdown"]);
  findByAriaLabel(direct(), "message").props.onChange({ target: { value: "send" } });
  nodes(direct()).find(n => n.type === "form").props.onSubmit({ preventDefault() {} });
  assert.deepEqual(requests.find(r => r.endpoint === "remoteSend").args, { hostId: "mac", sessionId: "same", text: "send" });
  responses.remoteHistory.canSend = false;
  assert.equal(findByAriaLabel(direct(), "message"), undefined);
});

test("pairing accepts a legacy ticket via Weave; grants are scoped to one device", async t => {
  const { render, child, requests } = await harness(t);
  findByAriaLabel(render(), "more").props.onClick();
  findByAriaLabel(render(), "pair").props.onClick();
  const settings = child("RoomsSettings"); settings();
  const pair = child("DeviceSettings", settings); pair(); await new Promise(resolve => setImmediate(resolve));
  nodes(pair()).find(n => n.type === "textarea" && !n.props.readOnly).props.onChange({ target: { value: "peer-ticket" } });
  await nodes(pair()).find(n => n.type === "button" && n.children.includes("trust")).props.onClick();
  assert.deepEqual(requests.find(r => r.endpoint === "trust"), { path: "/api/dsh-weave", endpoint: "trust", args: { ticket: "peer-ticket" } });
  findByAriaLabel(render(), "more").props.onClick();
  findByAriaLabel(render(), "sharePermissions").props.onClick();
  const settings2 = child("RoomsSettings"); settings2();
  const share = child("SharePermissions", settings2); share(); await settle();
  expandShare(share, 'Local');
  assert.equal(nodes(share()).some(n => n.props.className === 'dshChatShareSessions'), false, 'no session list under a project');
  assert.ok(nodes(share()).some(n => n.children.includes("mac")) === false, 'machines are labelled by name, not by host id');
  nodes(share()).find(n => n.type === "select").props.onChange({ target: { value: "read" } });
  assert.deepEqual(requests.find(r => r.endpoint === "setWorkspaceGrant").args, { hostId: "mac", workspaceId: "w", access: "read" });
});

const button = (render, label) => nodes(render()).find(n => n.type === "button" && n.children.includes(label));
const field = value => ({ target: { value } });
const check = checked => ({ target: { checked } });
const settle = () => new Promise(resolve => setImmediate(resolve));

async function openDevice({ render, child }, key = "pair") {
  findByAriaLabel(render(), "more").props.onClick();
  findByAriaLabel(render(), key).props.onClick();
  const settings = child("RoomsSettings"); settings();
  const view = child("DeviceSettings", settings); view(); await settle();
  return view;
}

test("device groups expand directly into workspaces without a gear; More and profile stay outside the scroll list", async t => {
  const { render } = await harness(t);
  const page = render();
  const list = nodes(page).find(n => n.props.className === "dshChatRoomsList");
  const groups = nodes(list).filter(n => n.props.className === "dshChatDeviceGroup");
  assert.equal(groups.length, 2);
  assert.equal(groups[0].children.length, 1, 'no settings button sits next to a device');
  const [details] = groups[0].children;
  assert.equal(details.type, "details");
  const summary = details.children[0];
  assert.equal(summary.type, "summary");
  assert.ok(!nodes(summary).some(n => n.type === "button"));
  assert.equal(groups[1].children[0].type, 'div', 'a device with no shared sessions is a quiet status row, not a dead-end disclosure');
  assert.equal(textOf(groups[1]).includes('noShared'), false);
  assert.ok(!nodes(list).some(n => String(n.props?.["aria-label"] ?? "").startsWith("deviceSettings")));
  const stateLabels = groups.map(group => nodes(group).find(n => n.props?.role === "img")?.props["aria-label"]);
  assert.deepEqual(stateLabels, ["online", "offline"], 'device state is a StateDot with an aria-label, not text');
  assert.ok(nodes(groups[0]).some(n => n.type === "dot"));
  assert.equal(groups[0].children[0].children[1][0].type, "details");
  const footer = nodes(page).find(n => n.props.className === "dshChatRoomsFoot");
  assert.equal(findByAriaLabel(list, "pair"), undefined);
  assert.equal(findByAriaLabel(footer, "pair"), undefined);
  assert.equal(findByAriaLabel(footer, "more").props["aria-expanded"],false);
  assert.ok(nodes(footer).some(n => n.type.name === "ProfileButton"));
});

test("More menu supports keyboard navigation, Escape and outside dismissal", async t => {
  const {render} = await harness(t);
  const more = () => findByAriaLabel(render(), "more");
  const trigger = more();
  const events = [], listeners = {};
  trigger.props.ref.current = { focus() { events.push('trigger'); }, contains: () => false };
  const entries = [0,1,2].map(i => ({ focus() { events.push(i); } }));
  const panel = { children: entries, firstElementChild: entries[0], lastElementChild: entries[2], contains: el => entries.includes(el),
    ownerDocument: { addEventListener(type, cb) { listeners[type]=cb; }, removeEventListener() {} } };
  const key = (key,target) => ({key,target,currentTarget:panel,preventDefault(){},stopPropagation(){}});
  trigger.props.onKeyDown(key('ArrowUp'));
  const menu = () => nodes(render()).find(n=>n.props.role==='menu');
  const opened = menu();
  assert.deepEqual(nodes(opened).filter(n=>n.props.role==='menuitem').map(n=>n.props['aria-label']),['pair','sharePermissions','networkTitle']);
  // The fake renderer does not mount DOM nodes. Attach the stub and reopen.
  opened.props.ref.current = panel;
  more().props.onClick();
  more().props.onKeyDown(key('ArrowUp'));
  const nav = menu().props.onKeyDown;
  nav(key('ArrowDown', entries[2])); nav(key('ArrowUp', entries[0])); nav(key('Home', entries[1])); nav(key('End',entries[0]));
  listeners.keydown(key('Escape'));
  assert.deepEqual(events,[2,0,2,0,2,'trigger']);
  assert.equal(menu(),undefined);
  more().props.onClick(); assert.ok(menu());
  listeners.pointerdown({target:entries[1]}); assert.ok(menu());
  listeners.pointerdown({target:{}}); assert.equal(menu(),undefined);
});

test('local policy saves each change immediately, and the device grant editor explains the global ceiling', async t => {
  const fixture = await harness(t);
  const {render, child, requests, responses} = fixture;
  findByAriaLabel(render(), 'more').props.onClick();
  findByAriaLabel(render(), 'sharePermissions').props.onClick();
  const settings = child('RoomsSettings'); settings();
  const share = child('SharePermissions', settings); share(); await settle();
  const edit = child('LocalPermissions', share); edit(); await settle();
  assert.deepEqual(requests.find(r=>r.endpoint==='localPolicy'),{path:'/api/dsh-chat',endpoint:'localPolicy',args:{}});
  const radios = () => nodes(edit()).filter(n=>n.props.type==='radio');
  const invites = () => nodes(edit()).find(n=>n.props.type==='checkbox');
  assert.deepEqual(radios().map(n=>[n.props.value,n.props.checked]),[['none',false],['read',false],['send',true]]);
  assert.equal(invites().props.checked,true);
  assert.equal(nodes(edit()).some(n=>n.type==='button' && n.children.includes('profileSave')), false, 'no separate Save button');
  radios()[0].props.onChange(); await settle();
  assert.deepEqual(requests.filter(r=>r.endpoint==='setLocalPolicy').at(-1).args,{direct:'none',invites:true});
  invites().props.onChange(check(false)); await settle();
  assert.deepEqual(requests.filter(r=>r.endpoint==='setLocalPolicy').at(-1).args,{direct:'none',invites:false});
  assert.ok(nodes(render()).some(n=>n.type==='dialog'), 'saving keeps the settings dialog open');
  assert.ok(nodes(edit()).some(n => n.children.includes('saved')), 'the autosave is acknowledged in place');
  responses.localPolicy={direct:'none',invites:false};
  responses.workspaceGrants=[{hostId:'mac',workspaceId:'w',access:'send'}];
  findByAriaLabel(render(), 'more').props.onClick();
  findByAriaLabel(render(), 'sharePermissions').props.onClick();
  const settings2 = child('RoomsSettings'); settings2();
  const again = child('SharePermissions', settings2); again(); await settle();
  expandShare(again, 'Local');
  assert.equal(nodes(again()).find(n=>n.type==='select').props.value,'send');
  assert.ok(!requests.some(r=>r.endpoint==='setWorkspaceGrant'));
});

test("the room owner can delete a local room after confirming", async t => {
  const { child, requests } = await harness(t);
  const config = roomSettings(child);
  config(); await settle();
  const btn = label => nodes(config()).find(n => n.type === 'button' && n.children.includes(label));
  btn('deleteRoom').props.onClick();
  assert.ok(nodes(config()).some(n => n.children.includes('deleteRoomConfirm')));
  assert.ok(!requests.some(r => r.endpoint === 'deleteRoom'));
  await btn('deleteRoom').props.onClick();
  assert.deepEqual(requests.find(r => r.endpoint === 'deleteRoom').args, { roomId: 'one' });
});

test("native dialogs preserve the active direct thread, restore focus and do not replace its draft", async t => {
  const { render, child } = await harness(t);
  findByAriaLabel(render(), "Remote").props.onClick();
  const thread = () => nodes(render()).find(n => n.type.name === "DirectSession");
  const original = thread();
  const direct = child("DirectSession"); direct(); await settle();
  findByAriaLabel(direct(), "message").props.onChange(field("unfinished"));
  const events = [];
  const trigger = { isConnected: true, focus: () => events.push("focus") };
  const currentDialog = () => nodes(render()).find(n => n.type === "dialog");
  const sections = [["pair", "DeviceSettings"], ["networkTitle", "NetworkSettings"], ["sharePermissions", "SharePermissions"], ["profile", "LocalProfile"]];
  for (const [triggerName, component] of sections) {
    if (triggerName === "profile") {
      nodes(render()).find(n => n.type.name === "ProfileButton").props.onClick({ currentTarget: trigger });
    } else {
      const more = findByAriaLabel(render(), "more");
      more.props.ref.current = trigger;
      more.props.onClick();
      findByAriaLabel(render(), triggerName).props.onClick({ currentTarget: trigger });
    }
    const dialog = currentDialog();
    assert.equal(findByAriaLabel(render(), "more").props["aria-expanded"], false);
    assert.equal(dialog.props["aria-label"], "settingsTitle");
    assert.equal(dialog.props.ref.current.open, true);
    assert.equal(thread().type, original.type);
    assert.equal(thread().props.key, original.props.key);
    const settings = child("RoomsSettings"); settings();
    assert.ok(nodes(settings()).some(n => n.type.name === component), component + " is the preselected section");
    assert.equal(nodes(settings()).filter(n => n.props.className === "dshChatSettingsNavItem" && n.props["aria-current"] === "true").length, 1);
    dialog.props.onClick({ target: {}, currentTarget: dialog });
    assert.ok(currentDialog(), "clicking content keeps dialog open");
    findByAriaLabel(settings(), "closeDialog").props.onClick();
    assert.equal(currentDialog(), undefined);
    assert.equal(dialog.props.ref.current.open, false);
    assert.equal(thread().props.key, original.props.key);
    assert.equal(findByAriaLabel(direct(), "message").props.value, "unfinished");
  }
  assert.deepEqual(events, ["focus", "focus", "focus", "focus"]);
});

test("network settings autosave route changes and stay independent from pairing and ticket generation", async t => {
  const fixture = await harness(t);
  const { requests, responses, render, child } = fixture;
  responses.endpoints.endpoints[0].routes = [{ kind:"iroh",active:true }];
  findByAriaLabel(render(), "more").props.onClick();
  findByAriaLabel(render(), "networkTitle").props.onClick();
  const settings = child("RoomsSettings"); settings();
  const network = child("NetworkSettings", settings); network(); await settle();
  const toggle = key => findByAriaLabel(network(), key).props;
  assert.ok(nodes(network()).some(n=>n.children.includes("irohSelected: 1")));
  assert.ok(nodes(network()).some(n=>n.children.includes("relayMode: default")));
  assert.equal(nodes(network()).filter(n=>n.type==="textarea").length,0);
  for (const id of ["lan", "Tailscale", "Bonjour"]) assert.equal(toggle(id).checked, false);
  assert.equal(toggle("Bonjour").disabled, true);
  assert.equal(button(network, "saveRoutes"), undefined, 'route toggles save themselves');
  assert.equal(button(network, "reloadRoutes").props.disabled, false);
  let flags = { lan: true, tailscale: false, bonjour: false };
  responses.configureRoutes = { ...flags, discovered: [], local: [] };
  responses.pairCode = { ...responses.pairCode, code: "renewed" };
  toggle("lan").onChange(check(true));
  assert.equal(button(network, "reloadRoutes").props.disabled, true);
  await settle();
  assert.deepEqual(requests.filter(r => r.endpoint === "configureRoutes").at(-1), { path: "/api/dsh-weave", endpoint: "configureRoutes", args: flags });
  assert.equal(toggle("lan").checked, true);
  assert.equal(toggle("Bonjour").disabled, false);
  flags = { lan: true, tailscale: true, bonjour: false };
  responses.configureRoutes = { ...flags, discovered: [], local: [{ kind: "tailscale", address: "fd7a:115c:a1e0::3", port: 9229 }] };
  toggle("Tailscale").onChange(check(true));
  await settle();
  assert.deepEqual(requests.filter(r => r.endpoint === "configureRoutes").at(-1).args, flags);
  assert.ok(nodes(network()).some(n => n.children.includes("Tailscale · [fd7a:115c:a1e0::3]:9229")));
  assert.ok(nodes(network()).some(n => n.children.includes("saved")));
  assert.equal(button(network, "reloadRoutes").props.disabled, false);
  assert.ok(!requests.some(r=>["pairCode","ticket","trust"].includes(r.endpoint)));
  findByAriaLabel(settings(),"closeDialog").props.onClick();
  const pair = await openDevice(fixture);
  assert.equal(nodes(pair()).find(n=>n.type==="textarea" && n.props.readOnly).props.value,"renewed");
  assert.equal(findByAriaLabel(pair(),"lan"), undefined);
  assert.equal(button(pair,"saveRoutes"), undefined);
  nodes(pair()).find(n => n.type === "textarea" && !n.props.readOnly).props.onChange(field(" peer-code "));
  await button(pair, "trust").props.onClick();
  assert.deepEqual(requests.find(r => r.endpoint === "trust").args, { ticket: "peer-code" });
});

test("Bonjour only prefills the direct form and editing any field invalidates verification", async t => {
  const fixture = await harness(t);
  const { responses, requests, child } = fixture;
  const peer = { hostId: "a".repeat(64), address: "192.168.10.11", port: 3081 };
  responses.routes = { lan: true, bonjour: true, discovered: [peer], local: [] };
  const pair = await openDevice(fixture);
  const direct = child("DirectPair", pair);
  const input = label => findByAriaLabel(direct(), label).props;
  const submit = () => button(direct, "directTrust").props;
  button(direct, `${peer.address}:${peer.port} · ${peer.hostId.slice(0,12)}…`).props.onClick();
  assert.equal(input("peerKey").value, peer.hostId);
  assert.equal(input("peerAddress").value, peer.address);
  assert.equal(input("peerPort").value, "3081");
  assert.equal(submit().disabled, true);
  await submit().onClick();
  input("verifyKey").onChange(check(true));
  assert.equal(submit().disabled, false);
  input("peerAddress").onChange(field("203.0.113.1"));
  assert.equal(input("verifyKey").checked, false);
  assert.equal(input("verifyKey").disabled, true);
  input("peerAddress").onChange(field(peer.address));
  input("peerPort").onChange(field("65536"));
  assert.equal(input("verifyKey").disabled, true);
  input("peerPort").onChange(field(String(peer.port)));
  input("verifyKey").onChange(check(true));
  assert.ok(!requests.some(r => ["trust", "trustDirect", "configureRoutes"].includes(r.endpoint)));
  await submit().onClick();
  assert.deepEqual(requests.filter(r => r.endpoint === "trustDirect"), [{ path: "/api/dsh-weave", endpoint: "trustDirect", args: peer }]);
});

test("adding a Tailscale route to a paired device pins its key and never requests a pairing code", async t => {
  const fixture = await harness(t);
  const { responses, requests, child } = fixture;
  const hostId = "b".repeat(64);
  Object.assign(responses.endpoints.endpoints[0], { hostId, routes: [{ kind: "lan", active: true, latencyMs: 2 }, { kind: "iroh", active: false }] });
  findByAriaLabel(fixture.render(), "refresh").props.onClick();
  fixture.render(); await settle();
  responses.routes = { lan: true, bonjour: true, local: [], discovered: [{ hostId: "a".repeat(64), address: "10.0.0.2", port: 8080 }] };
  findByAriaLabel(fixture.render(), "more").props.onClick();
  findByAriaLabel(fixture.render(), "pair").props.onClick();
  const settings = fixture.child("RoomsSettings"); settings();
  const settingsView = fixture.child("PairedMachines", settings); settingsView(); await settle();
  assert.ok(!nodes(settingsView()).some(n => n.type.name === "DeviceSettings"), 'machine settings load only when the machine is picked');
  const machineRow = nodes(settingsView()).find(n => n.type === 'details' && textOf(n.children[0]).includes('bbbbbbbbbbbb'));
  assert.ok(machineRow);
  machineRow.props.onToggle({ currentTarget: { open: true } });
  const deviceSettings = fixture.child("DeviceSettings", settingsView); deviceSettings(); await settle();
  const rows = nodes(deviceSettings()).filter(n => n.type === "li");
  assert.deepEqual(rows.map(n => n.children[0]), ["lan · activeRoute · 2 ms", "Iroh · inactiveRoute"]);
  const direct = child("DirectPair", deviceSettings);
  const input = label => findByAriaLabel(direct(), label).props;
  assert.ok(nodes(direct()).some(n => n.children.includes("noneFound")));
  assert.equal(input("peerKey").value, hostId);
  assert.equal(input("peerKey").readOnly, true);
  input("peerAddress").onChange(field("fd7a:115c:a1e0::8"));
  input("peerPort").onChange(field("3082"));
  input("verifyKey").onChange(check(true));
  await button(direct, "addRoute").props.onClick();
  assert.deepEqual(requests.find(r => r.endpoint === "trustDirect").args, { hostId, address: "fd7a:115c:a1e0::8", port: 3082 });
  assert.equal(input("verifyKey").checked, false);
  assert.ok(!requests.some(r => ["pairCode", "ticket", "trust"].includes(r.endpoint)));
});

test("Room creation keeps the old request by default and sends distributed only by opt-in with Weave", async t => {
  const { render, requests, responses } = await harness(t);
  const start = () => {
    button(render, "newRoom").props.onClick();
    findByAriaLabel(render(), "newRoom").props.onChange(field("Project"));
    const input = findByAriaLabel(render(), "distributed");
    assert.equal(input.props.checked, false);
    return input;
  };
  const submit = () => nodes(render()).find(n => n.type === "form").props.onSubmit({ preventDefault() {} });
  start(); await submit();
  const opt = start(); assert.equal(opt.props.disabled, false);
  opt.props.onChange(check(true)); await submit();
  start().props.onChange(check(true));
  findByAriaLabel(render(), "cancel").props.onClick();
  responses.endpoints = undefined;
  findByAriaLabel(render(), "refresh").props.onClick();
  render(); await settle();
  assert.equal(start().props.disabled, true);
  assert.deepEqual(requests.filter(r => r.endpoint === "createRoom").map(r => r.args.request), [{ name: "Project" }, { name: "Project", distributed: true }]);
});

function roomSettings(child) {
  const chat = child("RoomChat");
  findByAriaLabel(chat(), "roomSettings").props.onClick();
  const settings = child("RoomsSettings"); settings();
  return child("RoomConfig", settings);
}

test("only locally hosted rooms without remote members can be upgraded explicitly", async t => {
  const { child, responses, members, requests } = await harness(t);
  const blocked = button(roomSettings(child), "enableTeam");
  assert.equal(blocked.props.disabled, true);
  await blocked.props.onClick();
  members.splice(1, 1);
  const room = responses.listRooms[0];
  room.hostId = "other";
  assert.equal(button(roomSettings(child), "enableTeam"), undefined);
  delete room.hostId;
  const upgrade = button(roomSettings(child), "enableTeam");
  assert.equal(upgrade.props.disabled, false);
  await upgrade.props.onClick();
  assert.deepEqual(requests.filter(r => r.endpoint === "enableTeam"), [ { path: "/api/dsh-chat", endpoint: "enableTeam", args: { roomId: "one" } } ]);
});

test("Team shows device-level sync counts, manually refreshes, and keeps revoked copies read-only", async t => {
  const { child, responses, requests } = await harness(t);
  const room = responses.listRooms[0];
  Object.assign(room, { distributed: true, sync: { connected: 2, peers: 3, pending: 1, revoked: false } });
  const chat = child("RoomChat");
  const syncButton = nodes(chat()).find(n => n.type === "button" && n.children.includes("syncTeam"));
  assert.equal(syncButton.props.title, "teamRecent 2/3 · teamPending 1");
  await button(chat, "syncTeam").props.onClick();
  assert.deepEqual(requests.find(r => r.endpoint === "syncTeam"), { path: "/api/dsh-chat", endpoint: "syncTeam", args: { roomId: "one" } });
  findByAriaLabel(chat(), "message").props.onChange(field("unsent"));
  room.sync.revoked = true;
  assert.ok(nodes(chat()).some(n => n.children.some(c => typeof c === "string" && c.includes("teamRevoked"))));
  assert.equal(button(chat, "syncTeam"), undefined);
  assert.equal(findByAriaLabel(chat(), "message"), undefined);
  assert.equal(findByAriaLabel(chat(), "send"), undefined);
  assert.equal(findByAriaLabel(roomSettings(child)(), "removeMember: Alice").props.disabled, true);
});

test("the members tab adds sessions and role members from one dialog, sharing history only on a first device invitation", async t => {
  const { child, responses, requests, members } = await harness(t);
  responses.teamRoles = { roles: [{ id: 'r1', name: 'QA', sessionId: null, workspaceId: null }], revision: 5, manager: { name: 'One', runtime: 'same' } };
  responses.listRooms[0].distributed = true;
  members.splice(1, 1);
  const chat = child('RoomChat'); chat(); await settle();
  assert.equal(nodes(chat()).some(n => n.type.name === 'AddMember'), false, 'the dialog opens only on demand');
  const pane = child('MemberPane', chat); pane(); await settle();
  const rolesReads = () => requests.filter(r => r.endpoint === 'teamRoles').length;
  const before = rolesReads();
  findByAriaLabel(pane(), 'addMember').props.onClick();
  const dialog = child('AddMember', chat); dialog(); await settle();
  assert.equal(rolesReads(), before + 1, 'opening the dialog refreshes the logical members');
  assert.equal(requests.filter(r => r.endpoint === 'teamRoles').at(-1).args.includeManager, true);
  assert.equal(nodes(dialog()).find(n => n.type === 'dialog').props.ref.current.open, true);
  const selects = () => nodes(dialog()).filter(n => n.type === 'select');
  const pick = host => selects()[0].props.onChange(field(host));
  const history = () => findByAriaLabel(dialog(), 'shareHistory');
  const add = () => nodes(dialog()).find(n => n.props.className === 'dshChatCandidate').props.onClick();
  assert.equal(history(), undefined);
  pick('mac'); assert.equal(history().props.checked, false);
  history().props.onChange(check(true)); pick('local'); pick('mac');
  await add();
  history().props.onChange(check(true)); await add();
  members.push({ kind: 'remote', hostId: 'mac', sessionId: 'second' });
  assert.equal(history(), undefined);
  await add();
  assert.deepEqual(requests.filter(r => r.endpoint === 'addMember').map(r => r.args.member.shareHistory), [undefined, true, undefined]);

  // A vacant role gets a new session in a chosen project, only after explicit approval.
  const submit = () => nodes(dialog()).find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  const create = () => nodes(dialog()).find(n => n.type === 'button' && n.children.includes('createRoleSession'));
  selects()[3].props.onChange(field('w'));
  selects()[2].props.onChange(field('r1'));
  assert.equal(create().props.disabled, true);
  await submit();
  assert.equal(requests.some(r => r.endpoint === 'createTeamMember'), false);
  nodes(dialog()).find(n => n.props.type === 'checkbox').props.onChange(check(true));
  await submit();
  assert.deepEqual(requests.find(r => r.endpoint === 'createTeamMember').args, { roomId: 'one', roleId: 'r1', workspaceId: 'w', confirmInvite: true, expectedRevision: 5 });
});

test('a member whose session is gone stays listed, can be rebuilt now, and can be mentioned', async t => {
  const { child, requests, responses } = await harness(t);
  responses.teamRoles = { roles: [{ id: 'r1', name: 'QA', sessionId: null, workspaceId: 'w' }], revision: 5, manager: { name: 'One', runtime: null } };
  const chat = child('RoomChat'); chat(); await settle();
  const pane = child('MemberPane', chat); pane(); await settle();
  assert.ok(nodes(pane()).some(n => n.props?.title === 'memberLostHint'));
  assert.ok(!nodes(pane()).some(n => n.children.includes('memberLostHint')), 'the hint is a tooltip, not a paragraph');
  assert.ok(!nodes(pane()).some(n => n.children.includes('roleAwaiting: QA')), 'a lost member is not a vacant role');
  await nodes(pane()).find(n => n.type === 'button' && n.children.includes('memberRehost')).props.onClick();
  assert.deepEqual(requests.find(r => r.endpoint === 'rehostTeamMember').args, { roomId: 'one', roleId: 'r1', expectedRevision: 5 });

  const chips = () => nodes(findByAriaLabel(chat(), 'mentionSession')).filter(n => n.type === 'button');
  assert.deepEqual(chips().map(n => n.props.title), ['session:same · idle', 'remote:mac:same · running', 'session:other · offline', 'team:manager', 'team:role:r1']);
  chips()[4].props.onClick();
  findByAriaLabel(chat(), 'message').props.onChange(field('hi'));
  await nodes(chat()).find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.deepEqual(requests.find(r => r.endpoint === 'send').args.request.mentions, ['team:role:r1']);
});

test('a task assigned to a role without a session is dispatched to the logical member', async t => {
  const { child, responses } = await harness(t);
  const roleId = '11111111-1111-4111-8111-111111111111';
  responses.teamState = { revision: 2, roles: [{ id: roleId, name: 'QA' }], bindings: [{ roleId, sessionId: null, workspaceId: 'w' }], tasks: [{ id: 'a', title: 'Review', requires: [], status: 'planned', dueAt: null, roleId }], runtime: 'same' };
  const chat = child('RoomChat');
  tabsOf(chat()).props.onChange('agenda');
  const calendar = child('TeamCalendar', chat); calendar(); await settle();
  const options = nodes(calendar()).filter(n => n.type === 'option').map(n => [n.props.value, n.children[0]]);
  assert.ok(options.some(([value, label]) => value === `team:role:${roleId}` && label === 'QA'));
  assert.ok(!options.some(([value]) => String(value).startsWith('session:')), 'no stale session is offered for the lost role');
});

test("direct invitations cannot carry a checked history permission to another Team", async t => {
  const { render, child, responses, requests } = await harness(t);
  responses.listRooms.push(...["two", "three", "four"].map(id => ({ id, name: id, distributed: true, sync: { revoked: id === "four" }, members: [] })));
  findByAriaLabel(render(), "Remote").props.onClick();
  const direct = child("DirectSession"); direct(); await settle();
  assert.ok(!nodes(direct()).some(n => n.type === "option" && n.props.value === "four"));
  const choose = id => findByAriaLabel(direct(), "chooseRoom").props.onChange(field(id));
  const history = () => findByAriaLabel(direct(), "shareHistory");
  choose("two"); history().props.onChange(check(true)); choose("three");
  assert.equal(history().props.checked, false);
  history().props.onChange(check(true)); await button(direct, "invite").props.onClick();
  const request = requests.find(r => r.endpoint === "addMember");
  assert.equal(request.args.roomId, "three"); assert.equal(request.args.member.shareHistory, true);
});

test('group avatar is stable across renames and profile edits only send local fields', async t => {
  const { render, child, responses, requests } = await harness(t);
  const catalog = JSON.parse(await readFile(new URL('../lib/avatars.json',import.meta.url), 'utf8'));
  assert.equal(catalog.agent.length,48); assert.equal(catalog.human.length,16);
  assert.equal(new Set([...catalog.agent,...catalog.human]).size,64);
  for (const uri of [...catalog.agent,...catalog.human]) assert.match(uri,/^data:image\/png;base64,iVBOR/);
  responses.avatarCatalog=catalog;
  responses.humanProfile={name:'Nora',avatar:2,deviceName:'Studio',deviceId:'local'};
  responses.listRooms[0].self='local';
  responses.messages=[
    {id:'1',author:'same',deviceId:'local',authorAlias:'First',text:'Hi',sentAt:1},
    {id:'2',author:'same',deviceId:'local',authorAlias:'Renamed',text:'Hi',sentAt:2},
    {id:'3',author:'dsh-chat-human:peer:one',deviceId:'peer',human:{avatar:8,name:'Nora',deviceName:'Mini'},text:'Hello',sentAt:3},
    {id:'4',author:'dsh-chat-room-one',authorAlias:'You',text:'Legacy',sentAt:4}
  ];
  const thread=child('RoomChat'); thread(); await settle();
  const rows=nodes(thread()).filter(n=>n.type==='article');
  const img=i=>nodes(rows[i]).find(n=>n.type==='img').props.src;
  assert.ok(catalog.agent.includes(img(0))); assert.equal(img(0),img(1)); assert.equal(img(2),catalog.human[8]);
  assert.equal(nodes(rows[2]).find(n=>n.type==='bdi').children[0],'Mini');
  assert.equal(nodes(rows[3]).find(n=>n.type==='bdi').children[0],'unknownOrigin');
  nodes(render()).find(n=>n.type.name==='ProfileButton').props.onClick({currentTarget:{focus(){}}});
  const settings=child('RoomsSettings');settings();
  const edit=child('LocalProfile',settings);edit();await settle();
  findByAriaLabel(edit(),'profileAvatar 12').props.onClick();
  await settle();
  assert.equal(requests.filter(r=>r.endpoint==='setHumanProfile').length,0,'choosing an avatar waits for the explicit Save button');
  assert.equal(findByAriaLabel(edit(),'avatarShuffle · SuperAgent'),undefined);
  assert.ok(!nodes(edit()).some(n=>n.props['aria-label']?.startsWith('SuperAgent ')));
  nodes(edit()).find(n=>n.type==='input').props.onChange(field(' Nora W '));
  assert.equal(button(edit,'profileSave').props.disabled,false);
  await edit().props.onSubmit({preventDefault(){}});
  assert.deepEqual(requests.filter(r=>r.endpoint==='setHumanProfile').at(-1).args,{avatar:11,name:'Nora W',deviceName:'Studio'});
  assert.equal(requests.filter(r=>r.endpoint==='avatarCatalog').length,1);
  assert.ok(nodes(render()).some(n=>n.type==='dialog'), 'saving the profile keeps the settings dialog open');
  assert.equal(button(edit,'profileSave'),undefined);
  assert.equal(button(edit,'saved').props.disabled,true,'the same button now reads Saved every render, without adding a new row');
  assert.equal(nodes(edit()).some(n=>n.type==='p' && n.children.includes('saved')),false);
});

/** A React double that runs hook bodies across one render pass. */
function fakeReact() {
  const states = [];
  const cleanups = [];
  let cursor = 0;
  let pending = [];
  return {
    createElement(type, props, ...children) { return { type, props: props ?? {}, children }; },
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
      return [states[index], (next) => { states[index] = typeof next === "function" ? next(states[index]) : next; }];
    },
    useRef(initial) { return this.useState(() => ({ current: initial }))[0]; },
    useCallback(callback) { return callback; },
    useEffect(callback, deps) {
      const index = cursor++, previous = states[index];
      if (deps && previous && deps.length === previous.length && deps.every((value, i) => Object.is(value, previous[i]))) return;
      states[index] = deps;
      pending.push(callback);
    },
    render(component, props) {
      cursor = 0;
      const tree = component(props);
      for (const n of nodes(tree)) {
        if (n.type === "dialog" && n.props.ref) n.props.ref.current ??= {
          open: false, showModal() { this.open = true; }, close() { this.open = false; }
        };
      }
      const effects = pending;
      pending = [];
      for (const effect of effects) {
        const cleanup = effect();
        if (typeof cleanup === "function") cleanups.push(cleanup);
      }
      return { tree, unmount() { for (const cleanup of cleanups.splice(0)) cleanup(); } };
    }
  };
}

/** Walk a rendered tree for the first element of one type. */
function findByType(node, type) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findByType(child, type);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (node === null || typeof node !== "object") return undefined;
  if (node.type === type) return node;
  return findByType(node.children ?? [], type);
}

const tabsOf = (tree) => findByType(tree, "segmentedTabs");
const textOf = node => Array.isArray(node) ? node.map(textOf).join(' ')
  : typeof node === 'string' ? node
  : node?.children ? node.children.map(textOf).join(' ') : '';
function expandShare(share, label) {
  const row = nodes(share()).find(n => n.type === 'details' && n.props.className === 'dshChatShareBlock' && textOf(n.children[0]).includes(label));
  assert.ok(row, `share row ${label}`);
  row.props.onToggle({ currentTarget: { open: true } });
  return row;
}

/** Walk a rendered tree for the first element carrying one aria-label. */
function findByAriaLabel(node, label) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findByAriaLabel(child, label);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (node === null || typeof node !== "object") return undefined;
  if (node.props?.["aria-label"] === label) return node;
  return findByAriaLabel(node.children ?? [], label);
}

test("the room transport is the host's /api Fetch route", async () => {
  const source = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  assert.match(source, /const SETTINGS_PATH = "\/api\/dsh-chat"/);
  assert.match(source, /await fetch\(path, \{/);
  assert.match(source, /credentials: "same-origin"/);
  assert.doesNotMatch(source, /rpc\.call\(/, "no call depends on the unmounted channel transport");
});

test('share permissions covers local policy and projects; paired machines live in the pairing section', async t => {
  const { render, child, requests } = await harness(t);
  findByAriaLabel(render(), 'more').props.onClick();
  findByAriaLabel(render(), 'sharePermissions').props.onClick();
  const settings = child('RoomsSettings'); settings();
  const share = child('SharePermissions', settings); share(); await settle();
  assert.equal(nodes(share()).some(n => n.props.className === 'dshChatShareNav'), false, 'no second-level sidebar');
  const rows = () => nodes(share()).filter(n => n.type === 'details' && n.props.className === 'dshChatShareBlock');
  assert.deepEqual(rows().map(row => textOf(row.children[0])), ['Local 1']);
  assert.ok(nodes(share()).some(n => n.type.name === 'LocalPermissions'), 'the local policy is visible directly in the section');
  expandShare(share, 'Local');
  assert.equal(nodes(share()).some(n => n.props.className === 'dshChatShareSessions'), false, 'the expanded project shows machines, not a session list');
  const access = () => nodes(share()).filter(n => n.props.className === 'dshChatAccess');
  assert.deepEqual(access().map(l => l.children[0].children[0]), ['Mini', 'cold']);
  assert.equal(nodes(share()).some(n => n.type.name === 'DeviceSettings'), false, 'machine settings no longer live under permissions');
  assert.ok(!requests.some(r => r.endpoint === 'setWorkspaceGrant'));
  const pairTab = nodes(settings()).find(n => n.props.className === 'dshChatSettingsNavItem' && textOf(n).includes('pair'));
  pairTab.props.onClick();
  const pairingSettings = child('RoomsSettings'); pairingSettings();
  const pairing = child('PairedMachines', pairingSettings); pairing(); await settle();
  assert.ok(nodes(pairing()).some(n => n.props.className === 'dshChatShareBlock' && textOf(n.children[0]).includes('Mini')));
  const machine = nodes(pairing()).find(n => n.type === 'details' && textOf(n.children[0]).includes('Mini'));
  machine.props.onToggle({ currentTarget: { open: true } });
  const detail = child('DeviceSettings', pairing); detail(); await settle();
  assert.ok(nodes(detail()).some(n => n.props.className === 'dshChatDeviceName' && n.children.includes('Mini')));
});


test('the room header lists member session chips with avatars; the rest fold into the overflow menu with Add member', async t => {
  const { child, members, opened, responses } = await harness(t);
  members.push({ kind: 'session', sessionId: 'third', alias: 'Third' }, { kind: 'session', sessionId: 'fourth', alias: 'Fourth' });
  responses.teamRoles = { roles: [], revision: 1, manager: { name: 'One', runtime: 'fourth' } };
  const chat = child('RoomChat'); chat(); await settle();
  const header = () => nodes(chat()).find(n => n.props.className === 'dshChatRoomHead');
  const chips = () => nodes(header()).filter(n => n.props.className === 'dshChatMemberChip');
  assert.equal(chips().length, 3, 'only the first three members are chips');
  assert.ok(nodes(chips()[0]).some(n => n.children.includes('TeamAgent')), 'the TeamAgent chip comes first even when it joined last');
  assert.ok(chips().every(c => nodes(c).some(n => n.props.className === 'dshChatAvatar')), 'chips carry avatars');
  assert.equal(nodes(header()).find(n => n.type === 'h2').children[0], 'One');
  const more = findByAriaLabel(header(), 'moreMembers');
  assert.equal(more.props['aria-expanded'], false);
  more.props.onClick();
  const menu = () => nodes(header()).find(n => n.props.className === 'dshChatMemberMenu');
  assert.ok(menu());
  const items = () => nodes(menu()).filter(n => n.props.role === 'menuitem');
  assert.equal(items().length, 3, 'two hidden members plus Add member');
  await chips()[1].props.onClick();
  assert.deepEqual(opened, ['same'], 'a chip opens the real session');
  await items()[0].props.onClick();
  assert.equal(findByAriaLabel(header(), 'moreMembers').props['aria-expanded'], false, 'choosing an item closes the menu');
});

test('the rooms rail opens with its own brand header, aligned with the DSH shell brand rows', async t => {
  const { render } = await harness(t);
  const tree = render();
  const all = nodes(tree);
  const brand = all.find(node => node.props?.className === 'dshChatRoomsBrand');
  assert.ok(brand, 'the rooms rail has a brand header');
  assert.equal(textOf(brand).replace(/\s+/g, ' ').trim(), 'brand HARNESS', 'the product name comes from the localized brand label');
  const mark = nodes(brand).find(node => node.type.name === 'ChatRoomsMark');
  assert.ok(mark, 'the header carries the ChatRooms mark, not a DSH logo');
  assert.ok(nodes(mark.type(mark.props)).some(node => node.type === 'svg' && node.props.className === 'dshChatRoomsBrandMark'));
  const brandIndex = all.indexOf(brand);
  const newRoomIndex = all.findIndex(node => node.type === 'button' && node.children.includes('newRoom'));
  assert.ok(newRoomIndex > brandIndex, 'the header sits above New room, like the DSH sidebar brand row');
  const source = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  assert.equal([...source.matchAll(/"brand":"chatrooms"/g)].length, 2, 'the product name is present in both dictionaries');
  assert.match(source, /\.dshChatRoomsBrand \{[^}]*height:60px;[^}]*font-size:18px;[^}]*font-weight:600;[^}]*letter-spacing:\.04em;/);
  assert.match(source, /\.dshChatRoomsBrandBadge \{[^}]*background:var\(--dsw-alias-label-primary\);[^}]*font-size:9px;[^}]*font-weight:700;/);
});


test('the overview tab shows participating machines, recent work and memory documents', async t => {
  const { child, responses, requests } = await harness(t);
  responses.teamState = { revision: 3, name: 'One', summary: '', roles: [{ id: 'r1', name: 'QA' }], tasks: [{ id: 'a', title: 'Review', status: 'working', updatedAt: 5, roleId: 'r1', requires: [] }], routines: [{ id: 'x' }], runtime: 'same' };
  responses.teamRoles = { roles: [], revision: 3, manager: { name: 'One', runtime: 'same' } };
  responses.teamMemoryFiles = [{ name: 'AGENTS.md', mtime: 1, size: 10 }];
  const chat = child('RoomChat'); chat(); await settle();
  tabsOf(chat()).props.onChange('overview');
  const overview = child('OverviewPane', chat); overview(); await settle();
  assert.ok(nodes(overview()).some(n => n.children.includes('machines · 2')), 'the card counts the hosts taking part in the room');
  assert.ok(nodes(overview()).some(n => n.props.title === 'Review'), 'recent tasks are listed');
  assert.ok(nodes(overview()).some(n => n.children.includes('AGENTS.md')), 'memory documents are listed');
  assert.ok(requests.some(r => r.endpoint === 'teamMemoryFiles' && r.args.roomId === 'one'));
});

test('the settings dialog switches sections in place through its sidebar', async t => {
  const { render, child } = await harness(t);
  findByAriaLabel(render(), 'more').props.onClick();
  findByAriaLabel(render(), 'sharePermissions').props.onClick();
  const first = child('RoomsSettings'); first(); await settle();
  const nav = () => nodes(first()).filter(n => n.props.className === 'dshChatSettingsNavItem');
  const navText = () => nav().map(n => textOf(n).trim());
  assert.deepEqual(navText(), ['profileTitle', 'navShare', 'pair', 'navNetwork', 'chatRoom']);
  assert.ok(nodes(first()).some(n => n.type.name === 'SharePermissions'));
  nav()[3].props.onClick();
  const second = child('RoomsSettings'); second(); await settle();
  assert.ok(nodes(second()).some(n => n.type.name === 'NetworkSettings'), 'the same dialog swaps its section content');
  assert.equal(nodes(render()).filter(n => n.type === 'dialog').length, 1);
  const current = nodes(second()).filter(n => n.props.className === 'dshChatSettingsNavItem' && n.props['aria-current'] === 'true');
  assert.equal(current.length, 1);
  assert.equal(textOf(current[0]).trim(), 'navNetwork');
});

test('the settings shell follows DSH chrome: title, action header, icon navigation and no divider', async t => {
  const { render, child } = await harness(t);
  findByAriaLabel(render(), 'more').props.onClick();
  findByAriaLabel(render(), 'sharePermissions').props.onClick();
  const settings = child('RoomsSettings'); settings();
  assert.equal(textOf(nodes(settings()).find(n => n.props.className === 'dshChatSettingsTitle')), 'settingsTitle');
  assert.ok(findByAriaLabel(settings(), 'closeDialog'));
  assert.equal(nodes(settings()).some(n => n.props.className === 'dshChatSettingsHead'), false, 'section headings live in content, not in a second header bar');
  const nav = nodes(settings()).find(n => n.props.className === 'dshChatSettingsNav');
  assert.equal(nodes(nav).filter(n => n.type.name === 'SettingsNavIcon').length, 5, 'every navigation row carries a 16px icon');
  const source = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /\.dshChatSettingsNav \{[^}]*border-inline-end/);
  assert.match(source, /\.dshChatSettingsNavItem\[aria-current=true\] \{ background: var\(--dsw-specific-sidebar-nav-item-active/);
  assert.doesNotMatch(source, /dshChatSettingsNavItem\[aria-current=true\] \{[^}]*button-primary-fill/);
  assert.match(source, /grid-template: "title header" auto "nav body" minmax\(0,1fr\) \/ 212px minmax\(0,1fr\)/);
  assert.match(source, /\.dshChatSettingsRow \{[^}]*gap: 8px;[^}]*padding: 16px 0;/);
  assert.match(source, /\.dshChatSettingsRowText \{[^}]*gap: 4px;[^}]*padding-right: 48px;/);
  assert.match(source, /\.dshChatSettingsRowControl \.dshChatInput \{[^}]*background: var\(--dsw-alias-bg-module-platform\)/);
});

test('the Profile section owns the editable TeamAgent root and locks it once a TeamAgent exists', async t => {
  const { render, child, requests, responses } = await harness(t);
  responses.teamSettings = { root: '/srv/team-agents', teamAgents: [] };
  responses.setTeamAgentsDir = { root: '/srv/new-team-agents', teamAgents: [] };
  nodes(render()).find(n => n.type.name === 'ProfileButton').props.onClick({ currentTarget: { focus() {} } });
  const settings = child('RoomsSettings'); settings();
  assert.equal(nodes(settings()).some(n => n.props.className === 'dshChatSettingsNavItem' && textOf(n).includes('teamSettingsTitle')), false, 'Team is no longer a redundant section');
  const team = child('TeamSettingsCard', settings); team(); await settle();
  const input = () => findByAriaLabel(team(), 'teamAgentsRoot');
  assert.equal(input().props.value, '/srv/team-agents');
  assert.equal(input().props.disabled, false);
  input().props.onChange(field('/srv/new-team-agents'));
  assert.equal(button(team, 'profileSave').props.disabled, false);
  await nodes(team()).find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  await settle();
  assert.deepEqual(requests.find(r => r.endpoint === 'setTeamAgentsDir').args, { teamAgentsDir: '/srv/new-team-agents' });
  assert.equal(input().props.value, '/srv/new-team-agents');
  assert.equal(button(team, 'saved').props.disabled, true);
  assert.equal(nodes(team()).some(n => n.type === 'p' && n.children.includes('saved')), false);
  responses.teamSettings = { root: '/srv/new-team-agents', teamAgents: [{ roomId: 'one', name: 'One', dir: '/srv/new-team-agents/one' }] };
  const locked = child('TeamSettingsCard', settings); locked(); await settle();
  assert.equal(findByAriaLabel(locked(), 'teamAgentsRoot').props.disabled, true);
  assert.equal(findByAriaLabel(locked(), 'chooseDirectory').props.disabled, true);
  assert.ok(nodes(locked()).some(n => n.children.includes('teamAgentsRootLocked')));
});

test('TeamAgent root uses the adaptive DSH directory picker and only saves after a pick', async t => {
  const { render, child, requests, responses, directoryPickerCalls } = await harness(t);
  responses.teamSettings = { root: '/srv/team-agents', teamAgents: [] };
  responses.setTeamAgentsDir = { root: '/srv/picked/root', teamAgents: [] };
  nodes(render()).find(n => n.type.name === 'ProfileButton').props.onClick({ currentTarget: { focus() {} } });
  const settings = child('RoomsSettings'); settings();
  const team = child('TeamSettingsCard', settings); team(); await settle();
  const choose = () => findByAriaLabel(team(), 'chooseDirectory');
  assert.ok(choose());
  assert.equal(choose().props.disabled, false);
  choose().props.onClick();
  render();
  const settingsDialog = () => nodes(render()).find(n => n.type === 'dialog' && String(n.props.className).includes('dshChatSettingsDialog'));
  assert.equal(settingsDialog().props.ref.current.open, false, 'the settings dialog yields the top layer to the picker');
  const flow = () => nodes(team()).find(n => n.type === 'directoryBrowser');
  assert.ok(flow(), 'the reused DSH directory.browser Factory is rendered');
  assert.equal(flow().props.open, true);
  assert.equal(directoryPickerCalls.at(-1).open, true);
  flow().props.onPicked('/srv/picked/root');
  render();
  assert.equal(settingsDialog().props.ref.current.open, true, 'the settings dialog returns after picking');
  assert.equal(flow(), undefined);
  assert.equal(findByAriaLabel(team(), 'teamAgentsRoot').props.value, '/srv/picked/root');
  assert.equal(button(team, 'profileSave').props.disabled, false);
  assert.ok(!requests.some(r => r.endpoint === 'setTeamAgentsDir'), 'picking only fills the field');
  await nodes(team()).find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  await settle();
  assert.deepEqual(requests.find(r => r.endpoint === 'setTeamAgentsDir').args, { teamAgentsDir: '/srv/picked/root' });
  choose().props.onClick();
  assert.equal(flow()?.props.open, true);
  flow().props.onCancel();
  assert.equal(flow(), undefined);
  assert.equal(findByAriaLabel(team(), 'teamAgentsRoot').props.value, '/srv/picked/root');
});

test('an empty ChatRooms page shows the visual welcome instead of repeating a no-rooms label', async t => {
  const { render, child, requests } = await harness(t, { listRooms: [] });
  await settle();
  const firstWelcome = child('RoomsWelcome'); firstWelcome();
  assert.ok(firstWelcome(), 'the empty right pane is a welcome surface');
  assert.equal(nodes(firstWelcome()).filter(n => n.props?.className === 'dshChatWelcomeFace').length, 7, 'a scattered group of portraits anchors the welcome');
  assert.equal(nodes(firstWelcome()).filter(n => n.props?.className === 'dshChatWelcomeTitle').length, 1);
  assert.equal(nodes(render()).some(n => n.type === 'p' && n.children.includes('noRooms')), false, 'no redundant No rooms yet copy');
  nodes(firstWelcome()).find(n => n.type === 'input').props.onChange(field('Studio'));
  const welcome = child('RoomsWelcome'); welcome();
  await nodes(welcome()).find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.deepEqual(requests.find(r => r.endpoint === 'createRoom').args, { request: { name: 'Studio' } });
  const source = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  assert.match(source, /\.dshChatWelcomeFace \{[^}]*transform:rotate\(var\(--turn\)\)/);
  assert.doesNotMatch(source, /!rooms\.length && hint\(/);
});

test('an empty paired-device list offers a direct pair action, not a dead empty label', async t => {
  const { render } = await harness(t, { endpoints: { endpoints: [] }, remoteSessions: [] });
  await new Promise(resolve => setTimeout(resolve, 20));
  const list = () => nodes(render()).find(n => n.props?.className === 'dshChatRoomsList');
  const pairButton = nodes(list()).find(n => n.type === 'button' && textOf(n).trim() === 'pair');
  assert.ok(pairButton, 'Pair device is reachable where the missing devices would be listed');
  assert.equal(nodes(list()).some(n => n.children.includes('notPaired')), false);
  pairButton.props.onClick();
  assert.equal(nodes(render()).find(n => n.type.name === 'RoomsSettings')?.props.section, 'pair');
});

test('the reusable Chat Room settings section chooses the room and navigates to it', async t => {
  const { render, child } = await harness(t, {
    listRooms: [
      { id: 'one', name: 'One', members: [] },
      { id: 'two', name: 'Two', members: [] }
    ]
  });
  const chat = child('RoomChat'); chat();
  findByAriaLabel(chat(), 'roomSettings').props.onClick();
  const settings = child('RoomsSettings'); settings();
  const select = () => findByAriaLabel(settings(), 'chooseRoom');
  assert.equal(select().props.value, 'one', 'the room-scoped gear pre-selects its room');
  assert.deepEqual(nodes(select()).filter(n => n.type === 'option').map(n => n.props.value), ['', 'one', 'two']);
  select().props.onChange({ target: { value: 'two' } });
  const next = child('RoomsSettings'); next();
  assert.equal(findByAriaLabel(next(), 'chooseRoom').props.value, 'two');
  assert.equal(nodes(render()).find(n => n.type.name === 'RoomChat')?.props.room.id, 'two', 'choosing a room navigates behind the modal');
});

test('the Rooms title icon and the native search shortcut open the same quick-search dialog', async t => {
  const { render, shortcutCommands } = await harness(t);
  assert.equal(nodes(render()).find(n => n.type === 'input' && n.props.type === 'search'), undefined, 'the rail no longer reserves a permanent search field');
  const trigger = findByAriaLabel(render(), 'search');
  assert.equal(trigger.type, 'button');
  trigger.props.onClick();
  const dialog = () => nodes(render()).find(n => n.type === 'dialog' && n.props.className === 'dshChatSearchDialog');
  assert.ok(dialog(), 'the title-row icon opens the search overlay');
  const input = () => nodes(dialog()).find(n => n.type === 'input');
  input().props.onKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(dialog(), undefined, 'Escape closes the overlay while the search field owns the keyboard');
  trigger.props.onClick();
  assert.ok(dialog());
  input().props.onChange(field('Mini'));
  const sessionHits = () => nodes(dialog()).filter(n => n.type === 'button' && n.props.role === 'option');
  assert.equal(sessionHits().length, 1);
  assert.ok(textOf(sessionHits()[0]).includes('Remote'));
  input().props.onKeyDown({ key: 'Enter', preventDefault() {} });
  render(); await settle();
  assert.equal(dialog(), undefined, 'choosing a hit closes the dialog');
  assert.equal(nodes(render()).find(n => n.type.name === 'DirectSession')?.props.session.id, 'same');
  const command = shortcutCommands.find(entry => entry.id === 'chatrooms.search');
  assert.ok(command, 'the native shortcut service receives a chatrooms.search command');
  assert.deepEqual(command.defaults['web:macos'], { code: 'KeyK', modifiers: ['primary', 'shift'] }, 'Web rejects plain Mod+K defaults and DSH already owns it for Search sessions');
  assert.deepEqual(command.defaults['desktop:macos'], { code: 'KeyK', modifiers: ['primary', 'shift'] }, 'Desktop leaves the native session search ⌘K binding untouched');
  assert.equal(command.defaults['web:linux'], undefined, 'DSH Web only admits a small set of Linux defaults; desktop Linux still has the binding');
  assert.deepEqual(command.regions, ['page', 'editable']);
  const decision = command.resolve({});
  assert.equal(decision.status, 'handled');
  decision.run();
  assert.ok(dialog(), 'the shortcut opener opens the same dialog');
  input().props.onChange(field('One'));
  assert.equal(sessionHits().length, 1);
  assert.match(textOf(sessionHits()[0]), /One/);
  input().props.onKeyDown({ key: 'Enter', preventDefault() {} });
  render(); await settle();
  assert.equal(nodes(render()).find(n => n.type.name === 'RoomChat')?.props.room.id, 'one');
  assert.equal(dialog(), undefined);
});

test('room settings list and create this room webhooks', async t => {
  const { child, requests, responses } = await harness(t);
  responses.list = { bindings: [
    { id: 'h1', name: 'CI', source: 'github', mode: 'wake', target: { kind: 'room-member', roomId: 'one', sessionId: 'same' } },
    { id: 'h2', name: 'Other', source: 'linear', mode: 'silent', target: { kind: 'room-member', roomId: 'other', sessionId: 'x' } }
  ], exposure: { publicUrl: 'https://hook.example/' } };
  responses.targets = { groups: [{ kind: 'room-member', items: [{ id: 'one:same', label: 'One / Alice', target: { kind: 'room-member', roomId: 'one', sessionId: 'same' } }] }] };
  responses.create = { binding: { id: 'h3', name: 'New', source: 'github', mode: 'wake' }, secret: 's3cret' };
  const config = roomSettings(child); config(); await settle();
  const hooks = child('RoomWebhooks', config); hooks(); await settle();
  assert.ok(nodes(hooks()).some(n => n.children.includes('CI')));
  assert.ok(!nodes(hooks()).some(n => n.children.includes('Other')));
  await nodes(hooks()).find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  await settle();
  const call = requests.find(r => r.path === '/api/dsh-webhooks' && r.endpoint === 'create');
  assert.deepEqual(call.args, { source: 'github', target: { kind: 'room-member', roomId: 'one', sessionId: 'same' }, mode: 'wake', filter: ['*'] });
  assert.ok(nodes(hooks()).some(n => n.children.includes('https://hook.example/hooks/h3')));
  assert.ok(nodes(hooks()).some(n => n.children.includes('s3cret')));
});


test("the pairing section edits this machine's name and keeps the dialog open after saving", async t => {
  const { render, child, requests, responses } = await harness(t);
  responses.hostName = { hostName: 'Studio' };
  responses.setHostName = { hostName: 'Atelier' };
  findByAriaLabel(render(), 'more').props.onClick();
  findByAriaLabel(render(), 'pair').props.onClick();
  const settings = child('RoomsSettings'); settings();
  const pair = child('DeviceSettings', settings); pair(); await settle();
  assert.equal(findByAriaLabel(pair(), 'hostNameLabel').props.value, 'Studio');
  assert.ok(!nodes(pair()).some(n => n.type === 'code' && String(n.children[0]).length === 64), 'no serial-like key line');
  findByAriaLabel(pair(), 'hostNameLabel').props.onChange(field('Atelier'));
  await button(pair, 'profileSave').props.onClick();
  await settle();
  assert.deepEqual(requests.find(r => r.path === '/api/dsh-weave' && r.endpoint === 'setHostName').args, { hostName: 'Atelier' });
  assert.ok(nodes(settings()).some(n => n.type.name === 'DeviceSettings'), 'saving keeps the dialog open');
  assert.equal(button(pair, 'saved').props.disabled, true);
  assert.equal(nodes(pair()).some(n => n.type === 'span' && n.props.role === 'status'), false, 'Saved lives in the button, not an extra line');
});

test('pairing code Copy is an icon over the field and switches to Copied in place', async t => {
  const fixture = await harness(t);
  const { child, responses } = fixture;
  responses.pairCode = { ...responses.pairCode, code: 'fixture-code' };
  const written = [];
  const previousClipboard = globalThis.navigator.clipboard;
  Object.defineProperty(globalThis.navigator, 'clipboard', { configurable: true, value: { writeText: async value => { written.push(value); } } });
  t.after(() => {
    if (previousClipboard === undefined) delete globalThis.navigator.clipboard;
    else globalThis.navigator.clipboard = previousClipboard;
  });
  const pair = await openDevice(fixture);
  assert.equal(findByAriaLabel(pair(), 'copy').props.type, 'button');
  assert.equal(findByAriaLabel(pair(), 'copy').props.title, 'copy');
  const codeBox = nodes(pair()).find(n => n.props.className === 'dshChatCodeBox');
  assert.ok(codeBox);
  assert.ok(nodes(codeBox).some(n => n.props['aria-label'] === 'copy'), 'the icon sits inside the pairing-code field, not in a separate action row');
  assert.equal(button(pair, 'copy'), undefined, 'there is no text Copy button below the code');
  await findByAriaLabel(pair(), 'copy').props.onClick();
  await settle();
  assert.deepEqual(written, ['fixture-code']);
  assert.ok(findByAriaLabel(pair(), 'copied'), 'the icon itself reports Copied');
  const source = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  assert.match(source, /\.dshChatCodeCopy \{[^}]*position: absolute; top: 8px; right: 8px;/);
});

test('the calendar reads nightly worklogs but exposes no edit controls for them', async t => {
  const { child, responses } = await harness(t);
  responses.teamState = { revision:1, roles:[], tasks:[], runtime:'same' };
  responses.teamWorklogs = [{ date:'2026-01-15', title:'工作日志', summary:'3 条群消息 · 2 位参与者',
    file:'2026-01-15-工作日志.md', readOnly:true }];
  const chat = child('RoomChat'); tabsOf(chat()).props.onChange('agenda');
  const calendar = child('TeamCalendar', chat); calendar(); await settle(); calendar();
  const log = nodes(calendar()).find(n => n.type === 'details' && n.props['data-readonly'] === 'true');
  assert.ok(log, 'the read-only worklog section is rendered');
  assert.ok(nodes(log).some(n => n.children.includes('3 条群消息 · 2 位参与者')));
  assert.equal(nodes(log).filter(n => n.type === 'button' || n.type === 'form').length, 0,
    'a calendar worklog has no edit/delete controls');
});
