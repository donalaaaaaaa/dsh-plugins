import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {resolveRuntime} from '../lib/runtime.js'

const run=promisify(execFile),runtime=resolveRuntime()
const [major,minor]=process.versions.node.split('.').map(Number)
const checks=[{name:'Node >=24.9',ok:major>24||(major===24&&minor>=9),value:process.version},
  {name:'DSH CLI for restoration',ok:!!runtime.cli,value:runtime.cli||'Set COWORK_DSH_CLI to the installed DSH 0.2.2-rc.3 lib/bin.js'}]
for(const [name,command,args] of [
  ['Python document dependencies',runtime.python,['-c','import json,pypdf,docx,lxml; print(json.dumps({"pypdf":pypdf.__version__,"python-docx":docx.__version__,"lxml":lxml.__version__}))']],
  ['rclone','rclone',['version']],
  ['PDF rasterization','pdftoppm',['-v']],
  ['OCR languages','tesseract',['--list-langs']],
]){
 try {
  const result=await run(command,args,{timeout:15000,maxBuffer:1024*1024})
  const value=(result.stdout||result.stderr).trim()
  checks.push({name,ok:name!=='OCR languages'||(/\beng\b/.test(value)&&/\bchi_sim\b/.test(value)),value})
 } catch(error){checks.push({name,ok:false,error:error.code||'Command failed'})}
}
console.log(JSON.stringify({runtime,checks},null,2))
if(checks.some(check=>!check.ok))process.exitCode=1
