"""Read-only inventory of a shellbug blend or an imported GLB: meshes, material slots, vertex/face counts, bones, actions, max influences.
blender -b assets/source/shellbug-refined.blend --python plan/evidence/cp09-inspect-merge.py
blender -b --python plan/evidence/cp09-inspect-merge.py -- path/to/file.glb
"""
import bpy, json, sys
if '--' in sys.argv and sys.argv[sys.argv.index('--') + 1:]:
    path = sys.argv[sys.argv.index('--') + 1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE']
by_material = {}
for o in meshes:
    names = tuple(m.name if m else None for m in o.data.materials)
    by_material.setdefault(str(names), []).append(o.name)
print('CP09_INVENTORY', json.dumps({
    'version': bpy.app.version_string,
    'meshObjects': len(meshes),
    'armatures': [(a.name, len(a.data.bones)) for a in arm],
    'vertices': sum(len(o.data.vertices) for o in meshes),
    'polygons': sum(len(o.data.polygons) for o in meshes),
    'triangles': sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes),
    'maxInfluences': max((len([g for g in v.groups if g.weight > 0]) for o in meshes for v in o.data.vertices), default=0),
    'materials': sorted(m.name for m in bpy.data.materials),
    'meshesByMaterialSlots': {k: len(v) for k, v in by_material.items()},
    'modifiers': sorted({(m.type, m.object.name if getattr(m, 'object', None) else None) for o in meshes for m in o.modifiers}),
    'actions': [(a.name, list(a.frame_range)) for a in bpy.data.actions],
}, indent=2, default=list))
