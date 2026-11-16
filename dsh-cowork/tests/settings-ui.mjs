import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from '/data/claude/tools/node_modules/playwright/index.mjs'
const root='/data/claude/cowork-v060-evidence';await mkdir(root,{recursive:true});const browser=await chromium.launch({headless:true}),context=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:1100}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const report={}
try{
 for(let i=0;i<50;i++){const r=await page.request.get('http://127.0.0.1:8111/launch');if(r.ok()&&(await r.text()).includes('DeepSeek'))break;await page.waitForTimeout(200)}
 await page.goto('http://127.0.0.1:8111/launch',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'数据与备份',exact:true}).click();await page.getByRole('button',{name:'设置',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Cowork 设置'});await dialog.waitFor();await dialog.getByText(/Node v24.22.3/).waitFor();await page.screenshot({path:root+'/settings.png'})
 for(const [label,provider]of[['测试 EXA','exa'],['测试语音','speech'],['测试 Google Drive','drive']]){await dialog.getByRole('button',{name:label,exact:true}).click();await dialog.getByText(provider+'：连接正常',{exact:true}).waitFor({timeout:60000});report[provider]=true}
 const snapshot=await (await page.request.get('http://127.0.0.1:8111/api/cowork/settings')).json();assert.equal(snapshot.value.autoBackup,true);report.nativeSettingsNamespace=snapshot.ns
 await page.request.post('http://127.0.0.1:8111/api/cowork/settings',{data:{autoBackup:false}});assert.equal((await(await page.request.get('http://127.0.0.1:8111/api/cowork/status')).json()).settings.autoBackup,false);await page.request.post('http://127.0.0.1:8111/api/cowork/settings',{data:{autoBackup:true}});assert.equal((await(await page.request.get('http://127.0.0.1:8111/api/cowork/status')).json()).settings.autoBackup,true);report.liveSettingsPersistence=true
 await dialog.getByRole('button',{name:'关闭窗口'}).press('Escape');await dialog.waitFor({state:'hidden'})
 for(const width of [768,390]){await page.setViewportSize({width,height:1000});assert.ok(await page.locator('.cw-data').evaluate(e=>e.scrollWidth-e.clientWidth)<=1);await page.screenshot({path:root+'/width-'+width+'.png'})}
 report.pageErrors=errors;assert.equal(errors.length,0);await writeFile(root+'/settings-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))
}finally{await browser.close()}
