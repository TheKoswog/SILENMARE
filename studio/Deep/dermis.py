"""Blender procedural hide. The three scalar masks serve both renderers."""
from math import sin, cos, tau
from mathutils import noise, Vector
import bpy
from array import array

def tissue(base):
    # Sample concentric circles in noise space. Both axes are periodic.
    # R pigment islands, G relief, B water film roughness. No lighting baked in.
    n=384
    rgb=bytearray()
    for j in range(n):
        a=tau*(j+.5)/n
        for i in range(n):
            b=tau*(i+.5)/n
            p=Vector(((2+.85*cos(a))*cos(b),(2+.85*cos(a))*sin(b),1.5*sin(a)))
            def band(f):
                return noise.noise(p*f,noise_basis='PERLIN_NEW')
            dye=band(1.4)
            p+=noise.noise_vector(p*2.4,noise_basis='PERLIN_NEW')*.09
            cloud,fold,freckle,grain=band(3.7),band(8.3),band(17.2),band(32)
            # Raised papillae collect into groups, leaving smooth stretches.
            ridge=abs(fold+.2*freckle)
            pod=max(0,freckle+.46*fold-.1)**1.6
            ink=.43+.62*dye+.38*cloud+.18*fold+.12*grain
            height=.47+.26*cloud+.34*ridge+.52*pod+.08*grain
            film=.48+.32*cloud+.37*fold-.17*freckle+.12*grain
            rgb.extend(max(0,min(255,round(x*255))) for x in (ink,height,film))
    (base.parents[1]/'assets/data/deep/dermis.bin').write_bytes(rgb)
    im=bpy.data.images.new('Pigment • Papillae • Film',width=n,height=n,alpha=False)
    im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(array('f',(rgb[i//4*3+i%4]/255 if i%4!=3 else 1 for i in range(n*n*4))))
    im.update()
    im.pack()
    return im

def material(name,maps,kind):
    mat=bpy.data.materials.new(name)
    if not mat.node_tree:mat.use_nodes=True
    tree=mat.node_tree
    def node(typ,x,y,label):
        ob=tree.nodes.new('ShaderNode'+typ)
        ob.location=(x,y);ob.label=label
        return ob
    link=tree.links.new
    shader=tree.nodes.get('Principled BSDF')
    shader.location=(570,320)
    tree.nodes.get('Material Output').location=(910,300)
    skin=kind=='skin'
    attr=node('VertexColor',-410,550,'Regional pigmentation')
    attr.layer_name='Skin'
    if kind=='eye':
        link(attr.outputs[0],shader.inputs['Base Color'])
        shader.inputs['Coat Weight'].default_value=.67
        shader.inputs['Roughness'].default_value=.13
        shader.inputs['Coat Roughness'].default_value=.075
        return mat
    uv=node('Attribute',-1190,70,'Rest surface coordinates')
    uv.attribute_name='Ripple'
    scale=node('VectorMath',-985,70,'17 m repeat')
    scale.operation='SCALE';scale.inputs['Scale'].default_value=1/17
    link(uv.outputs['Vector'],scale.inputs[0])
    image=node('TexImage',-740,70,'Non-color • RGB masks')
    image.image=maps
    link(scale.outputs[0],image.inputs[0])
    sep=node('SeparateColor',-410,120,'Dye / height / wetness')
    link(image.outputs['Color'],sep.inputs[0])
    pigment=node('ValToRGB',-125,480,'Chromatophores')
    ramp=pigment.color_ramp
    ramp.elements[0].position=.13
    ramp.elements[0].color=(.145,.21,.28,1)
    ramp.elements[1].position=.8
    ramp.elements[1].color=(1.28,1.18,1.08,1)
    ramp.elements.new(.46).color=(.61,.55,.61,1)
    ramp.elements.new(.61).color=(.95,.62,.55,1)
    link(sep.outputs[0],pigment.inputs[0])
    mix=node('MixRGB',225,480,'Mantle and folds')
    mix.blend_type='MULTIPLY'
    mix.inputs[0].default_value=1 if skin else .32
    link(attr.outputs[0],mix.inputs[1]);link(pigment.outputs[0],mix.inputs[2])
    link(mix.outputs[0],shader.inputs['Base Color'])
    film=node('MapRange',60,100,'Variable roughness')
    film.inputs['To Min'].default_value=.17 if skin else .25
    film.inputs['To Max'].default_value=.45 if skin else .52
    link(sep.outputs[2],film.inputs[0]);link(film.outputs[0],shader.inputs['Roughness'])
    pores=node('TexNoise',-425,-225,'Fine pores')
    pores.inputs['Scale'].default_value=6.8
    pores.inputs['Detail'].default_value=2
    link(uv.outputs['Vector'],pores.inputs[0])
    prev=None
    for index,src in enumerate([pores.outputs[0],sep.outputs[1]]):
        bump=node('Bump',-120+265*index,-270,'Papillae' if index else 'Grain')
        bump.inputs['Strength'].default_value=.68 if skin else .33
        bump.inputs['Distance'].default_value=.32 if index else .038
        link(src,bump.inputs['Height'])
        if prev:link(prev,bump.inputs['Normal'])
        prev=bump.outputs[0]
    link(prev,shader.inputs['Normal'])
    link(prev,shader.inputs['Coat Normal'])
    shader.inputs['IOR'].default_value=1.39
    shader.inputs['Coat Weight'].default_value=.43 if skin else .09
    shader.inputs['Coat Roughness'].default_value=.115
    return mat
