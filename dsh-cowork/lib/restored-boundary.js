import {realpath} from 'node:fs/promises'
import {resolve,relative,isAbsolute,dirname} from 'node:path'
const fileTools=new Set(['read','write','edit','read_image','glob','grep'])
export async function restoredToolDecision(root,exec){
 if(/^(?:bash|bash_background|powershell|pwsh|run_code|apply_patch)$/.test(exec.name))return {kind:'deny',reason:'Restored document workspaces use file tools; commands are disabled'}
 if(!fileTools.has(exec.name))return {kind:'allow'}
 const args=exec.arguments||{},path=args.file_path||args.path||root
 if(typeof path!=='string')return {kind:'deny',reason:'Invalid restored file path'}
 const target=resolve(root,path),canonicalRoot=await realpath(root);let canonical
 try{canonical=await realpath(target)}catch(e){if(e.code!=='ENOENT')return {kind:'deny',reason:'File unavailable'};let parent=dirname(target),suffix=target.slice(parent.length);for(;;){try{canonical=(await realpath(parent))+suffix;break}catch(err){if(err.code!=='ENOENT')return {kind:'deny',reason:'File unavailable'};const next=dirname(parent);if(next===parent)return {kind:'deny',reason:'File unavailable'};suffix=parent.slice(next.length)+suffix;parent=next}}}
 const tail=relative(canonicalRoot,canonical)
 return tail.startsWith('..')||isAbsolute(tail)?{kind:'deny',reason:'File lies outside the restored workspace'}:{kind:'allow'}
}
