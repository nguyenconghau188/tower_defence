"""Convert the unmodified CC0 rig/actions; replace legacy Blender Internal material nodes."""
import bpy, os, sys
root = os.path.dirname(bpy.data.filepath)
for obj in list(bpy.data.objects):
    if obj.type not in {'MESH', 'ARMATURE'}:
        bpy.data.objects.remove(obj, do_unlink=True)
    elif obj.type == 'MESH':
        print('CP08_MESH_VALIDATE', obj.name, obj.data.validate(verbose=True))
        obj.data.update()
for material in bpy.data.materials:
    material.use_nodes = True
    nodes = material.node_tree.nodes
    nodes.clear()
    output = nodes.new('ShaderNodeOutputMaterial')
    shader = nodes.new('ShaderNodeBsdfPrincipled')
    shader.inputs['Roughness'].default_value = 0.85
    diffuse = nodes.new('ShaderNodeTexImage')
    diffuse.image = bpy.data.images.load(os.path.join(root, 'bug_diffuse.png'), check_existing=True)
    if '--contrast' in sys.argv:
        # Temporary derivative only; never overwrite the author's texture or blend.
        image = diffuse.image.copy()
        image.name = 'CP08-original-contrast-study'
        pixels = list(image.pixels)
        for i in range(0, len(pixels), 4):
            r, g, b = pixels[i:i+3]
            if r > .5 and g < .09:  # retain small red eye marks
                color = (.38, .055, .025)
            elif g > .30:  # ochre limb/underside palette region
                color = (.56, .34, .18)
            elif r > .52:  # broad shell region
                color = (.16, .19, .23)
            else:
                color = (.24, .15, .12)
            pixels[i:i+3] = color
        image.pixels[:] = pixels
        image.pack()
        diffuse.image = image
    material.node_tree.links.new(diffuse.outputs['Color'], shader.inputs['Base Color'])
    normal = nodes.new('ShaderNodeTexImage')
    normal.image = bpy.data.images.load(os.path.join(root, 'bug_normal.png'), check_existing=True)
    normal.image.colorspace_settings.name = 'Non-Color'
    normal_map = nodes.new('ShaderNodeNormalMap')
    material.node_tree.links.new(normal.outputs['Color'], normal_map.inputs['Color'])
    material.node_tree.links.new(normal_map.outputs['Normal'], shader.inputs['Normal'])
    material.node_tree.links.new(shader.outputs['BSDF'], output.inputs['Surface'])
bpy.ops.export_scene.gltf(filepath=sys.argv[sys.argv.index('--') + 1], export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True)
