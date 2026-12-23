import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--disable-webgl']})
try{
  const p=await browser.newPage()
  p.setDefaultTimeout(14000)
  await p.goto(pathToFileURL('index.html').href)
  await p.click('#enterClub')
  await p.click('[data-game=cpu]')
  const click=async sequence=>{for(const id of sequence.split(' ')) await p.click('#'+id)}
  await click('e2 e4 undo')
  await p.waitForTimeout(2600)
  assert.equal(await p.innerText('#count'),'0')
  await click('d2 d4')
  await p.waitForFunction(()=>document.querySelector('#count').textContent==='2')
  const best=await p.evaluate(()=>new Promise((resolve,reject)=>{
    window.tacticalEngine.search('fen 4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16',resolve,()=>reject(Error('Engine failed')))
  }))
  assert.equal(best,'b3b8')
  console.log('Offline engine, cancellation, reuse and queen sacrifice passed')
}finally{await browser.close()}
