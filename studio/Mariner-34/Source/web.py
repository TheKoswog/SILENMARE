"""Build a lighter, self-contained web asset from a background copy only."""
from pathlib import Path
import bpy,math,sys
assert bpy.app.background
d=Path(__file__).resolve().parent
game='--game' in sys.argv
sc=bpy.context.scene
root=bpy.data.objects['OSWO Mariner']
bpy.ops.object.select_all(action='DESELECT')
mesh=[ob for ob in root.children_recursive if ob.type=='MESH']
bpy.context.view_layer.objects.active=mesh[0]
for o in mesh:
    o.select_set(True)
    # Keep profile, remove small bevels and weld mesh detail into material batches.
    for mod in list(o.modifiers):
        if mod.type=='BEVEL':
            if mod.width<.02:o.modifiers.remove(mod)
            else:mod.segments=1
        elif mod.type=='WEIGHTED_NORMAL':o.modifiers.remove(mod)
    if not o.name.startswith('Stencil') and 'Shell and keel' not in o.name and len(o.data.polygons)>470:
        limit=o.modifiers.new('Web LOD','DECIMATE')
        limit.ratio=.49 if 'Fenders' not in o.name else .39
        limit.use_collapse_triangulate=True
bpy.ops.object.convert(target='MESH')
bpy.ops.object.select_all(action='DESELECT')
rigged=('Hatch','Crane slew','Luffing jib','Hook','Radar','Rudder','Propeller')
batches={}
for obj in root.children_recursive:
    if obj.type!='MESH':continue
    id_=obj.parent if any(i in obj.parent.name for i in rigged) else root
    batches.setdefault(id_,[]).append(obj)
for name,items in batches.items():
    for obj in items:obj.select_set(True)
    active=items[0]
    bpy.context.view_layer.objects.active=active
    if len(items)>1:bpy.ops.object.join()
    wm=active.matrix_world.copy()
    active.parent=name;active.matrix_world=wm
    active.name='Web / '+name.name
    bpy.ops.object.select_all(action='DESELECT')
exec((d/'portable.py').read_text(encoding='utf8'))
root.rotation_euler.z=-math.pi/2
bpy.context.view_layer.update()
for obj in root.children_recursive:
    if obj.type=='MESH' or any(tag in obj.name for tag in rigged):obj.select_set(True)
root.select_set(True)
target=d.parents[2]/'assets/models/mariner.glb' if game else d/'OSWO-Mariner-Web.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_animations=False,export_cameras=False,export_lights=False)
