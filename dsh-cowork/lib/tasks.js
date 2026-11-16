import {join, resolve, relative, isAbsolute} from 'node:path'
import {readJSON, writeJSON, serialize} from './persistence.js'

const EVENTS = new Set(['turn/start','turn/end','tool/call','tool/result','user/message'])
export function createTasks({root}) {
  const path=join(root,'tasks.json'), lock=serialize()
  const read=()=>readJSON(path,{version:1,items:[]})
  const service={
    async list(){await lock(async()=>{});return (await read()).items.sort((a,b)=>b.updatedAt-a.updatedAt)},
    async register(sessionId,{title,inputIds=[]}={}){
      if(!/^session-[A-Za-z0-9_-]+$/.test(sessionId))throw new Error('Invalid task session')
      return lock(async()=>{
        const data=await read();let task=data.items.find(item=>item.sessionId===sessionId)
        if(!task){task={sessionId,title:String(title||'文档任务').slice(0,160),inputIds:[],outputPaths:[],status:'draft',createdAt:Date.now(),updatedAt:Date.now()};data.items.push(task)}
        task.inputIds=[...new Set([...task.inputIds,...inputIds.filter(id=>typeof id==='string')])]
        await writeJSON(path,data);return task
      })
    },
    async event(session,event){
      if(!EVENTS.has(event.type)||session.header?.origin==='subagent')return
      await lock(async()=>{
        const data=await read();let task=data.items.find(item=>item.sessionId===session.id)
        if(!task){
          if(resolve(session.header?.cwd||'/')!==resolve(root))return
          task={sessionId:session.id,title:'文档任务',inputIds:[],outputPaths:[],createdAt:Date.now(),status:'draft'};data.items.push(task)
        }
        if(event.seq<= (task.lastSeq??-1))return
        task.lastSeq=event.seq;task.updatedAt=Date.now()
        if(event.type==='turn/start'){task.status='running';task.error=undefined;task.tool=undefined;task.pending={}}
        if(event.type==='user/message'&&task.status==='draft')task.status='queued'
        if(event.type==='tool/call'){
          task.status='tool';task.tool=event.data.name
          if(['write','edit'].includes(event.data.name)){
            try{
              const args=JSON.parse(event.data.arguments),target=resolve(session.header.cwd||root,args.file_path||args.path||'')
              const rel=relative(join(root,'results'),target)
              if(rel&&!isAbsolute(rel)&&!rel.startsWith('..')){task.pending??={};task.pending[event.data.callId]=rel.replaceAll('\\','/')}
            }catch{}
          }
        }
        if(event.type==='tool/result'){
          const message=event.data.message,output=task.pending?.[message.toolCallId]
          if(output&&!message.isError)task.outputPaths=[...new Set([...task.outputPaths,output])]
          if(task.pending)delete task.pending[message.toolCallId]
          task.status='running';task.tool=undefined
        }
        if(event.type==='turn/end'){
          const kind=event.data.reason?.kind
          task.status=({completed:'completed',error:'failed',aborted:'stopped',blocked:'waiting','max-tokens':'paused',interrupted:'paused',forked:'paused'})[kind]||'paused'
          task.error=event.data.reason?.error?.code;task.tool=undefined;task.pending={}
        }
        await writeJSON(path,data)
      })
    },
    flush:()=>lock(async()=>{}),
  }
  return service
}
