import {chromium} from 'playwright'
import {Chess} from './rules.mjs'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const game=new Chess()
assert.equal(game.perft(3),8902)
assert.throws(()=>game.move('e5'))
for(const m of ['e4','a6','e5','d5','exd6']) game.move(m)
assert(!game.get('d5'))
game.reset()
for(const m of ['e4','e5','Nf3','Nc6','Bc4','Nf6','O-O']) game.move(m)
assert.equal(game.get('f1').type,'r')
const server=createServer(async(req,res)=>{
  const file=req.url==='/'?'index.html':req.url.slice(1)
  if(/^assets\/[\w.-]+$/.test(file)){
    res.setHeader('Content-Type',file.endsWith('css')?'text/css':file.endsWith('js')?'text/javascript':file.endsWith('svg')?'image/svg+xml':'font/woff2')
    return res.end(await readFile(file))
  }
  if(!['index.html','chess_style.css','rules.mjs','chess_game.js'].includes(file)) return res.writeHead(404).end()
  res.setHeader('Content-Type',file.endsWith('css')?'text/css':file.endsWith('html')?'text/html':'text/javascript')
  res.end(await readFile(file))
}).listen(0,'127.0.0.1')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage()
p.on('pageerror',console.error)
p.setDefaultTimeout(12000)
const url='http://127.0.0.1:'+server.address().port
await p.goto(url)
  await p.click('#enterClub')
  await p.click('[data-game=cpu]')
const click=async squares=>{for(const s of squares.split(' ')) await p.click('#'+s)}
assert.equal(await p.locator('#board piece').count(),32)
assert.match(await p.locator('#e2 piece').evaluate(el=>getComputedStyle(el).backgroundImage),/svg/)
await p.waitForSelector('#models',{timeout:15000})
await click('e2 e4')
await p.waitForSelector('#history b:nth-child(2):not(:empty)')
await click('undo')
assert.equal(await p.innerText('#history'),'No moves yet')
await p.selectOption('#mode','local')
await p.dragAndDrop('#e2','#e4')
await p.waitForSelector('#e4 piece',{state:'attached'})
await click('undo')
await click('f2 f3 e7 e5 g2 g4 d8 h4')
assert.match(await p.innerText('#status'),/Black wins/)
await p.setViewportSize({width:375,height:812})
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await p.goto(url+'/#moves=a2a4,h7h5,a4a5,h5h4,a5a6,h4h3,a6b7,h3g2')
await click('b7 a8')
await p.click('[value=n]')
await p.waitForSelector('#a8[aria-label*="knight"]')
console.log('Passed')
}finally{await browser.close();server.close()}
