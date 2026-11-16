import { mkdir, readdir, lstat, readFile, writeFile, open, realpath, access, mkdtemp, rename, rm } from 'node:fs/promises'
import {createReadStream,createWriteStream} from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {Transform} from 'node:stream'
import { join, resolve, relative, isAbsolute, dirname } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
const run = promisify(execFile)
const MAX_FILE_BYTES = 20 * 1024 * 1024
const protectedName = name => /^(?:\.env(?:\..*)?|\.?credentials(?:\..*)?|.*(?:-cert\.pub|\.pem|\.key))$/i.test(name)
function fileName(name) {
  if (typeof name !== 'string' || name.length > 180 || !name.trim() || name === '.' || name === '..' || /[\/\\\x00-\x1f]/.test(name) || protectedName(name)) throw new Error('Invalid or protected file name')
  return name
}
async function regularFiles(root, prefix = '') {
  const result = []
  let entries
  try { entries = await readdir(join(root,prefix), {withFileTypes:true}) } catch (e) { if (e.code === 'ENOENT') return result; throw e }
  for (const entry of entries) {
    if (entry.isSymbolicLink() || entry.name==='.processing' || protectedName(entry.name) || /(?:\.lock|\.tmp|\.partial)$/.test(entry.name)) continue
    const path = join(prefix,entry.name)
    if (entry.isDirectory()) result.push(...await regularFiles(root,path))
    else if (entry.isFile()) result.push(path)
  }
  return result.sort()
}
export function createDataStore({ filesRoot, backupRoot, dshHome, remote = 'gdrive:dsh-cowork-backups/instabox-cl', runCommand = run, trash, documentsRoot, beforeSnapshot=async()=>{}, version=()=>0, snapshotVersion=1, restoredRoot }) {
  filesRoot = resolve(filesRoot); backupRoot = resolve(backupRoot); dshHome = resolve(dshHome)
  let backingUp = false
  const store = {
    filesRoot,
    backupRoot,
    remote,
    trash,
    async listFiles() {
      await mkdir(filesRoot,{recursive:true,mode:0o700})
      const entries = await readdir(filesRoot,{withFileTypes:true})
      const result=[]
      for (const entry of entries) if (entry.isFile() && !protectedName(entry.name)) {
        const stat=await lstat(join(filesRoot,entry.name))
        result.push({name:entry.name,size:stat.size,modifiedAt:stat.mtime.toISOString(),path:join(filesRoot,entry.name)})
      }
      return result.sort((a,b)=>a.name.localeCompare(b.name))
    },
    async saveFile(name, bytes) {
      fileName(name)
      if (!Buffer.isBuffer(bytes) || bytes.length > MAX_FILE_BYTES) throw new Error('File exceeds 20 MiB limit')
      await mkdir(filesRoot,{recursive:true,mode:0o700})
      const handle=await open(join(filesRoot,name),'wx',0o600)
      try { await handle.writeFile(bytes); await handle.sync() } finally { await handle.close() }
      return {name,size:bytes.length,path:join(filesRoot,name)}
    },
    async readFile(name) {
      fileName(name)
      const path=join(filesRoot,name)
      const canonical=await realpath(path)
      const canonicalRoot=await realpath(filesRoot)
      const rel=relative(canonicalRoot,canonical)
      if (isAbsolute(rel) || rel.startsWith('..') || !(await lstat(path)).isFile()) throw new Error('File unavailable')
      return readFile(path)
    },
    async snapshot() {
      await beforeSnapshot()
      const startVersion=version()
      const id=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8)
      const path=join(backupRoot,id)
      await mkdir(path,{recursive:true,mode:0o700})
      const files=[]
      const roots=[['sessions',join(dshHome,'sessions')],['attachments',join(dshHome,'attachments')],...(documentsRoot?[['documents',documentsRoot]]:[['files',filesRoot]])]
      for (const [label,source] of roots) for (const name of await regularFiles(source)) {
        const target=join(path,label,name)
        await mkdir(resolve(target,'..'),{recursive:true,mode:0o700})
        const sourceFile=join(source,name),before=await lstat(sourceFile),hash=createHash('sha256')
        const observe=new Transform({transform(chunk,encoding,done){hash.update(chunk);done(null,chunk)}})
        await pipeline(createReadStream(sourceFile),observe,createWriteStream(target,{flags:'wx',mode:0o600}))
        const after=await lstat(sourceFile)
        if(before.size!==after.size||before.mtimeMs!==after.mtimeMs)throw new Error('Snapshot source changed; retry after idle')
        files.push({path:join(label,name).replaceAll('\\','/'),size:after.size,sha256:hash.digest('hex')})
      }
      for (const metadataName of ['workspace.json','cowork-trash.json']) {
      const workspace=join(dshHome,'storages',metadataName)
      try {
        const bytes=await readFile(workspace)
        JSON.parse(bytes.toString())
        await writeFile(join(path,metadataName),bytes,{mode:0o600})
        files.push({path:metadataName,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})
      } catch(e) { if(e.code !== 'ENOENT') throw e }
      }
      if(startVersion!==version())throw new Error('Snapshot source changed; retry after idle')
      const manifest={version:snapshotVersion,source:{dshVersion:'0.2.2-rc.3',nodeVersion:process.version,workspaceRoot:process.cwd(),documentsRoot,filesRoot},id,createdAt:new Date().toISOString(),files,consistency:'File snapshot; run backup after active conversations finish.'}
      await writeFile(join(path,'manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600})
      return {id,path,files:files.length}
    },
    async listBackups() {
      await mkdir(backupRoot,{recursive:true,mode:0o700})
      const rows=[]
      for (const entry of await readdir(backupRoot,{withFileTypes:true})) if(entry.isDirectory()) {
        try {
          const manifest=JSON.parse(await readFile(join(backupRoot,entry.name,'manifest.json')))
          let receipt
          try { receipt=JSON.parse(await readFile(join(backupRoot,entry.name,'receipt.json'))) } catch(e) { if(e.code !== 'ENOENT') throw e }
          rows.push({id:entry.name,createdAt:manifest.createdAt,files:manifest.files.length,
            version:manifest.version,sourceRemote:receipt?.remote,cloudVerified:receipt?.verified === true})
        } catch(e) { if(e.code !== 'ENOENT') throw e }
      }
      return rows.sort((a,b)=>b.id.localeCompare(a.id))
    },
    async backup(existing,stage=async()=>{}) {
      if(backingUp) throw new Error('A backup is already running')
      backingUp=true
      let snapshot
      try {
        snapshot=existing||await store.snapshot()
        await stage('uploading',{snapshot})
        const target=(snapshot.remote||store.remote).replace(/\/$/,'')+'/'+snapshot.id
        await runCommand('rclone',['copy',snapshot.path,target,'--transfers','2','--retries','2'],{timeout:180000,maxBuffer:1024*1024})
        await stage('verifying')
        await runCommand('rclone',['check',snapshot.path,target,'--one-way','--download'],{timeout:180000,maxBuffer:1024*1024})
        const receipt={id:snapshot.id,remote:target,verified:true,verifiedAt:new Date().toISOString()}
        await writeFile(join(snapshot.path,'receipt.json'),JSON.stringify(receipt,null,2),{mode:0o600})
        return receipt
      } catch(e) {
        const error=new Error(snapshot ? 'Cloud backup failed; local snapshot is retained. Check rclone connection.' : e.message)
        error.status=502; throw error
      } finally { backingUp=false }
    }
  }
  return store
}
export async function dataResponse(store, request) {
  const url=new URL(request.url)
  try {
    const action=url.pathname.split('/').pop()
    if(action === 'status' && request.method === 'GET') {
      const [files,backups,deleted]=await Promise.all([store.listFiles(),store.listBackups(),store.trash?.list()||[]])
      return Response.json({filesRoot:store.filesRoot,remote:store.remote,files,backups,trash:deleted})
    }
    if(action === 'session' && request.method === 'POST') {
      const input=await request.json()
      if(!store.trash||!['trash','restore'].includes(input.action))throw new Error('Invalid chat action')
      return Response.json(await store.trash[input.action](input.sessionId))
    }
    if(action === 'file' && request.method === 'POST') {
      const data=await request.formData(); const file=data.get('file')
      if (!file || typeof file.arrayBuffer !== 'function' || file.size > MAX_FILE_BYTES) throw new Error('Select a file under 20 MiB')
      return Response.json(await store.saveFile(file.name,Buffer.from(await file.arrayBuffer())))
    }
    if(action === 'file' && request.method === 'GET') {
      const name=url.searchParams.get('name')
      return new Response(await store.readFile(name),{headers:{'content-type':'application/octet-stream','content-disposition':`attachment; filename*=UTF-8''${encodeURIComponent(name)}`,'x-content-type-options':'nosniff'}})
    }
    if(action === 'backup' && request.method === 'POST') return Response.json(await store.backup())
    return Response.json({error:'Not found'},{status:404})
  } catch(e) {
    return Response.json({error:e.code === 'EEXIST' ? 'File already exists; rename it before uploading.' : e.code === 'ENOENT' ? 'File not found' : e.message},{status:e.status || (e.code === 'EEXIST' ? 409 : 400)})
  }
}

// Restore into a fresh directory; never modify a running DSH home.
export async function restoreSnapshot(snapshotPath, destination) {
  snapshotPath=await realpath(snapshotPath);destination=resolve(destination)
  try { await access(destination); throw new Error('Restore destination already exists') } catch(e) { if(e.code !== 'ENOENT') throw e }
  const manifest=JSON.parse(await readFile(join(snapshotPath,'manifest.json'),'utf8'))
  if(![1,2].includes(manifest.version) || !Array.isArray(manifest.files)) throw new Error('Invalid backup manifest')
   const verified=[],seen=new Set()
  for(const entry of manifest.files) {
    const parts=typeof entry.path==='string'?entry.path.split('/'):[]
    if(!parts.length || seen.has(entry.path) || parts.some(part=>!part || part==='.' || part==='..' || /[\\\x00-\x1f]/.test(part) || protectedName(part)) || !['sessions','attachments','files','documents','workspace.json','cowork-trash.json'].includes(parts[0]) || (['workspace.json','cowork-trash.json'].includes(parts[0]) && parts.length!==1)) throw new Error('Invalid backup file path')
    seen.add(entry.path)
    const source=join(snapshotPath,...parts)
    const canonical=await realpath(source)
    if(canonical!==source || !(await lstat(source)).isFile()) throw new Error('Invalid backup file path')
     const hash=createHash('sha256');let size=0
     for await(const chunk of createReadStream(source)){size+=chunk.length;hash.update(chunk)}
     if(size!==entry.size || hash.digest('hex')!==entry.sha256) throw new Error('Backup integrity hash mismatch')
     verified.push({parts,source,entry})
  }
   await mkdir(dirname(destination),{recursive:true,mode:0o700})
   const staging=await mkdtemp(join(dirname(destination),'.cowork-restore-'))
   try{
    for(const {parts,source,entry} of verified) {
      const target=join(staging,...parts),hash=createHash('sha256');let size=0
      await mkdir(dirname(target),{recursive:true,mode:0o700})
      const observe=new Transform({transform(chunk,encoding,done){size+=chunk.length;hash.update(chunk);done(null,chunk)}})
      await pipeline(createReadStream(source),observe,createWriteStream(target,{flags:'wx',mode:0o600}))
      if(size!==entry.size||hash.digest('hex')!==entry.sha256)throw new Error('Backup integrity changed during restore')
    }
    await writeFile(join(staging,'manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx',mode:0o600})
    try{await access(destination);throw new Error('Restore destination already exists')}catch(error){if(error.code!=='ENOENT')throw error}
    await rename(staging,destination)
   }catch(error){await rm(staging,{recursive:true,force:true}).catch(()=>{});throw error}
  return {destination,files:verified.length,verified:true}
}
