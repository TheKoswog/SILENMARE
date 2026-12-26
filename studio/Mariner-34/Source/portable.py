# glTF accepts tangent-space normals, not scalar bump or the diffuse paint as a normal map.
# Leave bump on the original Blender shaders only, and make the coating UV explicit for GLB.
import bpy
for mat in bpy.data.materials:
    nt=mat.node_tree
    if not nt:continue
    for node in list(nt.nodes):
        if node.type=='BUMP':nt.nodes.remove(node)
for ob in bpy.context.scene.objects:
    if ob.type!='MESH':continue
    uv=ob.data.uv_layers
    if not uv.get('Coatings'):continue
    for layer in list(uv):
        if layer.name!='Coatings':uv.remove(layer)
    uv.active_index=0
    uv[0].active_render=True
