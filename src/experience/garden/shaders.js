// The garden's light is calculated in Blender and stored in the models, so nothing here is a
// live light. All positions are in Blender's axes: x across, y from the gate to the stage, z up.

/** Haze that grows with distance, then the same colour response as the Blender pictures. */
const FINISH = /* glsl */ `
  uniform highp sampler3D uLut;
  uniform float uExposure;
  uniform float uLinear;

  vec3 haze(vec3 color, float distance) {
    float amount = 0.16 * clamp((distance - 20.0) / 120.0, 0.0, 1.0);
    return mix(color, vec3(0.74, 0.50, 0.42), amount);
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
  attribute vec3 _dir;
  uniform sampler2D uTable;
  uniform mat4 uTextureMatrix;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vFace;
  varying vec3 vNormalW;
  varying vec4 vLight;
  flat varying vec4 vTint;
  flat varying vec4 vStone;
  flat varying vec3 vKind;
  flat varying vec3 vGlow;
  flat varying mat3 vTurn;
  varying vec3 vToLight;
  varying vec4 vMirror;

  void main() {
    int id = int(_mat + 0.5);
    vTint = texelFetch(uTable, ivec2(id, 0), 0);
    vStone = texelFetch(uTable, ivec2(id, 1), 0);
    vKind = texelFetch(uTable, ivec2(id, 2), 0).xyz;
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
    // Turns the model's own directions into the garden's (Blender's axes)
    mat3 t = mat3(normalize(place[0].xyz), normalize(place[1].xyz), normalize(place[2].xyz));
    vTurn = mat3(1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, -1.0, 0.0) * t;
    vToLight = vTurn * _dir * 4.0;
    vMirror = uTextureMatrix * world;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`.replace('attribute float _mat;', 'attribute float _mat;\n  uniform mat4 uLocal;\n  #define LOCAL uLocal')

export const solidFragment = /* glsl */ `
  precision highp sampler2DArray;
  uniform sampler2DArray uStone;
  uniform sampler2DArray uRelief;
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
  flat varying vec3 vKind;
  flat varying vec3 vGlow;
  flat varying mat3 vTurn;
  varying vec3 vToLight;
  varying vec4 vMirror;
  ${FINISH}
  ${SURROUNDINGS}
  ${GROUND_LIGHT}

  /** Average roughness of each photographed layer, in the order of LAYERS */
  const float LAYER_ROUGH[7] = float[7](0.51, 0.92, 0.53, 0.72, 0.58, 0.88, 0.49);

  // The photograph is laid on from the three sides, so no part needs unwrapping. Reading it is
  // the largest cost of the whole picture, so a side that hardly shows is left out, and only the
  // paving, which is seen at a low angle, uses the slower and sharper way of reading.
  vec4 side(vec2 at, vec2 dx, vec2 dy, float layer, vec3 across, vec3 upward, float amount, inout vec3 slope) {
    #ifdef GROUND
      if (amount > 0.0) {
        vec2 lean = textureGrad(uRelief, vec3(at, layer), dx, dy).rg * 2.0 - 1.0;
        slope += (across * lean.x - upward * lean.y) * amount;
      }
      return textureGrad(uStone, vec3(at, layer), dx, dy);
    #else
      float spread = sqrt(length(dx) * length(dy)) * float(textureSize(uStone, 0).x);
      float level = log2(max(spread, 1e-6));
      if (amount > 0.0) {
        vec2 lean = textureLod(uRelief, vec3(at, layer), level).rg * 2.0 - 1.0;
        slope += (across * lean.x - upward * lean.y) * amount;
      }
      return textureLod(uStone, vec3(at, layer), level);
    #endif
  }

  vec4 photograph(float layer, float along, vec3 at, vec3 facing, float away, out vec3 slope) {
    vec3 dx = dFdx(at), dy = dFdy(at);
    vec3 w = abs(facing);
    mat3 axes = mat3(1.0);
    if (along > 0.5) {
      at = at.zxy, dx = dx.zxy, dy = dy.zxy, w = w.zxy;
      axes = mat3(vec3(0.0, 0.0, 1.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0));
    }
    float main_ = max(w.x, max(w.y, w.z));
    float least = away > 14.0 ? 1.0 : 0.72;
    w *= step(main_ * least, w);
    w *= w * w;
    w *= w;
    w /= w.x + w.y + w.z;
    vec4 sum = vec4(0.0);
    slope = vec3(0.0);
    // Relief is only felt close by; further away the light on the shape itself is enough.
    float felt = 1.0 - smoothstep(12.0, 20.0, away);
    if (w.x > 0.0) sum += w.x * side(at.yz, dx.yz, dy.yz, layer, axes[1], axes[2], w.x * felt, slope);
    if (w.y > 0.0) sum += w.y * side(at.xz, dx.xz, dy.xz, layer, axes[0], axes[2], w.y * felt, slope);
    if (w.z > 0.0) sum += w.z * side(at.xy, dx.xy, dy.xy, layer, axes[0], axes[1], w.z * felt, slope);
    return sum;
  }

  void main() {
    vec3 toEye = uEye - vWorld;
    float away = length(toEye);
    vec3 view = toEye / away;
    vec3 smooth_ = normalize(vNormalW);
    float flip = dot(smooth_, view) < 0.0 ? -1.0 : 1.0;
    vec3 n = smooth_;

    vec3 base = vTint.rgb;
    float rough = vStone.z;
    if (vStone.x > -0.5) {
      vec3 slope;
      vec4 photo = photograph(vStone.x, vKind.z, vLocal * vStone.y, normalize(vFace), away, slope);
      n = normalize(n + vTurn * slope);
      float value = max(photo.r, max(photo.g, photo.b));
      base *= value - (value - photo.rgb) * vTint.w;
      rough = mix(vStone.z, vStone.w, clamp((photo.a - LAYER_ROUGH[int(vStone.x + 0.5)]) * 2.2 + 0.45, 0.0, 1.0));
      // Broad weathering, so the repeat of the photograph does not show.
      float wear = textureLod(uStone, vec3(vLocal.xy * 0.045 + vLocal.z * 0.031, 1.0), 3.0).g;
      wear = clamp((wear - 0.42) * 6.0 + 0.5, 0.0, 1.0);
      base *= mix(0.86, 1.07, wear);
      rough = min(1.0, rough * mix(1.14, 0.9, wear));
    }

    #ifdef GROUND
      vec3 light = groundLight(vWorld.xy);
      float open = 1.0;
    #else
      vec3 light = vLight.rgb * vLight.rgb * 8.0;
      // The models also store where the light comes from, so relief has a bright and a dark side.
      light *= clamp(1.0 + dot(vToLight, (n - smooth_) * flip), 0.2, 2.6);
      float open = vLight.a;
      float clean = clamp((open - 0.25) / 0.6, 0.0, 1.0);
      float g = 1.0 - vKind.y;
      vec3 dirt = vec3(g * 1.25 + 0.1, g + 0.06, g * 0.72 + 0.03);
      if (vKind.y > 0.0) base *= mix(dirt, vec3(1.0), clean);
    #endif

    n *= flip;
    float facing = clamp(dot(n, view), 0.0, 1.0);
    vec3 bounce = reflect(-view, n);
    vec3 f0 = mix(vec3(0.04), base, vKind.x);
    float brightness = dot(light, vec3(0.3, 0.6, 0.1));
    vec3 around = surroundings(bounce, rough) * clamp(brightness * 2.2 + 0.25, 0.0, 1.0) * mix(0.35, 1.0, open);

    if (uMirrorOn > 0.5 && smooth_.z > 0.97 && abs(vWorld.z - uMirrorHeight) < 0.03 && rough < 0.45) {
      vec2 at = vMirror.xy / vMirror.w;
      vec2 ripple = (textureLod(uStone, vec3(vWorld.xy * 0.21, 1.0), 2.0).rg - 0.45) * 0.02 + (n.xy - smooth_.xy) * 0.10;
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

/** Petal colours, pale at the edge and deep at the base, for peony, cream, hydrangea and blush. */
const PETALS = /* glsl */ `
  vec3 paleOf(float kind) {
    return kind < 9.5 ? vec3(0.88, 0.40, 0.49) : kind < 10.5 ? vec3(0.90, 0.80, 0.62) : kind < 11.5 ? vec3(0.84, 0.50, 0.66) : vec3(0.92, 0.62, 0.58);
  }
  vec3 deepOf(float kind) {
    return kind < 9.5 ? vec3(0.50, 0.07, 0.15) : kind < 10.5 ? vec3(0.62, 0.42, 0.20) : kind < 11.5 ? vec3(0.40, 0.12, 0.27) : vec3(0.68, 0.27, 0.27);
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
  varying vec3 vFront;
  varying vec3 vUpper;
  varying vec3 vPale;
  varying vec3 vDeep;
  varying vec3 vU;
  varying vec3 vV;
  varying vec3 vN;
  varying vec3 vOut;
  varying vec3 vHue;
  ${CARD_AXES}
  ${PETALS}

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
    vec3 u, v;
    vOut = n;
    vHue = mix(vec3(0.88, 1.0, 0.86), vec3(1.16, 1.0, 0.82), fract(aKind.y * 7.3));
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
      u = side * sign(dot(cross(side, vec3(0.0, 0.0, 1.0)), vec3(to, 0.0)));
      v = vec3(0.0, 0.0, 1.0);
      n = vec3(to, 0.0);
      vHue *= 1.7; // thin hanging leaves let the evening light through
    } else {
      if (kind > 8.5) {
        bool half_ = aKind.y > 0.5;
        cell = kind < 9.5 ? (half_ ? 13.0 : 8.0) : kind < 10.5 ? (half_ ? 8.0 : 12.0) : kind < 11.5 ? 9.0 : (half_ ? 13.0 : 12.0);
        n = normalize(uEye - at);
        vPale = paleOf(kind);
        vDeep = deepOf(kind);
        size *= 1.12;
      } else {
        size *= uGrow;
        if (kind < 0.5 && aKind.y > 0.5) cell = 10.0;
        if (kind > 0.5 && kind < 1.5 && aKind.y > 0.5) cell = 15.0;
        if (kind > 1.5 && kind < 2.5) {
          float pick = fract(aKind.y * 9.7);
          cell = pick > 0.8 ? 14.0 : pick > 0.62 ? 11.0 : pick > 0.45 ? 2.0 : pick > 0.22 ? 10.0 : 0.0;
        }
        // Far leaves lean towards the visitor, so a tree top is never seen edge-on.
        vec3 to = uEye - at;
        n = normalize(n + normalize(to) * mix(0.15, 1.1, smoothstep(4.0, 16.0, length(to))));
      }
      axes(n, aKind.y * 6.2831853, u, v);
      float bend = 1.0 - dot(p, p) * 0.5;
      world = at + (u * p.x + v * p.y) * size * 0.5 + n * bend * size * 0.13;
      world += vec3(sin(uTime * 0.8 + at.y * 0.9 + at.x), 0.0, sin(uTime * 1.1 + at.x)) * 0.006 * size;
    }
    vUv = (vec2(mod(cell, 4.0), 3.0 - floor(cell / 4.0)) + inner) / 4.0;
    vFront = aFront * aFront * 8.0 * aKind.w * 1.9922;
    vUpper = aUpper * aUpper * 8.0 * aKind.w * 1.9922;
    vU = u;
    vV = v;
    vN = n * (dot(n, uEye - at) < 0.0 ? -1.0 : 1.0);
    vWorld = world;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  }
`
export const cardFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uLeafRelief;
  uniform vec3 uEye;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying vec3 vFront;
  varying vec3 vUpper;
  varying vec3 vPale;
  varying vec3 vDeep;
  varying vec3 vU;
  varying vec3 vV;
  varying vec3 vN;
  varying vec3 vOut;
  varying vec3 vHue;
  ${FINISH}
  ${SURROUNDINGS}
  void main() {
    vec4 leaf = texture(uMap, vUv, -0.7);
    // Keep the same leaf cover when the picture gets small in the distance.
    vec2 size = vUv * vec2(textureSize(uMap, 0));
    float level = max(0.0, 0.5 * log2(max(dot(dFdx(size), dFdx(size)), dot(dFdy(size), dFdy(size)))));
    float cover = leaf.a * (1.0 + level * 0.12);
    cover = clamp((cover - 0.5) / max(fwidth(cover), 0.0001) + 0.5, 0.0, 1.0);
    if (cover < 0.1) discard;

    // Every leaf and petal faces its own way, so it takes its own light.
    vec3 lean = texture(uLeafRelief, vUv).xyz;
    vec3 n = normalize(vU * (lean.x * 2.0 - 1.0) + vV * (lean.y * 2.0 - 1.0) + vN * (lean.z + 0.05));
    vec3 light = mix(vFront, vUpper, clamp(n.z * 0.6 + 0.4, 0.0, 1.0));
    float open = dot(n, normalize(vOut + vec3(0.0, 0.0, 0.35)));
    light *= mix(0.38, 1.22, clamp(open * 0.5 + 0.5, 0.0, 1.0));

    vec3 base = leaf.rgb;
    float shine = 0.0;
    if (vPale.r > 0.0) {
      float up = smoothstep(0.02, 0.62, leaf.g);
      base = mix(vDeep, vPale, up) * mix(0.45, 1.0, up);
    } else if (leaf.g > leaf.r * 0.98) {
      base *= vHue;
      shine = 1.0;
      // Light also comes through thin leaves, and turns yellow on its way.
      light += (vFront + vUpper) * vec3(0.10, 0.12, 0.01) * (1.0 - clamp(open, 0.0, 1.0));
    }
    vec3 toEye = uEye - vWorld;
    float away = length(toEye);
    vec3 color = base * light;
    if (shine > 0.0 && away < 18.0) {
      vec3 view = toEye / away;
      float edge = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 5.0);
      color += surroundings(reflect(-view, n), 0.42) * (0.035 + 0.25 * edge) * clamp(dot(light, vec3(0.6, 1.0, 0.3)), 0.0, 0.8);
    }
    gl_FragColor = finish(haze(color, away), cover);
  }
`

/** Flower heads near the visitor, with real petals. */
export const bloomVertex = /* glsl */ `
  attribute vec2 aShade; // petal colour, closeness shade
  attribute vec3 aAt;
  attribute vec4 aKind;
  attribute vec3 aFacing;
  attribute vec3 aFront;
  attribute vec3 aUpper;
  varying vec3 vWorld;
  varying vec3 vColor;
  ${CARD_AXES}
  ${PETALS}
  void main() {
    float kind = floor(aKind.x * 255.0 + 0.5);
    float size = aKind.z * 2.8333;
    vec3 n = normalize(aFacing), u, v;
    axes(n, aKind.y * 6.2831853, u, v);
    vWorld = aAt * 65.534 + (u * position.x + v * position.y + n * position.z) * size;
    vec3 facing = normalize(u * normal.x + v * normal.y + n * normal.z);
    vec3 light = mix(aFront * aFront, aUpper * aUpper, clamp(facing.z * 0.6 + 0.4, 0.0, 1.0)) * 8.0;
    light *= mix(0.42, 1.2, abs(dot(facing, n)) * 0.6 + 0.4);
    float up = smoothstep(0.02, 0.85, aShade.x);
    // Light that has passed a petal is warmer, so the folds glow instead of turning grey.
    vec3 fold = pow(vec3(aShade.y), vec3(0.75, 1.15, 1.05));
    vColor = mix(deepOf(kind), paleOf(kind), up) * mix(0.55, 1.0, up) * fold * light * aKind.w * 1.9922;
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

/** Soft patches of lighter, drier and darker grass, the same for the turf and its blades. */
const LAWN_TONE = /* glsl */ `
  float lawnWave(vec2 p) {
    return sin(p.x * 0.9 + 1.3 * sin(p.y * 0.55)) * sin(p.y * 1.15 + 1.1 * sin(p.x * 0.7 + 2.0));
  }
  vec3 lawnTone(sampler2D turf, vec2 p) {
    float near = texture(turf, p * 0.09, 4.0).g * 8.0 - 0.5;
    float patchy = 0.5 + 0.3 * lawnWave(p * 0.8) + 0.2 * lawnWave(p.yx * 2.3 + 4.0);
    return mix(vec3(0.62, 0.78, 0.72), vec3(1.42, 1.2, 0.9), clamp(patchy * 0.75 + near * 0.25, 0.0, 1.0));
  }
`

export const lawnFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uEye;
  varying vec3 vWorld;
  varying vec2 vUv;
  ${FINISH}
  ${GROUND_LIGHT}
  ${LAWN_TONE}
  void main() {
    vec2 oval = (vWorld.xy - vec2(0.0, 31.0)) / vec2(13.68, 12.68);
    if (dot(oval, oval) > 1.0) discard;
    // Two sizes of the same turf, turned against each other, so the pattern never repeats visibly.
    vec2 turned = vec2(vWorld.x * 0.8 - vWorld.y * 0.6, vWorld.x * 0.6 + vWorld.y * 0.8);
    vec3 grass = texture(uMap, vWorld.xy * 0.625).rgb * 0.6 + texture(uMap, turned * 0.41).rgb * 0.4;
    vec3 color = grass * lawnTone(uMap, vWorld.xy) * groundLight(vWorld.xy) * vec3(1.4, 1.36, 0.95);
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
  ${LAWN_TONE}
  uniform sampler2D uMap;
  void main() {
    vec3 blade = mix(vec3(0.040, 0.058, 0.010), vec3(0.165, 0.205, 0.040), vUp) * (0.65 + 0.7 * vOwn);
    gl_FragColor = finish(haze(blade * lawnTone(uMap, vWorld.xy) * groundLight(vWorld.xy) * vec3(1.3, 1.27, 0.88), distance(uEye, vWorld)), 1.0);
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
  uniform sampler2D uSky;
  varying vec3 vDir;
  ${FINISH}
  void main() {
    // A photographed evening sky. The sun has just gone down behind the stage, on the left.
    vec3 d = normalize(vDir);
    vec2 at = vec2(atan(d.x, d.y) / 6.2831853 + 0.5, asin(clamp(d.z, 0.0, 1.0)) / 1.5707963);
    vec3 c = textureLod(uSky, at, 0.0).rgb;
    if (uLinear > 0.5) c = c * c;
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

/** The logo in brushed gold. A band of light passes over it now and then. */
export const logoVertex = /* glsl */ `
  attribute vec3 aHome; // where the point rests, so the light passes over the whole logo as one
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec3 vHome;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = vec3(world.x, -world.z, world.y);
    vec3 n = normalize(mat3(modelMatrix) * normal);
    vNormalW = vec3(n.x, -n.z, n.y);
    vHome = aHome;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
export const logoFragment = /* glsl */ `
  uniform vec3 uEye;
  uniform float uTime;
  uniform float uShown;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec3 vHome;
  ${FINISH}
  ${SURROUNDINGS}
  void main() {
    vec3 view = normalize(uEye - vWorld);
    vec3 n = normalize(vNormalW);
    vec3 gold = vec3(0.83, 0.545, 0.135);
    vec3 light = vec3(0.62) + vec3(0.62, 0.58, 0.5) * clamp(dot(n, normalize(vec3(-0.35, -0.75, 0.6))), 0.0, 1.0);
    vec3 color = gold * light * 0.5;
    color += surroundings(reflect(-view, n), 0.3) * gold * 1.05;
    float band = vHome.x * 0.9 + vHome.y * 0.55 - (fract(uTime / 6.5) * 5.0 - 1.6);
    color += vec3(1.0, 0.86, 0.55) * exp(-band * band * 60.0) * 0.55;
    gl_FragColor = finish(color, uShown);
  }
`
/** A soft shade behind the logo, so it stays easy to read on the gate. */
export const logoShadeFragment = /* glsl */ `
  uniform float uShown;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p * vec2(0.92, 1.0));
    gl_FragColor = vec4(vec3(0.028, 0.016, 0.01), (1.0 - smoothstep(0.15, 1.0, d)) * 0.62 * uShown);
  }
`
