"""Общее для сцен Blender: мир (HDRI без солнца, как в игре), солнце игры, импорт моделей Poly Haven."""
import bpy, math, numpy as np
from mathutils import Vector

# солнце игры: sun.position = (-8, 14, 10) в осях three.js (y вверх) -> Blender (x, -z, y)
SUN_G = np.array([-8, 14, 10.]); SUN_G /= np.linalg.norm(SUN_G)
SUN_B = Vector((SUN_G[0], -SUN_G[2], SUN_G[1]))
# яркость: в three.js (r128, без physicallyCorrectLights) диффуз = альбедо·I·cos; в Cycles = альбедо·S·cos/π
GAME_SUN, GAME_AMB = 1.5, 0.75

def g2b(x, y, z): return Vector((x, -z, y))

def setup_world(strength=GAME_AMB):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
    img = bpy.data.images.load('/home/claude/ph/sky1k.hdr')
    W, H = int(img.size[0]), int(img.size[1]); px = np.array(img.pixels[:], np.float32).reshape(H, W, 4)   # строки снизу вверх
    lum = px[..., :3] @ [0.2126, 0.7152, 0.0722]
    yy, xx = np.unravel_index(lum.argmax(), lum.shape)
    cap = np.percentile(lum[int(H // 2):], 99.5) * 3
    px[..., :3] *= np.minimum(1, cap / np.maximum(lum, 1e-6))[..., None]
    hor = px[int(H // 2): int(H // 2) + 8, :, :3].mean((0, 1))
    gw = np.clip((H / 2 - 0.5 - np.arange(H)) / 12, 0, 1)[:, None, None]      # низ панорамы -> песок
    ground = np.array([0.62, 0.52, 0.36]) * hor.mean() * 0.9
    px[..., :3] = px[..., :3] * (1 - gw) + ground * gw
    img.pixels[:] = px.ravel()
    # поворот: солнце панорамы -> азимут солнца игры (Blender equirect: u = atan2(y, -x)/2π + 0.5)
    u_s = (xx + 0.5) / W
    a_h = (u_s - 0.5) * 2 * math.pi
    a_w = math.atan2(SUN_B.y, -SUN_B.x)
    nt = w.node_tree; env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = img
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value[2] = a_w - a_h
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], env.inputs[0])
    bg = nt.nodes['Background']; nt.links.new(env.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
    return w

def add_sun(strength=GAME_SUN * math.pi, angle=0.6):
    bpy.ops.object.light_add(type='SUN'); s = bpy.context.object
    s.data.energy = strength; s.data.angle = math.radians(angle); s.data.color = (1.0, 0.95, 0.855)
    s.rotation_euler = (-SUN_B).to_track_quat('-Z', 'Y').to_euler()
    return s

def import_gltf(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def build_model(path, names, coll_name):
    """Импорт, группа кустов как в импостере, основание в (0,0,0). Возвращает коллекцию для инстансов."""
    objs = [o for o in import_gltf(path) if o.type == 'MESH']
    if names != '*':
        nl = names.split(',')
        for o in objs:
            if o.name not in nl: bpy.data.objects.remove(o)
        objs = [bpy.data.objects[n] for n in nl]
        if len(nl) > 1:
            for i, o in enumerate(objs):
                o.parent = None; ang = i * 2.4
                o.location = Vector((math.cos(ang) * 0.42 * (i > 0), math.sin(ang) * 0.42 * (i > 0), 0)); o.rotation_euler[2] = i * 1.7
    for o in objs: o.parent = None
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    zmin = min(p.z for p in pts)
    V = []
    for o in objs:
        co = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[::7]
        M4 = np.array(o.matrix_world); V.extend((co @ M4[:3, :3].T + M4[:3, 3]).tolist())
    V = np.array(V); zmax = V[:, 2].max(); low = V[V[:, 2] < zmin + 0.05 * (zmax - zmin)]
    cx, cy = (low[:, 0].mean(), low[:, 1].mean()) if len(low) > 20 else (V[:, 0].mean(), V[:, 1].mean())
    col = bpy.data.collections.new(coll_name)
    for o in objs:
        o.location -= Vector((cx, cy, zmin))
        for c in list(o.users_collection): c.objects.unlink(o)
        col.objects.link(o)
    return col, float(zmax - zmin)
