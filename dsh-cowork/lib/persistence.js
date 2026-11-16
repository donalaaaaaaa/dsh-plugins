import {mkdir,open,rename,readFile,unlink} from 'node:fs/promises'
import {dirname} from 'node:path'
import {randomUUID} from 'node:crypto'
export async function readJSON(path,fallback){try{return JSON.parse(await readFile(path,'utf8'))}catch(e){if(e.code==='ENOENT')return fallback;throw e}}
export async function writeJSON(path,value){
 await mkdir(dirname(path),{recursive:true,mode:0o700});const tmp=path+'.'+randomUUID()+'.tmp';const fd=await open(tmp,'wx',0o600)
 try{await fd.writeFile(JSON.stringify(value,null,2));await fd.sync();await fd.close();await rename(tmp,path);const dir=await open(dirname(path),'r');try{await dir.sync()}finally{await dir.close()}}
 catch(e){await fd.close().catch(()=>{});await unlink(tmp).catch(()=>{});throw e}
}
export function serialize(){let tail=Promise.resolve();return task=>{const result=tail.then(task);tail=result.catch(()=>{});return result}}
