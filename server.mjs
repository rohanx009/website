import {createServer} from 'node:http'
import {randomUUID, randomInt} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {Chess} from './rules.mjs'

const players=new Map()
let waiting
function leave(p,reason){
  if(waiting===p) waiting=null
  if(p.room && !p.room.result){
    p.room.result=(p.side==='w'?'Black':'White')+' wins · '+reason
  }
  players.delete(p.token)
}
function cleanup(){
  for(const p of players.values()){
    if(Date.now()-p.last>(p.room?60000:12000)) leave(p,'disconnect')
  }
}
setInterval(cleanup,3000).unref()
function join(){
  const p={token:randomUUID(),last:Date.now()}
  players.set(p.token,p)
  if(!waiting) waiting=p
  else{
    const room={game:new Chess(),moves:[],result:''}
    waiting.room=p.room=room
    p.side=randomInt(2)?'w':'b'
    waiting.side=p.side==='w'?'b':'w'
    waiting=null
  }
  return p
}
function api(data,send){
  cleanup()
  if(data.action==='join' && players.size>=500) return send(503,{error:'Queue full'})
  const p=data.action==='join'?join():players.get(data.token)
  if(!p) return send(410,{error:'Session expired'})
  p.last=Date.now()
  const room=p.room
  if(data.action==='leave'){
    leave(p,'resignation')
    return send(200,{left:true})
  }
  if(!room) return send(200,{token:p.token,phase:'waiting'})
  if(data.action==='move' && !room.result && room.game.turn()===p.side && room.moves.length===data.ply){
    const {from,to,promotion}=data
    if(typeof from==='string' && typeof to==='string' && /^[a-h][1-8]$/.test(from) && /^[a-h][1-8]$/.test(to)
      && (promotion===undefined || ['q','r','b','n'].includes(promotion))){
      try{
        const m=room.game.move({from,to,promotion})
        room.moves.push({from:m.from,to:m.to,promotion:m.promotion})
        if(room.game.isGameOver()) room.result='board'
      }catch{ /* Return the unchanged position for illegal moves. */ }
    }
  }
  send(200,{token:p.token,phase:room.result?'done':'playing',side:p.side,
    result:room.result,moves:room.moves.slice(data.ply||0)})
}
const mime={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2'}
const server=createServer(async(req,res)=>{
  const send=(code,body)=>res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(body))
  try{
    const path=req.url.split('?')[0]
    if(path==='/match' && req.method==='POST'){
      if(req.headers['content-type']!=='application/json') return send(415,{})
      let body=''
      for await(const chunk of req){
        body+=chunk
        if(body.length>1024) return send(413,{})
      }
      const data=JSON.parse(body)
      if(!data || !Number.isSafeInteger(data.ply??0) || (data.ply??0)<0) return send(400,{})
      return api(data,send)
    }
    const file=path==='/'?'/index.html':path
    if(req.method!=='GET'||!/^\/(index\.html|chess_style\.css|assets\/[\w.-]+\.(js|css|svg|png|woff2))$/.test(file)) return send(404,{})
    const body=await readFile(new URL('.'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':mime[file.split('.').pop()],'Cache-Control':'no-cache'}).end(body)
  }catch{send(400,{})}
})
server.listen(Number(process.env.PORT||8090),process.env.HOST||'127.0.0.1',()=>console.log('Match server listening on',server.address()))

