import bpy,sys
from pathlib import Path
d=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:]
sc=bpy.context.scene
if 'hip' in args:
    cp=bpy.context.preferences.addons['cycles'].preferences
    cp.compute_device_type='HIP';cp.get_devices()
    for dev in cp.devices:dev.use=dev.type=='HIP'
    if any(i.use for i in cp.devices):sc.cycles.device='GPU'
sc.render.resolution_x=int(args[1]);sc.render.resolution_y=int(args[1])*10//16
sc.cycles.samples=int(args[2]);sc.render.use_persistent_data=True
for k in args[0]:
    sc.camera=next(o for o in sc.objects if o.type=='CAMERA' and o.name.startswith(k+' '))
    sc.render.filepath=str(d/(args[3]+'-'+k+'.png'))
    bpy.ops.render.render(write_still=True)
