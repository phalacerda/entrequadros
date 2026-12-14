import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {validateBackup} from '../../web/validation.js';

const fixtures=new URL('fixtures/',import.meta.url);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const collections=['boards','items','routines','routineChecks'];
for (const [source,expected] of [['v4',[5,3,1,1]],['v6',[5,4,3,4]]]) {
  const bytes=await readFile(new URL('caderno-'+source+'.json',fixtures));
  const file=JSON.parse(bytes);
  assert.equal(file.version,4);
  const out=validateBackup(structuredClone(file));
  for(const [i,k] of collections.entries()) {
    assert.equal(out[k].length,expected[i]);
    assert.deepEqual(out[k],file[k],source+' '+k);
  }
  const again=validateBackup({format:'entrequadros',version:4,...out});
  assert.deepEqual(again,out);
  assert.ok(out.items.some(i=>i.type==='note' && i.body.includes('##')));
  assert.ok(out.items.some(i=>i.type==='task' && i.subtasks.length && i.pinned));
  assert.ok(out.items.some(i=>i.type==='goal' && i.current>0));
  assert.ok(out.items.some(i=>i.links.length));
  console.log(source,hash(bytes),collections.map(k=>out[k].length).join('/'));
}
for (const version of [1,2]) {
  const file={format:'entrequadros',version,boards:[{id:'q-antigo',name:'Casa'}],
    items:[{id:'n-antiga',boardId:'q-antigo',type:'note',body:'Linha primeira\nLinha segunda'}]};
  const out=validateBackup(file);
  assert.equal(out.items[0].body,file.items[0].body);
  assert.equal(out.boards[0].name,'Casa');
  assert.deepEqual(out.routines,[]);assert.deepEqual(out.routineChecks,[]);
  assert.equal(out.items[0].rev,1);
}
console.log('Envelopes sintéticos 1 e 2 normalizados com o texto preservado.');
