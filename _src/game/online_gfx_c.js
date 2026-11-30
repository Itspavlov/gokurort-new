// ================= ГРАФИКА HD, часть C: небо HDRI (Poly Haven, CC0), отражения из него, фото-детали земли =================
// Небо: kloofendal_48d_partly_cloudy_puresky (солнце 48° — как у нас). Земля: sand_01, leafy_grass, asphalt_track.
const GFXA = __GFXASSETS__;
GFX.sky = false; GFX.det = null;
if (GFX.hd) {
  try {
    const p = new URLSearchParams(location.search), num = (k, d) => { const v = parseFloat(p.get(k)); return isNaN(v) ? d : v; };
    GFX.skyg = num('skyg', 1.0); GFX.detk = num('detk', 1.0);
    if (p.get('sky') !== '0') {
      // --- окружение: маленькая HDR-панорама (RGBE) -> PMREM ---
      const raw = atob(GFXA.env), u8 = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
      const et = new THREE.DataTexture(u8, GFXA.envW, GFXA.envH, THREE.RGBAFormat, THREE.UnsignedByteType);
      et.encoding = THREE.RGBEEncoding; et.mapping = THREE.EquirectangularReflectionMapping;
      et.minFilter = et.magFilter = THREE.NearestFilter; et.generateMipmaps = false; et.flipY = false; et.needsUpdate = true;
      const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(et).texture; pm.dispose(); et.dispose();
      // --- видимое небо: купол вокруг камеры, яркость в тех же единицах, что и сцена (проходит через тон) ---
      const st = new THREE.Texture(), im = new Image();
      im.onload = () => { st.image = im; st.needsUpdate = true; }; im.src = GFXA.sky;
      st.anisotropy = 4; st.minFilter = THREE.LinearFilter; st.generateMipmaps = false;
      const sm = new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false });
      const k = GFX.skyg / GFXA.skyK; sm.color.setRGB(k, k, k);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), sm);
      dome.renderOrder = -100; dome.frustumCulled = false;
      dome.onBeforeRender = (r, s, cam) => { dome.position.copy(cam.position); dome.updateMatrixWorld(); dome.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, dome.matrixWorld); };
      scene.add(dome); GFX.dome = dome; GFX.sky = true;
      // дымка у горизонта = цвет горизонта панорамы
      if (scene.fog) scene.fog.color.setRGB(GFXA.hor[0] * GFX.skyg, GFXA.hor[1] * GFX.skyg, GFXA.hor[2] * GFX.skyg);
    }
    if (p.get('det') !== '0') {
      const tx = (uri) => { const t = new THREE.Texture(), im2 = new Image(); im2.onload = () => { t.image = im2; t.needsUpdate = true; }; im2.src = uri; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
      GFX.det = { terrain: [tx(GFXA.t1), tx(GFXA.t2)], arena: [tx(GFXA.a1), tx(GFXA.a2)] };
    }
  } catch (e) { console.warn('gfx sky fail', e); }
}
// Фото-детали на землю: в мировых координатах, тип поверхности — по её собственному цвету (трава зелёная, асфальт серый, остальное песок).
// kind: 'terrain' (песок/трава) | 'hill' (то же, крупно — для дальних холмов) | 'arena' (асфальт/газон картинга)
GFX.ground = (m, kind) => {
  if (!GFX.det || !m || !m.isMeshStandardMaterial) return m;
  const T = GFX.det[kind === 'arena' ? 'arena' : 'terrain'], sc = kind === 'hill' ? '0.045' : '0.42', old = m.onBeforeCompile;
  // terrain: A = песок, B = трава ; arena: A = асфальт, B = газон. Всё, что не трава, считаем A.
  m.onBeforeCompile = (sh, r) => {
    if (old) old(sh, r);
    Object.assign(sh.uniforms, { gT1: { value: T[0] }, gT2: { value: T[1] }, gK: { value: GFX.detk } });
    if (m.userData.bake) {   // запечённый свет (Blender): R — небо, G — солнце
      sh.uniforms.gBk = { value: m.userData.bake };
      sh.fragmentShader = 'uniform sampler2D gBk;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { vec2 bk = texture2D(gBk, vUv).rg; reflectedLight.directDiffuse *= bk.g; reflectedLight.directSpecular *= bk.g; reflectedLight.indirectDiffuse *= bk.r; }');
    }
    sh.vertexShader = 'varying vec3 vGw;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vGw;\nuniform sampler2D gT1, gT2;\nuniform float gK;\nfloat gB;\nvec3 gA1;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 cl = diffuseColor.rgb;
    gB = smoothstep(0.02, 0.12, cl.g - max(cl.r, cl.b));
    gA1 = texture2D(gT1, vGw.xz * ${sc}).rgb;
    float d = mix(gA1.r, gA1.g, gB) * 2.0;
    diffuseColor.rgb *= clamp(1.0 + (d - 1.0) * gK, 0.35, 1.8);
  }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 b = texture2D(gT2, vGw.xz * ${sc}).rgb;
    vec2 ns = mix(vec2(gA1.b, b.r), b.gb, gB) * 2.0 - 1.0;
    normal = normalize(normal + (viewMatrix * vec4(ns.x, 0.0, -ns.y, 0.0)).xyz * 0.9 * gK);
  }`);
  };
  m.customProgramCacheKey = () => 'gnd' + kind + (m.userData.bake ? 'bk' : '');
  m.needsUpdate = true;
  return m;
};
// Море HD: плавная зыбь (нормали считаются из той же waveY), мелкая рябь (две бегущие карты нормалей), отражение неба, солнечные блики
GFX.waterHD = (water, geo) => {
  if (!GFX.hd || !GFXA.wn) return;
  try {
    const t = new THREE.Texture(), im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = GFXA.wn;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    // цвета глубины (линейные): мелководье бирюзовое, дальше глубокий синий
    const P = geo.attributes.position, cols = new Float32Array(P.count * 3), c = new THREE.Color(), sh = new THREE.Color(0x3aa8a0).convertSRGBToLinear(), md = new THREE.Color(0x0e6588).convertSRGBToLinear(),
      dp = new THREE.Color(0x073c60).convertSRGBToLinear(), fa = new THREE.Color(0x052c4c).convertSRGBToLinear();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), n = (vnoise(x * 0.08, z * 0.08) - 0.5) * 0.12;
      if (x < 12) c.copy(sh).lerp(md, clamp((x - 1.5) / 10.5, 0, 1)); else if (x < 55) c.copy(md).lerp(dp, (x - 12) / 43); else c.copy(dp).lerp(fa, clamp((x - 55) / 90, 0, 1));
      c.multiplyScalar(1 + n); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.count * 3), 3));
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.07, metalness: 0, transparent: true, opacity: 0.93, envMapIntensity: 1.0, normalMap: t, normalScale: new THREE.Vector2(0.6, 0.6) });
    const U = { uW1: { value: new THREE.Vector2() }, uW2: { value: new THREE.Vector2() } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      const ch = THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;',
        'vec3 mapN = normalize( ( texture2D( normalMap, vUv * 60.0 + uW1 ).xyz * 2.0 - 1.0 ) + ( texture2D( normalMap, vUv * 107.0 + uW2 ).xyz * 2.0 - 1.0 ) * vec3( 0.8, 0.8, 1.0 ) );');
      s.fragmentShader = 'uniform vec2 uW1, uW2;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', ch);
    };
    m.customProgramCacheKey = () => 'seaHD';
    water.material = m; GFX.water = { geo, U, base: Float32Array.from(P.array) };
    GFX.waterTick(0);
  } catch (e) { console.warn('water hd fail', e); }
};
GFX.waterTick = (t) => {
  const W = GFX.water; if (!W) return;
  const N = W.geo.attributes.normal.array, B = W.base;
  for (let i = 0; i < N.length; i += 3) {   // производные waveY (index.html): плавные нормали зыби
    const x = B[i], z = B[i + 2], a = x * 0.35 + t * 1.4, b = z * 0.4 + t * 1.1, cc = (x + z) * 0.2 + t * 0.7;
    const dx = 0.35 * 0.07 * Math.cos(a) + 0.2 * 0.08 * Math.cos(cc), dz = -0.4 * 0.06 * Math.sin(b) + 0.2 * 0.08 * Math.cos(cc);
    const l = 1 / Math.sqrt(dx * dx + 1 + dz * dz); N[i] = -dx * l; N[i + 1] = l; N[i + 2] = -dz * l;
  }
  W.geo.attributes.normal.needsUpdate = true;
  W.U.uW1.value.set(t * 0.011, t * 0.007); W.U.uW2.value.set(-t * 0.008, t * 0.012);
};
// Горы HD: хребет из шума вокруг карты (север, юг, запад) вместо полусфер. Лес, луга у подножия, скалы на крутом, спуск к морю
GFX.hillsHD = (hills) => {
  if (!GFX.hd || /[?&]hills=old/.test(location.search)) return;
  try {
    const fbm = (x, z, o) => { let a = 0, f = 1, w = 0.5, t = 0; for (let i = 0; i < o; i++) { a += w * vnoise(x * f, z * f); t += w; f *= 2.03; w *= 0.5; } return a / t; };
    const ridge = (x, z) => 1 - Math.abs(fbm(x, z, 4) * 2 - 1);
    const dOut = (x, z) => Math.max(-150 - z, z - 150, -332 - x);          // насколько точка за краем игровой зоны
    const H = (x, z) => {
      const d = dOut(x, z), env = clamp(d / 30, 0, 1), e2 = env * env * (3 - 2 * env), sea = clamp((115 - x) / 70, 0, 1);
      const near = (11 + 20 * fbm(x * 0.009 + 3, z * 0.011, 4) + 9 * ridge(x * 0.006, z * 0.008)) * e2;
      const far = clamp((d - 50) / 45, 0, 1) * (16 + 30 * ridge(x * 0.004 + 7, z * 0.006 + 2));
      const canopy = (fbm(x * 0.35, z * 0.35, 2) - 0.5) * 1.5 * e2;
      return (Math.max(near, far) + canopy) * sea - 1.4;
    };
    const forest = new THREE.Color(0x2f4a26), forest2 = new THREE.Color(0x223a1c), meadow = new THREE.Color(0x667f3e), rock = new THREE.Color(0x6e675c), dry = new THREE.Color(0x7d7a4c), c = new THREE.Color();
    const strip = (cx, cz, w, dpt, nx, nz) => {
      const g = new THREE.PlaneGeometry(w, dpt, nx, nz); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
      const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, H(P.getX(i), P.getZ(i)));
      g.computeVertexNormals(); const N = g.attributes.normal, cols = [];
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ny = N.getY(i), d = dOut(x, z);
        c.copy(forest).lerp(forest2, fbm(x * 0.05, z * 0.05, 3));
        c.lerp(meadow, clamp(1 - d / 12, 0, 0.85) * (0.6 + 0.4 * vnoise(x * 0.1, z * 0.1)));
        c.lerp(dry, clamp((y - 24) / 22, 0, 0.45) * vnoise(x * 0.03 + 5, z * 0.03));
        c.lerp(rock, clamp((0.62 - ny) / 0.2, 0, 0.8));
        cols.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return g;
    };
    const m = GFX.ground(new THREE.MeshLambertMaterial({ vertexColors: true }), 'hill');
    [strip(-120, -220, 470, 140, 188, 56), strip(-120, 220, 470, 140, 188, 56), strip(-400, 0, 140, 300, 56, 120)].forEach((g) => { const ms = new THREE.Mesh(g, m); ms.frustumCulled = false; hills.add(ms); });
    hills.children.forEach((h) => { if (!h.geometry || !h.geometry.parameters || h.geometry.parameters.widthSegments === undefined) return; });
    hills.children.slice().forEach((h) => { if (h.geometry && h.geometry.type === 'SphereGeometry') h.visible = false; });
    GFX.hillsOn = true;
    if (scene.fog && scene.fog.isFog) { scene.fog.near = 90; scene.fog.far = 420; }   // дальше видно: горы не тонут в дымке
  } catch (e) { console.warn('hills hd fail', e); }
};
// Персонажи HD: кожа (мягкий блеск + тёплое рассеяние), волосы (глянец), ткань (матовая с отливом), рельеф из текстуры; контактная тень под ногами
GFX.charHD = (lam) => {
  if (!GFX.hd || /[?&]chars=old/.test(location.search) || !lam || !lam.map) return lam;
  try {
    const m = new THREE.MeshPhysicalMaterial({ map: lam.map, color: 0xe2e2e2, skinning: true, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, envMapIntensity: 0.9,
    });
    m.color.convertSRGBToLinear();
    m.onBeforeCompile = (s) => {
      s.fragmentShader = 'float cSk, cHr, cWt;\n' + s.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 tc = diffuseColor.rgb; float mx = max(tc.r, max(tc.g, tc.b)), mn = min(tc.r, min(tc.g, tc.b)), sat = (mx - mn) / max(mx, 1e-4), lum = dot(tc, vec3(0.2126, 0.7152, 0.0722));
    cSk = smoothstep(0.22, 0.38, sat) * (1.0 - smoothstep(0.7, 0.85, sat)) * step(tc.b, tc.g) * step(tc.g, tc.r) * smoothstep(0.06, 0.14, lum) * (1.0 - smoothstep(0.6, 0.8, lum));
    cHr = smoothstep(0.25, 0.45, sat) * step(tc.b, tc.r) * (1.0 - smoothstep(0.04, 0.09, lum)) * (1.0 - cSk);
    cWt = smoothstep(0.45, 0.7, lum) * (1.0 - smoothstep(0.1, 0.25, sat));
  }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(mix(0.86, 0.62, cWt), 0.5, cSk), 0.58, cHr);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = 0.35 * cHr;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(0.55, 0.16, 0.10) * 0.11 * cSk;')   // свет под кожей: тени на лице тёплые, а не серые
        ;
    };
    m.customProgramCacheKey = () => 'charHD';
    return m;
  } catch (e) { console.warn('char hd fail', e); return lam; }
};
GFX.blobs = [];
GFX.charTick = () => {
  if (!GFX.hd || typeof hero === 'undefined') return;
  if (!GFX.blobMat) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    GFX.blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    GFX.blobMat.toneMapped = false;
    for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), GFX.blobMat); b.rotation.x = -Math.PI / 2; b.renderOrder = 1; scene.add(b); GFX.blobs.push(b); }
  }
  [hero, typeof vendor !== 'undefined' ? vendor : null].forEach((ch, i) => {
    const b = GFX.blobs[i]; if (!ch || !ch.root) { b.visible = false; return; }
    const r = ch.root, p = r.position, gy = typeof groundY === 'function' ? groundY(p.x, p.z) : (typeof sandY === 'function' ? sandY(p.x) : 0);
    const on = r.parent === scene && r.visible && Math.abs(p.y - gy) < 0.25 && p.x < 1.8;      // только на суше и на ногах
    b.visible = on; if (on) { b.position.set(p.x, gy + 0.015, p.z); }
  });
};
