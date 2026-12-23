import {chromium} from 'playwright'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
const bundle=await build({entryPoints:['assets/studio.js'],bundle:true,write:false,globalName:'Studio'})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  await page.setContent('<div id="board" style="width:1024px;height:1024px"></div>')
  await page.addScriptTag({path:'assets/gsap.min.js'})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const png=await page.evaluate(async()=>{
    const view=Studio.studio(document.querySelector('#board'))
    await new Promise(resolve=>setTimeout(resolve,250))
    const canvas=document.querySelector('#models')
    const atlas=document.createElement('canvas')
    atlas.width=6*128
    atlas.height=256
    const ctx=atlas.getContext('2d')
    for(const [index,type] of [...'pnbrqkpnbrqk'].entries()){
      view.sync(Array.from({length:64},(_,i)=>({id:String(i),piece:i===27?{type,color:index<6?'w':'b'}:null})))
      ctx.drawImage(canvas,384,canvas.height/2-161,128,157,index%6*128,Math.floor(index/6)*128,128,128)
    }
    return atlas.toDataURL().split(',')[1]
  })
  await writeFile('assets/offline.png',Buffer.from(png,'base64'))
}finally{await browser.close()}
