import numpy as np
SY = 1.0 / 0.977; ZS = 0.075; KA = 0.86; DY = 0.008
def fmap(p):
    p = np.asarray(p, float) * SY; q = p.copy(); a = np.abs(p[..., 2]); t = np.clip((a - ZS) / 0.04, 0, 1)
    q[..., 2] = np.where(a > ZS, np.sign(p[..., 2]) * (ZS + (a - ZS) * KA), p[..., 2]); q[..., 1] = p[..., 1] + DY * t
    q[..., 0] = q[..., 0] - 0.022 * np.clip((q[..., 1] - 0.45) / 0.4, 0, 1)
    return q
