# The studio and the water are isolated from the export.
rig=bpy.data.collections.new('STUDIO / lighting and cameras')
sc.collection.children.link(rig)
def look(obj,t):
    obj.rotation_euler=(V(t)-obj.location).to_track_quat('-Z','Y').to_euler()
def camera(name,pos,t,lens):
    cam=bpy.data.cameras.new(name);cam.lens=lens;cam.clip_end=1000
    o=bpy.data.objects.new(name,cam);rig.objects.link(o);o.location=pos;look(o,t)
    return o
hero=camera('A  /  Port bow',(-39,-44,21),(-8.2,0,3.7),53)
side=camera('B  /  Profile',(-7,-66,9),(-7,0,4.0),60)
stern=camera('C  /  Quarter',(32,-39,22),(-4.4,0,3.47),54)
close=camera('D  /  Pilot house',(-8,-16,11),(3.8,0,5.43),50)
sc.camera=hero
sc.render.engine='CYCLES'
sc.cycles.samples=32;sc.cycles.use_denoising=True;sc.cycles.max_bounces=6
sc.render.resolution_x=2000;sc.render.resolution_y=1240;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
world=bpy.data.worlds.new('Dock / late afternoon');world.use_nodes=True;sc.world=world
nt=world.node_tree
env=nt.nodes.new('ShaderNodeTexEnvironment');env.location=(-580,240)
env.image=bpy.data.images.load(str(Path(bpy.utils.system_resource('DATAFILES'))/'studiolights/world/sunset.exr'))
env.image.pack()
bg=nt.nodes.get("Background");bg.inputs[1].default_value=.56
nt.links.new(env.outputs[0],bg.inputs[0])
def sun(name,position,color,power,radius):
    source=bpy.data.lights.new(name,'SUN');source.energy=power;source.angle=radius;source.color=color
    light=bpy.data.objects.new(name,source);rig.objects.link(light);light.location=position;look(light,(0,0,0))
def area(name,pos,target,pow,size,c):
    a=bpy.data.lights.new(name,'AREA');a.energy=pow;a.shape='DISK';a.size=size;a.color=c
    o=bpy.data.objects.new(name,a);rig.objects.link(o);o.location=pos;look(o,target)
sun('Key / low sun',(-12,-8,14),(1,.855,.68),2.42,.15)
area('Cool overhead',(-6,1,19),(-7,0,0),2100,17,(.71,.86,1))
area('Diffusion',(-11,-17,8),(-8,0,1),1550,14,(.71,.83,1))
area('Stern rim',(7,8,11),(2,0,4),3150,9,(1,.8,.55))
ground=material('Dry dock / charcoal','303a42',.08,.74)
floor=bpy.data.meshes.new('Cyclorama');floor.from_pydata([(x,y,-2.645) for x,y in [(-600,-600),(600,-600),(600,600),(-600,600)]],[],[(0,1,2,3)])
floor.materials.append(mats[ground]);obj=bpy.data.objects.new('Dry dock',floor);rig.objects.link(obj)
rig.hide_viewport=True
sc.render.filepath="//Mariner.png"
sc['Scale']='metres | x = game z, y = game x, z = game y'
sc['Shipyard']='OSWO Marine Works | Salvage division | B-650'
for screen in bpy.data.screens:
    for area_ in screen.areas:
        if area_.type=='VIEW_3D':
            sp=area_.spaces.active;sp.overlay.show_overlays=False;sp.clip_end=1200
            sp.shading.type='SOLID';sp.shading.color_type='MATERIAL';sp.shading.light='STUDIO';sp.shading.show_cavity=True;sp.shading.cavity_type='BOTH'
            rv=sp.region_3d;rv.view_rotation=hero.rotation_euler.to_quaternion();rv.view_distance=39;rv.view_location=(-7,0,3.4)
bpy.context.view_layer.update()
sc.render.use_file_extension=True
bpy.context.preferences.filepaths.save_version=0
draft='--study' in sys.argv
bpy.ops.wm.save_as_mainfile(filepath=str(DIR/('study.blend' if draft else 'OSWO-Mariner.blend')),compress=True)
if not draft:
    run('portable.py')
    ship.rotation_euler.z=-pi/2
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for obj in root.all_objects:obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(DIR/'OSWO-Mariner.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_animations=False,export_extras=True,export_cameras=False,export_lights=False,export_image_format='AUTO')
