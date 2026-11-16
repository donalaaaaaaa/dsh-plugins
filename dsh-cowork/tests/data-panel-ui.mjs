import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import {chromium} from '/data/claude/tools/node_modules/playwright/index.mjs'
const evidence='/data/claude/cowork-ui-evidence-v040';await mkdir(evidence,{recursive:true})
const browser=await chromium.launch({headless:true});const context=await browser.newContext({locale:'zh-CN',timezoneId:'Asia/Shanghai',viewport:{width:1440,height:1100}})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
const report={}
try{
 await page.goto('http://127.0.0.1:8101/launch',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.body.innerText.includes('预览版说明')||document.body.innerText.includes('数据与备份'))
 if(await page.getByRole('button',{name:'继续',exact:true}).isVisible())await page.getByRole('button',{name:'继续',exact:true}).click()
 await page.getByRole('button',{name:'数据与备份',exact:true}).click()
 await page.getByText('gdrive:dsh-cowork-backups/instabox-cl',{exact:true}).waitFor()
 const target=page.locator('[data-chat-row]').filter({hasText:'只读读取包信息与备份检查事项'})
 await target.waitFor()
 const id=await target.getAttribute('data-chat-row');report.sessionId=id
 await target.getByRole('button',{name:'归档',exact:true}).click()
 await page.getByRole('status').filter({hasText:'会话已归档'}).waitFor()
 await page.getByRole('tab',{name:/^已归档/}).click()
 await target.waitFor()
 await page.getByRole('tab',{name:/^回收站/}).click()
 await page.getByText('回收站为空',{exact:true}).waitFor()
 report.archiveDistinctFromTrash=true
 await page.getByRole('tab',{name:/^已归档/}).click()
 await target.getByRole('button',{name:'删除聊天',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'移入回收站？'})
 await dialog.waitFor()
 assert.equal(await dialog.getByRole('button',{name:'取消',exact:true}).evaluate(e=>e===document.activeElement),true)
 await dialog.getByRole('button',{name:'取消',exact:true}).press('Escape')
 await dialog.waitFor({state:'hidden'})
 report.escapeCancelsDeletion=true
 await target.getByRole('button',{name:'删除聊天',exact:true}).click()
 await dialog.getByRole('button',{name:'移入回收站',exact:true}).click()
 await page.getByRole('status').filter({hasText:'聊天已移入回收站'}).waitFor()
 await page.getByRole('tab',{name:/^已归档/}).click()
 assert.equal(await target.count(),0)
 await page.getByRole('tab',{name:/^回收站/}).click()
 await target.waitFor()
 await page.reload({waitUntil:'domcontentloaded'})
 await page.getByRole('button',{name:'数据与备份',exact:true}).click()
 await page.getByRole('tab',{name:/^回收站/}).click()
 await target.waitFor()
 report.trashPersistentAfterReload=true
 await page.screenshot({path:evidence+'/trash.png'})
 const backupResponse=page.waitForResponse(r=>r.url().includes('/api/cowork/backup')&&r.request().method()==='POST',{timeout:180000})
 await page.getByRole('button',{name:'立即备份到 Google Drive',exact:true}).click()
 const backup=await backupResponse
 assert.equal(backup.status(),200)
 report.backup=await backup.json();assert.equal(report.backup.verified,true)
 await page.getByRole('status').filter({hasText:'Google Drive 备份完成'}).waitFor()
 await target.getByRole('button',{name:'恢复聊天',exact:true}).click()
 await page.getByRole('status').filter({hasText:'聊天已恢复到归档'}).waitFor()
 await page.getByRole('tab',{name:/^已归档/}).click()
 await target.waitFor()
 report.restorePreservesOriginalArchive=true
 await target.getByRole('button',{name:'取消归档',exact:true}).click()
 await page.getByRole('status').filter({hasText:'会话已取消归档'}).waitFor()
 await page.getByRole('tab',{name:/^会话/}).click()
 await target.waitFor()
 report.testSessionRestored=true
 await page.getByRole('searchbox',{name:'搜索聊天'}).fill('找不到的测试关键词')
 await page.getByText('没有找到匹配的聊天',{exact:true}).waitFor()
 await page.getByRole('searchbox',{name:'搜索聊天'}).fill('')
 await target.waitFor()
 report.search=true
 await page.screenshot({path:evidence+'/desktop.png'})
 for(const width of [768,390]){
  await page.setViewportSize({width,height:1000})
  const overflow=await page.locator('.cw-data').evaluate(e=>e.scrollWidth-e.clientWidth)
  assert.ok(overflow<=1,'No horizontal overflow at '+width)
  report['width'+width]={overflow}
  await page.screenshot({path:evidence+'/width-'+width+'.png'})
 }
 assert.equal(errors.length,0);report.pageErrors=errors
 await writeFile(evidence+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))
}catch(e){await page.screenshot({path:evidence+'/failure.png'});await writeFile(evidence+'/failure.txt',await page.locator('body').innerText());throw e}
finally{await browser.close()}
