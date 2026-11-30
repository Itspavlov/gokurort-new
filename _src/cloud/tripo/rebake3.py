import bpy, bmesh, numpy as np, math
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/claude/tripo/lera.glb')
hi = [x for x in bpy.data.objects if x.type == 'MESH'][0]; hi.name = 'HI'
NI = bpy.data.images.load('/home/claude/tripo/tex_eyes.jpg')
mat = hi.data.materials[0]
for n in mat.node_tree.nodes:
    if n.type == 'TEX_IMAGE' and 'basecolor' in n.image.name: n.image = NI
bpy.context.view_layer.objects.active = hi; hi.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
lo = hi.copy(); lo.data = hi.data.copy(); lo.name = 'LO'; bpy.context.scene.collection.objects.link(lo)
for o in bpy.context.view_layer.objects: o.select_set(False)
bpy.context.view_layer.objects.active = lo; lo.select_set(True)
import bmesh as _bm
_b = _bm.new(); _b.from_mesh(lo.data); nv0 = len(_b.verts); _bm.ops.remove_doubles(_b, verts=_b.verts, dist=1e-5); print('WELD', nv0, '->', len(_b.verts)); _b.to_mesh(lo.data); _b.free()
md = lo.modifiers.new('d', 'DECIMATE'); md.ratio = 0.075; md.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
# материал для запекания
img = bpy.data.images.new('bake', 4096, 4096); lm = bpy.data.materials.new('LO'); lm.use_nodes = True
tn = lm.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = img; lm.node_tree.nodes.active = tn
lo.data.materials.clear(); lo.data.materials.append(lm)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
sc.render.bake.use_pass_direct = False; sc.render.bake.use_pass_indirect = False; sc.render.bake.use_pass_color = True
sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = 0.01; sc.render.bake.max_ray_distance = 0.03; sc.render.bake.margin = 16
for o in bpy.context.view_layer.objects: o.select_set(False)
hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
bpy.ops.object.bake(type='DIFFUSE')
img.filepath_raw = '/home/claude/tripo/hero4_bake.png'; img.file_format = 'PNG'; img.save()
# экспорт сетки
me = lo.data; me.calc_loop_triangles(); nl = len(me.loops)
co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv); uv = np.empty(nl * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
tl = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
key = np.c_[lv, np.round(uv * 1e5).astype(np.int64)]; _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
P = co[lv[first]]; UV = uv[first]; I = inv.reshape(-1)[tl]
np.savez('/home/claude/tripo/dec.npz', P=np.c_[-P[:, 1], P[:, 2], -P[:, 0]], UV=UV, I=I)
print('REBAKE tris', len(I), 'verts', len(P))
