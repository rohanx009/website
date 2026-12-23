"""Run from project root with Blender 4.3's bpy module."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector
from math import sin,cos,tau
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def material(name,rgb,metal=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1)
    m.metallic=metal
    m.roughness=.27
    return m
ivory=material('Porcelain',(.94,.81,.61))
onyx=material('Blue obsidian',(.034,.047,.073))
gold=material('Brass',(.86,.48,.13),.65)
jade=material('Jade',(.13,.29,.23))
parts=[]
def finish(mat,smooth=False,bevel=0):
    o=bpy.context.object
    o.data.materials.append(mat)
    if bevel:
        mod=o.modifiers.new('Soft edges','BEVEL')
        mod.width=bevel
        mod.segments=3
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in o.data.polygons:p.use_smooth=smooth
    parts.append(o)
    return o
def box(x,y,z,w,d,h,mat=ivory,b=.012):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=bpy.context.object
    o.scale=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(mat,False,b)
def ball(x,y,z,r,mat=ivory):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,radius=r,location=(x,y,z))
    finish(mat,True)
def mesh(v,f):
    data=bpy.data.meshes.new('Profile')
    data.from_pydata(v,[],f)
    ob=bpy.data.objects.new('Turned',data)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob
def lathe(profile,mat=ivory):
    n=40
    verts=[(r*cos(tau*j/n),r*sin(tau*j/n),z) for r,z in profile for j in range(n)]
    faces=[]
    for i in range(len(profile)-1):
        for j in range(n):
            a=i*n+j
            b=i*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    mesh(verts,faces)
    finish(mat,True)
def ring(r,z):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=.019,major_segments=40,minor_segments=8,location=(0,0,z))
    finish(gold,True)
def build(t):
    h=dict(p=.5,r=.68,n=.34,b=.73,q=.82,k=.88)[t]
    lathe([(0,0),(.32,0),(.35,.02),(.36,.06),(.36,.1),(.34,.14),(.28,.17),(.29,.2),(.27,.23),(.22,.25),(.17,.29),(.135,h*.65+.1),(.14,h-.04),(.22,h),(.22,h+.04),(.18,h+.07),(0,h+.07)] if t!='n' else [(0,0),(.35,0),(.36,.09),(.34,.14),(.27,.18),(.29,.23),(.26,.27),(0,.27)])
    ring(.36,.083)
    if t=='p':ball(0,0,.72,.204)
    if t=='n':
        shape=[(-.29,.25),(.28,.25),(.24,.65),(.16,.88),(.06,1.02),(.06,1.21),(-.09,1.09),(-.21,1.05),(-.42,.73),(-.33,.63),(-.12,.72),(-.08,.63)]
        n=len(shape)
        mesh([(x,y,z) for y in [-.128,.128] for x,z in shape],
             [tuple(range(n)),tuple(reversed(range(n,2*n)))]+[((i+1)%n,i,i+n,(i+1)%n+n) for i in range(n)])
        finish(ivory,False,.044)
        for y in [-.13,.13]:ball(-.153,y,.957,.038,gold)
        for i in range(5):box(.11+i*.041,0,1-i*.09,.106,.18,.079,gold).rotation_euler.y=.42
    if t=='r':
        lathe([(.15,.7),(.26,.73),(.3,.78),(.3,.93),(.21,.93),(.21,.85),(0,.85)])
        ring(.286,.775)
        for j in range(6):
            a=j*tau/6
            box(.247*cos(a),.247*sin(a),.97,.105,.15,.13).rotation_euler.z=a
    if t=='b':
        lathe([(.11,.77),(.19,.84),(.205,.93),(.17,1.04),(.075,1.17),(0,1.22)])
        ball(0,0,1.225,.055,gold)
        ring(.196,.91)
    if t in 'qk':
        lathe([(.15,h),(.16,h+.11),(.22,h+.23),(.25,h+.29),(.25,h+.33),(0,h+.33)])
        ring(.244,h+.31)
        if t=='q':
            for j in range(8):
                a=j*tau/8
                ball(.218*cos(a),.218*sin(a),1.18,.049,gold)
            ball(0,0,1.16,.114)
            ball(0,0,1.29,.052,gold)
        else:
            box(0,0,1.34,.083,.081,.31,gold)
            box(0,0,1.38,.25,.081,.08,gold)

models={}
for t in 'prnbqk':
    parts.clear()
    build(t)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    obj=bpy.context.object
    obj.name=t
    data=obj.data
    data.calc_loop_triangles()
    # Indexed vertices split at hard edges. Convert Blender Z-up to Three Y-up.
    groups=[{},{}]
    out=[dict(v=[],n=[],i=[]) for _ in groups]
    for tri in data.loop_triangles:
        m=int(data.materials[tri.material_index]==gold)
        for vi in tri.vertices:
            v=data.vertices[vi]
            normal=v.normal if data.polygons[tri.polygon_index].use_smooth else tri.normal
            key=(vi,tuple(normal))
            if key not in groups[m]:
                groups[m][key]=len(groups[m])
                for field,p in [('v',v.co),('n',normal)]:
                    out[m][field].extend(round(x,5) for x in (p.x,p.z,-p.y))
            out[m]['i'].append(groups[m][key])
    models[t]=out
    first=True
    for row,line in enumerate(['rnbqkbnr','pppppppp','','','','','pppppppp','rnbqkbnr']):
        for x,c in enumerate(line):
            if c!=t:continue
            if first:piece=obj
            else:
                piece=obj.copy()
                scene.collection.objects.link(piece)
            first=False
            piece.location=(x-3.5,3.5-row,0)
            if t=='p':piece.scale=(.86,)*3
            for slot in piece.material_slots:
                if slot.material!=gold:
                    slot.link='OBJECT'
                    slot.material=onyx if row<2 else ivory
Path('assets/men.json').write_text(json.dumps(models,separators=(',',':')))
box(0,0,-.21,8.42,8.42,.3,onyx,.06)
box(0,0,-.08,8.18,8.18,.04,gold)
for x in range(8):
    for y in range(8):box(x-3.5,3.5-y,-.03,1,1,.06,jade if (x+y)%2 else ivory,.005)
def aim(o):
    o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
for p,w in [((-4,-4,8),1150),((3,5,6),950)]:
    bpy.ops.object.light_add(type='AREA',location=p)
    light=bpy.context.object
    light.data.energy=w
    light.data.size=5
    aim(light)
bpy.ops.object.camera_add(location=(4,-11,12))
scene.camera=bpy.context.object
aim(scene.camera)
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=12
scene.render.resolution_x=scene.render.resolution_y=1200
bpy.ops.wm.save_as_mainfile(filepath=str(Path('Gambit.blend').resolve()),compress=True)

