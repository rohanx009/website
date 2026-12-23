// Blender provides the geometry, reflections and fracture simulation.
// The canvas adds atmosphere and a branching discharge at contact.
window.playStrike=async function(){
  const panel=document.getElementById('splash')
  const canvas=document.getElementById('strike')
  const ctx=canvas.getContext('2d')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  if(!ctx) return
  const script=document.createElement('script')
  script.src='assets/capture.js'
  await new Promise(resolve=>{
    script.onload=script.onerror=resolve
    document.head.append(script)
    setTimeout(resolve,4000)
  })
  script.remove()
  if(!window.captureFrames||!panel.open) return
  const frames=window.captureFrames.map(data=>{
    const img=new Image()
    img.src='data:image/jpeg;base64,'+data
    return img
  })
  delete window.captureFrames
  await frames[0].decode()
  const clamp=v=>Math.min(1,Math.max(0,v))
  const particles=Array.from({length:130},(_,i)=>{
    const a=i*2.4,r=130+Math.random()*560
    return {x:Math.cos(a)*r,y:Math.sin(a)*r-160,life:.25+Math.random()*.89}
  })
  function glow(x,y,r,color){
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r)
    gradient.addColorStop(0,color)
    gradient.addColorStop(1,'rgba(0,0,0,0)')
    ctx.fillStyle=gradient
    ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  function arc(ax,ay,bx,by,width,seed){
    ctx.beginPath()
    ctx.moveTo(ax,ay)
    for(let j=1;j<=24;j++){
      const u=j/24
      const hash=Math.sin(j*12.9898+seed*78.233)*43758.5453
      const noise=(hash-Math.floor(hash)-.5)*1.6+.63*Math.sin(j*.56+seed)
      ctx.lineTo(ax+(bx-ax)*u+noise*width*7*Math.sin(u*Math.PI),ay+(by-ay)*u)
    }
    ctx.lineJoin='round'
    ctx.strokeStyle='#3dbbff'
    ctx.shadowColor='#18adff'
    ctx.shadowBlur=18
    ctx.lineWidth=width*2
    ctx.stroke()
    ctx.shadowBlur=5
    ctx.lineWidth=width
    ctx.strokeStyle='#eeffff'
    ctx.stroke()
    ctx.shadowBlur=0
  }
  function paint(t){
    const age=t-1.31
    const p=clamp(t/3.2)
    const idx=Math.round(clamp((t-1.03)/1.015)*29)
    const frame=frames[idx].complete && frames[idx].naturalWidth?frames[idx]:frames[0]
    const w=canvas.clientWidth,h=canvas.clientHeight
    const density=Math.min(devicePixelRatio,1.7,1920/w)
    if(canvas.width!==Math.round(w*density)||canvas.height!==Math.round(h*density)){
      canvas.width=Math.round(w*density)
      canvas.height=Math.round(h*density)
    }
    const scale=Math.min(Math.max(w/1440,h/900),w/835,h/760)*(1+.065*p)
    const left=(w-1440*scale)/2-140*scale*clamp((t-1.45)/1.4)**2
    const top=(h-900*scale)*.5
    ctx.setTransform(density,0,0,density,0,0)
    ctx.fillStyle='#06131c'
    ctx.fillRect(0,0,w,h)
    ctx.save()
    ctx.translate(left,top)
    ctx.scale(scale,scale)
    ctx.drawImage(frame,0,0,1440,900)
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<64;i++){
      const x=720+Math.sin(i*67)*692+Math.sin(2*t+i)*10
      const y=(i*239+980-t*(12+i%21))%900
      glow(x,y,1+i%4,'#ffcc7950')
    }
    if(age>-.24 && age<.16){
      ctx.globalAlpha=clamp((.16-age)*6)*clamp((age+.24)*6)
      const seed=Math.floor(t*13)
      arc(1145,-10,957,330,3.3,seed)
      arc(1066,124,1188,247,1.25,seed+2)
      arc(1021,218,898,296,1.5,seed+4)
      arc(961,321,835,563,1.7,seed)
      arc(953,332,1090,622,2,seed+1)
      glow(960,355,225,'#57c6ffce')
      glow(965,605,240,'#27afff80')
    }
    if(age>=0){
      for(const [i,s] of particles.entries()){
        const life=clamp(1-age/s.life)
        if(!life) continue
        const x=953+s.x*age,y=466+s.y*age+360*age*age
        ctx.globalAlpha=life
        glow(x,y,life*16,i%3?'#fc770f':'#42bfff')
        ctx.strokeStyle=i%3?'#ffdb8c':'#bdefff'
        ctx.lineWidth=2
        ctx.beginPath()
        ctx.moveTo(x,y)
        ctx.lineTo(x+s.x*.024,y+(s.y+720*age)*.024)
        ctx.stroke()
      }
    }
    ctx.restore()
    // Blend the render into the backdrop on tall phones and wide displays.
    function fade(axis,start,end){
      const g=axis==='x'?ctx.createLinearGradient(start,0,end,0):ctx.createLinearGradient(0,start,0,end)
      g.addColorStop(0,'#06131c')
      g.addColorStop(1,'#06131c00')
      ctx.fillStyle=g
      ctx.fillRect(0,0,w,h)
    }
    if(top>0){fade('y',top,top+125*scale);fade('y',h-top,h-top-160*scale)}
    if(left>0) fade('x',left,left+160*scale)
    const right=left+1440*scale
    if(right<w) fade('x',right,right-160*scale)
    panel.style.setProperty('--elapsed',p)
  }
  await new Promise(resolve=>{
    const start=performance.now()
    function step(now){
      if(!panel.open||!panel.classList.contains('striking')) return resolve()
      const t=(now-start)/1000
      if(reduce.matches){paint(0);return setTimeout(resolve,1700)}
      paint(t)
      if(t>=3.2) return resolve()
      requestAnimationFrame(step)
    }
    step(start)
  })
}

