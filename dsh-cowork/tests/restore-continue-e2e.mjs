import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,access} from 'node:fs/promises'
import {chromium} from '/data/claude/tools/node_modules/playwright/index.mjs'
const evidence='/data/claude/cowork-v060-evidence';await mkdir(evidence,{recursive:true})
const browser=await chromium.launch({headless:true}),ctx=await browser.newContext({locale:'zh-CN',timezoneId:'Asia/Shanghai',viewport:{width:1440,height:1100}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const report={}
try{
 for(let i=0;i<50;i++){const response=await page.request.get('http://127.0.0.1:8111/launch');if(response.ok()&&(await response.text()).includes('DeepSeek'))break;await page.waitForTimeout(200)}
 await page.goto('http://127.0.0.1:8111/launch',{waitUntil:'domcontentloaded'})
 let backup
 for(let i=0;i<180;i++){const jobs=await (await page.request.get('http://127.0.0.1:8111/api/cowork/jobs')).json();for(const job of jobs.filter(j=>j.kind==='backup'&&j.state==='completed')){const manifest=await (await page.request.get('http://127.0.0.1:8111/api/cowork/snapshot?id='+job.result.id)).json();if(manifest.files.some(f=>f.path==='documents/results/report.md')){backup=job;break}}if(backup)break;await page.waitForTimeout(1000)}
 assert.ok(backup,'Automatic report backup must complete');report.autoBackup=backup
 const job=await (await page.request.post('http://127.0.0.1:8111/api/cowork/jobs',{data:{kind:'restore',snapshotId:backup.result.id}})).json()
 let restored
 for(let i=0;i<180;i++){const state=await (await page.request.get('http://127.0.0.1:8111/api/cowork/jobs?id='+job.id)).json();if(state.state==='completed'){restored=state;break}if(['retry-wait','failed'].includes(state.state))throw new Error(state.error);await page.waitForTimeout(1000)}
 assert.ok(restored);report.restore=restored
 console.log('latest report snapshot migrated; testing original conversation')
 const target=backup.input.triggers.at(-1).sessionId
 const restoredPage=await ctx.newPage();restoredPage.on('pageerror',e=>errors.push(e.message));await restoredPage.goto('http://127.0.0.1:8111'+restored.result.url,{waitUntil:'domcontentloaded'})
 await restoredPage.waitForFunction(()=>document.body.innerText.includes('预览版说明')||document.body.innerText.includes('数据与备份'),{timeout:30000})
 await restoredPage.getByRole('button',{name:'继续',exact:true}).waitFor({timeout:30000});await restoredPage.getByRole('button',{name:'继续',exact:true}).click();await restoredPage.getByRole('button',{name:'继续',exact:true}).waitFor({state:'hidden',timeout:30000})
 await restoredPage.getByRole('button',{name:'数据与备份',exact:true}).click()
 const row=restoredPage.locator('[data-chat-row="'+target+'"]');await row.waitFor({timeout:30000})
 await row.getByRole('button',{name:'继续会话',exact:true}).click()
 const input=restoredPage.locator('[contenteditable=true]').first();await input.waitFor({timeout:30000})
 await input.fill('继续原会话：使用文件工具读取当前恢复工作区 files/brief.md 和 results/report.md，将一句“恢复续做成功”写入 results/continued.md。不要修改原工作区。')
 await restoredPage.getByRole('button',{name:/^(发送消息|Send message)$/}).click()
 const stop=restoredPage.getByRole('button',{name:/^(停止生成|Stop generating)$/});await stop.waitFor({timeout:30000});await stop.waitFor({state:'hidden',timeout:180000})
 assert.ok((await readFile(restored.result.workspace+'/results/continued.md','utf8')).includes('恢复续做成功'));await assert.rejects(access('/data/claude/dsh-cowork-v060/workspace/results/continued.md'))
 report.originalSessionId=target;report.continuedInRestoredWorkspace=true;report.sourceWorkspaceUnchanged=true;report.pageErrors=errors;assert.equal(errors.length,0)
 await restoredPage.screenshot({path:evidence+'/restored-continued.png'});await writeFile(evidence+'/restore-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))
}catch(e){console.log('restore_failure='+e.message);for(const p of ctx.pages()){await p.screenshot({path:evidence+'/restore-failure.png'}).catch(()=>{});await writeFile(evidence+'/restore-failure.txt',await p.locator('body').innerText({timeout:1000}).catch(()=> 'Page unavailable')).catch(()=>{})}console.log('restore_acceptance_failure='+e.message);throw e}finally{await browser.close()}
