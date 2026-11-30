// ================= ГРАФИКА HD, часть B: небо-окружение, свет, тени =================
if (GFX.hd) {
  try {
    // небо для отражений и мягкого света: градиент от песка к зениту + диск солнца (яркость выше 1, как в HDR)
    const skyS = new THREE.Scene(), g = new THREE.SphereGeometry(40, 32, 20), cols = [];
    const P = g.attributes.position, cz = new THREE.Color(0x4f93de), ch = new THREE.Color(0xcfe6f2), cg = new THREE.Color(0xd8c9a2), cc = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i) / 40;
      if (y >= 0) cc.copy(ch).lerp(cz, Math.pow(y, 0.55)); else cc.copy(ch).lerp(cg, Math.min(1, -y * 3.2));
      if (GFX.enc) cc.convertSRGBToLinear(); cols.push(cc.r, cc.g, cc.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    skyS.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sunM = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); sunM.material.color.setRGB(40, 36, 28); sunM.position.copy(sun.position).normalize().multiplyScalar(34); skyS.add(sunM);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(skyS, 0.03).texture; pm.dispose();
    let hemi = null; scene.children.forEach((o) => { if (o.isHemisphereLight) hemi = o; });
    if (hemi) hemi.intensity = GFX.hemi;
    sun.intensity = GFX.sun; sun.color.set(0xfff2da);
    if (GFX.enc && scene.fog) scene.fog.color.convertSRGBToLinear();
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
    GFX.hemi = hemi;
    try {   // мягкая виньетка по краям кадра (почти бесплатно: обычный градиент поверх холста)
      const v = document.createElement('div'); v.id = 'gfxVig'; v.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 56%, rgba(8,18,40,0.34) 100%);';
      canvas.parentNode.insertBefore(v, canvas.nextSibling);
    } catch (e2) {}
  } catch (e) { console.warn('gfx env fail', e); }
}
