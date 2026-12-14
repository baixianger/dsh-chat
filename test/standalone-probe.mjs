// Runs only inside the disposable container profile that installs dsh-chat and
// nothing else. Proves the embedded transport replaces dsh-weave.
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { DshWeaveTransport } from '../lib/weave/index.js';

export const inject = ['connection'];
export async function apply(ctx) {
  await access('/.dockerenv');
  const wait = async name => {
    for (let i = 0; i < 100; ++i) {
      const found = ctx.get(name);
      if (found) return found;
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    throw new Error(`${name} never appeared`);
  };
  const weave = await wait('dshWeave');
  const chat = await wait('dshChat');
  assert.ok(weave, 'Chat must provide its own device transport');
  for (const method of ['pairCode', 'trustDirect', 'trust', 'peers', 'remoteSessions', 'teamIdentity']) {
    assert.equal(typeof weave[method], 'function', method);
  }
  assert.deepEqual(weave.peers(), []);
  console.log('PASS: chat-only profile exposes the embedded device transport');

  // The embedded copy must carry a working LAN transport, not just an API shell.
  const create = () => new DshWeaveTransport(undefined, { persistIdentity: false, persistPeers: false, relayMode: 'disabled' });
  const a = create(), b = create();
  try {
    const enable = { lan: true, tailscale: false, bonjour: false };
    const [left, right] = await Promise.all([a.configureRoutes(enable), b.configureRoutes(enable)]);
    assert.ok(left.local[0] && right.local[0], 'container LAN interface required');
    const aid = (await a.teamIdentity()).id, bid = (await b.teamIdentity()).id;
    await a.trustDirect({ hostId: bid, ...right.local[0] });
    await b.trustDirect({ hostId: aid, ...left.local[0] });
    const seen = [];
    b.subscribe(frame => { seen.push(frame.id); return { claimed: true, result: frame.peerId }; });
    const reply = await a.sendTo({ hostId: bid, from: 'standalone', to: 'echo', text: 'fixture', id: 'one' });
    assert.equal(reply.result, aid);
    await a.sendTo({ hostId: bid, from: 'standalone', to: 'echo', text: 'fixture', id: 'two' });
    assert.deepEqual(seen, ['one', 'two']);
    assert.equal(a.hosts()[0].routes.find(route => route.active).kind, 'lan');
    await a.untrust(bid);
    await assert.rejects(a.sendTo({ hostId: bid, from: 'standalone', to: 'echo', text: 'fixture', id: 'three' }));
    console.log('PASS: embedded transport pairs, echoes twice and refuses after unpair without dsh-weave');
  } finally { await Promise.all([a.close(), b.close()]); }

  assert.deepEqual(await chat.remoteSessions(), []);
  console.log('PASS: Rooms lists devices through the embedded transport');
  console.log('CHAT_STANDALONE_READY');
  // Disposable container: stop the host as soon as the proof is printed.
  setTimeout(() => process.exit(0), 50).unref();
}
