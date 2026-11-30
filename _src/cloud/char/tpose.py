import sys; sys.path.insert(0, '/home/claude/char')
from rig import *
from scipy.spatial.transform import Rotation as Rot
def rot_to(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = np.dot(a, b)
    if np.linalg.norm(v) < 1e-9: return np.eye(3)
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + vx + vx @ vx * (1 / (1 + c))
def tpose(m, P, J, Wt, elev=0.0):
    names = [b['name'] for b in m['bones']]; B = m['bones']
    lq = [np.array(b['q'], float) for b in B]
    for side, tgt in (('Left', np.array([0, np.sin(elev), -np.cos(elev)])), ('Right', np.array([0, np.sin(elev), np.cos(elev)]))):
        W = world(m, lq); ia, ih = names.index(side + 'Arm'), names.index(side + 'Hand')
        d = W[ih][:3, 3] - W[ia][:3, 3]; R = rot_to(d, tgt)
        newW = R @ W[ia][:3, :3]; par = W[B[ia]['parent']][:3, :3]
        lq[ia] = Rot.from_matrix(par.T @ newW).as_quat()
        # предплечье выпрямить по той же линии
        W = world(m, lq); ifa = names.index(side + 'ForeArm'); d2 = W[ih][:3, 3] - W[ifa][:3, 3]; R2 = rot_to(d2, tgt)
        lq[ifa] = Rot.from_matrix(W[names.index(side + 'Arm')][:3, :3].T @ (R2 @ W[ifa][:3, :3])).as_quat()
    W = world(m, lq); return skin(m, P, J, Wt, W), W, lq
if __name__ == '__main__':
    m, P, UV, J, Wt, N, I = load(); Q, W, lq = tpose(m, P, J, Wt)
    print('T bbox', Q.min(0).round(3), Q.max(0).round(3), 'span/height', (Q[:, 2].max() - Q[:, 2].min()) / Q[:, 1].max())
    np.save('/home/claude/char/Q.npy', Q)
