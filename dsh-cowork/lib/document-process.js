import {spawn} from 'node:child_process'

export function runDocumentProcess(command,args,{signal,timeout=100000,maxOutput=8*1024*1024}={}){
  return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(new Error('Document processing cancelled'));return}
    const child=spawn(command,args,{detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']})
    let stdout='',stderr='',failure,killTimer
    const kill=signal=>{
      try{if(process.platform==='win32')child.kill(signal);else if(child.pid)process.kill(-child.pid,signal)}catch{}
    }
    const terminate=error=>{
      if(failure)return
      failure=error
      kill('SIGTERM')
      killTimer=setTimeout(()=>kill('SIGKILL'),500)
    }
    const abort=()=>terminate(new Error('Document processing cancelled'))
    const timer=setTimeout(()=>terminate(new Error('Document processing timed out')),timeout)
    signal?.addEventListener('abort',abort,{once:true})
    child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8')
    child.stdout.on('data',chunk=>{if(failure)return;stdout+=chunk;if(Buffer.byteLength(stdout)>maxOutput)terminate(new Error('Document output exceeds limit'))})
    child.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-2000)})
    const cleanup=()=>{clearTimeout(timer);clearTimeout(killTimer);signal?.removeEventListener('abort',abort)}
    child.on('error',error=>{cleanup();reject(error)})
    child.on('close',code=>{cleanup();if(failure)reject(failure);else if(code!==0)reject(new Error('Document processor failed: '+stderr.slice(-300)));else resolve({stdout})})
  })
}
