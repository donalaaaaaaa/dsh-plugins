import {existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import {dirname, join} from 'node:path'

export function resolveRuntime() {
  let cli=process.env.COWORK_DSH_CLI
  if(!cli&&/[/\\]dsh[/\\]lib[/\\]bin\.js$/.test(process.argv[1]||''))cli=process.argv[1]
  if(!cli){
    try{cli=join(dirname(createRequire(import.meta.url).resolve('@deepseek-ai/dsh/package.json')),'lib','bin.js')}catch{}
  }
  return {python:process.env.COWORK_PYTHON||(process.platform==='win32'?'python':'python3'),
    cli:cli&&existsSync(cli)?cli:undefined}
}
