import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { chromium } from '/data/claude/tools/node_modules/playwright/index.mjs'
const evidence='/data/claude/cowork-ui-evidence'
await mkdir(evidence,{recursive:true})
const browser=await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture=/data/claude/cowork-ui-fixtures/voice.wav']})
const context=await browser.newContext({viewport:{width:1280,height:900},locale:'zh-CN',permissions:['microphone'],acceptDownloads:true})
const page=await context.newPage()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const report={}
try {
 await page.goto('http://127.0.0.1:8101/launch',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.body.innerText.includes('预览版说明')||document.body.innerText.includes('数据与备份'),{timeout:30000})
 const continueButton=page.getByRole('button',{name:'继续',exact:true})
 if(await continueButton.isVisible()) await continueButton.click()
 await page.getByRole('button',{name:'数据与备份',exact:true}).waitFor({timeout:30000})
 await page.getByRole('button',{name:'数据与备份',exact:true}).click()
 await page.getByRole('heading',{name:'文件存储',exact:true}).waitFor()
 const file='/data/claude/cowork-ui-fixtures/storage-'+Date.now()+'.txt'
 await writeFile(file, 'Cowork browser storage verification\n')
 const fileName=file.split('/').pop()
 await page.locator('input[type=file]').setInputFiles(file)
 const upload=page.waitForResponse(r=>r.url().includes('/api/cowork/file')&&r.request().method()==='POST')
 await page.getByRole('button',{name:'上传并保存'}).click()
 assert.equal((await upload).status(),200)
 await page.getByRole('status').filter({hasText:'文件已保存'}).waitFor()
 const downloadEvent=page.waitForEvent('download')
 await page.locator(`a[download="${fileName}"]`).click()
 const download=await downloadEvent
 assert.deepEqual(await readFile(await download.path()),await readFile(file))
 await page.reload({waitUntil:'domcontentloaded'})
 await page.getByRole('button',{name:'数据与备份',exact:true}).click()
 await page.getByText(fileName,{exact:true}).waitFor()
 report.storage={upload:200,downloadBytesMatch:true,refreshPersistence:true}
 await page.screenshot({path:evidence+'/storage.png'})
 await page.locator('input[type=file]').setInputFiles(file)
 await page.getByRole('button',{name:'上传并保存'}).click()
 await page.getByRole('alert').filter({hasText:'already exists'}).waitFor()
 report.storage.duplicateRejected=true
 await writeFile(evidence+'/storage-report.json',JSON.stringify(report.storage,null,2))
 await page.getByRole('button',{name:'Code',exact:true}).click()
 await page.getByRole('button',{name:/^(新建会话|New Session)$/}).first().click()
 await page.getByRole('button',{name:/^(开始录音|Start recording)$/}).waitFor({timeout:30000})
 await page.getByRole('button',{name:/^(开始录音|Start recording)$/}).click()
 const finish=page.getByRole('button',{name:/停止并识别|Stop and transcribe/})
 try { await finish.waitFor({timeout:10000}) } catch(e) { console.log('voice_buttons='+JSON.stringify(await page.getByRole('button').allTextContents())); throw e }
 await page.waitForTimeout(7000)
 await finish.click()
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('[contenteditable=true],textarea')).some(e=>(e.innerText||e.value||'').includes('备份')),{timeout:60000})
 report.voice={recordedFixture:true,realAsr:true,draftText:await page.locator('[contenteditable=true]').first().innerText()}
 await page.screenshot({path:evidence+'/voice.png'})
 report.pageErrors=errors
 assert.equal(errors.length,0)
 console.log(JSON.stringify(report))
 await writeFile(evidence+'/real-ui.json',JSON.stringify(report,null,2))
} catch(e) {
 await page.screenshot({path:evidence+'/failure.png'})
 await writeFile(evidence+'/failure-dom.txt',await page.locator('body').innerText())
 console.log('failure='+e.message)
 throw e
} finally { await browser.close() }
