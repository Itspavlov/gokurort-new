"""Car Concept (Khronos, CC BY 4.0) -> группы (кузов, двери L/R, 4 колеса, руль), меши по материалам, в осях игры.
Оси игры: y вверх, +z вперёд, +x левый борт. Выход: car2_raw.npz + car2_meta.json"""
import bpy, bmesh, json, numpy as np, math
from mathutils import Matrix, Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/claude/car2/src/CarConcept.glb')
bpy.context.view_layer.update()
O = bpy.data.objects
for n in ['License Plate', 'InteriorSteeringEmblem', 'Engine']:
    if n in O: bpy.data.objects.remove(O[n])
def wp(name): return O[name].matrix_world.translation.copy()
# ориентация: передние колёса -> +z игры; левое переднее (по имени) -> проверим знак
fl, fr, rl = wp('WheelFrontL'), wp('WheelFrontR'), wp('WheelRearL')
fwd = (fl - rl).normalized(); left = (fl - fr).normalized(); up = Vector((0, 0, 1))
print('fwd', fwd, 'left', left)
# матрица Blender-мир -> игра: x_game = left, y_game = up, z_game = fwd
R = Matrix((left, up, fwd))   # строки
cen = (fl + fr + rl + wp('WheelRearR')) / 4; cen.z = min((o.matrix_world @ Vector(c)).z for o in O if o.type == 'MESH' for c in o.bound_box)
def to_game(v): return R @ (v - cen) + Vector((0, Y0, 0))
Y0 = 0.0
Y0 = -(to_game(fl).y - 0.378 - 0.0)  # колесо: центр на высоте радиуса
Y0 = 0.378 - (R @ (fl - cen)).y
groups = {'body': [], 'DL': [], 'DR': [], 'WFL': [], 'WFR': [], 'WRL': [], 'WRR': [], 'steer': []}
def group_of(o):
    p = o
    while p is not None:
        n = p.name
        if n.startswith('BodyDoorLColor1'): return 'DL'
        if n.startswith('BodyDoorRColor1'): return 'DR'
        if n == 'WheelFrontL': return 'WFL'
        if n == 'WheelFrontR': return 'WFR'
        if n == 'WheelRearL': return 'WRL'
        if n == 'WheelRearR': return 'WRR'
        if n == 'InteriorSteeringCylinder': return 'steer'
        p = p.parent
    return 'body'
pivots = {'DL': to_game(wp('BodyDoorLColor1')), 'DR': to_game(wp('BodyDoorRColor1')), 'WFL': to_game(fl), 'WFR': to_game(fr), 'WRL': to_game(rl), 'WRR': to_game(wp('WheelRearR')),
          'steer': to_game(wp('InteriorSteeringCylinder')), 'body': Vector((0, 0, 0))}
# упрощение тяжёлых мешей
DEC = {'BodyWindshieldWipers': 0.04, 'Rim': 0.14, 'BrakePad': 0.12, 'BodyHoodTopgrill': 0.35, 'BodyHoodInterior': 0.25, 'BodyHood': 0.32, 'BodyPanelsColor2': 0.35, 'BodyRearPanelsColor1': 0.35, 'InteriorSeatsFrame': 0.3, 'InteriorCage': 0.4, 'InteriorMid': 0.45, 'InteriorRearPanels': 0.45, 'BodyPillars': 0.45, 'InteriorPillar': 0.45, 'InteriorDoor': 0.5, 'BodyDoorLColor1': 0.55, 'BodyDoorRColor1': 0.55, 'MirrorColor2': 0.4, 'BodyWindshield': 0.5, 'BodyRearwindow': 0.5, 'BodyRoofPanel': 0.5, 'InteriorSeatsColor': 0.5, 'Window': 0.5, 'BodyTaillightsPanels': 0.5, 'InteriorSteering': 0.5}
out = {}; mats = {}
for o in list(O):
    if o.type != 'MESH': continue
    g = group_of(o)
    me = o.data.copy(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    tmp = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(tmp); tmp.matrix_world = o.matrix_world
    r = next((v for k, v in DEC.items() if k in o.name), None)
    if r:
        bpy.context.view_layer.objects.active = tmp; md = tmp.modifiers.new('d', 'DECIMATE'); md.ratio = r
        dg = bpy.context.evaluated_depsgraph_get(); ev = tmp.evaluated_get(dg); me2 = bpy.data.meshes.new_from_object(ev); tmp.modifiers.clear(); tmp.data = me2; me = me2
    me.calc_loop_triangles()
    mw = o.matrix_world; nm = mw.to_3x3().inverted().transposed()
    piv = pivots[g]
    for tri in me.loop_triangles:
        mat = me.materials[tri.material_index].name if me.materials else 'none'
        key = (g, mat); L = out.setdefault(key, ([], []))
        for li in tri.loops:
            v = me.vertices[me.loops[li].vertex_index].co; n = me.loops[li].normal if hasattr(me.loops[li], 'normal') else me.vertices[me.loops[li].vertex_index].normal
            L[0].append(tuple(to_game(mw @ v) - piv)); L[1].append(tuple((R @ (nm @ n)).normalized()))
    bpy.data.objects.remove(tmp)
for m in bpy.data.materials:
    if not m.use_nodes: continue
    b = m.node_tree.nodes.get('Principled BSDF')
    if b: mats[m.name] = {'c': list(b.inputs['Base Color'].default_value)[:3], 'm': b.inputs['Metallic'].default_value, 'r': b.inputs['Roughness'].default_value,
                          'tex': any(l.to_node == b for l in m.node_tree.links)}
arrs = {}; meta = {'parts': [], 'pivots': {k: list(v) for k, v in pivots.items()}, 'mats': mats}
for i, ((g, mat), (P, N)) in enumerate(out.items()):
    arrs[f'p{i}'] = np.array(P, np.float32); arrs[f'n{i}'] = np.array(N, np.float32)
    meta['parts'].append({'g': g, 'mat': mat, 'tris': len(P) // 3})
np.savez('/home/claude/car2/car2_raw.npz', **arrs)
json.dump(meta, open('/home/claude/car2/car2_meta.json', 'w'), indent=1)
tot = sum(p['tris'] for p in meta['parts'])
allP = np.concatenate([arrs[f'p{i}'] + np.array(pivots[p['g']]) for i, p in enumerate(meta['parts'])])
print('EXPORT tris', tot, 'bbox', allP.min(0).round(2), allP.max(0).round(2))
for g in groups: print('  ', g, sum(p['tris'] for p in meta['parts'] if p['g'] == g), [round(v, 2) for v in pivots[g]])
