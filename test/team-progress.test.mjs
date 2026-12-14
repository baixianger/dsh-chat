import test from 'node:test';
import assert from 'node:assert/strict';
import {activityProjection as p} from '../lib/team-state.js';

test('manager activity ignores private messages and distinguishes a turn from task completion',()=>{
  assert.equal(p.init({agentPreset:'normal'}),null);
  assert.equal(p.init({agentPreset:'super-agent',isSeeded:true}),null);
  const idle = p.init({agentPreset:'team-agent'});
  const active = p.apply(idle,{type:'turn/start',time:10});
  assert.equal(active.status,'running');
  assert.equal(p.apply(active,{type:'assistant/message',data:{message:'private'}}),active);
  const ended = p.apply(active,{type:'turn/end',time:11,data:{reason:{kind:'completed'}}});
  assert.deepEqual(p.stateSchema.parse(ended),{status:'turn-ended',at:11,turns:1});
  const failed = p.apply(ended,{type:'turn/end',time:12,data:{reason:{kind:'error',error:{message:'private'}}}});
  assert.deepEqual(failed,{status:'error',at:12,turns:2});
  assert.equal(p.wire,undefined);
});
