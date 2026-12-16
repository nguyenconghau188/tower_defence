import bpy, os, sys
for obj in list(bpy.data.objects):
    if obj.type not in {'MESH', 'ARMATURE'}:
        bpy.data.objects.remove(obj, do_unlink=True)
    elif obj.type == 'MESH':
        obj.data.validate(verbose=True)
for material in bpy.data.materials:
    material.use_nodes = True
    nodes = material.node_tree.nodes
    nodes.clear()
    output = nodes.new('ShaderNodeOutputMaterial')
    shader = nodes.new('ShaderNodeBsdfPrincipled')
    shader.inputs['Roughness'].default_value = .85
    diffuse = nodes.new('ShaderNodeTexImage')
    diffuse.image = bpy.data.images.load(os.path.join(os.path.dirname(bpy.data.filepath), 'spider.png'), check_existing=True)
    material.node_tree.links.new(diffuse.outputs['Color'], shader.inputs['Base Color'])
    material.node_tree.links.new(shader.outputs['BSDF'], output.inputs['Surface'])
bpy.ops.export_scene.gltf(filepath=sys.argv[sys.argv.index('--') + 1], export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True)
