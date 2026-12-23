"""Render the short capture sequence using the editable Gambit Blender set."""
import bpy, math, base64
from pathlib import Path
from tempfile import TemporaryDirectory
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
bpy.ops.wm.open_mainfile(filepath=str(Path('Gambit.blend').resolve()))
s=bpy.context.scene
pieces=[o for o in s.objects if o.type=='MESH' and o.location.z==0]
for o in pieces:o.hide_render=True
def place(t,white,x,y,size=1):
    o=next(o for o in pieces if o.name.split('.')[0]==t and (o.location.y<0)==white and o.hide_render)
    o.hide_render=False
    o.location=(x,y,0)
    o.scale=(size,)*3
    return o
w=place('p',True,-.5,-.5,1.07)
b=place('p',False,.5,.5,1.07)
for t,c,x,y in [('r',1,-2.5,.5),('k',0,-.5,2.5),('b',0,1.5,3.5),('n',0,-2.5,2.5),('p',0,-.5,3.5),('p',1,-3.5,-.5),('q',0,-3.5,1.5)]:
    place(t,c,x,y)
for o in s.objects:
    if o.type=='LIGHT':o.hide_render=True
    if o.type=='MESH' and abs(o.location.z+.03)<.001:
        m=bpy.data.materials.new('Stone')
        m.diffuse_color=(*((.075,.14,.13) if (o.location.x+o.location.y)%2 else (.012,.025,.028)),1)
        m.roughness=.24
        m.metallic=.24
        o.data.materials[0]=m
for mat in bpy.data.materials:
    rgb=mat.diffuse_color[:]
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    if shader:
        shader.inputs['Base Color'].default_value=rgb
        shader.inputs['Roughness'].default_value=.22
        shader.inputs['Metallic'].default_value=.75 if mat.name.startswith('Brass') else .14
        shader.inputs['Coat Weight'].default_value=.4
def light(p,color,power,size):
    bpy.ops.object.light_add(type='AREA',location=p)
    o=bpy.context.object
    o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
    o.data.color=color
    o.data.energy=power
    o.data.shape='RECTANGLE'
    o.data.size=size
    o.data.size_y=2.6
    return o
light((-2,-3,2.7),(1,.64,.32),165,1.25)
light((-2,3,2.4),(.27,.73,1),310,.75)
light((3,1,2.2),(.41,.74,1),115,.38)
light((1,-2,1.2),(1,.82,.48),14,.25)
cam=s.camera
cam.data.type='PERSP'
cam.data.lens=64
cam.location=(5.3,-5.3,1.82)
cam.rotation_euler=(Vector((0,0,.58))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.dof.use_dof=True
cam.data.dof.focus_distance=(Vector((0,0,.47))-cam.location).length
cam.data.dof.aperture_fstop=.34
s.world=bpy.data.worlds.new('Midnight')
s.world.color=(.003,.009,.014)
s.render.engine='CYCLES'
s.cycles.samples=8
s.cycles.use_denoising=True
s.render.resolution_x=1440
s.render.resolution_y=900
s.render.image_settings.file_format='JPEG'
s.render.image_settings.quality=91
scratch=TemporaryDirectory(prefix='gambit-')
out=Path(scratch.name)
def frame(i):
    s.render.filepath=str((out/f'{i}.jpg').resolve())
    bpy.ops.render.render(write_still=True)
    print('PAWN',world_to_camera_view(s,cam,Vector((.5,.5,.55))))
frame(0)
import random,json
random.seed(7)
s.render.resolution_x=1152
s.render.resolution_y=720
s.cycles.samples=5
s.render.image_settings.quality=87
s.render.use_persistent_data=True
# Fracture the dark porcelain shell into irregular patches.
origin=b.location.copy()
centers=[v.co.copy() for v in random.sample(list(b.data.vertices),64)]
groups=[[] for c in centers]
for face in b.data.polygons:
    i=min(range(len(centers)),key=lambda j:(centers[j]-face.center).length_squared)
    groups[i].append(face)
chunks=[]
for c,faces in zip(centers,groups):
    if not faces:continue
    ids=list(set(i for f in faces for i in f.vertices))
    mesh=bpy.data.meshes.new('Porcelain')
    mesh.from_pydata([(b.data.vertices[i].co-c)*1.07 for i in ids],[],[[ids.index(i) for i in f.vertices] for f in faces])
    shard=bpy.data.objects.new('Shard',mesh)
    s.collection.objects.link(shard)
    for mat in b.material_slots:mesh.materials.append(mat.material)
    for f,src in zip(mesh.polygons,faces):f.material_index=src.material_index
    shard.modifiers.new('Wall','SOLIDIFY').thickness=.024
    shard.hide_render=True
    speed=Vector((c.x*8+random.uniform(-1,2),c.y*8+random.uniform(-1,2),random.uniform(1,4)))
    spin=Vector([random.uniform(-16,16) for _ in range(3)])
    chunks.append((shard,c*1.07,speed,spin))
bpy.ops.object.light_add(type='POINT',location=(.7,.25,1.34))
flash=bpy.context.object.data
flash.color=(.16,.67,1)
flash.shadow_soft_size=.4
for i in range(1,30):
    u=min(1,i/20)
    f=u*u*(3-2*u)
    w.location=(-.5+f,-.5+f,.12*math.sin(math.pi*f))
    age=(i-8)/30
    flash.energy=65*max(0,1-abs(i-8)/5)**2
    if age>0:
        b.hide_render=True
        for obj,c,v,spin in chunks:
            obj.hide_render=False
            obj.location=origin+c+v*age
            obj.location.z=max(.04,obj.location.z-5.7*age**2)
            obj.rotation_euler=tuple(spin*age)
            obj.scale=(max(0,1-(age/.7)**2),)*3
    frame(i)
images=[base64.b64encode((out/f'{i}.jpg').read_bytes()).decode() for i in range(30)]
Path('assets/capture.js').write_text('window.captureFrames='+json.dumps(images)+';')

scratch.cleanup()
