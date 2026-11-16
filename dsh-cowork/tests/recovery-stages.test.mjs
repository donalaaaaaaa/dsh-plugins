import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {commitStage} from '../lib/recovery-stages.js'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

test('partial recovery never counts as completed and a retry commits a complete stage', async t => {
  const root = await mkdtemp(join(tmpdir(), 'cowork-recovery-'))
  t.after(() => rm(root, {recursive: true, force: true}))
  await mkdir(join(root, 'verified'))
  await writeFile(join(root, 'verified', 'partial.txt'), 'incomplete')
  await assert.rejects(commitStage(root, 'verified', 'hash-a', async path => {
    await writeFile(join(path, 'first.txt'), 'first')
    throw new Error('interrupted')
  }), /interrupted/)
  const result = await commitStage(root, 'verified', 'hash-a', async path => {
    await writeFile(join(path, 'first.txt'), 'first')
    await writeFile(join(path, 'second.txt'), 'second')
  })
  assert.equal(await readFile(join(result, 'second.txt'), 'utf8'), 'second')
  let rebuild = false
  assert.equal(await commitStage(root, 'verified', 'hash-a', async () => { rebuild = true }), result)
  assert.equal(rebuild, false)
  await assert.rejects(commitStage(root, 'verified', 'hash-b', async () => {}), /identity/)
})

for(const stage of ['verified','prepared'])test(`SIGKILL during ${stage} is recoverable and a completed workspace is preserved`, async t => {
  const root=await mkdtemp(join(tmpdir(),'cowork-stage-crash-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const moduleUrl=new URL('../lib/recovery-stages.js',import.meta.url).href
  const script=`
    import {commitStage} from ${JSON.stringify(moduleUrl)};
    import {writeFile} from 'node:fs/promises';
    import {join} from 'node:path';
    await commitStage(${JSON.stringify(root)},${JSON.stringify(stage)},'snapshot-a',async path=>{
      await writeFile(join(path,'partial.txt'),'interrupted copy');
      process.send('partial');
      await new Promise(()=>{setInterval(()=>{},1000)});
    });
  `
  const child=spawn(process.execPath,['--input-type=module','-e',script],{stdio:['ignore','ignore','inherit','ipc']})
  t.after(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')})
  const [message]=await once(child,'message')
  assert.equal(message,'partial')
  const exited=once(child,'exit');child.kill('SIGKILL')
  const [,signal]=await exited;assert.equal(signal,'SIGKILL')
  const target=await commitStage(root,stage,'snapshot-a',async path=>{
    await writeFile(join(path,'complete.txt'),'complete data')
  })
  await writeFile(join(target,'continued.txt'),'user work after recovery')
  await commitStage(root,stage,'snapshot-a',async()=>assert.fail('Committed stages must not rebuild'))
  assert.equal(await readFile(join(target,'continued.txt'),'utf8'),'user work after recovery')
})
