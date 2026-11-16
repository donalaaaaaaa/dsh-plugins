import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises'
import {join,isAbsolute,relative} from 'node:path'
import {zstdDecompressSync,zstdCompressSync,constants} from 'node:zlib'
export function mapPath(value,mappings){if(typeof value!=='string'||!isAbsolute(value))return value;for(const [from,to] of [...mappings].sort((a,b)=>b[0].length-a[0].length)){const tail=relative(from,value);if(tail===''||(!tail.startsWith('..')&&!isAbsolute(tail)))return join(to,tail)}return value}
const PATH_KEYS=new Set(['cwd','path','file_path','filePath','workingDirectory','workspaceRoot','rootPath','absolutePath'])
export function transformArtifact(artifact,mappings){
 const output=structuredClone(artifact)
 const visit=(value)=>{if(!value||typeof value!=='object')return;for(const [key,child] of Object.entries(value)){if(PATH_KEYS.has(key)&&typeof child==='string')value[key]=mapPath(child,mappings);else if(child&&typeof child==='object')visit(child)}}
 output.header.cwd=mapPath(output.header.cwd,mappings);for(const event of output.events)visit(event.data)
 return output
}
function projectKey(cwd){if(!cwd)return '_no-cwd';let text='',last=false;for(const char of cwd){if('/\\:'.includes(char)){if(!last)text+='-';last=true}else{for(let i=0;i<char.length;i++){const c=char[i];text+=c!=='~'&&/^[A-Za-z0-9._-]$/.test(c)?c:'~'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')}last=false}}return '--'+(text.replace(/^-+/,'')||'root').slice(0,251)+'--'}
async function logs(root){const result=[];for(const e of await readdir(root,{withFileTypes:true})){if(e.isSymbolicLink())throw new Error('Session symlink refused');const p=join(root,e.name);if(e.isDirectory())result.push(...await logs(p));else if(/^session\.v\d+\.jsonl(?:\.zstd)?$/.test(e.name))result.push(p)}return result}
export async function migrateSessions({source,target,mappings}){
 const {sessionFormatCatalog}=await import('@deepseek-ai/dsh-session-format-catalog')
 const ids=[]
 for(const path of await logs(source)){
  let bytes=await readFile(path);if(path.endsWith('.zstd'))bytes=zstdDecompressSync(bytes,{maxOutputLength:128*1024*1024})
  const rows=bytes.toString('utf8').trim().split('\n').map(line=>JSON.parse(line));if(rows[0].version!==4)throw new Error('Direct continuation requires v4 logs')
  const restore=sessionFormatCatalog.createRestore(rows[0],{recovery:'strict',validation:'current'});for(const row of rows.slice(1))restore.decodeRow(row)
  const artifact=transformArtifact(restore.finish(),mappings)
  const header=sessionFormatCatalog.encodeCurrentHeader(artifact.header,artifact.inheritedEventCount)
  const encoded=[header,...artifact.events.map(e=>sessionFormatCatalog.encodeCurrentEvent(e))]
  const validation=sessionFormatCatalog.createRestore(header,{recovery:'strict',validation:'current'});for(const row of encoded.slice(1))validation.decodeRow(row);validation.finish()
  const dir=join(target,projectKey(artifact.header.cwd),artifact.header.id)
  if(!/^session-[A-Za-z0-9_-]+$/.test(artifact.header.id))throw new Error('Invalid Session identity')
  await mkdir(dir,{recursive:true,mode:0o700});await writeFile(join(dir,'session.v4.jsonl.zstd'),Buffer.concat([zstdCompressSync(Buffer.from(JSON.stringify(header)+'\n'),{params:{[constants.ZSTD_c_checksumFlag]:1}}),...(encoded.length>1?[zstdCompressSync(Buffer.from(encoded.slice(1).map(r=>JSON.stringify(r)).join('\n')+'\n'),{params:{[constants.ZSTD_c_checksumFlag]:1}})]:[])]),{flag:'wx',mode:0o600})
  ids.push({id:artifact.header.id,cwd:artifact.header.cwd,eventCount:artifact.events.length})
 }
 return ids
}
