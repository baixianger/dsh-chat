import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Context } from '@deepseek-ai/cordis';
import * as plugin from '../lib/index.js';

const services = ctx => {
  ctx.provide('connection', { fetch: { register: () => () => {} } });
  ctx.provide('tools', { register: () => () => {} });
  ctx.provide('dshBridge', { status: async () => ({ state: 'idle' }), deliverExternal: async () => {} });
  ctx.provide('sessions', {});
  ctx.provide('agents', { get: () => undefined, list: () => [] });
  ctx.provide('sessionTitle', {});
  ctx.provide('sessionPersistence', { list: async () => [] });
  ctx.provide('workspaceRegistry', { archivedSessionIds: [] });
};

test('Rooms ships its own device transport when dsh-weave is not installed', async t => {
  const root = new Context();
  t.after(() => root.fiber.dispose());
  await root.plugin(services);
  const tools = [];
  root.get('tools').register = tool => { tools.push(tool); return () => {}; };
  await root.plugin(plugin, { path: join(await mkdtemp(join(tmpdir(), 'embedded-weave-')), 'rooms.json') });
  let weave;
  for (let i = 0; i < 50 && !weave; ++i) {
    weave = root.get('dshWeave');
    if (!weave) await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.ok(weave, 'Chat must provide the transport itself');
  assert.equal(typeof weave.pairCode, 'function');
  assert.equal(typeof weave.trustDirect, 'function');
  assert.deepEqual(weave.peers(), []);
  assert.deepEqual(tools.filter(tool => tool.name.startsWith('weave_')), [], 'embedding must not add Weave tools to the Chat surface');
  assert.ok(tools.some(tool => tool.name.startsWith('chat_')), 'Chat tools still register');
  assert.equal(root.get('dshChat').attachWeave, undefined, 'transport stays behind the owner-only Fetch routes');
});

test('an installed dsh-weave wins and is not started twice', async t => {
  const root = new Context();
  t.after(() => root.fiber.dispose());
  await root.plugin(services);
  const existing = { peers: () => ['existing'], subscribe: () => () => {}, setSessionPolicy: () => () => {} };
  root.provide('dshWeave', existing);
  await root.plugin(plugin, { path: join(await mkdtemp(join(tmpdir(), 'embedded-weave-')), 'rooms.json') });
  assert.equal(root.get('dshWeave'), existing, 'the host transport must not be replaced');
});
