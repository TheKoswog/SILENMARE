"""Audit the GLB units, orientation, material contents and export selection."""
import json,struct,sys,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(tempfile.gettempdir())/'mariner34-meshcheck'))
import numpy as np
import trimesh
path=Path(__file__).with_name(sys.argv[1] if len(sys.argv)>1 else 'OSWO-Mariner.glb')
if not path.exists():path=path.parent.parent/path.name
buf=path.read_bytes()
assert buf[:4]==b'glTF' and len(buf)==struct.unpack_from('<I',buf,8)[0]
j=json.loads(buf[20:20+struct.unpack_from('<I',buf,12)[0]])
s=trimesh.load_scene(path,process=False)
print('trimesh',trimesh.__version__)
print('vertices',sum(len(g.vertices) for g in s.geometry.values()),'triangles',sum(len(g.faces) for g in s.geometry.values()))
print('bounds',s.bounds.round(3))
print('nodes',len(j['nodes']),'meshes',len(j['meshes']),'materials',len(j['materials']),'textures',len(j.get('images',[])))
print('primitives',sum(len(me['primitives']) for me in j['meshes']))
assert abs(s.bounds[0,2]+24)<.25 and abs(s.bounds[1,2]-10)<.25
assert 6< s.extents[0]<7 and 14<s.extents[1]<16
assert all(np.isfinite(g.vertices).all() for g in s.geometry.values())
assert not j.get('cameras') and all('bufferView' in im for im in j['images']) and len(j['images'])>=7
for m in j['materials']:
    assert 'normalTexture' not in m
    assert m.get('pbrMetallicRoughness',{}).get('baseColorTexture',{}).get('texCoord',0)==0
names=[n.get('name','') for n in j['nodes']]
assert all(any(k in s for s in names) for k in ('Luffing jib','Hook','Rudder','Propeller','Radar','Crane slew'))
assert sum('Hatch' in s and ' / ' in s and ' • ' not in s for s in names)>=8
print('scale, axes, embedded maps, geometry and pivots OK')
