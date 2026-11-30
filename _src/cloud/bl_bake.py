"""Запекание света земли арены: R = затенение неба (AO), G = видимость солнца (тени), 2048x2048.
Окклюдеры: шины (стопки), деревья, кусты, трибуна и постройки. Бордюры не участвуют (сами берут тени из этой карты)."""
import bpy, sys, json, math, numpy as np
sys.path.insert(0, '/home/claude/kart')
from bl_common import *
from mathutils import Vector, Matrix
RES = int(sys.argv[-2]); SMP = int(sys.argv[-1])
L = json.load(open('/home/claude/kart/layout.json')); bx0, bx1, bz0, bz1 = L['bb']
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; setup_world(); sun = add_sun(angle=0.8)
root = sc.collection

# --- земля ---
me = bpy.data.meshes.new('G')
vs = [g2b(bx0, 0, bz0), g2b(bx1, 0, bz0), g2b(bx1, 0, bz1), g2b(bx0, 0, bz1)]
me.from_pydata(vs, [], [(0, 1, 2, 3)]); me.update()
uv = me.uv_layers.new(); [setattr(uv.data[i], 'uv', t) for i, t in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
if me.polygons[0].normal.z < 0: me.flip_normals()
gnd = bpy.data.objects.new('G', me); root.objects.link(gnd)
gm = bpy.data.materials.new('G'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.5, 0.5, 0.5, 1)
me.materials.append(gm)
img = bpy.data.images.new('bake', RES, RES, float_buffer=True)
tn = gm.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = img; gm.node_tree.nodes.active = tn

# --- шины ---
tc = bpy.data.collections.new('tire_src')
t = [o for o in import_gltf('/home/claude/ph/m/old_tyre/old_tyre.gltf') if o.type == 'MESH'][0]
t.parent = None; t.scale = (1, 1.25, 1); t.rotation_euler = (math.pi / 2, 0, 0)    # лёжа (ось вверх)
bpy.context.view_layer.update(); zmin = min((t.matrix_world @ Vector(c)).z for c in t.bound_box); t.location.z -= zmin
for c in list(t.users_collection): c.objects.unlink(t)
tc.objects.link(t)
TH = 0.2134
for x, z, yaw, lvl in L['tires']:
    e = bpy.data.objects.new('t', None); e.instance_type = 'COLLECTION'; e.instance_collection = tc
    e.location = g2b(x, lvl * TH, z); e.rotation_euler[2] = yaw; root.objects.link(e)

# --- деревья и кусты (как в импостерах, без поворота) ---
def meta(n): return json.load(open(f'/home/claude/kart/imp/{n}/meta.json'))
specs = {
    'tree0': ('/home/claude/ph/m/tree_small_02/tree_small_02.gltf', '*'),
    'tree1': ('/home/claude/ph/m/jacaranda_tree/jacaranda_tree.gltf', '*'),
    'bush0': ('/home/claude/ph/m/searsia_lucida/searsia_lucida.gltf', 'searsia_lucida_a_LOD0,searsia_lucida_d_LOD0,searsia_lucida_f_LOD0'),
    'bush1': ('/home/claude/ph/m/searsia_lucida/searsia_lucida.gltf', 'searsia_lucida_b_LOD0,searsia_lucida_c_LOD0,searsia_lucida_e_LOD0'),
    'bush2': ('/home/claude/ph/m/searsia_lucida/searsia_lucida.gltf', 'searsia_lucida_c_LOD0,searsia_lucida_d_LOD0,searsia_lucida_g_LOD0'),
}
cols = {}
def coll(n):
    if n not in cols: cols[n] = build_model(*specs[n], n)[0]
    return cols[n]
def place(n, x, z, s):
    e = bpy.data.objects.new(n, None); e.instance_type = 'COLLECTION'; e.instance_collection = coll(n)
    e.location = g2b(x, 0, z); e.scale = (s, s, s); root.objects.link(e)
for i, (x, z, h, ry, s) in enumerate(L['trees']):
    n = 'tree0' if i % 3 == 0 else 'tree1'
    place(n, x, z, h / meta(n)['H'])
for x, z, ry, s, k in L['bushes']:
    place(f'bush{k}', x, z, s)

# --- трибуна и постройки (старые меши арены) ---
for nm in ['stand', 'struct']:
    bpy.ops.wm.obj_import(filepath=f'/home/claude/kart/{nm}.obj', forward_axis='NEGATIVE_Z', up_axis='Y')

# --- запекание ---
r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.cycles.samples = SMP; sc.cycles.use_denoising = False
for o in bpy.context.view_layer.objects: o.select_set(False)
gnd.select_set(True); bpy.context.view_layer.objects.active = gnd
out = {}
w = sc.world; w.light_settings.distance = 2.5
bpy.ops.object.bake(type='AO', margin=4)
out['ao'] = np.array(img.pixels[:], np.float32).reshape(RES, RES, 4)[..., 0].copy()
bpy.ops.object.bake(type='SHADOW', margin=4)
out['sh'] = np.array(img.pixels[:], np.float32).reshape(RES, RES, 4)[..., 0].copy()
np.savez('/home/claude/kart/bake.npz', **out)
print('BAKED', {k: (float(v.min()), float(v.mean())) for k, v in out.items()})
