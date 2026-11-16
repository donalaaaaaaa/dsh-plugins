import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from '/data/claude/tools/node_modules/playwright/index.mjs'
const evidence='/data/claude/cowork-motion-evidence';await mkdir(evidence,{recursive:true})
const browser=await chromium.launch({headless:true})
const report={},errors=[]
async function ready(context,slow=false){
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message))
 if(slow)await page.route('**/api/cowork/status',async route=>{await new Promise(r=>setTimeout(r,800));await route.continue()})
 await page.goto('http://127.0.0.1:8101/launch',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.body.innerText.includes('预览版说明')||document.body.innerText.includes('数据与备份'))
 if(await page.getByRole('button',{name:'继续',exact:true}).isVisible())await page.getByRole('button',{name:'继续',exact:true}).click()
 await page.getByRole('button',{name:'数据与备份',exact:true}).click();return page
}
try{
 const context=await browser.newContext({locale:'zh-CN',timezoneId:'Asia/Shanghai',viewport:{width:1440,height:1100},recordVideo:{dir:evidence+'/videos',size:{width:1440,height:1100}}})
 const page=await ready(context,true)
 await page.locator('[data-cw-skeleton]').first().waitFor({timeout:3000})
 assert.equal(await page.locator('.cw-summary strong').allTextContents().then(v=>v.slice(1).every(x=>x==='—')),true,'Unknown counts do not show zero')
 await page.getByText('gdrive:dsh-cowork-backups/instabox-cl',{exact:true}).waitFor()
 report.loadingSkeleton=true
 const indicator=page.locator('[data-cw-tab-indicator]')
 await indicator.waitFor()
 const initial=await indicator.evaluate(e=>getComputedStyle(e).transform)
 await page.getByRole('tab',{name:/^已归档/}).click()
 await page.waitForTimeout(65)
 assert.ok(await indicator.evaluate(e=>e.getAnimations().some(a=>a.playState==='running')),'Tab highlight really animates')
 await page.waitForTimeout(300)
 const moved=await indicator.evaluate(e=>getComputedStyle(e).transform)
 assert.notEqual(initial,moved)
 const selected=await page.getByRole('tab',{name:/^已归档/}).boundingBox(),pill=await indicator.boundingBox()
 assert.ok(Math.abs(selected.x-pill.x)<2&&Math.abs(selected.width-pill.width)<2,'Highlight lands on the selected tab')
 await page.getByRole('tab',{name:/^已归档/}).press('ArrowRight')
 await page.getByRole('tab',{name:/^回收站/}).press('Home')
 await page.getByRole('tab',{name:/^会话/}).press('End')
 assert.equal(await page.getByRole('tab',{name:/^回收站/}).getAttribute('aria-selected'),'true')
 report.slidingHighlightAndKeyboard=true
 await page.getByRole('tab',{name:/^会话/}).click()
 const target=page.locator('[data-chat-row]').filter({hasText:'只读读取包信息与备份检查事项'})
 await target.waitFor()
 await target.getByRole('button',{name:'删除聊天',exact:true}).click()
 const modal=page.getByRole('dialog',{name:'移入回收站？'})
 await modal.waitFor();await page.waitForTimeout(400)
 assert.equal(await modal.getByRole('button',{name:'取消',exact:true}).evaluate(e=>e===document.activeElement),true)
 await modal.getByRole('button',{name:'取消',exact:true}).press('Escape')
 await page.waitForTimeout(45)
 assert.ok(await modal.isVisible(),'Exit stays mounted during the close animation')
 await modal.waitFor({state:'hidden'})
 report.modalExitAndFocus=true
 const rowTop=await target.evaluate(e=>e.getBoundingClientRect().top)
 await target.getByRole('button',{name:'归档',exact:true}).click()
 const notice=page.getByRole('status').filter({hasText:'会话已归档'})
 await notice.waitFor();await notice.getByRole('button',{name:'撤销',exact:true}).click()
 await page.getByRole('status').filter({hasText:'会话已取消归档'}).waitFor();await target.waitFor()
 assert.ok(Math.abs((await target.evaluate(e=>e.getBoundingClientRect().top))-rowTop)<2,'Notice does not push the list down')
 report.archiveUndoAndStableLayout=true
 let releaseBackup;const backupGate=new Promise(r=>releaseBackup=r)
 await page.route('**/api/cowork/backup',async route=>{await backupGate;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'网络暂时不可用，请重试。'})})})
 await page.getByRole('button',{name:'立即备份到 Google Drive',exact:true}).click()
 const progress=page.locator('[data-cw-progress]');await progress.waitFor()
 assert.equal(await progress.getAttribute('aria-valuenow'),null,'Indeterminate work never fabricates a percentage')
 await page.screenshot({path:evidence+'/backup-pending.png'})
 releaseBackup();await page.getByRole('alert').filter({hasText:'网络暂时不可用'}).waitFor()
 assert.equal(await page.getByRole('button',{name:'立即备份到 Google Drive',exact:true}).isEnabled(),true)
 report.pendingAndErrorRecovery=true
 await page.getByRole('button',{name:'关闭提示',exact:true}).click()
 await page.getByRole('alert').waitFor({state:'hidden'})
 await page.screenshot({path:evidence+'/desktop.png'})
 for(const width of [768,390]){await page.setViewportSize({width,height:1000});await page.waitForTimeout(300);assert.ok(await page.locator('.cw-data').evaluate(e=>e.scrollWidth-e.clientWidth)<=1);await page.screenshot({path:evidence+'/width-'+width+'.png'})}
 await context.close()
 const reduced=await browser.newContext({locale:'zh-CN',reducedMotion:'reduce',viewport:{width:1280,height:900}})
 const reducedPage=await ready(reduced)
 await reducedPage.getByText('gdrive:dsh-cowork-backups/instabox-cl',{exact:true}).waitFor()
 await reducedPage.getByRole('tab',{name:/^已归档/}).click();await reducedPage.waitForTimeout(50)
 assert.equal(await reducedPage.locator('.cw-data').evaluate(e=>e.getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0,'Reduced motion disables spatial and looping motion')
 report.reducedMotionAndResponsive=true
 await reduced.close();assert.equal(errors.length,0);report.pageErrors=errors
 await writeFile(evidence+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))
}catch(e){for(const context of browser.contexts()){for(const page of context.pages()){await page.screenshot({path:evidence+'/failure.png'}).catch(()=>{});await writeFile(evidence+'/failure.txt',await page.locator('body').innerText()).catch(()=>{})}}console.log(e.message);throw e}finally{await browser.close()}
