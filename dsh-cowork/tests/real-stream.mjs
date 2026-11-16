import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import {chromium} from '/data/claude/tools/node_modules/playwright/index.mjs'
const evidence='/data/claude/cowork-ui-evidence';await mkdir(evidence,{recursive:true})
const browser=await chromium.launch({headless:true});const context=await browser.newContext({locale:'zh-CN',timezoneId:'Asia/Shanghai',viewport:{width:1280,height:900}});const page=await context.newPage()
const errors=[];page.on('pageerror',e=>errors.push(e.message))
try {
 await page.goto('http://127.0.0.1:8101/launch',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.body.innerText.includes('预览版说明')||document.body.innerText.includes('数据与备份'))
 if(await page.getByRole('button',{name:'继续',exact:true}).isVisible()) await page.getByRole('button',{name:'继续',exact:true}).click()
 await page.getByRole('button',{name:'Cowork',exact:true}).waitFor()
 await page.getByRole('button',{name:'Cowork',exact:true}).click()
 await page.getByRole('button',{name:/^(新建会话|New Session)$/}).first().click()
 const input=page.locator('[contenteditable=true]').first()
 await input.fill('只读UI测试：用文件工具读取 package.json 的 name 和 version；然后给出15条备份检查事项，每条一句话，不修改文件。')
 await page.getByRole('button',{name:/^(发送消息|Send message)$/}).click()
 const stop=page.getByRole('button',{name:/^(停止生成|Stop generating)$/})
 await stop.waitFor({timeout:30000})
 const samples=new Set();let liveScreenshot=false
 const deadline=Date.now()+90000
 while(await stop.isVisible()) {
  const text=(await page.locator('[data-step-process-content]').allTextContents()).join('\n')
  if(text.trim()) {
   samples.add(text)
   if(!liveScreenshot) {await page.screenshot({path:evidence+'/live-stream.png'});liveScreenshot=true}
  }
  if(Date.now()>deadline) throw new Error('Streaming task timed out')
  await page.waitForTimeout(250)
 }
 const body=await page.locator('body').innerText()
 assert.ok(body.includes('dsh-cowork-code-prototype'))
 assert.ok(samples.size>=2, 'At least two distinct live reasoning/tool states must render')
 assert.equal(errors.length,0)
 const report={visibleLiveStates:samples.size,liveScreenshot,realFileRead:true,pageErrors:errors}
 await page.screenshot({path:evidence+'/stream-completed.png'})
 await writeFile(evidence+'/stream.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify(report))
}finally{await browser.close()}
