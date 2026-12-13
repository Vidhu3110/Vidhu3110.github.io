// Hand-written WebGL 1 CRT pass.
// The rain canvas is uploaded as a texture every frame, then one full-screen fragment shader does
// barrel distortion, the pointer lens, click ripples, glitch tearing, RGB split, a 12-tap glow,
// scanlines, an aperture-grille mask, the rolling refresh band, vignette, flicker and grain.

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2  u_res;      // drawing buffer size, px
uniform vec2  u_texel;    // 1 / texture size
uniform float u_scale;    // device px per css px
uniform float u_time;     // seconds (frozen when motion is reduced)
uniform float u_motion;   // 1 = animate, 0 = still
uniform vec3  u_bg;
uniform vec3  u_fg;
uniform vec3  u_bright;
uniform vec3  u_pointer;  // xy in uv space, z = strength 0..1
uniform vec4  u_rip[4];   // xy in uv space, z = age in s, w = strength
uniform float u_glitch;   // 0..1

const vec3 PINK = vec3(1.0, 0.0, 0.353);
const vec3 CYAN = vec3(0.0, 0.863, 1.0);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float lum(vec2 p) {
  // greyscale rain; drop the faint residue the 8-bit fade leaves behind
  return max(texture2D(u_tex, p).r - 0.03, 0.0) * 1.03;
}

void main() {
  float aspect = u_res.x / u_res.y;
  vec2 asp = vec2(aspect, 1.0);

  // 1. barrel distortion: the hero is the inside of a curved tube
  vec2 cc = v_uv - 0.5;
  float d2 = dot(cc, cc);
  vec2 uv = 0.5 + cc * (1.0 + d2 * 0.085);
  vec2 tube = uv;

  // 2. pointer lens: a refractive rim around the cursor (the rain itself parts in rain.js)
  vec2 pd = (uv - u_pointer.xy) * asp;
  float pr = length(pd);
  float R = 0.13;
  float rk = (pr - R) * 16.0;
  float ring = u_pointer.z * exp(-rk * rk);
  float inside = u_pointer.z * smoothstep(R, 0.0, pr);
  vec2 pdir = pd / max(pr, 1e-4);
  uv -= (pdir / asp) * ring * 0.016;
  uv -= (pd / asp) * inside * 0.16;

  // 3. ripples from clicks and taps
  float rippleGlow = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 rp = u_rip[i];
    if (rp.w > 0.0) {
      vec2 d = (uv - rp.xy) * asp;
      float dist = length(d);
      float front = rp.z * 0.62;
      float k = (dist - front) * 20.0;
      float band = exp(-k * k) * rp.w * exp(-rp.z * 1.5);
      uv -= (d / max(dist, 1e-4)) / asp * band * 0.022;
      rippleGlow += band;
    }
  }

  // 4. glitch tearing: horizontal bands slip sideways while u_glitch is up
  float t = u_time;
  float rowN = floor(uv.y * 46.0);
  float tick = floor(t * 24.0);
  float tear = step(1.0 - u_glitch * 0.45, hash(vec2(rowN, tick)));
  uv.x += (hash(vec2(rowN + 3.1, tick)) - 0.5) * 0.09 * u_glitch * tear;

  // 5. rolling refresh band
  float bandY = 1.0 - fract(t * 0.055);
  float bd = uv.y - bandY;
  float band = exp(-bd * bd * 700.0) * u_motion;
  uv.x += band * 0.0022 * sin(uv.y * 380.0 + t * 30.0);

  // 6. chromatic aberration, stronger toward the edges, at the lens rim and during glitches
  float ca = 0.0008 + d2 * 0.0055 + u_glitch * 0.012 + ring * 0.007 + rippleGlow * 0.005;
  vec2 off = vec2(ca, 0.0);
  float lg = lum(uv);
  float lr = lum(uv + off);
  float lb = lum(uv - off);

  // 7. glow: 12 taps on a golden-angle spiral, radius about 7 css px
  float glow = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float a = fi * 2.39996;
    float rad = sqrt((fi + 0.5) / 12.0) * 7.0;
    glow += lum(uv + vec2(cos(a), sin(a)) * rad * u_scale * u_texel);
  }
  glow /= 12.0;

  // 8. phosphor colour
  vec3 col = u_fg * lg * 0.92;
  col += u_bright * smoothstep(0.62, 1.0, lg) * 0.9;
  col += PINK * max(lr - lg, 0.0) * 0.8;
  col += CYAN * max(lb - lg, 0.0) * 0.8;
  col += u_fg * glow * 0.95;
  col += u_fg * (ring * 0.14 + rippleGlow * 0.22 + band * 0.05);

  // 9. scanlines (3 css px pitch) and an aperture-grille mask
  float sy = gl_FragCoord.y / u_scale;
  col *= 0.72 + 0.28 * (0.5 + 0.5 * sin(sy * 2.0943951));
  float mx = mod(gl_FragCoord.x / u_scale, 3.0);
  vec3 mask = vec3(mx < 1.0 ? 1.0 : 0.86, (mx >= 1.0 && mx < 2.0) ? 1.0 : 0.86, mx >= 2.0 ? 1.0 : 0.86);
  col *= mask;

  // 10. vignette, flicker, grain
  vec2 vv = v_uv * (1.0 - v_uv.yx);
  col *= mix(0.3, 1.0, pow(clamp(vv.x * vv.y * 16.0, 0.0, 1.0), 0.24));
  float flick = 1.0 - u_motion * (0.016 * sin(t * 113.0) + 0.07 * step(0.993, hash(vec2(floor(t * 14.0), 7.0))));
  col *= flick;
  col += (hash(gl_FragCoord.xy + fract(t * 7.0) * 311.0) - 0.5) * 0.035;
  col += u_bg;

  // 11. outside the curved tube is black glass
  vec2 e = smoothstep(vec2(0.0), vec2(0.004 / aspect, 0.004), tube) * smoothstep(vec2(0.0), vec2(0.004 / aspect, 0.004), 1.0 - tube);
  col *= e.x * e.y;

  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`CRT shader failed to compile: ${log}`);
  }
  return shader;
}

/**
 * Returns a renderer, or null when WebGL is unavailable (caller falls back to the 2D canvas).
 * onLost is called if the GPU context is lost; the caller decides what to do.
 */
export function createCRT(canvas, source, { onLost } = {}) {
  let gl = null;
  try {
    gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
    });
  } catch {
    gl = null;
  }
  if (!gl) return null;

  let program;
  let loc;
  let texture;
  let lost = false;
  let texW = 1;
  let texH = 1;
  const ripples = new Float32Array(16);

  function init() {
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`CRT program failed to link: ${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);

    // One oversized triangle covers the screen with no diagonal seam.
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    loc = {};
    for (const name of ['u_tex', 'u_res', 'u_texel', 'u_scale', 'u_time', 'u_motion', 'u_bg', 'u_fg', 'u_bright', 'u_pointer', 'u_rip', 'u_glitch']) {
      loc[name] = gl.getUniformLocation(program, name);
    }
    gl.uniform1i(loc.u_tex, 0);
  }

  try {
    init();
  } catch (err) {
    console.warn(err);
    return null;
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    onLost?.();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      init();
      lost = false;
    } catch (err) {
      console.warn(err);
    }
  });

  const norm = (rgb) => rgb.map((v) => v / 255);
  let colors = { bg: [0, 0, 0], fg: [0.2, 1, 0.6], bright: [0.85, 1, 0.91] };

  return {
    get lost() { return lost; },

    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    },

    setColors(theme) {
      colors = { bg: norm(theme.bg), fg: norm(theme.fg), bright: norm(theme.bright) };
    },

    /** state: { time, motion, scale, pointer:[x,y,s], ripples:[{x,y,age,strength}], glitch } */
    render(state) {
      if (lost) return;
      texW = source.width;
      texH = source.height;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

      ripples.fill(0);
      state.ripples.forEach((r, i) => {
        if (i > 3) return;
        ripples.set([r.x, r.y, r.age, r.strength], i * 4);
      });

      gl.uniform2f(loc.u_res, canvas.width, canvas.height);
      gl.uniform2f(loc.u_texel, 1 / texW, 1 / texH);
      gl.uniform1f(loc.u_scale, state.scale);
      gl.uniform1f(loc.u_time, state.time);
      gl.uniform1f(loc.u_motion, state.motion);
      gl.uniform3fv(loc.u_bg, colors.bg);
      gl.uniform3fv(loc.u_fg, colors.fg);
      gl.uniform3fv(loc.u_bright, colors.bright);
      gl.uniform3fv(loc.u_pointer, state.pointer);
      gl.uniform4fv(loc.u_rip, ripples);
      gl.uniform1f(loc.u_glitch, state.glitch);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
