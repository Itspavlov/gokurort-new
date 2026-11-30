import bpy, sys, numpy as np, math
sys.path.insert(0,'/home/claude/kart'); from bl_common import import_gltf
bpy.ops.wm.read_factory_settings(use_empty=True)
o=[x for x in import_gltf('/home/claude/ph/m/old_tyre/old_tyre.gltf') if x.type=='MESH'][0]
bpy.context.view_layer.objects.active=o; o.select_set(True)
o.scale=(1,1.25,1); bpy.ops.object.transform_apply(scale=True)
m=o.modifiers.new('d','DECIMATE'); m.ratio=float(sys.argv[-1]); bpy.ops.object.modifier_apply(modifier='d')
m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t')
me=o.data; me.calc_loop_triangles() if hasattr(me,'calc_loop_triangles') else None
uvl=me.uv_layers.active.data
P=[];N=[];U=[]
for poly in me.polygons:
    for li in poly.loop_indices:
        l=me.loops[li]; v=me.vertices[l.vertex_index].co
        n=l.normal if hasattr(l,'normal') else me.vertices[l.vertex_index].normal
        # Blender (x,y,z) -> лежачая шина в осях игры: ось шины (Blender Y) -> вверх (игровой y)
        P.append((v.x, v.y, -v.z)); N.append((n.x, n.y, -n.z)); U.append(tuple(uvl[li].uv))
P=np.array(P,np.float32);N=np.array(N,np.float32);U=np.array(U,np.float32)
key=np.round(np.c_[P*2000,N*100,U*4000]).astype(np.int64)
_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
I=inv.reshape(-1,3).astype(np.int32)
# порядок обхода: three.js ждёт CCW снаружи; после перестановки осей проверим по нормали
P,N,U=P[first],N[first],U[first]
fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); vn=N[I].mean(1)
flip=(fn*vn).sum(1)<0; I[flip]=I[flip][:,[0,2,1]]
P[:,1]-=P[:,1].min(); P[:,0]-=(P[:,0].max()+P[:,0].min())/2; P[:,2]-=(P[:,2].max()+P[:,2].min())/2
np.savez('/home/claude/kart/tire.npz',p=P,n=N,uv=U,i=I)
print('TIRE tris',len(I),'verts',len(P),'h',P[:,1].max(),'d',P[:,0].ptp() if hasattr(P[:,0],'ptp') else P[:,0].max()-P[:,0].min())
