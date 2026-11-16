import test from 'node:test'
import assert from 'node:assert/strict'
import {runDocumentProcess} from '../lib/document-process.js'

test('document timeout terminates a processor that ignores SIGTERM', {skip:process.platform==='win32'}, async () => {
  const controller=new AbortController()
  const child=runDocumentProcess(process.execPath,['-e',"process.on('SIGTERM',()=>{});setInterval(()=>{},1000);setTimeout(()=>process.exit(),4000)"],{signal:controller.signal,timeout:150})
  const outcome=await Promise.race([
    child.then(()=> 'completed',error=>error.message),
    new Promise(resolve=>setTimeout(()=>resolve('still running'),2500)),
  ])
  assert.equal(outcome,'Document processing timed out')
})

test('document processing can be cancelled before its timeout', async () => {
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),150)
  try {
    await assert.rejects(runDocumentProcess(process.execPath,['-e','setInterval(()=>{},1000)'],{signal:controller.signal,timeout:5000}),/cancelled/)
  } finally {clearTimeout(timer)}
})
