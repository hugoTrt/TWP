/* ============================================================
 *  PS1GL — mini moteur 3D WebGL au rendu « PlayStation 1 »
 *  - rendu en basse résolution, agrandi en pixels nets
 *  - sommets accrochés à la grille de pixels (tremblement)
 *  - textures affines (déformation typique), filtrage « nearest »
 *  - couleurs 15 bits avec tramage ordonné, brouillard
 * ============================================================ */
(function (root) {
  'use strict';

  /* ---------- Mathématiques ---------- */
  const M = {
    ident() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
    mul(a, b) { // a * b (colonnes)
      const o = new Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
      return o;
    },
    perspective(fov, aspect, near, far) {
      const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
      return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
    },
    lookAt(e, t, u) {
      let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
      let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
      let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
      l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
        -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
    },
    // translation * rotation (Y, puis X, puis Z) * échelle
    trs(p, r, s) {
      const [x, y, z] = r;
      const cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), cz = Math.cos(z), sz = Math.sin(z);
      // R = Ry * Rx * Rz
      const m00 = cy * cz + sy * sx * sz, m01 = -cy * sz + sy * sx * cz, m02 = sy * cx;
      const m10 = cx * sz, m11 = cx * cz, m12 = -sx;
      const m20 = -sy * cz + cy * sx * sz, m21 = sy * sz + cy * sx * cz, m22 = cy * cx;
      return [m00 * s[0], m10 * s[0], m20 * s[0], 0, m01 * s[1], m11 * s[1], m21 * s[1], 0, m02 * s[2], m12 * s[2], m22 * s[2], 0, p[0], p[1], p[2], 1];
    },
    apply(m, v) {
      const x = v[0], y = v[1], z = v[2], w = v[3] == null ? 1 : v[3];
      return [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w, m[3] * x + m[7] * y + m[11] * z + m[15] * w];
    },
    invert(m) {
      const inv = new Array(16);
      inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
      inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
      inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
      inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
      inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
      inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
      inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
      inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
      inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
      inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
      inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
      inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
      inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
      inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
      inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
      inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
      let det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
      det = det ? 1 / det : 0;
      return inv.map(v => v * det);
    },
  };

  /* ---------- Géométries ---------- */
  function hexToRgb(h) {
    if (Array.isArray(h)) return h;
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  function geo() { return { pos: [], nor: [], uv: [], col: [] }; }
  function pushTri(g, a, b, c, n, ua, ub, uc, col) {
    g.pos.push(...a, ...b, ...c); g.nor.push(...n, ...n, ...n); g.uv.push(...ua, ...ub, ...uc); g.col.push(...col, ...col, ...col);
  }
  function quadTo(g, a, b, c, d, n, col, uv = [[0, 1], [1, 1], [1, 0], [0, 0]]) {
    pushTri(g, a, b, c, n, uv[0], uv[1], uv[2], col);
    pushTri(g, a, c, d, n, uv[0], uv[2], uv[3], col);
  }
  const Geo = {
    // Boîte centrée ; `faces` : couleurs par face [+x,-x,+y,-y,+z,-z] ; `rep` : répétition UV
    box(w, h, d, color = '#ffffff', opts = {}) {
      const g = geo();
      const x = w / 2, y = h / 2, z = d / 2;
      const C = i => hexToRgb((opts.faces && opts.faces[i]) || color);
      const ru = opts.rep || 1;
      const uv = (uw, vh) => [[0, vh * ru], [uw * ru, vh * ru], [uw * ru, 0], [0, 0]];
      quadTo(g, [x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], [1, 0, 0], C(0), uv(d, h));
      quadTo(g, [-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], [-1, 0, 0], C(1), uv(d, h));
      quadTo(g, [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], [0, 1, 0], C(2), uv(w, d));
      quadTo(g, [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [0, -1, 0], C(3), uv(w, d));
      quadTo(g, [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], [0, 0, 1], C(4), uv(w, h));
      quadTo(g, [x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], [0, 0, -1], C(5), uv(w, h));
      return g;
    },
    // Plan horizontal (face vers le haut)
    plane(w, d, color = '#ffffff', rep = 1) {
      const g = geo(), x = w / 2, z = d / 2;
      quadTo(g, [-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [0, 1, 0], hexToRgb(color), [[0, rep], [rep, rep], [rep, 0], [0, 0]]);
      return g;
    },
    // Quad vertical face à +z
    quad(w, h, color = '#ffffff', repU = 1, repV = 1) {
      const g = geo(), x = w / 2, y = h / 2;
      quadTo(g, [-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], [0, 0, 1], hexToRgb(color), [[0, repV], [repU, repV], [repU, 0], [0, 0]]);
      return g;
    },
    // Panneau vertical (face à +z) carrelé tu × tv fois par la texture, chaque carreau découpé en
    // su × sv cases (moins de déformation affine). colFn(u, v) donne la couleur de chaque sommet.
    grid(w, h, tu, tv, su, sv, colFn) {
      const g = geo(), nx = tu * su, ny = tv * sv;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const u0 = i / nx, u1 = (i + 1) / nx, v0 = j / ny, v1 = (j + 1) / ny;
        const a = (i % su) / su, b = a + 1 / su, c = 1 - (j % sv) / sv, d = c - 1 / sv;
        const P4 = [[u0, v0, a, c], [u1, v0, b, c], [u1, v1, b, d], [u0, v1, a, d]];
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const [u, v, s, t] = P4[k];
          g.pos.push((u - 0.5) * w, (v - 0.5) * h, 0); g.nor.push(0, 0, 1); g.uv.push(s, t); g.col.push(...colFn(u, v));
        }
      }
      return g;
    },
    cyl(r, h, seg = 8, color = '#ffffff', rTop = null, caps = true) {
      const g = geo(), col = hexToRgb(color), rt = rTop == null ? r : rTop, y = h / 2;
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
        const p = (rr, a, yy) => [Math.cos(a) * rr, yy, Math.sin(a) * rr];
        const am = (a0 + a1) / 2;
        quadTo(g, p(r, a1, -y), p(r, a0, -y), p(rt, a0, y), p(rt, a1, y), [Math.cos(am), (r - rt) / h, Math.sin(am)], col,
          [[(i + 1) / seg, 1], [i / seg, 1], [i / seg, 0], [(i + 1) / seg, 0]]);
        if (caps) {
          pushTri(g, [0, y, 0], p(rt, a1, y), p(rt, a0, y), [0, 1, 0], [0.5, 0.5], [0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2], [0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2], col);
          pushTri(g, [0, -y, 0], p(r, a0, -y), p(r, a1, -y), [0, -1, 0], [0.5, 0.5], [0.5, 0.5], [0.5, 0.5], col);
        }
      }
      return g;
    },
    // Disque elliptique horizontal (UV = projection x/z)
    disc(rx, rz, seg = 16, color = '#ffffff') {
      const g = geo(), col = hexToRgb(color);
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
        const P = a => [Math.cos(a) * rx, 0, Math.sin(a) * rz];
        const U = a => [(Math.cos(a) + 1) / 2, (Math.sin(a) + 1) / 2];
        pushTri(g, [0, 0, 0], P(a1), P(a0), [0, 1, 0], [0.5, 0.5], U(a1), U(a0), col);
      }
      return g;
    },
    // Fusionne plusieurs géométries (avec matrices de placement)
    merge(parts) {
      const g = geo();
      for (const { geo: p, m } of parts) {
        for (let i = 0; i < p.pos.length; i += 3) {
          const v = m ? M.apply(m, [p.pos[i], p.pos[i + 1], p.pos[i + 2], 1]) : [p.pos[i], p.pos[i + 1], p.pos[i + 2]];
          const n = m ? M.apply(m, [p.nor[i], p.nor[i + 1], p.nor[i + 2], 0]) : [p.nor[i], p.nor[i + 1], p.nor[i + 2]];
          g.pos.push(v[0], v[1], v[2]); g.nor.push(n[0], n[1], n[2]);
        }
        g.uv.push(...p.uv); g.col.push(...p.col);
      }
      return g;
    },
  };

  /* ---------- Shaders ---------- */
  const VS = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv; attribute vec3 aCol;
uniform mat4 uModel; uniform mat4 uView; uniform mat4 uProj; uniform mat3 uNMat;
uniform vec2 uSnap; uniform vec3 uLight; uniform float uAmb; uniform float uUnlit;
uniform float uFogNear; uniform float uFogFar;
varying vec3 vCol; varying vec2 vUv; varying float vW; varying float vFog;
void main(){
  vec4 vp = uView * uModel * vec4(aPos, 1.0);
  vec4 cp = uProj * vp;
  if (cp.w > 0.0) { vec2 ndc = cp.xy / cp.w; ndc = floor(ndc * uSnap + 0.5) / uSnap; cp.xy = ndc * cp.w; }
  vec3 n = normalize(uNMat * aNor);
  float l = uAmb + max(dot(n, -uLight), 0.0) * (1.0 - uAmb);
  l = mix(l, 1.0, uUnlit);
  vCol = aCol * l;
  vUv = aUv * cp.w; vW = cp.w;
  vFog = clamp((-vp.z - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  gl_Position = cp;
}`;
  const FS = `
precision mediump float;
uniform sampler2D uTex; uniform float uUseTex; uniform vec4 uTint; uniform vec3 uFogCol; uniform vec3 uGlobal;
varying vec3 vCol; varying vec2 vUv; varying float vW; varying float vFog;
float B2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float B4(vec2 a){ return B2(0.5 * a) * 0.25 + B2(a); }
void main(){
  vec4 t = vec4(1.0);
  if (uUseTex > 0.5) { t = texture2D(uTex, vUv / vW); if (t.a < 0.5) discard; }
  vec3 c = t.rgb * vCol * uTint.rgb * uGlobal;
  c = mix(c, uFogCol, vFog);
  c += (B4(gl_FragCoord.xy) - 0.5) / 24.0;
  c = floor(c * 31.0 + 0.5) / 31.0;
  gl_FragColor = vec4(c, uTint.a);
}`;

  function create(canvas, opts = {}) {
    const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: !!opts.preserve, alpha: false }) ||
      canvas.getContext('experimental-webgl', { antialias: false, alpha: false });
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const A = n => gl.getAttribLocation(prog, n), U = n => gl.getUniformLocation(prog, n);
    const loc = {
      aPos: A('aPos'), aNor: A('aNor'), aUv: A('aUv'), aCol: A('aCol'),
      uModel: U('uModel'), uView: U('uView'), uProj: U('uProj'), uNMat: U('uNMat'), uSnap: U('uSnap'), uLight: U('uLight'),
      uAmb: U('uAmb'), uUnlit: U('uUnlit'), uFogNear: U('uFogNear'), uFogFar: U('uFogFar'), uTex: U('uTex'),
      uUseTex: U('uUseTex'), uTint: U('uTint'), uFogCol: U('uFogCol'), uGlobal: U('uGlobal'),
    };
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    const E = {
      gl, canvas, M, Geo,
      pixel: opts.pixel || 3,
      maxW: opts.maxW || 480,
      width: 320, height: 240,
      camera: { pos: [0, 2, 4], target: [0, 0.5, 0], fov: 50 * Math.PI / 180, near: 0.3, far: 30, shake: 0 },
      light: [-0.35, -0.85, -0.4], ambient: 0.5,
      fog: { color: [0.04, 0.035, 0.07], near: 4, far: 14 },
      global: [1, 1, 1],
      clear: [0.04, 0.035, 0.07],
      root: null, view: null, proj: null,
    };

    E.mesh = g => {
      const mk = (arr, size, aLoc) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return { b, size, loc: aLoc }; };
      return { count: g.pos.length / 3, bufs: [mk(g.pos, 3, loc.aPos), mk(g.nor, 3, loc.aNor), mk(g.uv, 2, loc.aUv), mk(g.col, 3, loc.aCol)] };
    };
    E.texture = (src, repeat = false) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return t;
    };
    E.updateTexture = (t, src) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    };
    // Nœud de scène
    E.node = (o = {}) => ({
      mesh: o.mesh || null, tex: o.tex || null, tint: o.tint || [1, 1, 1, 1],
      pos: o.pos || [0, 0, 0], rot: o.rot || [0, 0, 0], scl: o.scl || [1, 1, 1],
      unlit: !!o.unlit, billboard: !!o.billboard, visible: o.visible !== false,
      children: o.children || [], update: o.update || null, name: o.name || '', world: null,
    });
    E.add = (parent, child) => { parent.children.push(child); return child; };
    E.remove = (parent, child) => { const i = parent.children.indexOf(child); if (i >= 0) parent.children.splice(i, 1); };

    E.resize = () => {
      const cw = canvas.clientWidth || 640, ch = canvas.clientHeight || 480;
      let px = E.pixel;
      if (cw / px > E.maxW) px = cw / E.maxW;
      const w = Math.max(64, Math.round(cw / px)), h = Math.max(48, Math.round(ch / px));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      E.width = w; E.height = h;
    };

    function camMats() {
      const c = E.camera;
      const sh = c.shake ? [(Math.random() - 0.5) * c.shake, (Math.random() - 0.5) * c.shake, 0] : [0, 0, 0];
      const pos = [c.pos[0] + sh[0], c.pos[1] + sh[1], c.pos[2]];
      E.view = M.lookAt(pos, c.target, [0, 1, 0]);
      E.proj = M.perspective(c.fov, E.width / E.height, c.near, c.far);
      E.camWorld = pos;
    }

    E.render = (time = 0) => {
      E.resize();
      camMats();
      gl.viewport(0, 0, E.width, E.height);
      gl.clearColor(E.clear[0], E.clear[1], E.clear[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(loc.uView, false, new Float32Array(E.view));
      gl.uniformMatrix4fv(loc.uProj, false, new Float32Array(E.proj));
      gl.uniform2f(loc.uSnap, E.width / 2, E.height / 2);
      const L = E.light, ll = Math.hypot(...L);
      gl.uniform3f(loc.uLight, L[0] / ll, L[1] / ll, L[2] / ll);
      gl.uniform1f(loc.uAmb, E.ambient);
      gl.uniform1f(loc.uFogNear, E.fog.near); gl.uniform1f(loc.uFogFar, E.fog.far);
      gl.uniform3fv(loc.uFogCol, E.fog.color);
      gl.uniform3fv(loc.uGlobal, E.global);
      gl.uniform1i(loc.uTex, 0);
      const opaque = [], trans = [];
      const walk = (n, parentM) => {
        if (!n.visible) return;
        if (n.update) n.update(time, n);
        let rot = n.rot;
        if (n.billboard) {
          const wp = M.apply(parentM, [n.pos[0], n.pos[1], n.pos[2], 1]);
          // on retire l'orientation du parent, sinon l'image pivote deux fois
          const py = Math.atan2(parentM[8], parentM[10]);
          rot = [n.rot[0], Math.atan2(E.camWorld[0] - wp[0], E.camWorld[2] - wp[2]) - py, n.rot[2]];
        }
        const m = M.mul(parentM, M.trs(n.pos, rot, n.scl));
        n.world = m;
        if (n.mesh) (n.tint[3] < 1 ? trans : opaque).push(n);
        for (const ch of n.children) walk(ch, m);
      };
      if (E.root) walk(E.root, M.ident());
      gl.disable(gl.BLEND); gl.depthMask(true);
      opaque.forEach(draw);
      if (trans.length) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        trans.sort((a, b) => depth(b) - depth(a)).forEach(draw);
        gl.depthMask(true);
      }
    };
    function depth(n) { const p = M.apply(E.view, [n.world[12], n.world[13], n.world[14], 1]); return -p[2]; }
    function draw(n) {
      const m = n.world;
      gl.uniformMatrix4fv(loc.uModel, false, new Float32Array(m));
      gl.uniformMatrix3fv(loc.uNMat, false, new Float32Array([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]));
      gl.uniform1f(loc.uUnlit, n.unlit ? 1 : 0);
      gl.uniform4fv(loc.uTint, n.tint);
      if (n.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, n.tex); gl.uniform1f(loc.uUseTex, 1); }
      else gl.uniform1f(loc.uUseTex, 0);
      for (const b of n.mesh.bufs) {
        if (b.loc < 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, b.b);
        gl.enableVertexAttribArray(b.loc);
        gl.vertexAttribPointer(b.loc, b.size, gl.FLOAT, false, 0, 0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, n.mesh.count);
    }

    // Monde → écran (pixels CSS du canvas)
    E.project = p => {
      if (!E.view) camMats();
      const v = M.apply(E.view, [p[0], p[1], p[2], 1]);
      const c = M.apply(E.proj, v);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + (c[0] / c[3] * 0.5 + 0.5) * r.width, y: r.top + (1 - (c[1] / c[3] * 0.5 + 0.5)) * r.height, visible: c[3] > 0 };
    };
    // Écran → point du monde à une distance donnée de la caméra
    E.unproject = (sx, sy, dist) => {
      if (!E.view) camMats();
      const r = canvas.getBoundingClientRect();
      const nx = ((sx - r.left) / r.width) * 2 - 1, ny = 1 - ((sy - r.top) / r.height) * 2;
      const inv = M.invert(M.mul(E.proj, E.view));
      const a = M.apply(inv, [nx, ny, -1, 1]), b = M.apply(inv, [nx, ny, 1, 1]);
      const p0 = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], p1 = [b[0] / b[3], b[1] / b[3], b[2] / b[3]];
      const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], l = Math.hypot(...d);
      const cp = E.camWorld;
      return [cp[0] + d[0] / l * dist, cp[1] + d[1] / l * dist, cp[2] + d[2] / l * dist];
    };
    return E;
  }

  root.PS1GL = { create, M, Geo, hexToRgb };
})(typeof window !== 'undefined' ? window : globalThis);
