"""Validate the embedded game asset in a blank background Blender process."""
import bpy, gzip
from pathlib import Path

assert bpy.app.background and not bpy.data.filepath
bpy.ops.wm.read_factory_settings(use_empty=True)
folder=Path(__file__).resolve().parent
model=folder/'Mariner-Bridge.glb'
packed=folder.parents[1]/'assets/models/bridge.glb.gz'
assert gzip.decompress(packed.read_bytes())==model.read_bytes()
bpy.ops.import_scene.gltf(filepath=str(model))
parts=bpy.data.objects
assert len(parts)==40
for part in parts:
    assert part.type=='MESH' and part.data.uv_layers and part.data.color_attributes,part.name
    assert min(part.dimensions)>0,part.name
for name,parent in [('Wheel','HelmMount'),('Lever','Telegraph')]+[('Key'+str(i),'Keys') for i in range(10)]:
    assert parts[name].parent.name==parent
for name in ['ReceiverKey','ChannelSelect']+['VhfKey'+str(i) for i in range(4)]:
    assert parts[name].parent.name=='Transceiver'
for name,x,z in [('SashL',-.65,-.1175),('SashR',.65,-.1175),('Panel',0,-.36)]:
    assert abs(parts[name].location.x-x)<1e-5 and abs(parts[name].location.z-z)<1e-5
assert .55 < max(v.co.length for v in parts['Link'].data.vertices) < .58
for name in ['Newspaper','Coaster','Mug','ReadingLamp','Header','WatchSeat','Starboard','Transceiver']:
    assert parts[name].type=='MESH'
print('Bridge GLB OK',len(parts),'objects',sum(len(o.data.polygons) for o in parts),'triangles')

# Test the runtime angle range on the GLB meshes, after the up-axis conversion.
from mathutils.bvhtree import BVHTree
from mathutils import Matrix
def tree(obj,world):
    return BVHTree.FromPolygons([world@v.co for v in obj.data.vertices],[tuple(p.vertices) for p in obj.data.polygons])
static={name:tree(parts[name],parts[name].matrix_world) for name in ['Binnacle','Climate','ChartDesk','Panel','Telegraph','GrabRail','Wheel']}
base=parts['Telegraph']
assert base.dimensions.x<.125 and base.dimensions.y<.155
for v in base.data.vertices:
    pos=base.matrix_world@v.co
    assert .5425<pos.y<.7395 and pos.z>=-.5345, 'Throttle extends beyond worktop'
lever=parts['Lever']
pivot=lever.matrix_world.copy()
for step in range(-50,51):
    moving=tree(lever,pivot@Matrix.Rotation(step*.76/50,4,'X'))
    for name,mesh in static.items():
        assert not moving.overlap(mesh),f'Lever interference {name} at step {step}'
print('Independent throttle travel OK: 101 positions, full astern to full ahead.')

# Vertices below the glass must be inside the eight-sided wheelhouse.
for v in parts['Binnacle'].data.vertices:
    x,y,z=abs(v.co.x-.65),v.co.z+6.694,2.315-v.co.y
    if y>6.036:continue
    assert y>5.04 and x<=2.016 and 1.48<=z<=6.164,(x,y,z)
    assert x-min(z-1.48,6.164-z)<=2.016-.399,(x,y,z)
print('Console and sole fit the outer hull.')
