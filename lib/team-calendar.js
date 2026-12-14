import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const instant = z.int().min(0).max(253402300799999);
const title = z.string().trim().min(1).max(160).regex(/^[^\p{Cc}\p{Bidi_Control}]+$/u);
const fields = z.strictObject({title, dueAt:instant.nullable(), roleId:z.uuid().nullable(),
  details:z.string().max(4096), requires:z.array(z.uuid()).max(24)});
const statuses = ['planned','dispatched','working','blocked','submitted','accepted','cancelled'];
const dispatch = z.strictObject({id:z.uuid(),recipient:z.string().min(1).max(2048),at:instant,acknowledged:z.boolean()});
const entry = fields.extend({id:z.uuid(),status:z.enum(statuses),note:z.string().max(2048),updatedAt:instant,dispatch:dispatch.optional()});
export const agenda = z.array(entry).max(512).default([]);
const action = z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('add'),fields:fields.partial().required({title:true})}),
  z.strictObject({type:z.literal('edit'),id:z.uuid(),fields:fields.partial().refine(value=>Object.keys(value).length>0)}),
  z.strictObject({type:z.literal('transition'),id:z.uuid(),status:z.enum(statuses),note:z.string().trim().max(2048).default('')})
]);
const allowed = {
  planned:['working','blocked','cancelled'],dispatched:['working','blocked','cancelled'],
  working:['blocked','submitted','cancelled'],blocked:['planned','working','cancelled'],
  submitted:['working','accepted'],accepted:[],cancelled:[]
};

export function validateAgenda(items, roles) {
  const index = new Map(items.map(item=>[item.id,item]));
  const visiting = new Set(), done = new Set();
  function visit(item) {
    if (done.has(item.id)) return;
    if (visiting.has(item.id)) throw new Error('Circular dependency');
    visiting.add(item.id);
    if (item.roleId && !roles.some(role=>role.id===item.roleId)) throw new Error('Role unavailable or still assigned');
    if (new Set(item.requires).size !== item.requires.length) throw new Error('Duplicate dependency');
    for (const id of item.requires) {
      const dep = index.get(id);
      if (!dep || (dep.status==='cancelled' && item.status!=='cancelled')) throw new Error('Missing or cancelled dependency');
      if (!['planned','blocked','cancelled'].includes(item.status) && dep.status!=='accepted') throw new Error('Unaccepted dependency');
      visit(dep);
    }
    visiting.delete(item.id); done.add(item.id);
  }
  for (const item of items) visit(item);
}

export function changeAgenda(team, request) {
  const cmd = action.parse(request);
  const items = [...team.tasks];
  const updatedAt = Date.now();
  if (cmd.type === 'add') {
    items.push({id:randomUUID(),status:'planned',updatedAt,note:'',dueAt:null,roleId:null,details:'',requires:[],...cmd.fields});
  } else {
    const i = items.findIndex(item=>item.id===cmd.id);
    if (i<0) throw new Error('Unknown team task');
    const item = items[i];
    if (cmd.type === 'edit') {
      if (item.dispatch || !['planned','blocked'].includes(item.status)) throw new Error('Task is not editable');
      items[i] = {...item,...cmd.fields,updatedAt};
    } else {
      if (!allowed[item.status].includes(cmd.status)) throw new Error('Invalid task transition');
      if (item.dispatch && cmd.status==='planned') throw new Error('Already dispatched; create a new task instead');
      if (['submitted','blocked'].includes(cmd.status) && !cmd.note) throw new Error('Evidence or blocker required');
      items[i] = {...item,status:cmd.status,note:cmd.status==='accepted' ? item.note : cmd.note,updatedAt};
    }
  }
  validateAgenda(items,team.roles);
  return agenda.parse(items);
}

export function taskCounts(tasks) {
  const counts = Object.fromEntries(statuses.map(status=>[status,0]));
  for (const item of tasks) counts[item.status]++;
  return counts;
}

export function handoffTasks(tasks) {
  const active = tasks.filter(t=>!['accepted','cancelled'].includes(t.status));
  active.sort((a,b)=>(a.dueAt ?? Infinity)-(b.dueAt ?? Infinity));
  return {counts:taskCounts(tasks), next:active.slice(0,20).map(({id,title,dueAt,status,roleId,note,requires})=>
    ({id,title,dueAt,status,roleId,note:note.slice(0,240),requires})),omitted:Math.max(0,active.length-20)};
}
