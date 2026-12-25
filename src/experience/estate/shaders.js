// The estate's light is calculated in Blender and stored in the models, so nothing here is a
// live light. All positions are in Blender's axes: x across, y towards Our Services, z up.

/** Haze that grows with distance, then the same colour response as the Blender pictures. */
const FINISH = /* glsl */ `
  uniform highp sampler3D uLut;
  uniform float uExposure;
  uniform float uLinear;

  vec3 haze(vec3 color, float distance) {
    float amount = 0.46 * clamp((distance - 25.0) / 420.0, 0.0, 1.0);
    return mix(color, vec3(0.50, 0.27, 0.33), amount);
  }

  vec4 finish(vec3 color, float alpha) {
    if (uLinear > 0.5) return vec4(min(color, vec3(24.0)), alpha);
    vec3 stops = log2(max(color * uExposure, vec3(1e-6)) / 0.18);
    vec3 at = clamp((stops + 10.0) / 16.5, 0.0, 1.0);
    vec3 shown = texture(uLut, (at * 32.0 + 0.5) / 33.0).rgb;
    float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    return vec4(shown + (noise - 0.5) / 255.0, alpha);
  }
`

const SURROUNDINGS = /* glsl */ `
  uniform sampler2D uEnv;

  // Roughness blurs the picture of the surroundings by reading a smaller copy of it.
  vec3 surroundings(vec3 dir, float rough) {
    vec2 at = vec2(atan(dir.x, dir.y) / 6.2831853 + 0.5, asin(clamp(dir.z, -1.0, 1.0)) / 3.14159265 + 0.5);
    vec3 c = textureLod(uEnv, at, 1.0 + rough * 7.0).rgb;
    return c * c * 6.0;
  }

  vec3 mirrorAmount(vec3 f0, float rough, float facing) {
    vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
    float a = min(r.x * r.x, exp2(-9.28 * facing)) * r.x + r.y;
    vec2 ab = vec2(-1.04, 1.04) * a + r.zw;
    return f0 * ab.x + ab.y;
  }
`

export const solidVertex = /* glsl */ `
  attribute float _mat;
  uniform sampler2D uTable;
  uniform mat4 uTextureMatrix;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vFace;
  varying vec3 vNormalW;
  varying vec4 vLight;
  flat varying vec4 vTint;
  flat varying vec4 vStone;
  flat varying vec2 vKind;
  flat varying vec3 vGlow;
  varying vec4 vMirror;

  void main() {
    int id = int(_mat + 0.5);
    vTint = texelFetch(uTable, ivec2(id, 0), 0);
    vStone = texelFetch(uTable, ivec2(id, 1), 0);
    vKind = texelFetch(uTable, ivec2(id, 2), 0).xy;
    vGlow = texelFetch(uTable, ivec2(id, 3), 0).rgb;
    #ifdef USE_INSTANCING
      mat4 place = modelMatrix * instanceMatrix;
    #else
      mat4 place = modelMatrix;
    #endif
    // Meshes are stored in a small box; their matrix restores the building's own metres.
    vLocal = (LOCAL * vec4(position, 1.0)).xyz;
    vec4 world = place * vec4(position, 1.0);
    vWorld = vec3(world.x, -world.z, world.y);
    vFace = normal;
    vec3 n = normalize(mat3(place) * normal);
    vNormalW = vec3(n.x, -n.z, n.y);
    vLight = color;
    vMirror = uTextureMatrix * world;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`.replace('attribute float _mat;', 'attribute float _mat;\n  uniform mat4 uLocal;\n  #define LOCAL uLocal')

export const solidFragment = /* glsl */ `
  precision highp sampler2DArray;
  #define STONE_PIXELS 1024.0
  uniform sampler2DArray uStone;
  uniform sampler2D uGround;
  uniform sampler2D uMirror;
  uniform vec3 uEye;
  uniform float uMirrorOn;
  uniform float uMirrorHeight;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vFace;
  varying vec3 vNormalW;
  varying vec4 vLight;
  flat varying vec4 vTint;
  flat varying vec4 vStone;
  flat varying vec2 vKind;
  flat varying vec3 vGlow;
  varying vec4 vMirror;
  ${FINISH}
  ${SURROUNDINGS}

  // The photograph is laid on from the three sides, so no part needs unwrapping. Reading it is
  // the largest cost of the whole picture, so a side that hardly shows is left out, and only the
  // paving, which is seen at a low angle, uses the slower and sharper way of reading.
  vec4 side(vec2 at, vec2 dx, vec2 dy, float layer) {
    #ifdef GROUND
      return textureGrad(uStone, vec3(at, layer), dx, dy);
    #else
      float spread = sqrt(length(dx) * length(dy)) * STONE_PIXELS;
      return textureLod(uStone, vec3(at, layer), log2(max(spread, 1e-6)));
    #endif
  }

  vec4 photograph(float layer, vec3 at, vec3 facing, float away) {
    vec3 dx = dFdx(at), dy = dFdy(at);
    vec3 w = abs(facing);
    if (layer > 1.5) at = at.zxy, dx = dx.zxy, dy = dy.zxy, w = w.zxy;
    float main_ = max(w.x, max(w.y, w.z));
    float least = away > 14.0 ? 1.0 : 0.72;
    w *= step(main_ * least, w);
    w *= w * w;
    w *= w;
    vec4 sum = vec4(0.0);
    if (w.x > 0.0) sum += w.x * side(at.yz, dx.yz, dy.yz, layer);
    if (w.y > 0.0) sum += w.y * side(at.xz, dx.xz, dy.xz, layer);
    if (w.z > 0.0) sum += w.z * side(at.xy, dx.xy, dy.xy, layer);
    return sum / (w.x + w.y + w.z);
  }

  void main() {
    vec3 toEye = uEye - vWorld;
    float away = length(toEye);
    vec3 view = toEye / away;
    vec3 n = normalize(vNormalW);
    if (dot(n, view) < 0.0) n = reflect(n, view);

    vec3 base = vTint.rgb;
    float rough = vStone.z;
    if (vStone.x > -0.5) {
      vec4 photo = photograph(vStone.x, vLocal * vStone.y, normalize(vFace), away);
      float value = max(photo.r, max(photo.g, photo.b));
      base *= value - (value - photo.rgb) * vTint.w;
      rough = mix(vStone.z, vStone.w, clamp((photo.a - 0.2) / 0.7, 0.0, 1.0));
      // Broad weathering, so the repeat of the photograph does not show.
      float wear = textureLod(uStone, vec3(vLocal.xy * 0.045 + vLocal.z * 0.031, 0.0), 2.0).a;
      base *= mix(0.84, 1.08, clamp(wear * 1.6 - 0.3, 0.0, 1.0));
    }

    #ifdef GROUND
      vec3 stored = texture(uGround, vec2((vWorld.x + 44.0) / 88.0, (vWorld.y + 24.0) / 176.0)).rgb;
      vec3 light = stored * stored * 6.0;
      float open = 1.0;
      // Joints between the slabs are thinner than a pixel further away.
      if (vStone.x < -0.5 && vTint.r < 0.03 && vStone.z > 0.4) base = mix(base, vec3(0.30, 0.26, 0.24), smoothstep(3.0, 16.0, away));
    #else
      vec3 light = vLight.rgb * vLight.rgb * 8.0;
      float open = vLight.a;
      float clean = clamp((open - 0.25) / 0.6, 0.0, 1.0);
      float g = 1.0 - vKind.y;
      vec3 dirt = vec3(g * 1.25 + 0.1, g + 0.06, g * 0.72 + 0.03);
      if (vKind.y > 0.0) base *= mix(dirt, vec3(1.0), clean);
    #endif

    float facing = clamp(dot(n, view), 0.0, 1.0);
    vec3 bounce = reflect(-view, n);
    vec3 f0 = mix(vec3(0.04), base, vKind.x);
    float brightness = dot(light, vec3(0.3, 0.6, 0.1));
    vec3 around = surroundings(bounce, rough) * clamp(brightness * 2.2 + 0.25, 0.0, 1.0) * mix(0.35, 1.0, open);

    if (uMirrorOn > 0.5 && n.z > 0.97 && abs(vWorld.z - uMirrorHeight) < 0.03 && rough < 0.45) {
      vec2 at = vMirror.xy / vMirror.w;
      vec2 ripple = (textureLod(uStone, vec3(vWorld.xy * 0.21, 0.0), 1.0).ra - 0.5) * 0.012;
      float blur = 1.0 + rough * 9.0;
      vec3 seen = vec3(0.0);
      // Polished stone smears a reflection towards the viewer.
      for (int i = 0; i < 3; i++) {
        float step = (float(i) - 1.0) * rough * 0.08;
        seen += textureLod(uMirror, at + ripple + vec2(0.0, step), blur).rgb;
      }
      around = seen / 3.0;
    }

    vec3 color = base * (1.0 - vKind.x) * light;
    color += around * mirrorAmount(f0, rough, facing);
    if (vKind.x > 0.0) color += f0 * light * 0.35 * vKind.x;
    color += vGlow;
    gl_FragColor = finish(haze(color, away), 1.0);
  }
`

const worldVertex = (extra = '', body = '') => /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  ${extra}
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = vec3(world.x, -world.z, world.y);
    ${body}
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

export const plantVertex = worldVertex('varying vec3 vLight;', 'vLight = color.rgb;')
export const plantFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uEye;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying vec3 vLight;
  ${FINISH}
  void main() {
    vec4 leaf = texture(uMap, vUv, -1.2);
    // Keep the same leaf cover when the picture gets small in the distance.
    vec2 size = vUv * 2048.0;
    float level = max(0.0, 0.5 * log2(max(dot(dFdx(size), dFdx(size)), dot(dFdy(size), dFdy(size)))));
    float cover = leaf.a * (1.0 + level * 0.1);
    cover = clamp((cover - 0.5) / max(fwidth(cover), 0.0001) + 0.5, 0.0, 1.0);
    if (cover < 0.1) discard;
    vec3 light = vLight * vLight * 8.0;
    // Deepen the gaps between leaves, which small copies of the picture average away.
    vec3 around = textureLod(uMap, vUv, level + 2.5).rgb;
    float depth = dot(leaf.rgb, vec3(1.0)) / max(dot(around, vec3(1.0)), 0.02);
    leaf.rgb *= clamp(depth * depth, 0.35, 1.5);
    gl_FragColor = finish(haze(leaf.rgb * light * 1.2, distance(uEye, vWorld)), cover);
  }
`

export const lawnFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uGround;
  uniform vec3 uEye;
  varying vec3 vWorld;
  varying vec2 vUv;
  ${FINISH}
  void main() {
    vec3 grass = texture(uMap, vWorld.xy).rgb;
    float broad = texture(uMap, vWorld.xy * 0.061).g;
    vec3 stored = texture(uGround, vec2((vWorld.x + 44.0) / 88.0, (vWorld.y + 24.0) / 176.0)).rgb;
    vec3 color = grass * (0.75 + broad * 3.0) * stored * stored * 6.0;
    gl_FragColor = finish(haze(color, distance(uEye, vWorld)), 1.0);
  }
`

export const beltFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uEye;
  varying vec3 vWorld;
  varying vec2 vUv;
  ${FINISH}
  void main() {
    vec4 trees = texture(uMap, vUv);
    if (trees.a < 0.02) discard;
    gl_FragColor = finish(haze(trees.rgb * trees.rgb * 3.2, distance(uEye, vWorld) + 8.0), trees.a);
  }
`

export const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = vec3(position.x, -position.z, position.y);
    vec4 at = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = at.xyww;
  }
`
export const skyFragment = /* glsl */ `
  uniform sampler2D uClouds;
  varying vec3 vDir;
  ${FINISH}
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.z, 0.0);
    vec3 c = mix(vec3(1.0, 0.40, 0.30), vec3(0.86, 0.33, 0.40), clamp(h / 0.10, 0.0, 1.0));
    c = mix(c, vec3(0.36, 0.22, 0.50), clamp((h - 0.10) / 0.18, 0.0, 1.0));
    c = mix(c, vec3(0.13, 0.12, 0.38), clamp((h - 0.28) / 0.27, 0.0, 1.0));
    c = mix(c, vec3(0.06, 0.075, 0.26), clamp((h - 0.55) / 0.45, 0.0, 1.0));
    vec2 at = vec2(atan(d.x, d.y) / 6.2831853 + 0.5, asin(h) / 1.5707963);
    float cloud = mix(0.6, 1.7, textureLod(uClouds, at, 0.0).r);
    gl_FragColor = finish(c * cloud * 0.74, 1.0);
  }
`

export const waterVertex = worldVertex(
  'uniform mat4 uTextureMatrix;\n  varying vec4 vMirror;',
  'vMirror = uTextureMatrix * world;',
)
export const waterFragment = /* glsl */ `
  uniform sampler2D uMirror;
  uniform sampler2D uGround;
  uniform vec3 uEye;
  uniform float uTime;
  uniform float uMirrorOn;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying vec4 vMirror;
  ${FINISH}
  ${SURROUNDINGS}

  float wave(vec2 p, vec2 dir, float size, float speed) {
    return cos(dot(p, dir) * size + uTime * speed);
  }

  void main() {
    vec2 p = vWorld.xy;
    vec2 centre = vec2(sign(p.x) * 9.85, 11.0);
    vec2 out_ = p - centre;
    float r = length(out_);
    p += 0.12 * vec2(sin(p.y * 2.1 + uTime * 0.4), cos(p.x * 1.7 - uTime * 0.3));
    vec2 slope = vec2(0.8, 0.6) * wave(p, vec2(0.8, 0.6), 7.0, 1.3) * 0.35
      + vec2(-0.6, 0.8) * wave(p, vec2(-0.6, 0.8), 11.0, 1.9) * 0.3
      + vec2(0.2, -0.98) * wave(p, vec2(0.2, -0.98), 19.0, 2.6) * 0.22
      + vec2(-0.95, -0.3) * wave(p, vec2(-0.95, -0.3), 31.0, 3.4) * 0.16;
    // Rings from the falling jets.
    slope += out_ / max(r, 0.1) * cos(r * 14.0 - uTime * 7.0) * 0.9 * exp(-abs(r - 2.7) * 0.8);
    vec3 n = normalize(vec3(-slope * 0.055, 1.0));
    vec3 toEye = uEye - vWorld;
    float away = length(toEye);
    vec3 view = toEye / away;
    float facing = clamp(dot(n, view), 0.0, 1.0);
    vec3 seen = surroundings(reflect(-view, n), 0.05);
    if (uMirrorOn > 0.5) seen = textureLod(uMirror, vMirror.xy / vMirror.w + n.xy * vec2(0.55, 0.9), 0.6).rgb;
    float mirror = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
    vec3 stored = texture(uGround, vec2((vWorld.x + 44.0) / 88.0, (vWorld.y + 24.0) / 176.0)).rgb;
    vec3 deep = vec3(0.02, 0.05, 0.06) * stored * stored * 6.0;
    gl_FragColor = finish(haze(deep + seen * mirror * 1.5, away), 1.0);
  }
`

/** Each drop follows a thrown arc: start point, sideways speed, rise, and its own delay. */
export const sprayVertex = /* glsl */ `
  attribute vec4 aThrow;
  attribute vec2 aLife;
  uniform float uTime;
  uniform float uPixel;
  varying float vFade;
  void main() {
    float t = fract(uTime / aLife.x + aLife.y);
    vec3 p = position + vec3(aThrow.xy * t, aThrow.z * t * (1.0 - t) + aThrow.w * t);
    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 at = viewMatrix * world;
    vFade = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.85, t);
    gl_Position = projectionMatrix * at;
    gl_PointSize = clamp(uPixel * 0.032 / -at.z, 1.5, 12.0);
  }
`
export const sprayFragment = /* glsl */ `
  varying float vFade;
  ${FINISH}
  void main() {
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = finish(vec3(1.0, 0.86, 0.80), smoothstep(0.5, 0.0, d) * vFade * 0.6);
  }
`

/** A soft halo around each lamp, in place of a costly glow filter over the whole picture. */
export const haloVertex = /* glsl */ `
  attribute float aSize;
  uniform float uPixel;
  uniform vec3 uEye;
  varying float vSee;
  void main() {
    vec4 at = viewMatrix * modelMatrix * vec4(position, 1.0);
    at.z += aSize * 0.35;
    vSee = 1.0 / (1.0 + -at.z * 0.012);
    gl_Position = projectionMatrix * at;
    gl_PointSize = clamp(uPixel * aSize * 1.9 / -at.z, 2.0, 420.0);
  }
`
export const haloFragment = /* glsl */ `
  varying float vSee;
  uniform float uLinear;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = pow(max(0.0, 1.0 - d), 2.6) * 0.30 * vSee;
    gl_FragColor = vec4(vec3(1.0, 0.72, 0.42) * glow * (uLinear > 0.5 ? 0.0 : 1.0), 1.0);
  }
`

export const pictureFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uBright;
  uniform float uLinear;
  varying vec2 vUv;
  void main() {
    vec3 c = texture(uMap, vUv).rgb * uBright;
    gl_FragColor = vec4(uLinear > 0.5 ? c * c : c, 1.0);
  }
`
export const pictureVertex = worldVertex()
