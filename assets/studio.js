import * as T from 'three'

import models from './men.json'
export function studio(board){

  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  const canvas=renderer.domElement
  canvas.id='models'
  canvas.setAttribute('aria-hidden','true')
  board.parentNode.append(canvas)
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-4,4,4.6,-4.6,.1,50)
  camera.position.set(0,14,10)
  camera.lookAt(0,0,0)
  // Compensate for the camera tilt so bases stay centered on the hit grid.
  const depth=Math.hypot(14,10)/14
  const draw=()=>renderer.render(scene,camera)
  const materials=[0xffedce,0x293349,0xf1b953].map((color,i)=>
    new T.MeshStandardMaterial({color,roughness:i===2?.26:.34,metalness:i===2?.48:.06}))
  scene.add(new T.HemisphereLight(0xfffaff,0xc1a990,1.2))
  for(const [x,y,z,color,power] of [[-5,8,4,0xffedd7,2],[3,4,-6,0xbddaff,3.2],[5,1,4,0xffffff,.62]]){
    const lamp=new T.DirectionalLight(color,power)
    lamp.position.set(x,y,z)
    scene.add(lamp)
  }
  const geometries={}
  for(const [type,parts] of Object.entries(models)){
    geometries[type]=parts.map(({v,n,i})=>{
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(v,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
      g.setIndex(i)
      return g
    })
  }
  const disc=new T.PlaneGeometry(1.1,1.1)
  const stamp=document.createElement('canvas')
  stamp.width=stamp.height=128
  const ctx=stamp.getContext('2d')
  const fade=ctx.createRadialGradient(64,64,0,64,64,64)
  fade.addColorStop(0,'#000c')
  fade.addColorStop(.57,'#0008')
  fade.addColorStop(1,'#0000')
  ctx.fillStyle=fade
  ctx.fillRect(0,0,128,128)
  const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),transparent:true,depthWrite:false})
  const group=new T.Group()
  scene.add(group)
  let pieces={},timeline
  const point=index=>new T.Vector3(index%8-3.5,0,(Math.floor(index/8)-3.38)*depth)
  function sync(squares,move,selected,animate){
    timeline?.kill()
    const captured=move?.captured && pieces[move.isEnPassant()?move.to[0]+move.from[1]:move.to]
    group.clear()
    pieces={}
    timeline=gsap.timeline({onUpdate:draw})
    if(captured && animate){
      group.add(captured)
      timeline.to(captured.scale,{x:0,y:0,z:0,duration:.16,ease:'power2.in',onComplete:()=>group.remove(captured)},.055)
    }
    const indexes={}
    squares.forEach(({id},i)=>indexes[id]=i)
    squares.forEach(({id,piece},i)=>{
      if(!piece)return
      const holder=new T.Group(),body=new T.Group()
      pieces[id]=holder
      const shadow=new T.Mesh(disc,shade)
      shadow.rotation.x=-Math.PI/2
      shadow.position.x=.04
      holder.add(body,shadow)
      geometries[piece.type].forEach((g,j)=>body.add(new T.Mesh(g,materials[j?2:piece.color==='w'?0:1])))
      const s=piece.type==='p'?.82:1
      body.scale.set(s,s*.85,s)
      holder.position.copy(point(i))
      group.add(holder)
      if(selected===id) body.position.y=.12
      let from=move?.to===id?move.from:null
      if(move?.isKingsideCastle()&&id==='f'+move.to[1])from='h'+id[1]
      if(move?.isQueensideCastle()&&id==='d'+move.to[1])from='a'+id[1]
      if(from&&animate){
        const start=point(indexes[from])
        timeline.from(holder.position,{x:start.x,z:start.z,duration:.29,ease:'power2.inOut'},0)
        timeline.to(body.position,{y:piece.type==='n'?.64:.24,yoyo:true,repeat:1,duration:.145,ease:'sine.inOut'},0)
      }
    })
    draw()
  }
  function drag(id,x,y){
    const holder=pieces[id]
    if(!holder)return
    const i=[...board.children].indexOf(document.getElementById(id))
    holder.position.copy(point(i))
    holder.position.x+=8*x/board.clientWidth
    holder.position.z+=8*depth*y/board.clientHeight
    draw()
  }
  new ResizeObserver(()=>{
    renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    renderer.setSize(board.clientWidth,board.clientHeight*1.15,false)
    draw()
  }).observe(board)
  return {sync,drag}
}
