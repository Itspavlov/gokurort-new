// ================= ГРАФИКА: режим HD (физические материалы, правильный свет) — часть A: до создания материалов =================
const GFX = (() => { let q = 'hd', e = 1, p = { get: () => null }; try { p = new URLSearchParams(location.search); q = p.get('q') || (localStorage.getItem('gfx') === 'low:17' ? 'low' : '') || (((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2) ? 'low' : 'hd'); if (p.get('enc') === '0') e = 0; } catch (err) {} const n = (k, d) => { const v = parseFloat(p.get(k)); return isNaN(v) ? d : v; }; return { q, hd: q !== 'low', enc: e, ex: n('ex', 0.66), sat: n('sat', 1.4), sun: n('sun', 1.5), hemi: n('hemi', 0.25), env: n('env', 0.5) }; })();
if (GFX.hd) {
  try {
    const Sm = THREE.MeshStandardMaterial, Pc = THREE.MeshPhysicalMaterial, Bm = THREE.MeshBasicMaterial;
    const srgbCol = (m) => { if (!GFX.enc) return; if (m.color) m.color.convertSRGBToLinear(); if (m.emissive) m.emissive.convertSRGBToLinear(); };
    // цвета вершин хранятся в sRGB: переводим в линейное пространство прямо в шейдере
    const vcFix = (m) => { if (!GFX.enc || !m.vertexColors) return; const old = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (old) old(sh, r); sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#if defined( USE_COLOR_ALPHA )\n vColor = vec4( pow( color.rgb, vec3( 2.2 ) ), color.a );\n#elif defined( USE_COLOR )\n vColor.xyz = pow( color.xyz, vec3( 2.2 ) );\n#endif'); }; };
    THREE.MeshLambertMaterial = function (p) {
      p = Object.assign({}, p); delete p.reflectivity; delete p.combine;
      const m = new Sm(Object.assign({ roughness: 0.92, metalness: 0, envMapIntensity: GFX.env }, p)); srgbCol(m); vcFix(m); m.userData.lite = ['L', p]; return m;
    };
    THREE.MeshLambertMaterial.prototype = Sm.prototype;
    THREE.MeshPhongMaterial = function (p) {   // глянец: лак с отражением неба
      p = Object.assign({}, p); const sh = p.shininess || 40; delete p.specular; delete p.shininess; delete p.reflectivity; delete p.combine;
      const m = new Pc(Object.assign({ roughness: Math.max(0.18, 0.62 - sh / 160), metalness: 0.12, clearcoat: 0.9, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }, p)); srgbCol(m); vcFix(m); m.userData.lite = ['P', p]; return m;
    };
    THREE.MeshPhongMaterial.prototype = Pc.prototype;
    THREE.MeshBasicMaterial = function (p) { const m = new Bm(p); srgbCol(m); vcFix(m); return m; };
    THREE.MeshBasicMaterial.prototype = Bm.prototype;
    if (GFX.enc) {   // все текстуры игры — цветовые (sRGB)
      Object.defineProperty(THREE.Texture.prototype, 'encoding', { get() { return this._e === undefined ? THREE.sRGBEncoding : this._e; }, set(v) { this._e = v === THREE.LinearEncoding ? THREE.sRGBEncoding : v; }, configurable: true });
      renderer.outputEncoding = THREE.sRGBEncoding;
    }
    { const ch = THREE.ShaderChunk.tonemapping_pars_fragment, k = 'return saturate( color );'; const i = ch.indexOf(k); if (i > 0 && ch.indexOf('ACESFilmicToneMapping') < i) THREE.ShaderChunk.tonemapping_pars_fragment = ch.slice(0, i) + 'float lm = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = mix( vec3( lm ), color, ' + GFX.sat.toFixed(3) + ' ); ' + ch.slice(i); }
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = GFX.enc ? GFX.ex : 0.95;
  } catch (e) { GFX.hd = false; console.warn('gfx hd off', e); }
}
