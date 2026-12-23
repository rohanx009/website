import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--disable-webgl']})
try{
 const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:800}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(5000)
 await p.goto(pathToFileURL('index.html').href)
  await p.click('#enterClub')
 await p.waitForSelector('#quick')
 assert(await p.locator('#clubArt').evaluate(img=>img.naturalWidth>0))
 for(const [width,height] of [[1280,800],[375,812]]){
   await p.setViewportSize({width,height})
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 const click=async sequence=>{for(const id of sequence.split(' '))await p.click('#'+id)}
 await p.click('[data-game=local]')
 await click('f2 f3 e7 e5 g2 g4 d8 h4')
 assert.equal(await p.innerText('#points'),'50 XP')
 await click('undo')
 assert.equal(await p.innerText('#points'),'0 XP')
 await click('d8 h4 earned')
 await p.locator('#skins button').nth(2).click()
 await p.keyboard.press('Escape')
 await p.reload()
  await p.click('#enterClub')
 await p.waitForSelector('#quick')
 assert.equal(await p.innerText('#points'),'50 XP')
 assert(await p.locator('body.amber').count())
 await click('quick e2 e4')
 await p.waitForFunction(()=>document.querySelector('#count').textContent==='2')
 await click('brand resume')
 assert.equal(await p.innerText('#count'),'2')
 assert.deepEqual(errors,[])
 console.log('Club checks passed')
}finally{await browser.close()}
