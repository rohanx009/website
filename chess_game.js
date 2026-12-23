import {Chess} from './rules.mjs'

const $ = id => document.getElementById(id)
const game = new Chess()
const types={p:'pawn',k:'king',q:'queen',r:'rook',n:'knight',b:'bishop'}
const sprite=(type,side)=>'<piece class="'+types[type]+' '+(side==='w'?'white':'black')+'"></piece>'
const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches
const value = {p:1,n:3,b:3.2,r:5,q:9}
const mode = () => $('mode').value
const computer = () => ['cpu','easy'].includes(mode())
const thinking = () => computer() && game.turn()==='b' && !game.isGameOver()
let selected, suggestion, flipped=false, timer, sent=false
const color = side => side==='w'?'White':'Black'

// Browser-local club profile. Record one outcome, never one per render.
const profileKey='gambit.club.v1'
const skins=[['Jade','',0],['Iris','iris',0],['Amber','amber',50],['Ocean','ocean',150]]
let profile={xp:0,games:0,wins:0,tactical:0,skin:''}
let award=null
function readProfile(){
  try{Object.assign(profile,JSON.parse(localStorage.getItem(profileKey)||'{}'))}catch{}
}
function saveProfile(){
  try{localStorage.setItem(profileKey,JSON.stringify(profile))}catch{}
  paintProfile()
}
function paintProfile(){
  const {xp,games,wins,tactical}=profile
  const level=1+Math.floor(xp/100)
  const next=skins.find(s=>s[2]>xp)
  $('points').textContent=xp+' XP'
  $('levelInfo').textContent='Level '+level+' · '+xp+' XP'
  $('xpBar').value=xp%100
  $('nextUnlock').textContent=next?(next[2]-xp)+' XP to '+next[0]:'All colors unlocked'
  $('summary').textContent='Level '+level+' · '+xp+' XP · '+games+' completed · '+wins+' won'
  $('skins').replaceChildren()
  if(!skins.some(([,id,min])=>id===profile.skin&&xp>=min)) profile.skin=''
  for(const [title,id,min] of skins){
    if(id) document.body.classList.toggle(id,id===profile.skin)
    const btn=document.createElement('button')
    btn.disabled=xp<min
    btn.textContent=title+(btn.disabled?' · '+min+' XP':'')
    btn.setAttribute('aria-pressed',String(id===profile.skin))
    btn.onclick=()=>{profile.skin=id;saveProfile();$('skins').children[skins.findIndex(s=>s[1]===id)].focus()}
    $('skins').append(btn)
  }
  $('badges').replaceChildren()
  for(const [name,amount,goal] of [['Finish a game',games,1],['Win three games',wins,3],['Beat Tactical',tactical,1],['Finish ten games',games,10]]){
    const row=document.createElement('div')
    row.classList.toggle('won',amount>=goal)
    row.textContent=(amount>=goal?'✓ ':'')+name+' · '+Math.min(amount,goal)+'/'+goal
    $('badges').append(row)
  }
}
function reward(){
  if(award||mode()==='link') return
  readProfile()
  const draw=game.isDraw()
  const win=!draw && (online()?(session.result==='board'?session.side!==game.turn():true):!computer()||game.turn()==='b')
  const tactical=win&&mode()==='cpu'
  const xp=20+(draw?10:win?30:0)+(tactical?50:0)
  award={xp,games:1,wins:Number(win),tactical:Number(tactical)}
  for(const key in award) profile[key]+=award[key]
  saveProfile()
  const unlocked=skins.find(([,id,min])=>profile.xp>=min&&profile.xp-xp<min)
  $('earned').textContent='+'+xp+' XP · '+(unlocked?unlocked[0]+' unlocked':'View rewards')+' →'
  $('earned').hidden=false
  if(motion()) gsap.fromTo('#earned',{scale:.93},{scale:1,ease:'back.out(2)',duration:.4})
}
function clearAward(undo=false){
  if(undo&&award){
    readProfile()
    for(const key in award) profile[key]=Math.max(0,profile[key]-award[key])
    saveProfile()
  }
  award=null
  $('earned').hidden=true
}
function showLobby(home){
  $('lobby').hidden=!home
  $('arena').hidden=home
  $('view').hidden=home
  $('resume').hidden=!game.history().length||game.isGameOver()||!!clock?.expired||session?.phase==='done'
  window.scrollTo(0,0)
  if(!home) render()
  if(home && motion()) gsap.fromTo('.welcome,.choices button,#progressCard',{y:12,opacity:0},{y:0,opacity:1,stagger:.045,duration:.38,clearProps:'transform,opacity'})
}
function startMode(id){
  if(!$('resume').hidden && !confirm('Start a new game and leave the current position?')) return
  $('mode').value=id
  reset()
  showLobby(false)
  $('mode').focus({preventScroll:true})
}
function initClub(){
  readProfile()
  paintProfile()
  $('quick').onclick=()=>startMode('easy')
  for(const btn of document.querySelectorAll('[data-game]')) btn.onclick=()=>startMode(btn.dataset.game)
  $('brand').onclick=()=>{
    if(session && session.phase!=='done'){
      $('match').focus()
      $('matchInfo').textContent='Cancel the search or resign before returning home.'
      return
    }
    if(clock?.started!=null) $('pause').click()
    showLobby(true)
    $('quick').focus({preventScroll:true})
  }
  $('resume').onclick=()=>showLobby(false)
  $('points').onclick=$('progressCard').onclick=$('earned').onclick=()=>$('cabinet').showModal()
  $('theme').onclick=()=>{
    const available=skins.filter(s=>s[2]<=profile.xp)
    profile.skin=available[(available.findIndex(s=>s[1]===profile.skin)+1)%available.length][1]
    saveProfile()
  }
  window.addEventListener('storage',e=>{if(e.key===profileKey){readProfile();paintProfile()}})
  const ready=Promise.allSettled([document.fonts.ready,$('clubArt').decode()])
  Promise.race([ready,new Promise(resolve=>setTimeout(resolve,4000))]).then(()=>{
    showLobby(!location.hash.startsWith('#moves='))
    window.clubReady()
  })
}

function chooseMove(easy=false){
  const moves=game.moves({verbose:true})
  if(easy) return moves[Math.floor(Math.random()*moves.length)]
  let best, high=-Infinity
  for(const move of moves){
    game.move(move)
    const replies=game.moves({verbose:true})
    let score=(value[move.captured]||0)+(move.promotion?8:0)
    score-=Math.max(0,...replies.map(r=>r.san.endsWith('#')?1000:
      (value[r.captured]||0)+(r.promotion?8:0)))
    if(game.isCheck()) score+=0.35
    if('cdef'.includes(move.to[0]) && '3456'.includes(move.to[1])) score+=0.2
    score+=Math.random()*0.15
    if(game.isCheckmate()) score=10000
    else if(game.isDraw()) score=0
    game.undo()
    if(score>high){high=score;best=move}
  }
  return best
}

let clock=null
function resetClock(){
  const [seconds,bonus]= $('timeControl').value.split('+').map(Number)
  clock=mode()==='local' && seconds ? {
    left:{w:seconds*1000,b:seconds*1000},bonus:bonus*1000,
    started:null,paused:false,expired:false,snapshots:[]
  }:null
}
function remaining(side,now){
  const elapsed=clock.started!==null && game.turn()===side ? now-clock.started : 0
  return Math.max(0,clock.left[side]-elapsed)
}
function updateTimes(now){
  for(const side of ['w','b']){
    const node=$('time-'+side)
    const seconds=Math.ceil(remaining(side,now)/1000)
    const text=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
    if(node.textContent!==text) node.textContent=text
    node.classList.toggle('urgent',seconds<=10)
  }
}
function tick(now=performance.now()){
  if(!clock || clock.started===null) return
  if(remaining(game.turn(),now)>0) return updateTimes(now)
  clock.left[game.turn()]=0
  clock.started=null
  clock.expired=true
  selected=suggestion=drag=null
  if($('promotion').open) $('promotion').close('')
  saveResult()
  render()
}
setInterval(tick,100)
$('timeControl').onchange=()=>{resetClock();render()}
$('pause').onclick=()=>{
  const now=performance.now()
  tick(now)
  if(!clock || clock.expired || game.isGameOver()) return
  if(clock.started===null){
    clock.paused=false
    clock.started=now
  }else{
    clock.left[game.turn()]=remaining(game.turn(),now)
    clock.started=null
    clock.paused=true
    drag=null
  }
  render()
}
function clockControls(moves){
  $('timing').hidden=mode()!=='local'
  $('timeControl').disabled=!!moves.length || clock?.started!=null || !!clock?.paused || !!clock?.expired
  $('pause').hidden=!clock
  if(!clock) return
  $('pause').disabled=clock.expired||game.isGameOver()
  $('pause').textContent=clock.paused?'Resume':clock.started===null?'Start':'Pause'
  updateTimes(performance.now())
}
// Only the server commits moves in a live game.
const online=()=>mode()==='online'
let session=null
const locked=()=>online() && (session?.phase!=='playing'||session.busy||session.retry||session.side!==game.turn())
function liveStatus(){
  if(!session) return 'Live 1v1'
  if(session.error) return session.error
  if(session.retry) return 'Reconnecting…'
  if(session.phase==='waiting') return 'Finding opponent…'
  if(session.result && session.result!=='board') return session.result
  if(session.phase==='done') return null
  if(session.busy) return 'Sending move…'
  return (session.side===game.turn()?'Your turn':'Opponent’s turn')+(game.isCheck()?' · Check':'')
}
function liveControls(){
  const active=session?.phase==='playing'
  const queued=session?.phase==='waiting'
  $('live').hidden=!online()
  $('match').textContent=active?'Resign':queued?'Cancel search':'Find opponent'
  $('match').disabled=queued&&!session.token
  $('mode').disabled=!!(active||queued)
  $('reset').hidden=online()
  $('names').closest('details').hidden=online()
  $('matchInfo').textContent=active?'You play '+color(session.side)+' · Untimed':
    queued?'Waiting for another player on this server.':'Play a random opponent on this server.'
  if(online()){
    $('undo').disabled=$('hint').disabled=true
    if(location.protocol==='file:'){
      $('matchInfo').innerHTML='<a href="http://127.0.0.1:8090/">Open the local match server</a> after running npm start.'
      $('match').disabled=true
    }
  }
}
async function requestMatch(body){
  const response=await fetch('./match',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(5000)})
  if(!response.ok) throw Object.assign(new Error(),{code:response.status})
  return response.json()
}
async function syncMatch(s,action='poll',move){
  if(session!==s) return
  try{
    const state=await requestMatch({action,token:s.token,ply:s.ply,...move})
    if(session!==s) return
    const changed=s.phase!==state.phase||s.retry||s.busy||!s.token||state.moves?.length
    s.token=state.token
    s.retry=s.busy=false
    if(!s.side && state.side){
      s.side=state.side
      flipped=s.side==='b'
    }
    s.phase=state.phase
    s.result=state.result
    let last
    for(const m of state.moves||[]){
      last=game.move(m)
      s.ply++
    }
    if(changed){
      selected=suggestion=null
      if(s.phase==='done'){
        reward()
        drag=null
        if($('promotion').open) $('promotion').close('')
      }
      render(last)
    }
  }catch(error){
    if(session!==s) return
    if(!s.token || error.code===410){
      s.phase='done'
      s.error=s.token?'Session expired':'Match server unavailable'
    }else s.retry=true
    render()
  }
  if(s.phase==='done') return
  if(s.pending){
    const next=s.pending
    s.pending=null
    s.busy=true
    return syncMatch(s,'move',next)
  }
  s.timer=setTimeout(()=>{s.timer=null;syncMatch(s)},s.retry?2000:650)
}
function submitMove({from,to,promotion}){
  if(locked()) return
  const s=session
  s.busy=true
  selected=suggestion=null
  render()
  const move={from,to,promotion}
  if(s.timer){
    clearTimeout(s.timer)
    s.timer=null
    syncMatch(s,'move',move)
  }else s.pending=move
}
$('match').onclick=async()=>{
  const s=session
  if(s && s.phase!=='done'){
    if(s.phase==='playing'&&!confirm('Resign this game?')) return
    $('match').disabled=true
    try{await requestMatch({action:'leave',token:s.token})}
    catch(error){if(error.code!==410){$('match').disabled=false;return}}
    if(session!==s) return
    clearTimeout(s.timer)
    session=null
    reset()
    return
  }
  reset()
  session={phase:'waiting',ply:0}
  render()
  syncMatch(session,'join')
}

function status(){
  if(online() && liveStatus()) return liveStatus()
  if(clock?.expired) return color(game.turn()==='w'?'b':'w')+' wins on time'
  if(clock?.paused) return 'Game paused'
  if(game.isCheckmate()) return color(game.turn()==='w'?'b':'w')+' wins by mate'
  if(game.isStalemate()) return 'Draw · Stalemate'
  if(game.isThreefoldRepetition()) return 'Draw · Repetition'
  if(game.isInsufficientMaterial()) return 'Draw · Material'
  if(game.isDraw()) return 'Draw · 50 moves'
  if(sent) return 'Send the move link'
  if(thinking()) return mode()==='cpu'?'Stockfish thinking…':'Computer thinking…'
  return color(game.turn())+' to move'+(game.isCheck()?' · Check':'')
}

function records(){
  try{return JSON.parse(localStorage.getItem('chessPlayers'))||{}}catch{return {}}
}
let previous
function saveResult(){
  reward()
  if(mode()==='link') return
  const data=records()
  const names=[$('white').value||'White',computer()?'Computer':$('black').value||'Black']
  if(names[0]===names[1]) return
  previous=JSON.stringify(data)
  names.forEach((name,index)=>{
    const stats=Object.hasOwn(data,name)?data[name]:{name,games:0,wins:0,losses:0,history:[]}
    const result=game.isDraw()?'draw':game.turn()==='wb'[index]?'loss':'win'
    stats.games++
    if(result==='win') stats.wins++
    if(result==='loss') stats.losses++
    stats.history.push({date:new Date().toISOString(),result,opponent:names[1-index]})
    Object.defineProperty(data,name,{value:stats,enumerable:true,configurable:true})
  })
  try{localStorage.setItem('chessPlayers',JSON.stringify(data))}catch{}
}
let studioView,threeD=false
function render(animated){
  const moves=game.history({verbose:true})
  const last=suggestion||moves.at(-1)
  const legal=selected?game.moves({square:selected,verbose:true}):[]
  const board=$('board')
  const old=animated && $(animated.from).getBoundingClientRect()
  if(old){
    const piece=$(animated.from).querySelector('piece')
    old.x+=Number(gsap.getProperty(piece,'x'))
    old.y+=Number(gsap.getProperty(piece,'y'))
  }
  const victim=animated?.captured && $(animated.isEnPassant()?animated.to[0]+animated.from[1]:animated.to).querySelector('piece')
  board.replaceChildren()
  const pieces=game.board().flat()
  for(let i=0;i<64;i++){
    const index=flipped?63-i:i
    const square='abcdefgh'[index%8]+(8-Math.floor(index/8))
    const piece=pieces[index]
    const cell=document.createElement('button')
    const target=legal.find(m=>m.to===square)
    cell.id=square
    cell.setAttribute('aria-label',square+(piece?' '+color(piece.color)+' '+types[piece.type]:''))
    cell.className=[
      (i%8+Math.floor(i/8))%2?'dark':'',
      piece?.color==='w'?'light':'',
      square===selected?'selected':'',
      last && [last.to,last.from].includes(square)?'last':'',
      target?'target'+(target.captured?' capture':''):'',
      piece?.type==='k' && piece.color===game.turn() && game.isCheck()?'check':''
    ].join(' ')
    if(i%8===0) cell.innerHTML='<i>'+square[1]+'</i>'
    if(i>=56) cell.innerHTML+='<i class="file">'+square[0]+'</i>'
    if(piece) cell.innerHTML+=sprite(piece.type,piece.color)
    cell.onclick=()=>clickSquare(square,target)
    board.append(cell)
  }
  if(old && motion() && !(threeD && studioView)){
    const slide=(from,to)=>{
      const cell=$(to), end=cell.getBoundingClientRect()
      cell.style.zIndex=2
      const el=cell.querySelector('piece')
      gsap.from(el,{x:from.x-end.x,y:from.y-end.y,duration:.29,ease:'power2.inOut'})
      gsap.timeline().to(el,{scale:1.09,duration:.13}).to(el,{scale:1,duration:.2,ease:'back.out(2)'})
    }
    slide(old,animated.to)
    if(animated.isKingsideCastle()||animated.isQueensideCastle()){
      const king=animated.isKingsideCastle(),rank=animated.from[1]
      slide($((king?'h':'a')+rank).getBoundingClientRect(),(king?'f':'d')+rank)
    }
    if(victim){
      $(animated.isEnPassant()?animated.to[0]+animated.from[1]:animated.to).append(victim)
      gsap.to(victim,{delay:.13,scale:.35,rotation:18,opacity:0,duration:.16,onComplete:()=>victim.remove()})
    }
  }else if(selected && motion()){
    gsap.from('#board .target',{opacity:.72,duration:.18,stagger:.008})
    gsap.to($(selected).querySelector('piece'),{scale:1.09,yPercent:-5,duration:.2})
  }
  $('status').textContent=status()
  $('share').hidden=mode()!=='link'
  $('black').hidden=computer()
  $('undo').disabled=!moves.length||!!clock?.expired||!!clock?.paused
  $('hint').disabled=!!clock||thinking()||sent||game.isGameOver()
  for(const side of ['w','b']){
    const row=$((side==='w')!==flipped?'bottomPlayer':'topPlayer')
    const name=online()?(session?.side?(side===session.side?'You':'Opponent')+' · '+color(side):color(side)):side==='b'&&computer()?'Computer':$(color(side).toLowerCase()).value||color(side)
    row.classList.toggle('active',game.turn()===side&&!clock?.expired&&!clock?.paused&&!game.isGameOver())
    row.innerHTML='<div class="avatar"><img alt="" src="assets/'+(side==='b'&&computer()?'bot':'user-round')+'.svg"></div>'
    const stats=!online() && records()[name]
    const playerName=document.createElement("div")
    playerName.className="playerName"
    playerName.append(name+(stats?.games?` · ${stats.wins}W ${stats.losses}L`:""))
    const captures=document.createElement('small')
    captures.innerHTML=moves.filter(m=>m.color===side&&m.captured).map(m=>sprite(m.captured,side==='w'?'b':'w')).join('')
    row.append(playerName,captures)
    if(clock){
      const time=document.createElement('time')
      time.id='time-'+side
      time.setAttribute('aria-label',color(side)+' time remaining')
      row.append(time)
    }
  }
  liveControls()
  clockControls(moves)
  const log=$('history')
  log.innerHTML=moves.filter((_,i)=>i%2===0).map((m,i)=>'<div>'+(i+1)+'.<b>'+m.san+'</b><b>'+(moves[i*2+1]?.san||'')+'</b></div>').join('')||'<div class="placeholder" style="display:block"><section class="empty"><img alt="" src="assets/swords.svg">No moves yet</section></div>'
  $('count').textContent=moves.length
  log.scrollTop=log.scrollHeight
  if(!$('arena').hidden && threeD && studioView) studioView.sync([...board.children].map(({id},i)=>({
    id,piece:pieces[flipped?63-i:i]
  })),animated,selected,motion())
}

function tacticalReply(){
  const history=game.history({verbose:true}).map(m=>m.lan).join(' ')
  const fail=()=>{
    if(!thinking()) return
    $('status').textContent='Engine unavailable · Undo or restart'
  }
  if(!window.tacticalEngine) return fail()
  window.tacticalEngine.search('startpos moves '+history,lan=>{
    if(!thinking() || mode()!=='cpu') return
    const move=game.moves({verbose:true}).find(m=>m.lan===lan)
    if(move) play(move)
    else fail()
  },fail)
}

function play(move){
  if(online()) return submitMove(move)
  const now=performance.now()
  tick(now)
  if(clock?.expired || clock?.paused) return
  const side=game.turn()
  if(clock){
    clock.left[side]=remaining(side,now)
    clock.snapshots.push({...clock.left})
    clock.left[side]+=clock.bonus
  }
  const result=game.move(move)
  if(clock) clock.started=game.isGameOver()?null:now
  selected=suggestion=null
  sent=mode()==='link'
  if(game.isGameOver()) saveResult()
  render(result)
  if(thinking()){
    if(mode()==='easy') timer=setTimeout(()=>play(chooseMove(true)),320)
    else tacticalReply()
  }
}

function clickSquare(square,target){
  if(locked()||thinking()||sent||clock?.expired||clock?.paused||game.isGameOver()) return
  if(target?.promotion){
    const dialog=$('promotion')
    dialog.returnValue=''
    dialog.onclose=()=>{if(dialog.returnValue) play({from:selected,to:square,promotion:dialog.returnValue})}
    dialog.showModal()
  }else if(target) play(target)
  else{
    suggestion=null
    if(selected && game.get(selected)?.type==='p' && game.get(square)?.color!==game.turn()){
      explainPawn(selected,square)
      return
    }
    selected=selected!==square && game.get(square)?.color===game.turn()?square:null
    render()
    $(square).focus({preventScroll:true})
  }
}

function reset(){
  session=null
  resetClock()
  window.tacticalEngine?.cancel()
  clearTimeout(timer)
  clearAward()
  game.reset()
  previous=null
  sent=flipped=false
  selected=suggestion=null
  if(location.hash) history.replaceState(null,'',location.href.split('#')[0])
  render()
}
$('mode').onchange=$('reset').onclick=reset
$('help').onclick=()=>$('guide').showModal()
$('white').oninput=$('black').oninput=()=>render()
$('flip').onclick=()=>{flipped=!flipped;render()
  if(motion()) gsap.from('#board piece',{rotationY:100,opacity:0,stagger:.006,duration:.3})}
$('hint').onclick=()=>{suggestion=chooseMove();selected=suggestion.from;render()}
$('undo').onclick=()=>{
  tick()
  if(clock?.expired||clock?.paused) return
  if(clock){
    clock.left=clock.snapshots.pop()
    clock.started=performance.now()
  }
  window.tacticalEngine?.cancel()
  clearTimeout(timer)
  clearAward(true)
  if(game.isGameOver()&&previous){
    try{localStorage.setItem('chessPlayers',previous)}catch{}
    previous=null
  }
  game.undo()
  if(computer()&&game.turn()==='b') game.undo()
  selected=suggestion=null
  sent=false
  render()
}
$('share').onclick=async()=>{
  const url=location.href.split('#')[0]+'#moves='+game.history({verbose:true}).map(m=>m.lan).join(',')
  try{await navigator.clipboard.writeText(url);$('status').textContent='Move link copied'}
  catch{prompt('Copy this link',url)}
}
function loadLink(){
  if(session) return
  if(!location.hash.startsWith('#moves=')) return
  clock=null
  const list=location.hash.slice(7).split(',').filter(Boolean)
  window.tacticalEngine?.cancel()
  clearTimeout(timer)
  clearAward()
  game.reset()
  previous=null
  selected=suggestion=null
  sent=false
  try{
    if(list.length>600) throw Error()
    for(const move of list){
      if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)||game.isGameOver()) throw Error()
      game.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move[4]})
    }
    $('mode').value='link'
    flipped=game.turn()==='b'
    render()
  }catch{reset();alert('Invalid game link')}
}
window.onhashchange=()=>{if(location.hash.startsWith('#moves=')&&!session){loadLink();showLobby(false)}}
render()
loadLink()

if(motion()) gsap.from('#board piece',{yPercent:-18,opacity:0,stagger:.009,duration:.36,ease:'back.out(1.6)'})

// Keep taps and keyboard clicks intact until the pointer actually moves.
let drag
const surface=$('board')
surface.addEventListener('pointerdown',e=>{
  const cell=e.target.closest('button')
  if(!cell||!e.isPrimary||e.button!==0||locked()||thinking()||sent||clock?.expired||clock?.paused||game.isGameOver()) return
  if(game.get(cell.id)?.color!==game.turn()) return
  drag={from:cell.id,id:e.pointerId,x:e.clientX,y:e.clientY}
})
window.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId) return
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  if(!drag.el){
    if(Math.hypot(x,y)<6) return
    selected=drag.from
    suggestion=null
    render()
    surface.setPointerCapture(e.pointerId)
    const cell=$(selected)
    cell.style.zIndex=4
    drag.el=cell.querySelector('piece')
    gsap.killTweensOf(drag.el)
  }
  if(threeD && studioView) studioView.drag(drag.from,x,y)
  gsap.set(drag.el,{x,y,scale:1.12,yPercent:-6})
})
function release(e){
  if(drag?.id!==e.pointerId) return
  const {from,el}=drag
  drag=null
  if(!el) return
  const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('#board button')?.id
  const move=e.type==='pointerup'&&game.moves({square:from,verbose:true}).find(m=>m.to===to)
  if(move){
    if(move.promotion) render()
    clickSquare(to,move)
  }else if(to && to!==from && game.get(from)?.type==="p" && e.type==="pointerup") explainPawn(from,to)
  else if(threeD) render()
  else gsap.to(el,{x:0,y:0,duration:motion()?.16:0})
}
window.addEventListener('pointerup',release)
window.addEventListener('pointercancel',release)

function explainPawn(from,to){
  render()
  const step=game.turn()==='w'?1:-1
  const dy=(Number(to[1])-Number(from[1]))*step
  const dx=Math.abs(to.charCodeAt(0)-from.charCodeAt(0))
  let reason='That move leaves your king in check.'
  if(dy<=0) reason='Pawns move forward only.'
  else if(dx>1 || (dx && dy!==1)) reason='Capture one square diagonally.'
  else if(dx) reason='No legal capture on '+to+'.'
  else if(dy>2 || (dy===2 && from[1]!== (step===1?'2':'7'))) reason='Only the first move can go two squares.'
  else if(game.get(to)||game.get(from[0]+(Number(from[1])+step))) reason='Pawns cannot jump or capture straight ahead.'
  $('status').textContent=reason
}

import {studio} from './assets/studio.js'
function setView(enabled){
  threeD=enabled
  document.body.classList.toggle('studio',enabled && !!studioView)
  document.body.classList.toggle('prerendered',enabled && !studioView)
  const button=$('view')
  button.textContent=enabled?'2D':'3D'
  button.title='Switch to '+button.textContent+(studioView?'':' (pre-rendered 3D pieces)')
  button.setAttribute('aria-label',button.title)
  render()
}
$('view').onclick=()=>setView(!threeD)
try{
  studioView=studio(surface)
  $('models').addEventListener('webglcontextlost',()=>{
    studioView=null
    setView(threeD)
  })
}catch(err){console.warn('Using pre-rendered pieces',err)}
setView(true)

initClub()
