"""Original CC0 geometry pass. Run with original bug.blend; writes ONLY output copy.
blender -b bug.blend --python cp08-refine-shellbug.py -- output.glb
"""
import bpy, sys, os, math, json
from mathutils import Vector
out = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
source = next(o for o in bpy.data.objects if o.type == 'MESH')
for o in list(bpy.data.objects):
    if o.type not in {'MESH', 'ARMATURE'}: bpy.data.objects.remove(o, do_unlink=True)
source.data.validate(verbose=True)
# Retain all source bones/actions, head and limbs. Replace the broad unsegmented
# carapace surface, not just its color. Work in the author's rest coordinates.
body = source.vertex_groups['Bone'].index
keep = [p for p in source.data.polygons if not all(any(g.group == body and g.weight > .5 for g in source.data.vertices[i].groups) for i in p.vertices)]
verts = [tuple(v.co) for v in source.data.vertices]
weights = [[(source.vertex_groups[g.group].name, g.weight) for g in v.groups] for v in source.data.vertices]
mesh = bpy.data.meshes.new('preserved-head-and-limbs')
mesh.from_pydata(verts, [], [list(p.vertices) for p in keep]); mesh.update()
source.data = mesh
for name in dict.fromkeys(n for groups in weights for n,w in groups):
    if name not in source.vertex_groups: source.vertex_groups.new(name=name)
for i, groups in enumerate(weights):
    total = sum(w for n,w in groups)
    for n,w in groups:
        source.vertex_groups[n].add([i], w / total if total else 0, 'REPLACE')
def material(name, color):
    m = bpy.data.materials.new(name); m.diffuse_color = (*color,1); m.use_nodes = True; m.use_backface_culling = False
    s=m.node_tree.nodes.get('Principled BSDF'); s.inputs['Base Color'].default_value=(*color,1); s.inputs['Roughness'].default_value=.83
    return m
chitin=material('slate-brown-chitin',(.22,.17,.13))
ridge=material('weathered-plate-ridges',(.39,.32,.23))
flesh=material('dark-ventral-tissue',(.13,.055,.04))
claw=material('bone-hook',(.53,.43,.29))
source.data.materials.clear(); source.data.materials.append(flesh)
added=[]
def part(name, vs, fs, bone, mat):
    m=bpy.data.meshes.new(name); m.from_pydata(vs,[],fs); m.update()
    o=bpy.data.objects.new(name,m); bpy.context.collection.objects.link(o)
    o.data.materials.append(mat); o.vertex_groups.new(name=bone).add(list(range(len(vs))),1,'REPLACE')
    mod=o.modifiers.new('original-rig','ARMATURE'); mod.object=rig; o.parent=rig
    added.append(o); return o
def spike(name, base, tip, width, bone, mat):
    b=Vector(base); t=Vector(tip); d=(t-b).normalized(); u=d.cross(Vector((0,0,1)))
    if u.length < .01: u=d.cross(Vector((0,1,0)))
    u.normalize(); v=d.cross(u).normalized()
    vs=[tuple(b+width*(math.cos(a)*u+math.sin(a)*v)) for a in [0,math.pi/2,math.pi,3*math.pi/2]]+[tuple(t)]
    return part(name,vs,[(0,3,2,1),(0,1,4),(1,2,4),(2,3,4),(3,0,4)],bone,mat)
# Five discrete overlapping shallow vaulted armor bands, with visible dark gaps.
for j,y in enumerate([-.65,-.12,.41,.94,1.38]):
    width=[.77,.92,.95,.84,.57][j]
    vs=[]
    for yy in [y-.21,y+.21]:
        for x,z in [(-width,1.02),(-width*.72,1.49),(0,1.71),(width*.72,1.49),(width,1.02)]:
            vs.append((x,yy,z))
    part('dorsal-band-%d'%j,vs,[(k,k+1,k+6,k+5) for k in range(4)]+[(0,5,9,4),(0,1,2,3,4),(9,8,7,6,5)],'Bone',chitin if j%2 else ridge)
    for side in [-1,1]:
        spike('lateral-spur-%d-%d'%(j,side),(side*width*.88,y,1.35),(side*(width+.40),y+.30,1.58),.15,'Bone',ridge)
    spike('dorsal-keel-%d'%j,(0,y,1.68),(0,y+.20,2.02),.13,'Bone',chitin)
# Exposed faceted tibia armor follows the actual animated leg bones, not root.
for side in ['L','R']:
    sign=1 if side=='L' else -1
    for suffix in ['', '.002', '.004']:
        bone=rig.data.bones['Bone_'+side+suffix]
        spike('leg-armor-'+side+suffix,bone.head_local,bone.tail_local+Vector((sign*.19,0,.02)),.14,bone.name,ridge)
    for suffix in ['.001','.003','.005']:
        bone=rig.data.bones['Bone_'+side+suffix]
        spike('tibia-'+side+suffix,bone.head_local,bone.tail_local,.12,bone.name,claw)
    # Lateral hooked blades on moving forelimbs, broad enough at gameplay scale.
    bone='Bone_'+side+'.008'
    spike('predatory-hook-'+side,(sign*.41,-1.20,1.25),(sign*1.05,-2.12,1.15),.22,bone,claw)
# Angular head visor with paired short mandibles; no eyes/face copied from any IP.
part('head-shield',[(-.43,-1.18,1.68),(.43,-1.18,1.68),(.30,-1.74,1.56),(0,-1.94,1.72),(-.30,-1.74,1.56),(0,-1.40,1.99)],[(0,1,5),(1,2,3,5),(3,4,0,5),(0,4,3,2,1)],'Bone.001',ridge)
for s in [-1,1]: spike('mandible-'+str(s),(s*.24,-1.68,1.58),(s*.46,-2.16,1.37),.12,'Bone.001',claw)
report={'bones':len(rig.data.bones),'actions':[{ 'name':a.name,'frames':list(a.frame_range)} for a in bpy.data.actions], 'addedMeshes':len(added),'unweighted':0,'badWeightSums':0}
for o in [source]+added:
    for v in o.data.vertices:
        total=sum(g.weight for g in v.groups)
        if not v.groups: report['unweighted']+=1
        if abs(total-1)>.0001: report['badWeightSums']+=1
assert report['unweighted']==0 and report['badWeightSums']==0, report
os.makedirs(os.path.dirname(out),exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.splitext(out)[0]+'.blend')
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True)
with open(os.path.splitext(out)[0]+'-geometry.json','w') as f: json.dump(report,f,indent=2)
print('CP08_REFINEMENT',json.dumps(report))
