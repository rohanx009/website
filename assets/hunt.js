// Runs before the chess engine, models and main bundle have loaded.
(()=>{
  const get=id=>document.getElementById(id)
  const panel=get('splash'), grid=get('huntBoard'), enter=get('enterClub')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const cells=[], knight=document.createElement('div')
  knight.id='jumper'
  knight.ariaHidden='true'
  let current,stars,moves,ready=false,skip=false
  const name=i=>'abcde'[i%5]+(5-Math.floor(i/5))
  const legal=i=>Math.abs(i%5-current%5)*Math.abs(Math.floor(i/5)-Math.floor(current/5))===2
  function paint(){
    cells.forEach((cell,i)=>{
      const target=stars.has(i)
      cell.className=(legal(i)?'jump ':'')+(target?'prize':'')
      cell.textContent=target?'★':''
      cell.disabled=!legal(i)||!stars.size
      cell.setAttribute('aria-label',name(i)+(target?' star':'')+(current===i?' knight':''))
    })
    knight.style.left=current%5*20+'%'
    knight.style.top=Math.floor(current/5)*20+'%'
    get('huntScore').textContent=(3-stars.size)+' / 3 stars  ·  '+moves+' moves'
  }
  function start(){
    current=12
    stars=new Set([1,8,19])
    moves=0
    get('huntTip').textContent='Pick a marked square to jump.'
    paint()
    panel.showModal()
  }
  function jump(i,keyboard){
    if(!legal(i)||!stars.size) return
    const dx=current%5-i%5,dy=Math.floor(current/5)-Math.floor(i/5)
    current=i
    moves++
    const hit=stars.delete(i)
    paint()
    if(!reduced.matches){
      knight.getAnimations().forEach(a=>a.cancel())
      knight.animate([
        {transform:'translate('+dx*100+'%,'+dy*100+'%)'},
        {transform:'translate('+dx*50+'%,'+(dy*50-34)+'%) scale(1.22)'},
        {transform:'none'}
      ],{duration:335,easing:'ease-in-out'})
      if(hit) get('huntScore').animate([{transform:'scale(1.12)',color:'#ffd074'},{transform:'none'}],350)
    }
    const tip=get('huntTip')
    if(!stars.size){
      tip.textContent=moves===3?'Perfect run! Three stars in three moves.':'All three stars collected!'
      const again=document.createElement('button')
      again.textContent='Play again'
      again.onclick=()=>{start();cells[1].focus()}
      tip.append(again)
      if(keyboard) again.focus()
    }else{
      tip.textContent=hit?'Star collected! Keep jumping.':'Follow the dots to reach a star.'
      if(keyboard) cells.find(c=>!c.disabled).focus()
    }
  }
  for(let i=0;i<25;i++){
    const button=document.createElement('button')
    button.onclick=e=>jump(i,e.detail===0)
    cells.push(button)
    grid.append(button)
  }
  grid.append(knight)
  function leave(){
    if(!ready){skip=true;return}
    panel.close()
  }
  panel.oncancel=e=>{e.preventDefault();leave()}
  enter.onclick=leave
  const shared=location.hash.startsWith('#moves=')
  if(!shared) panel.showModal()
  const animation=shared?Promise.resolve():window.playStrike().catch(()=>{})
  window.clubReady=async()=>{
    ready=true
    enter.disabled=false
    get('loadText').textContent='Board ready'
    get('loadLine').classList.add('loaded')
    get('warmup').onclick=()=>{
      panel.classList.remove('striking')
      panel.setAttribute('aria-labelledby','huntTitle')
      get('loadLine').parentElement.hidden=true
      enter.textContent='Back to club'
      start()
    }
    if(shared||skip) return leave()
    await animation
    if(panel.open && panel.classList.contains('striking')) leave()
  }
})()
