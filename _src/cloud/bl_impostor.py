"""Импостер: модель Poly Haven -> 8 видов сбоку (орто), свет как в игре, прозрачный фон.
blender -b -P bl_impostor.py -- <gltf> <objname|*> <out_dir> <px> [samples]"""
import bpy, sys, math, os, json
sys.path.insert(0, '/home/claude/kart')
from bl_common import *
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
path, oname, out, PX = a[0], a[1], a[2], int(a[3]); SMP = int(a[4]) if len(a) > 4 else 32
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
setup_world(); add_sun()
objs = [o for o in import_gltf(path) if o.type == 'MESH']
if oname != '*':
    names = oname.split(',')
    for o in objs:
        if o.name not in names: bpy.data.objects.remove(o)
    objs = [o for o in bpy.data.objects if o.type == 'MESH']
    if len(names) > 1:   # куст-группа: варианты вплотную по кругу, разные повороты
        for i, nm in enumerate(names):
            o = bpy.data.objects[nm]; o.parent = None; ang = i * 2.4
            o.location = Vector((math.cos(ang) * 0.42 * (i > 0), math.sin(ang) * 0.42 * (i > 0), 0)); o.rotation_euler[2] = i * 1.7
# к началу координат: основание ствола в (0,0,0)
for o in objs: o.parent = None
bpy.context.view_layer.update()
pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
zmin = min(p.z for p in pts); zmax = max(p.z for p in pts)
# ось: центр нижней части (ствол) — по вершинам ниже 5% высоты
import numpy as np
V = []
for o in objs:
    co = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[::7]
    M4 = np.array(o.matrix_world); V.extend((co @ M4[:3, :3].T + M4[:3, 3]).tolist())
V = np.array(V); low = V[V[:, 2] < zmin + 0.05 * (zmax - zmin)]
cx, cy = (low[:, 0].mean(), low[:, 1].mean()) if len(low) > 20 else (V[:, 0].mean(), V[:, 1].mean())
for o in objs: o.location -= Vector((cx, cy, zmin))
V[:, 0] -= cx; V[:, 1] -= cy; V[:, 2] -= zmin
rh = float(np.sqrt(V[:, 0] ** 2 + V[:, 1] ** 2).max()); H = zmax - zmin
S = max(2 * rh, H) * 1.04
EL = math.radians(6)
cam_d = bpy.data.cameras.new('C'); cam_d.type = 'ORTHO'; cam_d.ortho_scale = S
cam = bpy.data.objects.new('C', cam_d); sc.collection.objects.link(cam); sc.camera = cam
tgt = Vector((0, 0, S / 2 - S * 0.02))
r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SMP; sc.cycles.use_denoising = True
r.resolution_x = r.resolution_y = PX; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0
sc.cycles.max_bounces = 6; sc.cycles.transparent_max_bounces = 16
for k in range(8):
    az = k * math.pi / 4      # вид k: камера на азимуте az (в осях Blender, от +Y против часовой)
    d = Vector((-math.sin(az) * math.cos(EL), math.cos(az) * math.cos(EL), math.sin(EL)))
    cam.location = tgt + d * 60
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    r.filepath = f'{out}/v{k}.png'
    bpy.ops.render.render(write_still=True)
json.dump({'S': S, 'H': H, 'rh': rh, 'base': 0.02 + (S * 0.02 - 0) / S - 0.02, 'cy': (S / 2 - S * 0.02) / S}, open(f'{out}/meta.json', 'w'))
print('IMPOSTOR', out, 'S %.2f H %.2f rh %.2f' % (S, H, rh))
