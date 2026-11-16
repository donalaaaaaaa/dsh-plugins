import { mkdir, readFile, open, rename, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
function sessionId(value) {
  if(typeof value!=='string'||!/^session-[A-Za-z0-9_-]{1,128}$/.test(value)) throw new Error('Invalid session ID')
  return value
}
// Native archival supplies the hidden state and Agent admission gate. This
// separate journal distinguishes intentional deletion from ordinary archival.
export function createTrashService({ dshHome, registry }) {
  const directory=join(dshHome,'storages'),path=join(directory,'cowork-trash.json')
  let tail=Promise.resolve()
  const serialize=operation=>{
    const result=tail.then(operation)
    tail=result.catch(()=>{})
    return result
  }
  async function read() {
    try {
      const document=JSON.parse(await readFile(path,'utf8'))
      if(document.version!==1||!Array.isArray(document.items))throw new Error('Invalid trash journal')
      for(const item of document.items) {
        sessionId(item.sessionId)
        if(typeof item.archivedBeforeDelete!=='boolean'||typeof item.pinnedBeforeDelete!=='boolean'||typeof item.deletedAt!=='string')throw new Error('Invalid trash journal')
      }
      return document.items
    } catch(e) {if(e.code==='ENOENT')return [];throw e}
  }
  async function write(items) {
    await mkdir(directory,{recursive:true,mode:0o700})
    const temp=join(directory,'cowork-trash.'+randomUUID()+'.tmp')
    const handle=await open(temp,'wx',0o600)
    try {
      await handle.writeFile(JSON.stringify({version:1,items},null,2));await handle.sync();await handle.close()
      await rename(temp,path)
    } catch(e) {await handle.close().catch(()=>{});await unlink(temp).catch(()=>{});throw e}
  }
  async function reconcile() {
    const items=await read(),archived=new Set(registry.archivedSessionIds)
    const current=items.filter(item=>archived.has(item.sessionId))
    if(current.length!==items.length)await write(current)
    return current
  }
  return {
    list:()=>serialize(reconcile),
    trash:id=>serialize(async()=>{
      sessionId(id)
      const items=await reconcile()
      const existing=items.find(item=>item.sessionId===id)
      if(existing)return existing
      const record={sessionId:id,archivedBeforeDelete:registry.archivedSessionIds.includes(id),pinnedBeforeDelete:registry.pinnedSessionIds.includes(id),deletedAt:new Date().toISOString()}
      await registry.archiveSession(id)
      try {await write([...items,record])}
      catch(error) {
        if(!record.archivedBeforeDelete) {
          await registry.unarchiveSession(id)
          if(record.pinnedBeforeDelete)await registry.pinSession(id)
        }
        throw error
      }
      return record
    }),
    restore:id=>serialize(async()=>{
      sessionId(id)
      const items=await reconcile(),record=items.find(item=>item.sessionId===id)
      if(!record)return {sessionId:id,restored:false}
      if(!record.archivedBeforeDelete)await registry.unarchiveSession(id)
      try {
        if(record.pinnedBeforeDelete)await registry.pinSession(id)
        await write(items.filter(item=>item.sessionId!==id))
      } catch(error) {
        if(!record.archivedBeforeDelete)await registry.archiveSession(id)
        throw error
      }
      return {sessionId:id,restored:true,archived:record.archivedBeforeDelete}
    })
  }
}
