// ================= КАРТИНГ HD: шины (Poly Haven old_tyre), бордюры, импостеры деревьев/кустов (Poly Haven), запечённый свет =================
// Только в режиме HD. В режиме low арена прежняя.
const AHD = __ARENAHD__;
const ahdOn = () => GFX.hd && !!GFX.det && !/[?&]arena=old/.test(location.search);
function ahdTex(uri, o) {
  const t = new THREE.Texture(), im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = uri;
  t.anisotropy = (o && o.an) || 4; if (o && o.rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function ahdGeo(d) {
  const g = new THREE.BufferGeometry(), p16 = new Int16Array(owB64(d.p)), pos = new Float32Array(p16.length);
  for (let i = 0; i < p16.length; i++) pos[i] = p16[i] / 900;
  const u16 = new Int16Array(owB64(d.uv)), uv = new Float32Array(u16.length); for (let i = 0; i < u16.length; i++) uv[i] = u16[i] / d.uq;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(owB64(d.n)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('uv2', g.attributes.uv);
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(owB64(d.i)), 1)); g.computeBoundingSphere();
  return g;
}
// запечённые тени/небо по мировым xz (для того, что лежит на земле: бордюры)
function ahdBakeLook(m, tex) {
  const bb = AHD.bb, old = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (old) old(sh, r);
    sh.uniforms.gBk = { value: tex }; sh.uniforms.gBB = { value: new THREE.Vector4(AR.ax + bb[0], AR.az + bb[2], bb[1] - bb[0], bb[3] - bb[2]) };
    sh.vertexShader = 'varying vec3 vGb;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGb = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vGb;\nuniform sampler2D gBk;\nuniform vec4 gBB;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n { vec2 bk = texture2D(gBk, (vGb.xz - gBB.xy) / gBB.zw).rg; reflectedLight.directDiffuse *= bk.g; reflectedLight.directSpecular *= bk.g; reflectedLight.indirectDiffuse *= mix(1.0, bk.r, 0.7); }');
  };
  m.customProgramCacheKey = () => 'bklook';
  return m;
}
function ahdGround() {
  const mat = new THREE.MeshLambertMaterial({ map: ahdTex(AHD.ground, { an: 8 }), color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  mat.userData.bake = ahdTex(AHD.bake, { an: 4 });
  return GFX.ground(mat, 'arena');
}
function ahdKerbs() {
  const m = new THREE.MeshStandardMaterial({ map: ahdTex(AHD.kerbTex, { an: 8, rep: true }), roughness: 0.62, metalness: 0, envMapIntensity: GFX.env, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
  ahdBakeLook(m, ahdTex(AHD.bake));
  const k = new THREE.Mesh(ahdGeo(AHD.kerb), m); k.receiveShadow = true; k.frustumCulled = false; return k;
}
function ahdTires() {
  const g = ahdGeo(AHD.tire), arm = ahdTex(AHD.tireR);
  const m = new THREE.MeshStandardMaterial({ map: ahdTex(AHD.tireD), normalMap: ahdTex(AHD.tireN), roughnessMap: arm, aoMap: arm, roughness: 1, metalness: 0, envMapIntensity: GFX.env * 0.8 });
  const raw = new Int16Array(owB64(AHD.tires)), n = AHD.tireN_, im = new THREE.InstancedMesh(g, m, n), D = new THREE.Object3D(), c = new THREE.Color();
  const PAINT = [[1, 1, 1], [15, 15, 14], [22, 3, 3]];
  for (let i = 0; i < n; i++) {
    const x = raw[i * 5] / 100, z = raw[i * 5 + 1] / 100, yaw = raw[i * 5 + 2] / 1000, lv = raw[i * 5 + 3], pt = raw[i * 5 + 4];
    D.position.set(x, lv * 0.2134, z); D.rotation.set(0, yaw + lv * 1.3, 0); D.updateMatrix(); im.setMatrixAt(i, D.matrix);
    const P = PAINT[pt]; c.setRGB(P[0], P[1], P[2]); im.setColorAt(i, c);
  }
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false; return im;
}
// импостер: плоскость к камере (вращение вокруг вертикали), 8 видов, плавно между соседними
function ahdImpostors(atUri, metas, rowPx, rows, list) {
  const tex = ahdTex(atUri, { an: 4 }); tex.minFilter = THREE.LinearMipmapLinearFilter;
  const q = new THREE.PlaneGeometry(1, 1); q.translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const n = list.length, ip = new Float32Array(n * 3), isz = new Float32Array(n), ik = new Float32Array(n);
  list.forEach((t, i) => { const M = metas[t.k]; ip[i * 3] = t.x; ip[i * 3 + 1] = t.y; ip[i * 3 + 2] = t.z; isz[i] = M.S * t.s; ik[i] = t.k; });
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(ip, 3)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(isz, 1)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(ik, 1));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tAt: { value: null }, rowsF: { value: rows } }]),
    vertexShader: `
      attribute vec3 iP; attribute float iS; attribute float iK; uniform float rowsF;
      varying vec2 vA, vB; varying float vT;
      #include <fog_pars_vertex>
      void main() {
        vec3 f = cameraPosition - iP; f.y = 0.0; float fl = length(f); f = fl > 1e-4 ? f / fl : vec3(0.0, 0.0, 1.0);
        vec3 rt = vec3(f.z, 0.0, -f.x);
        float az = atan(-f.x, -f.z); float kf = mod(az / 0.78539816 + 8.0, 8.0); float k0 = floor(kf); vT = kf - k0; float k1 = mod(k0 + 1.0, 8.0);
        vec2 uvq = vec2(uv.x, uv.y);
        float r0 = 1.0 - (iK + 1.0) / rowsF;
        vA = vec2((k0 + uvq.x) / 8.0, r0 + uvq.y / rowsF); vB = vec2((k1 + uvq.x) / 8.0, r0 + uvq.y / rowsF);
        vec3 w = iP + rt * position.x * iS + vec3(0.0, (position.y - 0.02) * iS, 0.0);
        vec4 mvPosition = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D tAt; varying vec2 vA, vB; varying float vT;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec4 a = texture2D(tAt, vA), b = texture2D(tAt, vB); vec4 c = mix(a, b, vT);
        if (c.a < 0.5) discard;
        gl_FragColor = vec4(pow(c.rgb, vec3(2.2)), 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
        #include <fog_fragment>
      }`,
    fog: true, side: THREE.DoubleSide
  });
  m.uniforms.tAt.value = tex;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
function ahdBuild(root) {
  const grp = new THREE.Group();
  owSafe('hd-бордюры', () => root.add(ahdKerbs()));
  owSafe('hd-шины', () => root.add(ahdTires()));
  owSafe('hd-трибуна', () => root.add(ahdStand()));
  owSafe('hd-деревья', () => {
    const tl = AHD.trees.map((t) => ({ x: AR.ax + t[0], y: AR.plateY, z: AR.az + t[1], s: t[2] / AHD.treeM[t[3]].H, k: t[3] }));
    scene.add(ahdImpostors(AHD.treeAt, AHD.treeM, 512, 2, tl));
    const bl = AHD.bushes.map((b) => ({ x: AR.ax + b[0], y: AR.plateY, z: AR.az + b[1], s: b[2], k: b[3] }));
    scene.add(ahdImpostors(AHD.bushAt, AHD.bushM, 256, 4, bl));
  });
  return grp;
}
