import assert from 'node:assert/strict'
import {readdir} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
for(const file of await readdir(new URL('../lib/',import.meta.url))){if(!file.endsWith('.js'))continue;const path=new URL('../lib/'+file,import.meta.url).pathname;const result=spawnSync(process.execPath,['--check',path],{encoding:'utf8'});assert.equal(result.status,0,file+': '+result.stderr)}
for(const name of ['app-service','restoration','session-migration','documents','jobs','data-store','chat-lifecycle','restored-boundary'])await import('../lib/'+name+'.js')
console.log('runtime syntax and standalone modules verified; host imports are validated by DSH activation')
