"""Open all outputs in isolation, check embedded textures and render a reimported Web GLB."""
import bpy
from pathlib import Path
d=Path(__file__).resolve().parent
if not (d/'OSWO-Mariner.blend').exists():d=d.parent
assert bpy.app.background
for name in ('B-650','OSWO-Mariner'):
    bpy.ops.wm.open_mainfile(filepath=str(d/(name+'.blend')))
    imgs=[i for i in bpy.data.images if i.source=='FILE' and i.users]
    print(name,len(imgs),'textures',[(i.name,i.filepath) for i in imgs if not i.packed_file])
    assert all(i.packed_file for i in imgs)
    assert bpy.data.objects['OSWO Mariner'].type=='EMPTY'
    assert bpy.context.scene.camera
sc=bpy.context.scene
root=bpy.data.objects['OSWO Mariner']
for o in list(root.children_recursive)+[root]:bpy.data.objects.remove(o,do_unlink=True)
import sys
filename=sys.argv[-1] if '--' in sys.argv else 'OSWO-Mariner-Web.glb'
bpy.ops.import_scene.gltf(filepath=str(d/filename))
obj=bpy.data.objects['OSWO Mariner']
obj.rotation_mode='XYZ';obj.rotation_euler=(0,0,0)
print('Web reimport: ',len(obj.children_recursive))
sc.render.resolution_x=1088;sc.render.resolution_y=680;sc.cycles.samples=5
sc.render.filepath=str(d/('reimport-'+Path(filename).stem+'.png'))
bpy.ops.render.render(write_still=True)
