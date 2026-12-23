import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0'},windowsHide:true})
const [line]=await once(server.stdout,'data')
const url='http://127.0.0.1:'+String(line).match(/port: (\d+)/)[1]+'/'
async function api(action,player={},extra={}){
  const res=await fetch(url+'match',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,token:player.token,ply:0,...extra})})
  return res.json()
}
const browser=await chromium.launch({channel:'chrome',args:['--disable-webgl']})
try{
  const first=await api('join')
  const second=await api('join')
  const [w,opponent]=second.side==='w'?[second,first]:[first,second]
  assert.equal((await api('move',opponent,{from:'e2',to:'e4'})).moves.length,0)
  assert.equal((await api('move',w,{from:'e2',to:'e5'})).moves.length,0)
  assert.equal((await api('move',w,{from:'e2',to:'e4'})).moves.length,1)
  await api('leave',w)
  await api('leave',opponent)
  const errors=[]
  const pages=await Promise.all([browser.newPage(),browser.newPage()])
  for(const p of pages){
    p.on('pageerror',e=>errors.push(e.message))
    p.setDefaultTimeout(7000)
    await p.goto(url)
  await p.click('#enterClub')
  await p.click('[data-game=cpu]')
    await p.selectOption('#mode','online')
  }
  const [a,b]=pages
  await a.click('#match')
  await a.click('#match')
  await a.waitForSelector('#match:text("Find opponent")')
  await b.click('#match')
  await b.waitForSelector('#match:text("Cancel search"):enabled')
  await a.click('#match')
  for(const p of pages) await p.waitForSelector('#match:text("Resign")')
  const [white,black]=(await a.innerText('#matchInfo')).includes('White')?[a,b]:[b,a]
  assert.match(await black.innerText('#matchInfo'),/Black/)
  await black.click('#e2')
  assert.equal(await black.locator('.selected').count(),0)
  for(const [p,other,from,to] of [[white,black,'e2','e4'],[black,white,'c7','c5']]){
    await p.click('#'+from)
    await p.click('#'+to)
    await other.waitForSelector('#'+to+' piece',{state:'attached'})
    assert(await other.isDisabled('#undo'))
  }
  white.once('dialog',d=>d.accept())
  await white.click('#match')
  await black.waitForSelector('#status:text("Black wins")')
  assert.deepEqual(errors,[])
  console.log('Two-browser matchmaking passed')
}finally{server.kill();await browser.close()}

