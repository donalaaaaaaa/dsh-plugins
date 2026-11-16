import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,access} from 'node:fs/promises'
import {chromium} from '/data/claude/tools/node_modules/playwright/index.mjs'
const evidence='/data/claude/cowork-v060-evidence';await mkdir(evidence,{recursive:true})
const browser=await chromium.launch({headless:true}),context=await browser.newContext({locale:'zh-CN',timezoneId:'Asia/Shanghai',viewport:{width:1440,height:1100}}),page=await context.newPage(),errors=[]
page.on('pageerror',e=>errors.push(e.message));const report={}
try{
 for(let i=0;i<50;i++){const r=await page.request.get('http://127.0.0.1:8111/launch');if(r.ok()&&(await r.text()).includes('DeepSeek'))break;await page.waitForTimeout(200)}
 await page.goto('http://127.0.0.1:8111/launch',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.body.innerText.includes('预览版说明')||document.body.innerText.includes('数据与备份'))
 if(await page.getByRole('button',{name:'继续',exact:true}).isVisible())await page.getByRole('button',{name:'继续',exact:true}).click()
 await page.getByRole('button',{name:'数据与备份',exact:true}).click()
 await page.getByText('gdrive:dsh-cowork-backups/instabox-cl',{exact:false}).first().waitFor()
 const existing=page.locator('[data-document-row]').filter({hasText:'brief.md'});if(await existing.count()===0){await page.locator('input[type=file]').setInputFiles('/data/claude/cowork-v060-fixtures/brief.md')
 await page.getByRole('button',{name:'上传并保存',exact:true}).click()
 await page.getByRole('status').filter({hasText:'文件已保存'}).waitFor()}
 const doc=page.locator('[data-document-row]').filter({hasText:'brief.md'})
 await doc.getByRole('button',{name:'预览',exact:true}).click()
 const preview=page.getByRole('dialog',{name:'文档预览'});await preview.waitFor();assert.ok((await preview.innerText()).includes('SQLite WAL allows'))
 await preview.getByRole('button',{name:'添加到聊天',exact:true}).click()
 const composer=page.locator('[contenteditable=true]').first();await composer.waitFor();assert.ok((await composer.innerText()).includes('@'));report.documentReference=true
 await composer.fill('真实文档任务验收：先用文件工具读取 '+ '/data/claude/dsh-cowork-v060/workspace/files/brief.md'+'，通过 EXA 搜索 SQLite WAL 官方文档，生成 3 条要点和官方来源链接，将 Markdown 报告保存到 /data/claude/dsh-cowork-v060/workspace/results/report.md。最后回复报告文件路径。')
 await page.getByRole('button',{name:/^(发送消息|Send message)$/}).click()
 const stop=page.getByRole('button',{name:/^(停止生成|Stop generating)$/})
 await stop.waitFor({timeout:30000});await stop.waitFor({state:'hidden',timeout:180000})
 assert.ok((await readFile('/data/claude/dsh-cowork-v060/workspace/results/report.md','utf8')).includes('sqlite.org'))
 report.reportGenerated=true;report.taskCompletedAt=Date.now();await page.screenshot({path:evidence+'/task-completed.png'})
 await page.getByRole('button',{name:'数据与备份',exact:true}).click()
 const result=page.locator('[data-document-row]').filter({hasText:'report.md'});await result.waitFor({timeout:10000})
 const downloadEvent=page.waitForEvent('download');await result.getByRole('link',{name:/下载文件/}).click();const download=await downloadEvent;assert.deepEqual(await readFile(await download.path()),await readFile('/data/claude/dsh-cowork-v060/workspace/results/report.md'));report.resultDownload=true
 console.log('document task and result download completed; waiting for automatic backup')
 let completed
 for(let i=0;i<150;i++){const response=await page.request.get('http://127.0.0.1:8111/api/cowork/jobs');const jobs=await response.json();for(const job of jobs.filter(j=>j.kind==='backup'&&j.state==='completed')){const manifest=await(await page.request.get('http://127.0.0.1:8111/api/cowork/snapshot?id='+job.result.id)).json();if(manifest.files.some(f=>f.path==='documents/results/report.md')&&job.createdAt>=report.taskCompletedAt-2000){completed=job;break}}if(completed)break;await page.waitForTimeout(1000)}
 assert.ok(completed,'automatic backup must complete');report.autoBackup=completed
 const restore=await page.request.post('http://127.0.0.1:8111/api/cowork/jobs',{data:{kind:'restore',snapshotId:completed.result.id}});assert.equal(restore.status(),202);const receipt=await restore.json()
 let restored
 for(let i=0;i<180;i++){const response=await page.request.get('http://127.0.0.1:8111/api/cowork/jobs?id='+receipt.id);const job=await response.json();if(job.state==='completed'){restored=job;break}if(['failed','retry-wait'].includes(job.state))throw new Error('Restoration failed: '+job.error);await page.waitForTimeout(1000)}
 assert.ok(restored,'restore instance must complete');report.restore=restored
 const restoredPage=await context.newPage();restoredPage.on('pageerror',e=>errors.push(e.message));await restoredPage.goto('http://127.0.0.1:8111'+restored.result.url,{waitUntil:'domcontentloaded'})
 await restoredPage.waitForFunction(()=>document.body.innerText.includes('数据与备份')||document.body.innerText.includes('预览版说明'))
 await restoredPage.getByRole('button',{name:'继续',exact:true}).waitFor({timeout:30000});await restoredPage.getByRole('button',{name:'继续',exact:true}).click();await restoredPage.getByRole('button',{name:'继续',exact:true}).waitFor({state:'hidden'})
 await restoredPage.getByRole('button',{name:'数据与备份',exact:true}).click()
 const restoredChat=restoredPage.locator('[data-chat-row="'+completed.input.triggers.at(-1).sessionId+'"]');await restoredChat.waitFor({timeout:30000});const sameId=await restoredChat.getAttribute('data-chat-row');assert.ok(restored.result.sessionIds.includes(sameId));report.sameSessionId=true
 await restoredChat.getByRole('button',{name:'继续会话',exact:true}).click();const input=restoredPage.locator('[contenteditable=true]').first();await input.waitFor();await input.fill('继续原会话：读取当前恢复工作区 files/brief.md 和 results/report.md，在 results/continued.md 中写入一句“恢复续做成功”，不要修改原工作区。')
 await restoredPage.getByRole('button',{name:/^(发送消息|Send message)$/}).click()
 const restoredStop=restoredPage.getByRole('button',{name:/^(停止生成|Stop generating)$/});await restoredStop.waitFor({timeout:30000});await restoredStop.waitFor({state:'hidden',timeout:180000})
 assert.ok((await readFile(restored.result.workspace+'/results/continued.md','utf8')).includes('恢复续做成功'));await assert.rejects(access('/data/claude/dsh-cowork-v060/workspace/results/continued.md'));report.originalConversationContinued=true
 await restoredPage.screenshot({path:evidence+'/restored-continued.png'});await page.screenshot({path:evidence+'/data-jobs.png'})
 report.pageErrors=errors;assert.equal(errors.length,0);await writeFile(evidence+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))
}catch(e){await page.screenshot({path:evidence+'/failure.png'});await writeFile(evidence+'/failure.txt',await page.locator('body').innerText());console.log('e2e_failure='+e.message);throw e}finally{await browser.close()}
