import assert from 'node:assert/strict';
import { mkdtemp, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { DshWeaveTransport, createWeaveHandler } from '../lib/weave/index.js';

test('the embedded weave keeps a renamed host name next to its identity', async () => {
  const identityPath = join(await mkdtemp(join(tmpdir(), 'chat-weave-name-')), 'identity.json');
  const options = { relayMode: 'disabled', identityPath, persistPeers: false };
  const first = new DshWeaveTransport(undefined, options);
  try {
    await first.ready;
    await assert.rejects(() => first.setHostName('   '), /hostName/);
    await first.setHostName('  studio-mini  ');
    assert.equal(first.hostName, 'studio-mini');
    assert.equal((await stat(join(dirname(identityPath), 'hostName.json'))).mode & 0o777, 0o600);
    const handler = createWeaveHandler(first);
    assert.deepEqual(await handler('hostName', {}), { ok: true, value: { hostName: 'studio-mini' } });
    assert.deepEqual(await handler('setHostName', { args: { hostName: 'atelier' } }), { ok: true, value: { hostName: 'atelier' } });
  } finally { await first.close(); }
  const second = new DshWeaveTransport(undefined, options);
  try {
    await second.ready;
    assert.equal(second.hostName, 'atelier');
  } finally { await second.close(); }
});
