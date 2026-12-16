"""CP09 render optimization: join compatible skinned meshes of the refined Shell Bug by material.
Writes ONLY the copies named on the command line; the CP08 refined blend/glb stay untouched.
blender -b assets/source/shellbug-refined.blend --python plan/evidence/cp09-merge-shellbug.py -- assets/source/shellbug-refined-merged.glb
"""
import bpy, sys, os, json
out = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
bones = len(rig.data.bones)

def stats(objs):
    verts = sum(len(o.data.vertices) for o in objs)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs)
    xs = [(o.matrix_world @ v.co) for o in objs for v in o.data.vertices]
    lo = [min(c[i] for c in xs) for i in range(3)]
    hi = [max(c[i] for c in xs) for i in range(3)]
    return {'meshObjects': len(objs), 'vertices': verts, 'triangles': tris, 'bboxMin': lo, 'bboxMax': hi}
before = stats(meshes)
before_by_mat = {}
for o in meshes:
    key = o.data.materials[0].name
    before_by_mat.setdefault(key, {'meshes': 0, 'triangles': 0})
    before_by_mat[key]['meshes'] += 1
    before_by_mat[key]['triangles'] += sum(len(p.vertices) - 2 for p in o.data.polygons)

groups = {}
for o in meshes:
    assert len(o.data.materials) == 1 and o.parent == rig, o.name
    assert [m.type for m in o.modifiers] == ['ARMATURE'] and o.modifiers[0].object == rig, o.name
    groups.setdefault(o.data.materials[0].name, []).append(o)
merged = []
for name, objs in sorted(groups.items()):
    target = objs[0]
    target.name = 'shellbug-' + name
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=target, object=target, selected_objects=objs, selected_editable_objects=objs):
            bpy.ops.object.join()
    target.data.name = target.name
    merged.append(target)
after_meshes = [o for o in bpy.data.objects if o.type == 'MESH']
after = stats(after_meshes)
after_by_mat = {o.data.materials[0].name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in after_meshes}
report = {
    'blender': bpy.app.version_string, 'bones': bones, 'actions': sorted(a.name for a in bpy.data.actions),
    'before': before, 'after': after, 'beforeByMaterial': before_by_mat, 'afterTrianglesByMaterial': after_by_mat,
    'unweighted': 0, 'badWeightSums': 0, 'mergedMeshes': {o.name: len(o.data.vertices) for o in after_meshes},
}
for o in after_meshes:
    for v in o.data.vertices:
        if not v.groups: report['unweighted'] += 1
        if abs(sum(g.weight for g in v.groups) - 1) > .0001: report['badWeightSums'] += 1
assert report['bones'] == 32 and len(report['actions']) == 7, report
assert after['vertices'] == before['vertices'] and after['triangles'] == before['triangles'], report
assert all(after_by_mat[k] == v['triangles'] for k, v in before_by_mat.items()), report
assert all(abs(a - b) < 1e-5 for a, b in zip(before['bboxMin'] + before['bboxMax'], after['bboxMin'] + after['bboxMax'])), report
assert report['unweighted'] == 0 and report['badWeightSums'] == 0, report
assert all(len(o.vertex_groups) >= 1 and o.modifiers[0].object == rig for o in after_meshes)
os.makedirs(os.path.dirname(out), exist_ok=True)
base = os.path.splitext(out)[0]
bpy.ops.wm.save_as_mainfile(filepath=base + '.blend')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True)
with open(base + '-merge-report.json', 'w') as f: json.dump(report, f, indent=2)
print('CP09_MERGE', json.dumps(report))
