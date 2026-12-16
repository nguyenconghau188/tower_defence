import bpy, json
print('CP08_INVENTORY', json.dumps({
    'version': bpy.app.version_string,
    'objects': [{'name': o.name, 'type': o.type, 'dimensions': list(o.dimensions), 'bones': len(o.data.bones) if o.type == 'ARMATURE' else None} for o in bpy.data.objects],
    'actions': [{'name': a.name, 'frames': list(a.frame_range), 'curves': len(a.fcurves)} for a in bpy.data.actions],
    'images': [{'name': i.name, 'path': i.filepath} for i in bpy.data.images],
}, indent=2))
