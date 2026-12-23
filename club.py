import bpy
from mathutils import Vector
from pathlib import Path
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
hero=place('n',True,.5,-.5,1.12)
place('k',False,1.5,.5,1.09)
place('p',False,-.5,.5,.84)
place('b',True,-1.5,1.5)
place('p',True,1.5,-1.5,.82)
place('r',False,2.5,1.5)
place('p',False,-.5,2.5)
place('q',True,-2.5,2.5)
cam=s.camera
cam.data.type='PERSP'
cam.data.lens=68
cam.location=(2.25,-6.5,2.85)
cam.rotation_euler=(Vector((.48,-.34,.65))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.dof.use_dof=True
cam.data.dof.focus_distance=(Vector((.5,-.5,.7))-cam.location).length
cam.data.dof.aperture_fstop=.58
for o in s.objects:
    if o.type=='LIGHT':
        o.data.energy=520 if o.location.y<0 else 1450
        o.data.color=(1,.86,.66) if o.location.y<0 else (.67,1,.85)
s.world=bpy.data.worlds.new('Night')
s.world.color=(.009,.016,.022)
s.render.engine='CYCLES'
s.cycles.samples=10
s.cycles.use_denoising=True
s.render.resolution_x=1260
s.render.resolution_y=800
s.render.image_settings.file_format='PNG'
s.render.image_settings.quality=94
s.render.filepath=str(Path('assets/club.png').resolve())
bpy.ops.render.render(write_still=True)
