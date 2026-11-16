import z from '@deepseek-ai/schemastery'
import { createAppService } from './app-service.js'
import { WebError } from '@deepseek-ai/dsh-web'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import { createExaSearchProvider, EXA_DEFAULT_BASE_URL } from './exa.js'
import { createTrashService } from './chat-lifecycle.js'
import { createDataStore, dataResponse } from './data-store.js'
import { join } from 'node:path'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import { createDeepSeekSpeechProvider, DEEPSEEK_ASR_DEFAULT_BASE_URL } from './speech.js'

export const name = 'cowork-code-prototype'
export const inject = ['web', 'speechToText', 'connection', 'workspaceRegistry','agents','sessionPersistence','webServer','settings','llm','agentDefaultModel']

export const Config=z.object({autoBackup:z.boolean().default(process.env.COWORK_RESTORED!=='1').volatile(),quietSeconds:z.natural().min(1).default(60),remote:z.string().default('gdrive:dsh-cowork-backups/instabox-cl').volatile()})
export async function apply(ctx,config=Config({})) {
  const dshHome = resolveDshHome()
  const trash = createTrashService({dshHome, registry:ctx.workspaceRegistry})
  let app
  const store = createDataStore({
    filesRoot: process.env.COWORK_FILES_ROOT || join(process.env.COWORK_DOCUMENTS_ROOT||join(process.cwd(),'workspace'),'files'),
    backupRoot: process.env.COWORK_BACKUP_ROOT || join(dshHome, 'cowork-backups'),
    dshHome,
    trash,
    remote: process.env.COWORK_BACKUP_REMOTE || (typeof config.remote?.get==='function'?config.remote.get():config.remote),
    documentsRoot:process.env.COWORK_DOCUMENTS_ROOT||join(process.cwd(),'workspace'),snapshotVersion:2,beforeSnapshot:()=>app?.beforeSnapshot(),version:()=>app?.revision()||0,
  })
  Object.defineProperty(store,'remote',{get:()=>process.env.COWORK_BACKUP_REMOTE||(typeof config.remote?.get==='function'?config.remote.get():config.remote)})
  const resolveCredential = async name => {
    const credentials = ctx.get('credentials')
    if (credentials === undefined) return undefined
    return (await credentials.resolve(credentialRef(name)))?.value
  }
  const exa=createExaSearchProvider({
    apiKey: process.env.EXA_API_KEY,
    resolveApiKey: () => resolveCredential('EXA_API_KEY'),
    baseURL: process.env.EXA_BASE_URL || EXA_DEFAULT_BASE_URL,
    createError: (message, code, options) => new WebError(message, code, options),
  })
  ctx.web.registerSearchProvider(exa)
  const speech=createDeepSeekSpeechProvider({
    apiKey: process.env.DEEPSEEK_API_KEY,
    resolveApiKey: () => resolveCredential('DEEPSEEK_API_KEY'),
    baseURL: process.env.DEEPSEEK_ASR_BASE_URL || DEEPSEEK_ASR_DEFAULT_BASE_URL,
  })
  ctx.effect(()=>ctx.speechToText.register(speech))
  app=await createAppService({ctx,store,dshHome,config,resolveCredential,exa,speech})
  for(const [action,methods] of [['status',['GET']],['file',['GET','POST']],['backup',['POST']],['session',['POST']],['jobs',['GET','POST']],['snapshot',['GET']],['backups',['GET']],['task',['GET','POST']],['document',['GET','POST']],['settings',['GET','POST']],['test',['POST']]])ctx.connection.fetch.register({path:'/api/cowork/'+action,methods,requestBody:'buffered',fetch:async request=>await app.response(request)||dataResponse(store,request)})
}
