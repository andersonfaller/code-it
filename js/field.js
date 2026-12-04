/* code·it — field: the living, domain‑warped background (WebGL fragment shader) */
(function (G) {
  'use strict';
  const CI = G.CI;

  const VS = 'attribute vec2 a_pos; void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }';

  const FS = `
precision highp float;
uniform vec2  u_res;
uniform float u_time;
uniform vec3  u_pa, u_pb, u_pc, u_pd;
uniform float u_warp, u_scale, u_folds, u_intensity, u_night, u_bands, u_speed;
uniform vec2  u_seed;
uniform vec3  u_pulse;      // xy: last keystroke (0..1, top-left origin), z: age in seconds
uniform sampler2D u_mask;   // blurred glyphs of the prompt
uniform float u_maskOn;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}
float gnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
             mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
                 dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float f = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { f += a * gnoise(p); p = m * p; a *= 0.5; }
  return f;
}
vec3 pal(float t) { return u_pa + u_pb * cos(6.28318 * (u_pc * t + u_pd)); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / u_res;
  vec2 tuv = vec2(uv.x, 1.0 - uv.y);
  float mn = min(u_res.x, u_res.y);
  vec2 p0 = (frag - 0.5 * u_res) / mn;
  vec2 p = p0;
  float t = u_time * u_speed;

  // the prompt itself bends the field: halo + gradient of the glyph mask
  vec2 px = vec2(2.5) / u_res;
  float m  = texture2D(u_mask, tuv).r * u_maskOn;
  float mx = texture2D(u_mask, tuv + vec2(px.x, 0.0)).r - texture2D(u_mask, tuv - vec2(px.x, 0.0)).r;
  float my = texture2D(u_mask, tuv + vec2(0.0, px.y)).r - texture2D(u_mask, tuv - vec2(0.0, px.y)).r;

  // kaleidoscope
  if (u_folds > 1.5) {
    float r = length(p);
    float a = atan(p.y, p.x) + 0.02 * t;
    float seg = 6.28318 / u_folds;
    a = mod(a, seg);
    a = abs(a - 0.5 * seg);
    p = r * vec2(cos(a), sin(a));
  }

  vec2 q = p * u_scale + u_seed;
  q += vec2(mx, -my) * 1.8 * u_maskOn;

  // domain warping, twice
  vec2 w1 = vec2(fbm(q + 0.05 * t), fbm(q + vec2(5.2, 1.3) - 0.04 * t));
  vec2 w2 = vec2(fbm(q + u_warp * w1 + vec2(1.7, 9.2) + 0.07 * t),
                 fbm(q + u_warp * w1 + vec2(8.3, 2.8) - 0.06 * t));
  float f = fbm(q + u_warp * w2 + 0.02 * t);

  float v = f * 1.4 + length(w1) * 0.5 + dot(w2, w2) * 0.45 + 0.03 * t;

  // a ripple from the last keystroke
  vec2 pp = vec2(u_pulse.x, 1.0 - u_pulse.y) * u_res;
  float d = length(frag - pp) / mn;
  float ring = sin(d * 70.0 - u_pulse.z * 9.0) * exp(-d * 5.0) * exp(-u_pulse.z * 1.6);
  v += ring * 0.08;

  vec3 col = pal(v);
  float bands = 0.5 + 0.5 * sin(v * u_bands * 6.28318);
  col *= mix(1.0, 0.35 + 0.65 * bands, clamp(u_bands * 0.2, 0.0, 0.8));
  float glow = smoothstep(-0.45, 0.75, f + 0.6 * length(w2));
  col *= u_intensity * (0.16 + 1.5 * pow(glow, 1.7));
  // a touch more saturation: push away from luminance
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, 1.35);
  col += pal(v + 0.33) * max(ring, 0.0) * 0.16;
  col += pal(v + 0.5 + t * 0.05) * m * (0.22 + 0.45 * u_intensity);
  col = mix(col, col * vec3(0.32, 0.38, 0.62), u_night);
  col *= 1.0 - 0.5 * dot(p0, p0);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error(log);
    }
    return s;
  }

  function createGL(canvas) {
    const gl = canvas.getContext('webgl', {
      antialias: false, alpha: false, depth: false, stencil: false,
      premultipliedAlpha: false, preserveDrawingBuffer: false,
    });
    if (!gl) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

    const names = ['u_res', 'u_time', 'u_pa', 'u_pb', 'u_pc', 'u_pd', 'u_warp', 'u_scale', 'u_folds',
      'u_intensity', 'u_night', 'u_bands', 'u_speed', 'u_seed', 'u_pulse', 'u_mask', 'u_maskOn'];
    const u = {};
    names.forEach((n) => (u[n] = gl.getUniformLocation(prog, n)));
    gl.uniform1i(u.u_mask, 0);
    let maskOn = 0;

    return {
      kind: 'webgl',
      canvas,
      resize(w, h) {
        canvas.width = w; canvas.height = h;
        gl.viewport(0, 0, w, h);
      },
      setMask(src) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        maskOn = 1;
      },
      render(time, U) {
        const P = U.pal;
        gl.uniform2f(u.u_res, canvas.width, canvas.height);
        gl.uniform1f(u.u_time, time);
        gl.uniform3f(u.u_pa, P[0], P[1], P[2]);
        gl.uniform3f(u.u_pb, P[3], P[4], P[5]);
        gl.uniform3f(u.u_pc, P[6], P[7], P[8]);
        gl.uniform3f(u.u_pd, P[9], P[10], P[11]);
        gl.uniform1f(u.u_warp, U.warp);
        gl.uniform1f(u.u_scale, U.scale);
        gl.uniform1f(u.u_folds, U.folds);
        gl.uniform1f(u.u_intensity, U.intensity);
        gl.uniform1f(u.u_night, U.night);
        gl.uniform1f(u.u_bands, U.bands);
        gl.uniform1f(u.u_speed, U.speed);
        gl.uniform2f(u.u_seed, U.seedX, U.seedY);
        gl.uniform3f(u.u_pulse, U.pulseX, U.pulseY, U.pulseAge);
        gl.uniform1f(u.u_maskOn, maskOn);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }

  // Fallback without WebGL: slow drifting palette blobs on a 2D canvas.
  function create2D(canvas) {
    const ctx = canvas.getContext('2d');
    return {
      kind: '2d',
      canvas,
      resize(w, h) { canvas.width = w; canvas.height = h; },
      setMask() {},
      render(time, U) {
        const w = canvas.width, h = canvas.height;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 7; i++) {
          const t = time * 0.03 * U.speed + i * 1.7;
          const x = w * (0.5 + 0.4 * Math.sin(t * 1.3 + i));
          const y = h * (0.5 + 0.4 * Math.cos(t * 0.9 + i * 2.1));
          CI.draw.glow(ctx, x, y, Math.max(w, h) * 0.45, CI.palRGBs(U.pal, i * 0.15 + t * 0.1), U.intensity * 0.6);
        }
        ctx.globalCompositeOperation = 'source-over';
      },
    };
  }

  CI.createField = function (canvas) {
    try {
      const f = createGL(canvas);
      if (f) return f;
    } catch (err) {
      console.warn('code·it: WebGL indisponível, usando fallback 2D', err);
      const fresh = canvas.cloneNode(false);
      canvas.parentNode.replaceChild(fresh, canvas);
      return create2D(fresh);
    }
    return create2D(canvas);
  };
})(window);
