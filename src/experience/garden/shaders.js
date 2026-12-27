// The garden's light is calculated in Blender and stored in the models, so nothing here is a
// live light. All positions are in Blender's axes: x across, y from the gate to the stage, z up.

/** Haze that grows with distance, then the same colour response as the Blender pictures. */
const FINISH = /* glsl */ `
  uniform highp sampler3D uLut;
  uniform float uExposure;
  uniform float uLinear;

  vec3 haze(vec3 color, float distance) {
    float amount = 0.16 * clamp((distance - 20.0) / 120.0, 0.0, 1.0);
    return mix(color, vec3(0.80, 0.48, 0.36), amount);
  }

  vec4 finish(vec3 color, float alpha) {
    if (uLinear > 0.5) return vec4(min(color, vec3(24.0)), alpha);
    vec3 stops = log2(max(color * uExposure, vec3(1e-6)) / 0.18);
    vec3 at = clamp((stops + 10.0) / 16.5, 0.0, 1.0);
    vec3 shown = texture(uLut, (at * 32.0 + 0.5) / 33.0).rgb;
    // The warmth and depth of the owner's pictures
    float grey = dot(shown, vec3(0.30, 0.59, 0.11));
    shown = mix(vec3(grey), shown, 1.10);
    shown = clamp(shown * vec3(1.01, 0.995, 0.955), 0.0, 1.0);
    shown = mix(shown, shown * shown * (3.0 - 2.0 * shown), 0.55);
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

/** Light on the ground, stored as one picture that covers x -30 to 30 and y -20 to 68. */
const GROUND_LIGHT = /* glsl */ `
  uniform sampler2D uGround;
  vec3 groundLight(vec2 at) {
    vec3 stored = texture(uGround, vec2((at.x + 30.0) / 60.0, (at.y + 20.0) / 88.0)).rgb;
    return stored * stored * 6.0;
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
  ${GROUND_LIGHT}

  /** Large paving slabs: a thin joint, and each slab a little lighter or darker. */
  float slabs(vec2 at, inout float rough) {
    vec2 size = vec2(1.6, 0.8);
    float soft = max(length(fwidth(at)), 0.0015);
    at.x += step(1.0, mod(at.y / size.y, 2.0)) * size.x * 0.5;
    vec2 cell = floor(at / size);
    vec2 edge = min(fract(at / size), 1.0 - fract(at / size)) * size;
    float joint = 1.0 - smoothstep(0.004, 0.004 + soft, min(edge.x, edge.y));
    joint *= clamp(0.008 / soft, 0.0, 1.0);
    float own = fract(sin(dot(cell, vec2(41.3, 289.1))) * 4758.5453);
    rough = mix(rough + (own - 0.5) * 0.05, 0.8, joint);
    return mix(0.90 + own * 0.18, 0.42, joint);
  }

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
      vec3 light = groundLight(vWorld.xy);
      float open = 1.0;
      if (vStone.x > -0.5) base *= slabs(vWorld.xy, rough);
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

export const pictureVertex = worldVertex()

/** Points a card's own axes from its normal and roll. */
const CARD_AXES = /* glsl */ `
  void axes(vec3 n, float roll, out vec3 u, out vec3 v) {
    vec3 a = abs(n.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    vec3 s = normalize(cross(n, a));
    vec3 t = cross(n, s);
    u = s * cos(roll) + t * sin(roll);
    v = t * cos(roll) - s * sin(roll);
  }
`

/** Leaf clusters, hanging strands and far flowers: one bent card each, repeated many times. */
export const cardVertex = /* glsl */ `
  attribute vec3 aAt;
  attribute vec4 aKind; // kind, roll, size, tint
  attribute vec3 aFacing;
  attribute vec3 aFront;
  attribute vec3 aUpper;
  uniform vec3 uEye;
  uniform float uTime;
  uniform float uGrow;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying vec3 vLight;
  varying vec3 vPale;
  varying vec3 vDeep;
  ${CARD_AXES}

  void main() {
    float kind = floor(aKind.x * 255.0 + 0.5);
    float size = aKind.z * 2.8333;
    vec3 at = aAt * 65.534;
    vec3 n = normalize(aFacing);
    vec2 p = position.xy;
    float cell = kind;
    vec2 inner = p * 0.985 * 0.5 + 0.5;
    vec3 world;
    vPale = vDeep = vec3(-1.0);
    float upward = clamp(n.z * 0.5 + 0.5 + p.y * 0.2, 0.0, 1.0);
    if (kind > 5.5 && kind < 8.5) {
      // A strand hangs from its top and always turns its broad side to the visitor.
      vec2 to = normalize(uEye.xy - at.xy + vec2(0.001));
      vec3 side = vec3(-to.y, to.x, 0.0) * (aKind.y > 0.5 ? 1.0 : -1.0);
      float down = 0.5 - p.y * 0.5;
      float sway = sin(uTime * 0.9 + at.x * 1.7 + at.y) * 0.035 * down * down * size;
      world = at + side * (p.x * size * 0.27 + sway) - vec3(0.0, 0.0, down * size * 1.05 - 0.04);
      float right = kind > 6.5 && kind < 7.5 ? 1.0 : 0.0;
      if (kind < 6.5 && aKind.y > 0.62) { cell = 7.0; right = 1.0; }
      if (kind > 6.5 && kind < 7.5) cell = 6.0;
      if (kind > 7.5) { cell = 7.0; right = 0.0; }
      inner = vec2((p.x * 0.97 * 0.5 + 0.5 + right) * 0.5, p.y * 0.985 * 0.5 + 0.5);
      upward = 0.35;
    } else {
      vec3 u, v;
      if (kind > 8.5) {
        cell = kind > 10.5 && kind < 11.5 ? 9.0 : 8.0;
        n = normalize(uEye - at);
        vPale = kind < 9.5 ? vec3(0.95, 0.40, 0.50) : kind < 10.5 ? vec3(0.98, 0.88, 0.68) : kind < 11.5 ? vec3(0.88, 0.47, 0.64) : vec3(0.98, 0.66, 0.60);
        vDeep = kind < 9.5 ? vec3(0.50, 0.07, 0.15) : kind < 10.5 ? vec3(0.62, 0.44, 0.22) : kind < 11.5 ? vec3(0.40, 0.10, 0.24) : vec3(0.66, 0.30, 0.30);
        size *= 1.12;
      } else {
        size *= uGrow;
        if (kind < 0.5 && aKind.y > 0.5) cell = 10.0;
        if (kind > 0.5 && kind < 2.5 && aKind.y > 0.6) cell = 11.0;
        // Far leaves lean towards the visitor, so a tree top is never seen edge-on.
        vec3 to = uEye - at;
        n = normalize(n + normalize(to) * mix(0.15, 1.1, smoothstep(4.0, 16.0, length(to))));
      }
      axes(n, aKind.y * 6.2831853, u, v);
      float bend = 1.0 - dot(p, p) * 0.5;
      world = at + (u * p.x + v * p.y) * size * 0.5 + n * bend * size * 0.13;
      world += vec3(sin(uTime * 0.8 + at.y * 0.9 + at.x), 0.0, sin(uTime * 1.1 + at.x)) * 0.006 * size;
      if (kind > 8.5) upward = 0.5 + p.y * 0.4;
    }
    vUv = (vec2(mod(cell, 4.0), 2.0 - floor(cell / 4.0)) + inner) / vec2(4.0, 3.0);
    vLight = mix(aFront * aFront, aUpper * aUpper, upward) * 8.0 * aKind.w * 1.9922;
    vWorld = world;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  }
`
export const cardFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uEye;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying vec3 vLight;
  varying vec3 vPale;
  varying vec3 vDeep;
  ${FINISH}
  void main() {
    vec4 leaf = texture(uMap, vUv, -1.0);
    // Keep the same leaf cover when the picture gets small in the distance.
    vec2 size = vUv * vec2(2048.0, 1536.0);
    float level = max(0.0, 0.5 * log2(max(dot(dFdx(size), dFdx(size)), dot(dFdy(size), dFdy(size)))));
    float cover = leaf.a * (1.0 + level * 0.12);
    cover = clamp((cover - 0.5) / max(fwidth(cover), 0.0001) + 0.5, 0.0, 1.0);
    if (cover < 0.1) discard;
    vec3 base = leaf.rgb;
    if (vPale.r < 0.0 && leaf.b > 0.45) base *= vec3(0.92, 0.80, 0.66);
    // Leaves are a deeper, cooler green than the photographs, as in the owner's pictures.
    base *= mix(vec3(1.0), vec3(0.62, 0.84, 0.82), smoothstep(1.3, 2.0, leaf.g / max(leaf.b, 0.02)));
    if (vPale.r > 0.0) base = mix(vDeep, vPale, smoothstep(0.12, 0.72, leaf.g));
    gl_FragColor = finish(haze(base * vLight, distance(uEye, vWorld)), cover);
  }
`

/** Flower heads near the visitor, with real petals. */
export const bloomVertex = /* glsl */ `
  attribute float aShade;
  attribute vec3 aAt;
  attribute vec4 aKind;
  attribute vec3 aFacing;
  attribute vec3 aFront;
  attribute vec3 aUpper;
  varying vec3 vWorld;
  varying vec3 vColor;
  ${CARD_AXES}
  void main() {
    float kind = floor(aKind.x * 255.0 + 0.5);
    float size = aKind.z * 2.8333;
    vec3 n = normalize(aFacing), u, v;
    axes(n, aKind.y * 6.2831853, u, v);
    vWorld = aAt * 65.534 + (u * position.x + v * position.y + n * position.z) * size;
    vec3 facing = normalize(u * normal.x + v * normal.y + n * normal.z);
    vec3 pale = kind < 9.5 ? vec3(0.95, 0.40, 0.50) : kind < 10.5 ? vec3(0.98, 0.88, 0.68) : kind < 11.5 ? vec3(0.88, 0.47, 0.64) : vec3(0.98, 0.66, 0.60);
    vec3 deep = kind < 9.5 ? vec3(0.50, 0.07, 0.15) : kind < 10.5 ? vec3(0.62, 0.44, 0.22) : kind < 11.5 ? vec3(0.40, 0.10, 0.24) : vec3(0.66, 0.30, 0.30);
    vec3 light = mix(aFront * aFront, aUpper * aUpper, clamp(facing.z * 0.5 + 0.5, 0.0, 1.0)) * 8.0;
    light *= 0.82 + 0.28 * abs(dot(facing, n));
    vColor = mix(deep, pale, smoothstep(0.1, 0.9, aShade)) * mix(0.42, 1.0, aShade) * light * aKind.w * 1.9922;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vWorld, 1.0);
  }
`
export const bloomFragment = /* glsl */ `
  uniform vec3 uEye;
  varying vec3 vWorld;
  varying vec3 vColor;
  ${FINISH}
  void main() {
    gl_FragColor = finish(haze(vColor, distance(uEye, vWorld)), 1.0);
  }
`

export const lawnFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uEye;
  varying vec3 vWorld;
  varying vec2 vUv;
  ${FINISH}
  ${GROUND_LIGHT}
  void main() {
    vec2 oval = (vWorld.xy - vec2(0.0, 31.0)) / vec2(13.68, 12.68);
    if (dot(oval, oval) > 1.0) discard;
    vec3 grass = texture(uMap, vWorld.xy * 1.9).rgb * 0.62 + texture(uMap, vWorld.yx * 0.83).rgb * 0.38;
    float broad = texture(uMap, vWorld.xy * 0.061, 5.0).g; // soft patches only, never single blades
    vec3 color = grass * vec3(1.62, 1.35, 0.60) * (0.75 + broad * 3.0) * groundLight(vWorld.xy) * 1.35;
    gl_FragColor = finish(haze(color, distance(uEye, vWorld)), 1.0);
  }
`

/** Grass blades around the visitor. The same patch moves along with them. */
export const grassVertex = /* glsl */ `
  attribute vec3 aSeed; // place in the patch, own value
  uniform vec3 uEye;
  uniform float uTime;
  uniform float uPatch;
  varying vec3 vWorld;
  varying float vUp;
  varying float vOwn;
  void main() {
    vec2 at = aSeed.xy * uPatch;
    at = uEye.xy + mod(at - uEye.xy + uPatch * 0.5, uPatch) - uPatch * 0.5;
    vec2 oval = (at - vec2(0.0, 31.0)) / vec2(13.62, 12.62);
    float away = distance(at, uEye.xy);
    float keep = step(dot(oval, oval), 1.0) * smoothstep(uPatch * 0.5, uPatch * 0.32, away);
    float turn = aSeed.z * 40.0;
    float tall = (0.030 + 0.028 * fract(aSeed.z * 7.3)) * keep;
    vec3 p = vec3(cos(turn), sin(turn), 0.0) * position.x * (1.0 + away * 0.10);
    vec2 lean = vec2(cos(turn * 1.7), sin(turn * 1.7)) * (0.35 + 0.3 * fract(aSeed.z * 3.1));
    lean += 0.12 * sin(uTime * 1.6 + at.x * 1.3 + at.y * 0.8);
    p.xy += lean * position.y * position.y * tall;
    p.z = position.y * tall + 0.012;
    vWorld = vec3(at, 0.0) + p * step(0.001, keep);
    vUp = position.y;
    vOwn = fract(aSeed.z * 11.7);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vWorld, 1.0);
  }
`
export const grassFragment = /* glsl */ `
  varying vec3 vWorld;
  varying float vUp;
  varying float vOwn;
  uniform vec3 uEye;
  ${FINISH}
  ${GROUND_LIGHT}
  void main() {
    vec3 blade = mix(vec3(0.052, 0.10, 0.014), vec3(0.20, 0.29, 0.052), vUp) * (0.75 + 0.5 * vOwn);
    gl_FragColor = finish(haze(blade * groundLight(vWorld.xy) * 1.25, distance(uEye, vWorld)), 1.0);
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
    // Screen colours, taken from the sunset in the owner's pictures
    vec3 c = mix(vec3(1.0, 0.83, 0.64), vec3(0.99, 0.80, 0.72), clamp(h / 0.12, 0.0, 1.0));
    c = mix(c, vec3(0.91, 0.75, 0.79), clamp((h - 0.12) / 0.2, 0.0, 1.0));
    c = mix(c, vec3(0.77, 0.69, 0.82), clamp((h - 0.32) / 0.3, 0.0, 1.0));
    c = mix(c, vec3(0.62, 0.62, 0.80), clamp((h - 0.62) / 0.38, 0.0, 1.0));
    vec2 at = vec2(atan(d.x, d.y) / 6.2831853 + 0.5, asin(h) / 1.5707963);
    float cloud = smoothstep(0.38, 0.86, textureLod(uClouds, at, 0.0).r) * smoothstep(0.0, 0.08, h);
    c = mix(c * vec3(0.93, 0.90, 0.95), mix(c, vec3(1.0, 0.86, 0.80), 0.62), cloud);
    // The sun has just gone down behind the gate, on the left.
    c += vec3(0.10, 0.06, 0.0) * pow(max(0.0, dot(d, normalize(vec3(-0.64, -0.76, 0.05)))), 3.0);
    if (uLinear > 0.5) c = c * c * 0.9;
    float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    gl_FragColor = vec4(c + (noise - 0.5) / 255.0, 1.0);
  }
`

/** A soft halo around each lamp, in place of a costly glow filter over the whole picture. */
export const haloVertex = /* glsl */ `
  attribute float aSize;
  uniform float uPixel;
  uniform float uTime;
  varying float vSee;
  void main() {
    vec4 at = viewMatrix * modelMatrix * vec4(position, 1.0);
    at.z += aSize * 0.35;
    float twinkle = aSize < 0.15 ? 0.8 + 0.3 * sin(uTime * 1.3 + position.x * 9.0 + position.y * 7.0) : 1.0;
    vSee = twinkle / (1.0 + -at.z * 0.012);
    gl_Position = projectionMatrix * at;
    gl_PointSize = clamp(uPixel * aSize * 1.9 / -at.z, 2.0, 420.0);
  }
`
export const haloFragment = /* glsl */ `
  varying float vSee;
  uniform float uLinear;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = (pow(max(0.0, 1.0 - d), 2.6) * 0.26 + smoothstep(0.22, 0.0, d) * 0.5) * vSee;
    gl_FragColor = vec4(vec3(1.0, 0.72, 0.42) * glow * (uLinear > 0.5 ? 0.0 : 1.0), 1.0);
  }
`

/** The LED screen: a picture or video, or slow silk waves while nothing is chosen. */
export const screenFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uShow;
  uniform float uTime;
  uniform float uLinear;
  varying vec2 vUv;
  void main() {
    vec2 p = vec2(vUv.x * 1.8, vUv.y);
    float t = uTime * 0.12;
    vec3 c = mix(vec3(0.80, 0.60, 0.62), vec3(0.96, 0.83, 0.79), smoothstep(0.0, 1.0, vUv.y + 0.25 * sin(p.x * 2.0 + t)));
    for (int i = 0; i < 5; i++) {
      float f = float(i);
      float y = 0.16 + f * 0.13 + 0.17 * sin(p.x * (1.5 + f * 0.17) + t * (1.0 + f * 0.2) + f * 0.9) * (1.0 - 0.35 * vUv.x);
      float d = vUv.y - y;
      c = mix(c, c * vec3(0.90, 0.78, 0.78) + vec3(0.05, 0.02, 0.02), smoothstep(0.01, -0.22, d) * 0.55);
      c += vec3(1.0, 0.78, 0.48) * (0.0016 / (abs(d) + 0.0035)) * (0.5 + 0.5 * sin(p.x * 1.3 + f * 1.4 + t * 2.0));
    }
    vec4 shown = texture(uMap, vUv);
    c = mix(min(c, vec3(1.0)), shown.rgb, uShow);
    gl_FragColor = vec4(uLinear > 0.5 ? c * c : c, 1.0);
  }
`
