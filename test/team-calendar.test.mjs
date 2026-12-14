import assert from 'node:assert/strict';
import test from 'node:test';
import {changeAgenda,handoffTasks} from '../lib/team-calendar.js';

test('dependencies require evidence and explicit acceptance; dispatch cannot be forged',()=>{
  const team = {tasks:[],roles:[]};
  const run = cmd => { team.tasks = changeAgenda(team,cmd); };
  run({type:'add',fields:{title:'Build'}});
  const a = team.tasks[0].id;
  run({type:'add',fields:{title:'Ship',requires:[a]}});
  const b = team.tasks[1].id;
  const move = (id,status,note) => run({type:'transition',id,status,note});
  assert.throws(()=>run({type:'edit',id:a,fields:{requires:[b]}}),/Circular/);
  assert.throws(()=>move(a,'cancelled'),/dependency/);
  assert.throws(()=>move(a,'dispatched'),/transition/);
  assert.throws(()=>move(a,'accepted'),/transition/);
  move(a,'working');
  assert.throws(()=>move(a,'submitted',' '),/Evidence/);
  move(a,'submitted','Build link');
  assert.throws(()=>move(b,'working'),/Unaccepted/);
  move(a,'accepted');
  assert.equal(team.tasks[0].note,'Build link');
  move(b,'working'); move(b,'blocked','Pending verification');
  const summary = handoffTasks(team.tasks);
  assert.equal(summary.counts.accepted,1);
  assert.equal(summary.next.length,1);
  assert.equal(summary.next[0].note,'Pending verification');
});

test('task input is strict, undated items sort last and handoff is bounded',()=>{
  const team={tasks:[],roles:[]};
  const add=fields=>{team.tasks=changeAgenda(team,{type:'add',fields:{title:'Check',...fields}});};
  for(const fields of [{dueAt:'tomorrow'},{dueAt:-1},{status:'accepted'},{schedule:true},{title:' '}]) assert.throws(()=>add(fields));
  add({dueAt:null});
  for(let n=21;n>0;n--) add({dueAt:n,details:'private'});
  const snapshot = handoffTasks(team.tasks);
  assert.equal(snapshot.omitted,2);
  assert.equal(snapshot.next[0].dueAt,1);
  assert.equal(snapshot.next.at(-1).dueAt,20);
  assert.ok(!JSON.stringify(snapshot).includes('private'));
});
