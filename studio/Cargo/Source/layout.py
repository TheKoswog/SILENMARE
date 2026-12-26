# The inspection floor and lighting live in the .blend only. Each asset
# is placed at real scale *after* its local geometry has been exported.
stage=bpy.data.collections.new('04   Inspection deck')
scene.collection.children.link(stage)
for o,(x,y,a) in zip(models,[
    (-4.5,-3.50,.49),(-3.55,4.23,-.247),(4.24,-3.50,-.61),(6.16,4.24,-.52),
    (23.25,1.1,-.49),(25,1.1,-.49),(26.75,1.1,-.49),
    (23.25,-1.23,-.46),(25,-1.23,-.46),(26.75,-1.23,-.46)]):
    o.location=(x,y,-min(v.co.z for v in o.data.vertices)+.001)
    o.rotation_euler.z=a
    o.select_set(False)
scene.world=bpy.data.worlds.new('North light')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value=(.62,.71,.87,1)
bg.inputs['Strength'].default_value=.48
ground=bpy.data.meshes.new('Matte iron')
ground.from_pydata([(-200,-200,0),(200,-200,0),(200,200,0),(-200,200,0)],[],[(0,1,2,3)])
floor=bpy.data.objects.new('Floor',ground);stage.objects.link(floor)
m=bpy.data.materials.new('Iron')
m.use_nodes=True
m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.066,.084,.101,1)
m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.84
m.diffuse_color=(.065,.083,.105,1);m.roughness=.88;ground.materials.append(m)
def point(ob,look):
    ob.rotation_euler=(V(look)-ob.location).to_track_quat('-Z','Y').to_euler()
def light(name,p,q,size,energy,color):
    lamp=bpy.data.lights.new(name,type='AREA')
    lamp.shape='DISK';lamp.energy=energy;lamp.size=size;lamp.color=color
    o=bpy.data.objects.new(name,lamp);stage.objects.link(o);o.location=p;point(o,q)
def camera(name,p,size,elev):
    data=bpy.data.cameras.new(name);data.type='ORTHO';data.ortho_scale=size
    o=bpy.data.objects.new(name,data);stage.objects.link(o)
    o.location=V(p)+V((0,-28,elev));point(o,p)
    return o
wide=camera('Containers',(0,0,1.51),21.82,27)
detail=camera('Cases',(25,0,.29),5.79,25)
for x,s in [(0,1),(25,.32)]:
    light('Port skylight',(x-5*s,-8*s,11*s),(x,0,0),8*s,2400*s*s,(1,.85,.69))
    light('Overhead',(x+6*s,-2*s,8*s),(x,0,0),8*s,1280*s*s,(.65,.8,1))
    light('Rim light',(x,9*s,8*s),(x,0,0),11*s,3780*s*s,(.88,.92,1))
scene.camera=wide
scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=True
scene.cycles.max_bounces=3;scene.cycles.diffuse_bounces=2
scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=96
scene.render.resolution_x=1680;scene.render.resolution_y=948
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type!='VIEW_3D':continue
        space=area.spaces.active;space.overlay.show_overlays=False
        space.shading.type='SOLID';space.shading.color_type='VERTEX'
        space.shading.show_cavity=True
        space.region_3d.view_location=(8.8,0,1)
        space.region_3d.view_distance=33
        space.region_3d.view_rotation=wide.rotation_euler.to_quaternion()
        space.region_3d.view_perspective='ORTHO'
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'OSWO-Cargo.blend'),compress=True)
if '--render' in sys.argv:
    for camera in [wide,detail]:
        scene.camera=camera
        scene.render.filepath=str(dest/(camera.name+'.jpg'))
        bpy.ops.render.render(write_still=True)
