// 3D-форма: сетка и рисунок лежат в kits/3d/<команда>_<h|m>.js (обычные скрипты, чтобы страница открывалась и с диска, и с сайта)
// из Узбекистана jsDelivr отдаёт их в 3–4 раза быстрее Vercel; хеш в адресе это коммит с моделями: пересобрали kits/3d, поменяйте его здесь и в preload в index.html
const CDN3D = 'https://cdn.jsdelivr.net/gh/IsroilIslomov37/formo-promo@b33f34413a1a1acd9891899b9d3896a6a3ecc8e1/kits/3d/', src3d = key => (location.protocol === 'https:' ? CDN3D : 'kits/3d/') + key.replace('/','_') + '.js';
const wait3d = {};
function K3D(key, m, mesh, img){ wait3d[key]([m, mesh, img]); }
function kit3d(canvas){
  const gl = canvas.getContext('webgl2', {antialias:true, alpha:true, premultipliedAlpha:true}); if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, `in vec3 p; in vec3 n; in vec4 w; in vec3 g; uniform vec4 r; uniform vec2 v; out vec3 P; out vec3 N; out vec4 W; out vec3 G;
    void main(){ P = p; W = w; G = exp((g*255. - 128.)/180.); float c = r.x, s = r.y; N = vec3(n.x*c - n.z*s, -n.y, n.x*s + n.z*c);
      float x = p.x*c - p.z*s, z = p.x*s + p.z*c, y = r.z - p.y, k = 1./(1. - z*r.w); // лёгкая перспектива
      gl_Position = vec4(x*k*v.x, y*k*v.y, -z*.004, 1.); }`));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `in vec3 P; in vec3 N; in vec4 W; in vec3 G; uniform sampler2D t, q; uniform vec4 m; uniform float th; out vec4 o; // m: полуширины плиток, масштаб, ширина атласа
    vec3 tile(float u, float hw, float ox){ return texture(t, vec2((ox + clamp(u, -hw+.5, hw-.5) + hw)*m.z/m.w, P.y*m.z/th)).rgb; }
    void main(){ float f = m.x, s = m.y; vec4 w = W/(W.x+W.y+W.z+W.w);
      vec3 c = w.x*tile(P.x, f, 0.) + w.y*G*tile(-P.z, s, 2.*f) + w.z*tile(-P.x, f, 2.*f+2.*s) + w.w*G*tile(P.z, s, 4.*f+2.*s);
      vec4 k = texture(q, vec2(.5 - P.x/(2.*f), P.y*m.z/th))*smoothstep(.35, .75, w.z); float b = dot(c, vec3(.3,.6,.1)); c = c*(1.-k.a) + k.rgb*(.88+.25*b); // надпись на спине: принимает тени ткани
      vec3 n = normalize(N); float e = max(n.z, 0.); c *= .72 + .28*smoothstep(0., .55, e); c += .05*pow(max(dot(n, normalize(vec3(-.45,.55,.7))), 0.), 12.); o = vec4(c, 1.); }`));
  ['p','n','w','g'].forEach((a, i) => gl.bindAttribLocation(pr, i, a)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
  const U = n => gl.getUniformLocation(pr, n), ur = U('r'), uv = U('v'), um = U('m'), uh = U('th'), aniso = gl.getExtension('EXT_texture_filter_anisotropic'); gl.uniform1i(U('t'), 0); gl.uniform1i(U('q'), 1);
  const tex = (unit, src) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit === 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  gl.enable(gl.DEPTH_TEST); let ink = tex(1, new ImageData(1, 1));
  const raw = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], {type:'image/webp'}); };
  const bytes = async b => new DataView(await new Response(raw(b).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return {
    async load(key, urgent){
      const get = url => new Promise((ok, no) => { wait3d[key] = ok; const s = document.createElement('script'); s.src = url; s.crossOrigin = location.protocol === 'https:' ? 'anonymous' : null; s.fetchPriority = urgent ? 'high' : 'low'; s.onerror = no; s.onload = () => s.remove(); document.head.append(s); });
      const [m, mesh, b64] = await get(src3d(key)).catch(() => get('kits/3d/' + key.replace('/','_') + '.js')); // CDN недоступен: берём со своего сайта
      const [d, im] = await Promise.all([bytes(mesh), createImageBitmap(raw(b64), {premultiplyAlpha:'none', colorSpaceConversion:'none'})]), {n, t} = m, pos = new Float32Array(n*3), nor = new Float32Array(n*3), idx = new Uint16Array(t); let o = 0;
      for (let q = 0; q < 3; q++) for (let i = 0, a = 0; i < n; i++, o += 2) pos[i*3+q] = (a += d.getInt16(o, true))/64;
      const w = new Uint8Array(n*4); for (let q = 0; q < 4; q++) for (let i = 0; i < n; i++) w[i*4+q] = d.getUint8(o++);
      const g = new Uint8Array(n*4); for (let q = 0; q < 3; q++) for (let i = 0; i < n; i++) g[i*4+q] = d.getUint8(o++); // поправка цвета боков
      for (let i = 0, a = 0; i < t; i++, o += 2) idx[i] = a = (a + d.getInt16(o, true)) & 65535;
      for (let i = 0; i < t; i += 3){ const a = idx[i]*3, b = idx[i+1]*3, c = idx[i+2]*3, ex = pos[b]-pos[a], ey = pos[b+1]-pos[a+1], ez = pos[b+2]-pos[a+2], fx = pos[c]-pos[a], fy = pos[c+1]-pos[a+1], fz = pos[c+2]-pos[a+2], x = ey*fz-ez*fy, y = ez*fx-ex*fz, z = ex*fy-ey*fx;
        nor[a] += x; nor[a+1] += y; nor[a+2] += z; nor[b] += x; nor[b+1] += y; nor[b+2] += z; nor[c] += x; nor[c+1] += y; nor[c+2] += z; }
      const vao = gl.createVertexArray(), bufs = [], buf = () => bufs[bufs.push(gl.createBuffer())-1]; gl.bindVertexArray(vao); [[pos,3,gl.FLOAT,false],[nor,3,gl.FLOAT,false],[w,4,gl.UNSIGNED_BYTE,true],[g,4,gl.UNSIGNED_BYTE,true]].forEach(([a,s,ty,nz], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, ty, nz, 0, 0); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); return {...m, vao, bufs, tex: tex(0, im)};
    },
    free(k){ gl.deleteTexture(k.tex); gl.deleteVertexArray(k.vao); k.bufs.forEach(b => gl.deleteBuffer(b)); },
    print(cv){ gl.deleteTexture(ink); ink = tex(1, cv); },
    draw(k, deg, boxH){ // boxH: высота холста в единицах модели
      const w = canvas.width, h = canvas.height, a = deg*Math.PI/180; gl.viewport(0, 0, w, h); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(k.vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ink);
      gl.uniform4f(ur, Math.cos(a), Math.sin(a), 5 + k.h/2, .0007); gl.uniform2f(uv, 2/(boxH*w/h), 2/boxH); gl.uniform4f(um, k.WF, k.WS, k.S, k.AW); gl.uniform1f(uh, k.TH); gl.drawElements(gl.TRIANGLES, k.t, gl.UNSIGNED_SHORT, 0); }
  };
}
