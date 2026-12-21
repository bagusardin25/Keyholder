/**
 * The WebGL key scene: a precision-milled gold key (the contract's code) with the facts
 * Keyholder reads drawn around it in 3D space.
 *
 *   chapter 0  hero       signer orbit: `required` of `total` keys lit, curved custody arcs into
 *                         the key. Hovering an example chip morphs both the orbit and the key's
 *                         physical state (living warm gold when replaceable; smoked titanium-bronze
 *                         inside a tightened Fresnel vault cage when code is fixed).
 *   chapter 1  bytecode   low 3/4 camera into the expanded Wasm geodesic shell; exported functions
 *                         on a Fibonacci sphere, glowing curved call-graph spline from the upgrade
 *                         function into the core.
 *   chapter 2  keys       elevated 3/4 orbital view showing the 2-hop custody chain: active signers
 *                         on the tilted ring → elevated role-holder nexus → gold key.
 *   chapter 3  standards  pulled-back architectural reticle: 6 segmented status arcs (met / not_met /
 *                         unknown / n/a) cleanly framing the key.
 *   chapter 4  outro      wide contemplative astrolabe pullback for the closing call-to-action.
 *
 * Everything drawn comes from `SceneData` (one recorded report). The scene is decorative for
 * assistive tech: the same facts are in the page text. It follows a DOM "stage" element so
 * layout stays in CSS; see scene-bus.ts.
 */

import gsap from 'gsap';
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NormalBlending,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { PAPER, type Theme } from '@/lib/theme';
import { type OrbitSet, type SceneData, type StageId, sceneBus } from './scene-bus';

const FOV = 34;
const BASE_CAM_Z = 10.2;
const TAN_HALF = Math.tan(MathUtils.degToRad(FOV / 2));
/** World-space diameter the composition fits inside the stage's shorter side. */
const OBJECT_DIAMETER = 5.45;
/** Signer nodes are allocated once; an orbit never draws more than this. */
const MAX_SIGNERS = 12;
/** Subdivisions per curved 3D custody edge. */
const EDGE_SEGMENTS = 10;

/**
 * Scene colours per theme. On dark, light is added to the page (additive blending). On paper
 * that would vanish, so the light palette is ink-like and drawn with normal blending.
 */
const PALETTES = {
  dark: {
    accent: '#f2c14e',
    accentHot: '#ffebb8',
    accentDeep: '#9e6c1c',
    metal: '#f2c14e',
    jewel: '#ffebb8',
    aura: '#f2c14e',
    sealedMetal: '#858a99',
    sealedCage: '#7e94b8',
    gunmetal: '#26221b',
    ink: '#ecedf0',
    ink3: '#8b919c',
    dim: '#636977',
    met: '#5fd48f',
    fail: '#ff8a7f',
    unknown: '#b0b5bf',
  },
  light: {
    accent: '#9a6700',
    accentHot: '#c98608',
    accentDeep: '#9e6c1c',
    metal: '#edb63c',
    jewel: '#ffebb8',
    aura: '#f0bd45',
    sealedMetal: '#8d93a1',
    sealedCage: '#4d628a',
    gunmetal: '#2b261d',
    ink: '#15171c',
    ink3: '#5f656f',
    dim: '#83878f',
    met: '#136b3b',
    fail: '#b0241c',
    unknown: '#50565f',
  },
} as const;
const paletteOf = (theme: Theme) =>
  Object.fromEntries(Object.entries(PALETTES[theme]).map(([k, v]) => [k, new Color(v)])) as Record<
    keyof (typeof PALETTES)['dark'],
    Color
  >;

const STATUS_GLYPH = { met: '✓', not_met: '✗', unknown: '?', 'n/a': '–' } as const;
const STATUS_TEXT = {
  met: 'text-met',
  not_met: 'text-fail',
  unknown: 'text-unknown',
  'n/a': 'text-ink-3',
} as const;

/* Per-chapter parameters: [0: hero, 1: bytecode, 2: keys, 3: standards, 4: outro]. */
type Row = readonly [number, number, number, number, number];
const SIGNER_VIS: Row = [1, 0, 1, 0, 0.85];
const SIGNER_R: Row = [2.12, 2.12, 2.28, 2.28, 2.38];
const SIGNER_TILT: Row = [1.04, 1.04, 0.72, 0.72, 1.18];
const FN_VIS: Row = [0, 1, 0, 0, 0];
const HOLDER_VIS: Row = [0, 0, 1, 0, 0];
const STD_VIS: Row = [0, 0, 0, 1, 0];
const SHELL_WIRE_ALPHA: Row = [0.11, 0.44, 0.14, 0.08, 0.14];
const SHELL_FRESNEL_ALPHA: Row = [0.16, 0.34, 0.16, 0.09, 0.18];
const SHELL_SCALE: Row = [1.0, 1.18, 0.92, 0.82, 1.06];
const AURA_INTENSITY: Row = [0.72, 0.56, 0.68, 0.52, 0.62];
const KEY_SCALE: Row = [1.0, 0.68, 0.86, 0.76, 0.92];
const ORBIT_ALPHA: Row = [0.44, 0, 0.38, 0, 0.42];
const ASTROLABE_ALPHA: Row = [0.22, 0.14, 0.18, 0.12, 0.34];
/* Distinct 3D camera choreography poses across the 5 acts. */
const POSE_ROT_X: Row = [0.1, -0.22, 0.38, 0.12, 0.28];
const POSE_ROT_Y: Row = [-0.22, 0.46, -0.34, 0.06, 0.32];
const CAM_Z_ROW: Row = [10.2, 9.3, 9.6, 10.7, 11.1];

const blend = (row: Row, w: number[]) =>
  row[0] * w[0]! + row[1] * w[1]! + row[2] * w[2]! + row[3] * w[3]! + row[4] * w[4]!;
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

/* ---------- Shaders ---------- */

const POINT_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aHollow;
  uniform float uPx;
  varying vec3 vColor;
  varying float vHollow;
  varying float vSize;
  varying float vDepthFade;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(1.0, -mv.z);
    float s = aSize * uPx / dist;
    gl_PointSize = s;
    vColor = aColor;
    vHollow = aHollow;
    vSize = s;
    /* Subtle atmospheric depth-of-field fade so far particles sit cleanly in depth. */
    vDepthFade = clamp(1.22 - (dist - 8.2) * 0.11, 0.42, 1.0);
  }
`;

const POINT_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vHollow;
  varying float vSize;
  varying float vDepthFade;
  uniform float uLight;
  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float r = length(uv);
    if (r > 1.0 || vSize < 0.5) discard;
    float aa = 2.4 / max(vSize, 1.0);
    float core = 0.28;
    float disc = 1.0 - smoothstep(core - aa, core + aa, r);
    float inner = smoothstep(core - 0.105 - aa, core - 0.105 + aa, r);
    float body = mix(disc, disc * inner, vHollow);
    float halo = pow(max(0.0, 1.0 - r), 2.5) * (1.0 - vHollow * 0.85) * 0.65;
    float a = clamp((body + halo) * vDepthFade, 0.0, 1.0);
    /* Light theme: flat ink with a softer halo, instead of light added to the page. */
    float ink = clamp((body + halo * 0.35) * vDepthFade, 0.0, 1.0);
    gl_FragColor = mix(vec4(vColor * (body * 1.15 + halo) * vDepthFade, a), vec4(vColor, ink), uLight);
    #include <colorspace_fragment>
  }
`;

/** Volumetric procedural smoke/aura shader (Totem / Hatom inspired, zero texture fetches). */
const AURA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeal;
  uniform vec3 uWarmColor;
  uniform vec3 uCoolColor;
  uniform float uLight;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r >= 1.0) discard;

    float radial = pow(max(0.0, 1.0 - r), 2.15);
    float coreGlow = exp(-r * r * 5.2);

    vec2 drift = vec2(uTime * 0.08, -uTime * 0.055);
    float n1 = fbm(p * 2.35 + drift);
    float n2 = fbm(p * 3.8 - drift * 1.2 + vec2(n1 * 1.15));
    float wisp = smoothstep(0.24, 0.88, n2);

    vec3 tint = mix(uWarmColor, uCoolColor, uSeal * 0.78);
    float alpha = (coreGlow * 0.42 + radial * (0.24 + 0.34 * wisp)) * uIntensity;
    /* Feather smoothly to zero before quad boundary. */
    alpha *= smoothstep(1.0, 0.68, r);

    vec3 col = tint * (0.55 + 0.65 * coreGlow + 0.35 * wisp);
    gl_FragColor = mix(vec4(col * alpha, alpha), vec4(tint, alpha * 0.8), uLight);
    #include <colorspace_fragment>
  }
`;

/** Fresnel rim shell for the geodesic Wasm cage: transparent center, glowing silhouette edges. */
const FRESNEL_VERT = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRESNEL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uLight;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.35);
    float a = rim * uOpacity;
    gl_FragColor = mix(vec4(uColor * (0.65 + rim * 0.85) * a, a), vec4(uColor, a * 0.85), uLight);
    #include <colorspace_fragment>
  }
`;

/* ---------- Studio environment: black for the dark theme, a bright cyclorama for the light one ---------- */

function buildStudioEnvironment(renderer: WebGLRenderer, light: boolean) {
  const pmrem = new PMREMGenerator(renderer);
  const envScene = new Scene();
  const roomGeo = new SphereGeometry(12, 16, 12);
  const roomMat = new MeshBasicMaterial({ color: light ? 0xb9ae96 : 0x050608, side: BackSide });
  envScene.add(new Mesh(roomGeo, roomMat));

  const stripGeos: BufferGeometry[] = [];
  const stripMats: MeshBasicMaterial[] = [];
  const addPanel = (w: number, h: number, pos: [number, number, number], color: number) => {
    const geo = new PlaneGeometry(w, h);
    const mat = new MeshBasicMaterial({ color, side: DoubleSide });
    const mesh = new Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    stripGeos.push(geo);
    stripMats.push(mat);
  };

  /* Overhead champagne softbox for crisp longitudinal gold specular streak. */
  addPanel(7.5, 2.2, [2.2, 6.5, 4.2], 0xfff3d4);
  /* Cool slate architectural rim light (HAPE / Totem edge separation). */
  addPanel(5.5, 3.2, [-6.8, 2.4, -2.5], 0x8eaad6);
  /* Warm amber low-right kicker so lower teeth catch metallic gold highlights. */
  addPanel(4.2, 1.8, [5.5, -4.4, 3.5], 0xf5b849);
  /* Subtle top-back crown specular bar. */
  addPanel(4.5, 1.2, [0, 5.2, -5.8], 0xd9c293);
  if (light) {
    /* A bright room flattens metal, so two dark flags carve the edges back out. */
    addPanel(3.0, 7.5, [-6.4, -1.2, 3.4], 0x3a2a10);
    addPanel(8.0, 1.6, [0, -6.2, 1.2], 0x4a3512);
  }

  const rt = pmrem.fromScene(envScene, 0.035);
  roomGeo.dispose();
  roomMat.dispose();
  for (const g of stripGeos) g.dispose();
  for (const m of stripMats) m.dispose();
  pmrem.dispose();
  return rt.texture;
}

interface NodeState {
  pos: Vector3;
  vis: number;
  size: number;
  hollow: number;
  color: Color;
}

interface Edge {
  /** -1 = the key at the centre. */
  a: number;
  b: number;
  chapter: number;
  color: Color;
  alpha: number;
  pulse: boolean;
  /** Outward curve bow factor along the midpoint normal. */
  arch: number;
  /** Set on custody lines to a signer: colour, alpha and pulses follow the animated orbit. */
  signer?: number;
}

interface Label {
  el: HTMLElement;
  node: number;
  /** Labels on a ring sit further out than their node. */
  out: number;
  side: 'right' | 'centre';
  w: number;
  h: number;
  line: HTMLElement | null;
  dot: HTMLElement | null;
  flipped: boolean | null;
  lineW: number;
}

export interface KeySceneOptions {
  canvas: HTMLCanvasElement;
  overlay: HTMLElement;
  data: SceneData;
  reducedMotion: boolean;
  compact: boolean;
  theme: Theme;
}

export function createKeyScene({ canvas, overlay, data, reducedMotion, compact, theme }: KeySceneOptions) {
  const light = theme === 'light';
  const COLOR = paletteOf(theme);
  const STATUS_COLOR = {
    met: COLOR.met,
    not_met: COLOR.fail,
    unknown: COLOR.unknown,
    'n/a': COLOR.dim,
  } as const;
  const blending = light ? NormalBlending : AdditiveBlending;
  const uLight = { value: light ? 1 : 0 };
  /** Thin lines need more ink on paper than light on black. */
  const lineGain = light ? 1.5 : 1;

  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = light ? 1.12 : 1.14;

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, BASE_CAM_Z);

  const envTexture = buildStudioEnvironment(renderer, light);
  scene.environment = envTexture;

  const disposables: { dispose(): void }[] = [envTexture];
  const track = <T extends { dispose(): void }>(x: T) => {
    disposables.push(x);
    return x;
  };

  /* 3-point studio lighting rig for sculpted specular edge depth. */
  const keyLight = new DirectionalLight(0xfff1cc, 2.35);
  keyLight.position.set(4.5, 6.2, 7.2);
  scene.add(keyLight);

  const rimLight = new DirectionalLight(0x88a8dc, 1.9);
  rimLight.position.set(-6.0, 2.5, -4.5);
  scene.add(rimLight);

  const bounceLight = new PointLight(0xf2b544, 1.45, 22);
  bounceLight.position.set(1.8, -3.4, 3.8);
  scene.add(bounceLight);

  /* root follows the stage; tilt takes pose + drag + parallax; content lives in tilt space. */
  const root = new Group();
  const tilt = new Group();
  root.add(tilt);
  scene.add(root);

  /* ---------- volumetric procedural smoke aura (behind key) ---------- */
  const auraMat = track(
    new ShaderMaterial({
      vertexShader: AURA_VERT,
      fragmentShader: AURA_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.72 },
        uSeal: { value: data.sealed ? 1 : 0 },
        uWarmColor: { value: COLOR.aura.clone() },
        uCoolColor: { value: COLOR.sealedCage.clone() },
        uLight,
      },
      transparent: true,
      depthWrite: false,
      blending,
    }),
  );
  const aura = new Mesh(track(new PlaneGeometry(6.8, 6.8)), auraMat);
  aura.position.set(0, 0, -1.6);
  aura.renderOrder = -2;
  root.add(aura);

  /* ---------- machined architectural gold key (faithful KeyholderMark 24-unit silhouette) ---------- */
  const keyMat = track(
    new MeshPhysicalMaterial({
      color: COLOR.metal.clone(),
      metalness: 0.96,
      roughness: 0.21,
      clearcoat: 0.35,
      clearcoatRoughness: 0.16,
      emissive: COLOR.accentDeep.clone(),
      emissiveIntensity: 0.14,
      envMapIntensity: 1.35,
    }),
  );
  const keyTrimMat = track(
    new MeshPhysicalMaterial({
      color: COLOR.gunmetal.clone(),
      metalness: 0.92,
      roughness: 0.32,
      clearcoat: 0.2,
      envMapIntensity: 1.1,
    }),
  );
  const keyCoreMat = track(
    new MeshPhysicalMaterial({
      color: COLOR.jewel.clone(),
      metalness: 0.85,
      roughness: 0.14,
      emissive: COLOR.metal.clone(),
      emissiveIntensity: 0.55,
      envMapIntensity: 1.4,
    }),
  );

  const S = 0.114;
  const CX = 12.6;
  const STROKE = 0.82 * S;
  const keyBody = new Group();

  /* Outer machined bow + recessed inner chamfer ring + front/back specular bezel edges. */
  const bowX = (8 - CX) * S;
  const bow = new Mesh(track(new TorusGeometry(4.25 * S, STROKE, 28, 96)), keyMat);
  bow.position.x = bowX;
  const bowInner = new Mesh(track(new TorusGeometry(3.45 * S, 0.24 * S, 16, 72)), keyTrimMat);
  bowInner.position.x = bowX;
  const bowBevelF = new Mesh(track(new TorusGeometry(4.25 * S, 0.17 * S, 12, 72)), keyTrimMat);
  bowBevelF.position.set(bowX, 0, STROKE * 0.78);
  const bowBevelB = new Mesh(track(new TorusGeometry(4.25 * S, 0.17 * S, 12, 72)), keyTrimMat);
  bowBevelB.position.set(bowX, 0, -STROKE * 0.78);

  /* Precision central ledger bit: gunmetal bezel + luminous golden core jewel. */
  const pinRim = new Mesh(track(new TorusGeometry(1.22 * S, 0.2 * S, 14, 48)), keyTrimMat);
  pinRim.position.x = bowX;
  const pin = new Mesh(track(new SphereGeometry(1.06 * S, 28, 20)), keyCoreMat);
  pin.position.x = bowX;

  /* Machined collar joining the bow to the octagonal shaft. */
  const collarX = (12.45 - CX) * S;
  const collar = new Mesh(
    track(new CylinderGeometry(STROKE * 1.38, STROKE * 1.24, 0.75 * S, 12)),
    keyTrimMat,
  );
  collar.rotation.z = Math.PI / 2;
  collar.position.x = collarX;
  const collarRing = new Mesh(track(new TorusGeometry(STROKE * 1.32, 0.12 * S, 10, 32)), keyMat);
  collarRing.rotation.y = Math.PI / 2;
  collarRing.position.x = collarX;

  /* Octagonal-bevelled shaft for sharp planar metallic light facets. */
  const shaftLen = (21.1 - 12.45) * S;
  const shaft = new Mesh(track(new CylinderGeometry(STROKE * 0.94, STROKE * 1.02, shaftLen, 8)), keyMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = ((12.45 + 21.1) / 2 - CX) * S;

  /* Machined tip cap at the right end of the shaft. */
  const tipCap = new Mesh(track(new CylinderGeometry(STROKE * 0.62, STROKE * 0.94, 0.52 * S, 8)), keyTrimMat);
  tipCap.rotation.z = Math.PI / 2;
  tipCap.position.x = (21.35 - CX) * S;

  /* Extruded bevelled rectangular key bit teeth (catches crisp studio highlights). */
  const makeTooth = (x: number, len: number, width: number) => {
    const w = width * S;
    const h = len * S;
    const depth = STROKE * 1.15;
    const shape = new Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, -h);
    shape.lineTo(-w / 2, -h);
    shape.closePath();
    const geo = track(
      new ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.18 * S,
        bevelSize: 0.15 * S,
        bevelSegments: 3,
      }),
    );
    geo.translate(0, 0, -depth / 2);
    const mesh = new Mesh(geo, keyMat);
    mesh.position.set((x - CX) * S, -STROKE * 0.35, 0);
    return mesh;
  };
  const tooth1 = makeTooth(17.45, 3.25, 1.35);
  const tooth2 = makeTooth(20.35, 2.35, 1.25);

  /* Accent groove collar between the two teeth. */
  const groove = new Mesh(track(new CylinderGeometry(STROKE * 1.08, STROKE * 1.08, 0.32 * S, 8)), keyTrimMat);
  groove.rotation.z = Math.PI / 2;
  groove.position.x = (18.95 - CX) * S;

  keyBody.add(
    bow,
    bowInner,
    bowBevelF,
    bowBevelB,
    pinRim,
    pin,
    collar,
    collarRing,
    shaft,
    tipCap,
    tooth1,
    tooth2,
    groove,
  );
  const key = new Group();
  key.add(keyBody);
  key.rotation.z = 0.22;
  tilt.add(key);

  /* ---------- dual-layer Wasm cage (Fresnel rim + precision edge wireframe) ---------- */
  const shellGroup = new Group();
  const shellGeo = track(new IcosahedronGeometry(1.36, 1));
  const shellFresnelMat = track(
    new ShaderMaterial({
      vertexShader: FRESNEL_VERT,
      fragmentShader: FRESNEL_FRAG,
      uniforms: {
        uColor: { value: COLOR.accent.clone() },
        uOpacity: { value: 0.16 },
        uLight,
      },
      transparent: true,
      depthWrite: false,
      blending,
    }),
  );
  const shellFresnel = new Mesh(shellGeo, shellFresnelMat);
  const shellWireMat = track(
    new LineBasicMaterial({
      color: COLOR.accent.clone(),
      transparent: true,
      blending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const shellWire = new LineSegments(track(new EdgesGeometry(shellGeo, 1)), shellWireMat);
  shellGroup.add(shellFresnel, shellWire);
  tilt.add(shellGroup);

  /* ---------- astrolabe meridian rings (Daoism / Sentient precision feel) ---------- */
  const makeCircleGeo = (segments: number, startAngle = 0, endAngle = Math.PI * 2) => {
    const pts = new Float32Array((segments + 1) * 3);
    for (let i = 0; i <= segments; i++) {
      const a = startAngle + (i / segments) * (endAngle - startAngle);
      pts[i * 3] = Math.cos(a);
      pts[i * 3 + 1] = Math.sin(a);
    }
    const geo = track(new BufferGeometry());
    geo.setAttribute('position', new BufferAttribute(pts, 3));
    return geo;
  };
  const makeLoopGeo = (segments: number) => {
    const pts = new Float32Array(segments * 3);
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts[i * 3] = Math.cos(a);
      pts[i * 3 + 1] = Math.sin(a);
    }
    const geo = track(new BufferGeometry());
    geo.setAttribute('position', new BufferAttribute(pts, 3));
    return geo;
  };

  const astrolabeMat = track(
    new LineBasicMaterial({ color: COLOR.dim, transparent: true, depthWrite: false, toneMapped: false }),
  );
  const astrolabeOuter = new LineLoop(makeLoopGeo(128), astrolabeMat);
  astrolabeOuter.scale.setScalar(2.58);
  astrolabeOuter.rotation.set(0.95, 0.25, 0);
  const astrolabeMeridian = new LineLoop(makeLoopGeo(96), astrolabeMat);
  astrolabeMeridian.scale.setScalar(1.74);
  astrolabeMeridian.rotation.set(-0.62, 0.85, 0.2);

  /* Tiny degree tick marks on the outer astrolabe ring. */
  const tickCount = 36;
  const tickPts = new Float32Array(tickCount * 6);
  for (let i = 0; i < tickCount; i++) {
    const a = (i / tickCount) * Math.PI * 2;
    const major = i % 3 === 0 ? 0.08 : 0.04;
    const r0 = 2.58;
    const r1 = r0 + major;
    tickPts[i * 6] = Math.cos(a) * r0;
    tickPts[i * 6 + 1] = Math.sin(a) * r0;
    tickPts[i * 6 + 3] = Math.cos(a) * r1;
    tickPts[i * 6 + 4] = Math.sin(a) * r1;
  }
  const tickGeo = track(new BufferGeometry());
  tickGeo.setAttribute('position', new BufferAttribute(tickPts, 3));
  const astrolabeTicks = new LineSegments(tickGeo, astrolabeMat);
  astrolabeTicks.rotation.copy(astrolabeOuter.rotation);

  const astrolabeGroup = new Group();
  astrolabeGroup.add(astrolabeOuter, astrolabeTicks, astrolabeMeridian);
  tilt.add(astrolabeGroup);

  /* ---------- orbit guide + segmented SDF compliance halo ---------- */
  const orbitMat = track(
    new LineBasicMaterial({ color: COLOR.dim, transparent: true, depthWrite: false, toneMapped: false }),
  );
  const orbit = new LineLoop(makeLoopGeo(128), orbitMat);
  tilt.add(orbit);

  const stds = data.standards.slice(0, 8);
  const STD_R = 1.98;
  const STD_TILT = 0.28;
  const stdHaloGroup = new Group();
  stdHaloGroup.rotation.x = -STD_TILT;
  const stdArcMats: LineBasicMaterial[] = [];
  stds.forEach((s, i) => {
    const step = (Math.PI * 2) / Math.max(stds.length, 1);
    const center = -Math.PI / 2 + i * step;
    const halfSpan = step * 0.38;
    const arcGeo = makeCircleGeo(28, center - halfSpan, center + halfSpan);
    const arcMat = track(
      new LineBasicMaterial({
        color: STATUS_COLOR[s.status].clone(),
        transparent: true,
        opacity: 0,
        blending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const arc = new Line(arcGeo, arcMat);
    arc.scale.setScalar(STD_R);
    stdHaloGroup.add(arc);
    stdArcMats.push(arcMat);
  });
  tilt.add(stdHaloGroup);

  /* ---------- nodes ---------- */
  const total = Math.min(Math.max(data.total, 1), MAX_SIGNERS);
  const required = Math.min(data.required, total);
  const baseSet: OrbitSet = { holder: 'keys', required, total, sealed: data.sealed };
  const NS = MAX_SIGNERS;
  const fns = data.fns.slice(0, 40);
  const SIG0 = 0;
  const FN0 = SIG0 + NS;
  const HOLDER = FN0 + fns.length;
  const STD0 = HOLDER + 1;
  const N = STD0 + stds.length;

  const nodes: NodeState[] = Array.from({ length: N }, () => ({
    pos: new Vector3(),
    vis: 0,
    size: 0,
    hollow: 0,
    color: COLOR.ink,
  }));
  for (let i = 0; i < NS; i++) {
    nodes[SIG0 + i] = { pos: new Vector3(), vis: 0, size: 0.52, hollow: 1, color: COLOR.ink3.clone() };
  }
  const present = new Float32Array(NS);
  const lit = new Float32Array(NS);
  const solid = new Float32Array(NS);
  for (let i = 0; i < NS; i++) {
    present[i] = i < total ? 1 : 0;
    lit[i] = i < required ? 1 : 0;
  }
  let totalF = total;
  let sealF = data.sealed ? 1 : 0;
  fns.forEach((f, i) => {
    nodes[FN0 + i] = {
      pos: new Vector3(),
      vis: 0,
      size: f.upgrade ? 0.72 : f.privileged ? 0.48 : 0.3,
      hollow: 0,
      color: f.upgrade ? COLOR.accent : f.privileged ? COLOR.ink : COLOR.ink3.clone().multiplyScalar(0.75),
    };
  });
  nodes[HOLDER] = { pos: new Vector3(-0.85, 1.15, 0.72), vis: 0, size: 0.82, hollow: 0, color: COLOR.accent };
  stds.forEach((s, i) => {
    nodes[STD0 + i] = {
      pos: new Vector3(),
      vis: 0,
      size: 0.6,
      hollow: s.status === 'n/a' ? 1 : 0,
      color: STATUS_COLOR[s.status],
    };
  });

  /* Fibonacci shell for the functions; place the upgrade function front-left/center so its callout stays well inside the viewfinder. */
  const fnSlots = fns.map((_, i) => {
    const y = 1 - ((i + 0.5) / Math.max(fns.length, 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const phi = i * Math.PI * (3 - Math.sqrt(5));
    return new Vector3(Math.cos(phi) * r, y, Math.sin(phi) * r);
  });
  const upgradeIdx = fns.findIndex((f) => f.upgrade);
  if (upgradeIdx >= 0 && fnSlots.length > 1) {
    let best = 0;
    fnSlots.forEach((p, i) => {
      /* Place the upgrade node on the upper-front rim so its callout sits cleanly above the key shaft. */
      const score = p.z * 0.72 + p.y * 0.88 - Math.abs(p.x - 0.35) * 0.45;
      const bestP = fnSlots[best]!;
      if (score > bestP.z * 0.72 + bestP.y * 0.88 - Math.abs(bestP.x - 0.35) * 0.45) best = i;
    });
    [fnSlots[best], fnSlots[upgradeIdx]] = [fnSlots[upgradeIdx]!, fnSlots[best]!];
  }

  const pointMat = track(
    new ShaderMaterial({
      vertexShader: POINT_VERT,
      fragmentShader: POINT_FRAG,
      uniforms: { uPx: { value: 1 }, uLight },
      transparent: true,
      depthWrite: false,
      blending,
    }),
  );

  const makePoints = (count: number) => {
    const geo = track(new BufferGeometry());
    geo.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('aColor', new BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('aSize', new BufferAttribute(new Float32Array(count), 1));
    geo.setAttribute('aHollow', new BufferAttribute(new Float32Array(count), 1));
    const pts = new Points(geo, pointMat);
    pts.frustumCulled = false;
    return pts;
  };

  const nodePoints = makePoints(N);
  {
    const col = nodePoints.geometry.getAttribute('aColor') as BufferAttribute;
    const hol = nodePoints.geometry.getAttribute('aHollow') as BufferAttribute;
    nodes.forEach((n, i) => {
      col.setXYZ(i, n.color.r, n.color.g, n.color.b);
      hol.setX(i, n.hollow);
    });
  }
  tilt.add(nodePoints);

  /* ---------- volumetric depth-stratified ledger dust ---------- */
  const DUST = compact ? 180 : 380;
  const dust = makePoints(DUST);
  {
    const pos = dust.geometry.getAttribute('position') as BufferAttribute;
    const col = dust.geometry.getAttribute('aColor') as BufferAttribute;
    const size = dust.geometry.getAttribute('aSize') as BufferAttribute;
    const v = new Vector3();
    const mote = new Color();
    const paper = new Color(PAPER.light);
    for (let i = 0; i < DUST; i++) {
      v.randomDirection().multiplyScalar(1.95 + Math.random() * 1.45);
      v.y *= 0.72;
      pos.setXYZ(i, v.x, v.y, v.z);
      const isGold = Math.random() < 0.32;
      const c = isGold ? COLOR.accent : COLOR.ink;
      const k = isGold ? 0.22 + Math.random() * 0.28 : 0.1 + Math.random() * 0.2;
      // Faint dust: scaled towards black where light is added, tinted towards the page on paper.
      if (light) mote.copy(paper).lerp(c, k + 0.12);
      else mote.copy(c).multiplyScalar(k);
      col.setXYZ(i, mote.r, mote.g, mote.b);
      size.setX(i, 0.055 + Math.random() * 0.095);
    }
  }
  const dustGroup = new Group();
  dustGroup.add(dust);
  tilt.add(dustGroup);

  /* ---------- curved 3D custody arcs + signature light pulses ---------- */
  const edges: Edge[] = [];
  for (let i = 0; i < NS; i++)
    edges.push({
      a: -1,
      b: SIG0 + i,
      chapter: 0,
      color: COLOR.accent,
      alpha: 0.56,
      pulse: true,
      arch: 0.26,
      signer: i,
    });
  fns.forEach((f, i) => {
    edges.push({
      a: -1,
      b: FN0 + i,
      chapter: 1,
      color: f.upgrade ? COLOR.accent : f.privileged ? COLOR.ink : COLOR.dim,
      alpha: f.upgrade ? 0.92 : f.privileged ? 0.28 : 0.09,
      pulse: f.upgrade,
      arch: f.upgrade ? 0.36 : 0.14,
    });
  });
  edges.push({ a: -1, b: HOLDER, chapter: 2, color: COLOR.accent, alpha: 0.82, pulse: true, arch: 0.34 });
  for (let i = 0; i < NS; i++)
    edges.push({
      a: HOLDER,
      b: SIG0 + i,
      chapter: 2,
      color: COLOR.accent,
      alpha: 0.54,
      pulse: true,
      arch: 0.24,
      signer: i,
    });
  stds.forEach((s, i) => {
    edges.push({
      a: -1,
      b: STD0 + i,
      chapter: 3,
      color: STATUS_COLOR[s.status],
      alpha: s.status === 'n/a' ? 0.14 : 0.4,
      pulse: false,
      arch: 0.18,
    });
  });
  for (let i = 0; i < NS; i++)
    edges.push({
      a: -1,
      b: SIG0 + i,
      chapter: 4,
      color: COLOR.accent,
      alpha: 0.42,
      pulse: true,
      arch: 0.3,
      signer: i,
    });

  const totalSegments = edges.length * EDGE_SEGMENTS;
  const edgeGeo = track(new BufferGeometry());
  const edgePos = new Float32Array(totalSegments * 6);
  const edgeCol = new Float32Array(totalSegments * 8);
  edgeGeo.setAttribute('position', new BufferAttribute(edgePos, 3));
  edgeGeo.setAttribute('color', new BufferAttribute(edgeCol, 4));
  const edgeMat = track(
    new LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const edgeLines = new LineSegments(edgeGeo, edgeMat);
  edgeLines.frustumCulled = false;
  tilt.add(edgeLines);

  const pulseEdges = edges.filter((e) => e.pulse);
  const PULSES_PER_EDGE = 2;
  const pulses = makePoints(pulseEdges.length * PULSES_PER_EDGE);
  {
    const col = pulses.geometry.getAttribute('aColor') as BufferAttribute;
    for (let i = 0; i < pulseEdges.length * PULSES_PER_EDGE; i++)
      col.setXYZ(i, COLOR.accentHot.r, COLOR.accentHot.g, COLOR.accentHot.b);
  }
  tilt.add(pulses);

  /* ---------- HUD callout labels (Sutéra-style rectilinear leader + terminal anchor, bounded inside stage) ---------- */
  const labels: Label[] = [];
  const makeLabel = (node: number, html: string, side: Label['side'], out = 1) => {
    const el = document.createElement('div');
    el.className =
      'absolute left-0 top-0 whitespace-nowrap rounded-[6px] bg-paper/92 px-2 py-1 font-mono text-[11px] leading-[1.35] text-ink ring-1 ring-line-strong/60 backdrop-blur-xs will-change-transform';
    el.style.opacity = '0';
    el.style.visibility = 'hidden';
    el.innerHTML = html;
    let line: HTMLElement | null = null;
    let dot: HTMLElement | null = null;
    if (side === 'right') {
      line = document.createElement('span');
      line.className = 'absolute top-1/2 h-px bg-accent/65';
      line.style.right = '100%';
      dot = document.createElement('span');
      dot.className = 'absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-accent';
      line.appendChild(dot);
      el.appendChild(line);
    }
    overlay.appendChild(el);
    labels.push({ el, node, out, side, w: 0, h: 0, line, dot, flipped: null, lineW: -1 });
  };
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  if (upgradeIdx >= 0) {
    const f = fns[upgradeIdx]!;
    makeLabel(
      FN0 + upgradeIdx,
      `${esc(f.name)}()${data.upgradeHostCall ? `<br><span class="text-accent">→ ${esc(data.upgradeHostCall)}</span>` : ''}`,
      'right',
    );
  }
  if (data.holder) {
    makeLabel(
      HOLDER,
      `${esc(data.holder.role)} · ${esc(data.holder.short)}<br><span class="text-accent">${total === 1 ? '1 key' : `${required} of ${total} keys`}</span>`,
      'right',
    );
  }
  stds.forEach((s, i) => {
    makeLabel(
      STD0 + i,
      `<span class="${STATUS_TEXT[s.status]}">${STATUS_GLYPH[s.status]}</span> ${esc(s.label)}`,
      'centre',
      1.24,
    );
  });

  /* ---------- sizing ---------- */
  let W = 1;
  let H = 1;
  let dpr = 1;
  const resize = () => {
    W = Math.max(1, canvas.clientWidth);
    H = Math.max(1, canvas.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.85);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  };
  const measure = () => {
    for (const l of labels) {
      l.w = l.el.offsetWidth;
      l.h = l.el.offsetHeight;
    }
  };
  resize();
  measure();
  void document.fonts?.ready.then(measure);
  const ro = new ResizeObserver(() => {
    resize();
    measure();
  });
  ro.observe(canvas);

  /* ---------- frame state (all temp vectors preallocated for zero GC) ---------- */
  let t = reducedMotion ? 2.4 : 0;
  let phase = sceneBus.chapter;
  const enteredAt = [0, 0, 0, 0, 0];
  let lastTarget = -1;
  let currentStage: StageId | null = null;
  let glide = 1;
  let intro = reducedMotion ? 1 : 0;
  const glideFrom = new Vector3();
  let glideFromScale = 1;
  let rotY = 0;
  let rotX = 0;
  let rotVel = 0;
  let parX = 0;
  let parY = 0;
  let hiddenDrawn = false;
  let firstFrame = true;
  const tmp = new Vector3();
  const ctrl = new Vector3();
  const q0 = new Vector3();
  const q1 = new Vector3();
  const proj = new Vector3();
  const edgeTint = new Color();
  const keyColorScratch = new Color();
  const cageColorScratch = new Color();
  const w = [1, 0, 0, 0, 0];

  const evalQuad = (out: Vector3, p0: Vector3, pc: Vector3, p1: Vector3, u: number) => {
    const inv = 1 - u;
    const a = inv * inv;
    const b = 2 * inv * u;
    const c = u * u;
    return out.set(
      a * p0.x + b * pc.x + c * p1.x,
      a * p0.y + b * pc.y + c * p1.y,
      a * p0.z + b * pc.z + c * p1.z,
    );
  };

  const stageTarget = (el: HTMLElement, camZ: number) => {
    const r = el.getBoundingClientRect();
    const visibleH = 2 * camZ * TAN_HALF;
    const worldPerPx = visibleH / H;
    return {
      rect: r,
      x: (r.left + r.width / 2 - W / 2) * worldPerPx,
      y: -(r.top + r.height / 2 - H / 2) * worldPerPx,
      s: (Math.max(1, Math.min(r.width, r.height)) * worldPerPx) / OBJECT_DIAMETER,
      onScreen: r.bottom > -60 && r.top < H + 60 && r.width > 0,
    };
  };

  const tick = (_time: number, deltaMs: number) => {
    const dt = Math.min(deltaMs / 1000, 0.05);
    if (!reducedMotion) t += dt;

    /* chapter blend */
    const target = sceneBus.chapter;
    if (target !== lastTarget) {
      enteredAt[target] = t;
      lastTarget = target;
    }
    if (reducedMotion) phase = target;
    else {
      phase += (target - phase) * (1 - Math.exp(-dt * 4.4));
      if (Math.abs(target - phase) < 0.001) phase = target;
    }
    for (let c = 0; c < 5; c++) w[c] = Math.max(0, 1 - Math.abs(phase - c));

    /* dynamic camera distance per chapter */
    const camZ = blend(CAM_Z_ROW, w);
    camera.position.z = camZ;

    const id = sceneBus.active;
    const el = sceneBus.stages.get(id);
    if (!el) return;
    const tgt = stageTarget(el, camZ);

    if (id !== currentStage) {
      const prev = currentStage ? sceneBus.stages.get(currentStage) : undefined;
      if (prev && !reducedMotion && stageTarget(prev, camZ).onScreen && tgt.onScreen) {
        glide = 0;
        glideFrom.copy(root.position);
        glideFromScale = root.scale.x;
      } else {
        glide = 1;
        intro = reducedMotion || firstFrame ? intro : 0;
      }
      currentStage = id;
    }

    if (!tgt.onScreen && glide >= 1) {
      if (!hiddenDrawn) {
        root.visible = false;
        for (const l of labels) {
          l.el.style.opacity = '0';
          l.el.style.visibility = 'hidden';
        }
        renderer.render(scene, camera);
        hiddenDrawn = true;
      }
      return;
    }
    hiddenDrawn = false;
    root.visible = true;

    /* position / scale from stage */
    if (glide < 1) glide = Math.min(1, glide + dt / 0.85);
    const ge = easeInOut(glide);
    if (glide < 1) {
      root.position.set(MathUtils.lerp(glideFrom.x, tgt.x, ge), MathUtils.lerp(glideFrom.y, tgt.y, ge), 0);
    } else {
      root.position.set(tgt.x, tgt.y, 0);
    }
    if (intro < 1) intro = Math.min(1, intro + dt / 0.95);
    const ie = easeOut(intro);
    const scale = (glide < 1 ? MathUtils.lerp(glideFromScale, tgt.s, ge) : tgt.s) * (0.62 + 0.38 * ie);
    root.scale.setScalar(scale);

    /* which orbit to draw: example hovered in hero, else this contract's own */
    const set = sceneBus.active === 'hero' && sceneBus.previewSet ? sceneBus.previewSet : baseSet;
    const setTotal =
      set.holder === 'none' ? 0 : Math.min(Math.max(set.total, set.holder === 'contract' ? 1 : 0), NS);
    const setLit = set.holder === 'keys' ? Math.min(set.required, setTotal) : 0;
    const kq = reducedMotion ? 1 : 1 - Math.exp(-dt * 6.5);
    totalF += (setTotal - totalF) * kq;
    sealF += ((set.sealed ? 1 : 0) - sealF) * kq;
    for (let i = 0; i < NS; i++) {
      const p0 = present[i]!;
      const l0 = lit[i]!;
      const s0 = solid[i]!;
      present[i] = p0 + ((i < setTotal ? 1 : 0) - p0) * kq;
      lit[i] = l0 + ((i < setLit ? 1 : 0) - l0) * kq;
      solid[i] = s0 + ((set.holder === 'contract' && i < setTotal ? 1 : 0) - s0) * kq;
    }
    /* physical sealed state active in hero & outro when inspecting a fixed-code contract */
    const sealVisual = sealF * (w[0]! + w[4]!);

    /* drag + spring vertical tilt + pointer parallax + chapter choreography pose */
    const drag = sceneBus.drag;
    if (drag.dx !== 0 || drag.dy !== 0) {
      const dxRad = drag.dx * 0.0085;
      rotY += dxRad;
      rotX = MathUtils.clamp(rotX + drag.dy * 0.0055, -0.58, 0.58);
      rotVel = reducedMotion ? 0 : MathUtils.clamp(dxRad / Math.max(dt, 1 / 120), -5.5, 5.5);
      drag.dx = 0;
      drag.dy = 0;
    } else if (!drag.active) {
      rotY += rotVel * dt;
      rotVel *= Math.exp(-dt * 2.5);
      rotX *= Math.exp(-dt * 3.0);
    }
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.5);
    parX += (sceneBus.pointer.x * 0.2 - parX) * k;
    parY += (sceneBus.pointer.y * 0.13 - parY) * k;

    const storyTwist = reducedMotion ? 0 : (sceneBus.storyProgress - 0.5) * 0.28 * (w[1]! + w[2]! + w[3]!);
    const poseX = blend(POSE_ROT_X, w) + sealVisual * 0.14;
    const poseY = blend(POSE_ROT_Y, w) - sealVisual * 0.18 + storyTwist;
    tilt.rotation.set(poseX + rotX + parY, poseY + rotY + parX + (1 - ie) * 1.15, 0);

    /* physical material & lighting morph for sealed vs replaceable contracts */
    keyColorScratch.copy(COLOR.metal).lerp(COLOR.sealedMetal, sealVisual * 0.72);
    keyMat.color.copy(keyColorScratch);
    keyMat.roughness = MathUtils.lerp(0.21, 0.34, sealVisual);
    keyMat.emissiveIntensity = MathUtils.lerp(0.15, 0.03, sealVisual);
    keyCoreMat.emissiveIntensity =
      MathUtils.lerp(0.62, 0.08, sealVisual) * (reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(t * 2.1));
    bounceLight.intensity = MathUtils.lerp(1.5, 0.45, sealVisual);

    /* key float, cage morph, volumetric aura, astrolabe */
    key.scale.setScalar(blend(KEY_SCALE, w));
    key.position.y = reducedMotion ? 0 : Math.sin(t * 0.9) * 0.045;
    key.rotation.y = Math.sin(t * 0.45) * 0.38;
    key.rotation.x = Math.sin(t * 0.31) * 0.1;

    shellGroup.rotation.set(t * 0.045, -t * 0.068, t * 0.02);
    shellGroup.scale.setScalar(blend(SHELL_SCALE, w) * (1 - 0.14 * sealVisual));
    cageColorScratch.copy(COLOR.accent).lerp(COLOR.sealedCage, sealVisual * 0.82);
    shellWireMat.color.copy(cageColorScratch);
    shellWireMat.opacity = Math.min(1, (blend(SHELL_WIRE_ALPHA, w) + 0.34 * sealVisual) * lineGain);
    shellFresnelMat.uniforms.uColor!.value.copy(cageColorScratch);
    shellFresnelMat.uniforms.uOpacity!.value = blend(SHELL_FRESNEL_ALPHA, w) + 0.24 * sealVisual;

    auraMat.uniforms.uTime!.value = t;
    auraMat.uniforms.uSeal!.value = sealVisual;
    auraMat.uniforms.uIntensity!.value =
      blend(AURA_INTENSITY, w) * (reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(t * 1.15));

    astrolabeMat.opacity = Math.min(1, blend(ASTROLABE_ALPHA, w) * (1 - 0.2 * sealVisual) * lineGain);
    astrolabeOuter.rotation.z = t * 0.03;
    astrolabeTicks.rotation.z = t * 0.03;
    astrolabeMeridian.rotation.z = -t * 0.045;
    dustGroup.rotation.y = t * 0.022;

    /* orbit guides & segmented compliance halo */
    const sR = blend(SIGNER_R, w);
    const sTilt = blend(SIGNER_TILT, w);
    orbit.rotation.x = -sTilt;
    orbit.scale.setScalar(sR);
    orbitMat.opacity = Math.min(1, blend(ORBIT_ALPHA, w) * (0.32 + 0.68 * Math.min(1, totalF)) * lineGain);

    const dVis = blend(STD_VIS, w);
    const dSpin = reducedMotion ? 0 : (t - enteredAt[3]!) * 0.035;
    stdHaloGroup.rotation.z = dSpin;
    stds.forEach((s, i) => {
      stdArcMats[i]!.opacity = dVis * (s.status === 'n/a' ? 0.22 : 0.64);
    });

    /* node positions */
    const sVis = blend(SIGNER_VIS, w);
    const sSpin = t * 0.13;
    const ring = Math.max(totalF, 1);
    for (let i = 0; i < NS; i++) {
      const n = nodes[SIG0 + i]!;
      const a = -Math.PI / 2 + (i / ring) * Math.PI * 2 + sSpin;
      const y = Math.sin(a) * sR;
      n.pos.set(Math.cos(a) * sR, y * Math.cos(sTilt), -y * Math.sin(sTilt));
      const L = lit[i]!;
      const So = solid[i]!;
      n.color.copy(COLOR.ink3).lerp(COLOR.ink, So).lerp(COLOR.accent, L);
      n.hollow = 1 - Math.max(L, So);
      n.size = 0.52 + 0.14 * L + 0.1 * So;
      const breathe = reducedMotion ? 1 : 1 + 0.08 * L * Math.sin(t * 2 + i);
      n.vis = sVis * breathe * present[i]!;
    }

    const fVis = blend(FN_VIS, w);
    const fR = 0.78 + 1.38 * fVis;
    const fRot = (t - enteredAt[1]!) * 0.085;
    const cosR = Math.cos(fRot);
    const sinR = Math.sin(fRot);
    fns.forEach((_, i) => {
      const s = fnSlots[i]!;
      const n = nodes[FN0 + i]!;
      n.pos.set((s.x * cosR + s.z * sinR) * fR, s.y * fR * 0.92, (-s.x * sinR + s.z * cosR) * fR);
      n.vis = fVis;
    });

    nodes[HOLDER]!.vis = blend(HOLDER_VIS, w);
    nodes[HOLDER]!.pos.set(-0.85, 1.15 + (reducedMotion ? 0 : Math.sin(t * 0.85) * 0.045), 0.72);

    stds.forEach((_, i) => {
      const n = nodes[STD0 + i]!;
      const a = -Math.PI / 2 + (i / Math.max(stds.length, 1)) * Math.PI * 2 + dSpin;
      const y = Math.sin(a) * STD_R;
      n.pos.set(Math.cos(a) * STD_R, y * Math.cos(STD_TILT), -y * Math.sin(STD_TILT));
      n.vis = dVis;
    });

    {
      const pos = nodePoints.geometry.getAttribute('position') as BufferAttribute;
      const size = nodePoints.geometry.getAttribute('aSize') as BufferAttribute;
      const col = nodePoints.geometry.getAttribute('aColor') as BufferAttribute;
      const hol = nodePoints.geometry.getAttribute('aHollow') as BufferAttribute;
      nodes.forEach((n, i) => {
        pos.setXYZ(i, n.pos.x, n.pos.y, n.pos.z);
        size.setX(i, n.size * Math.min(n.vis, 1.2));
        if (i < FN0) {
          col.setXYZ(i, n.color.r, n.color.g, n.color.b);
          hol.setX(i, n.hollow);
        }
      });
      pos.needsUpdate = true;
      size.needsUpdate = true;
      col.needsUpdate = true;
      hol.needsUpdate = true;
    }

    /* curved 3D custody arcs + traveling signature pulses */
    const at = (idx: number) => (idx < 0 ? tmp.set(0, 0, 0) : nodes[idx]!.pos);
    const visOf = (idx: number) => (idx < 0 ? 1 : Math.min(nodes[idx]!.vis, 1));
    const pPos = pulses.geometry.getAttribute('position') as BufferAttribute;
    const pSize = pulses.geometry.getAttribute('aSize') as BufferAttribute;
    let p = 0;

    edges.forEach((e, i) => {
      const v = w[e.chapter]! * Math.min(visOf(e.a), visOf(e.b));
      const A = at(e.a);
      const B = nodes[e.b]!.pos;

      /* Quadratic Bézier control point lifted smoothly off the chord for sculptural arc depth. */
      ctrl.set((A.x + B.x) * 0.5, (A.y + B.y) * 0.5 + e.arch, (A.z + B.z) * 0.5 + e.arch * 0.55);

      let color = e.color;
      let alpha = Math.min(1, e.alpha * lineGain) * v;
      let flow = 1;
      if (e.signer !== undefined) {
        const L = lit[e.signer]!;
        const open = e.chapter === 0 || e.chapter === 4 ? 1 - sealF : 1;
        color = edgeTint.copy(COLOR.dim).lerp(COLOR.accent, L);
        alpha = Math.min(1, MathUtils.lerp(0.14, 0.54, L) * lineGain) * (0.45 + 0.55 * open) * v;
        flow = L * open;
      }

      const segBase = i * EDGE_SEGMENTS;
      for (let s = 0; s < EDGE_SEGMENTS; s++) {
        const u0 = s / EDGE_SEGMENTS;
        const u1 = (s + 1) / EDGE_SEGMENTS;
        evalQuad(q0, A, ctrl, B, u0);
        evalQuad(q1, A, ctrl, B, u1);
        const idx6 = (segBase + s) * 6;
        edgePos[idx6] = q0.x;
        edgePos[idx6 + 1] = q0.y;
        edgePos[idx6 + 2] = q0.z;
        edgePos[idx6 + 3] = q1.x;
        edgePos[idx6 + 4] = q1.y;
        edgePos[idx6 + 5] = q1.z;

        const idx8 = (segBase + s) * 8;
        const a0 = alpha * (0.48 + 0.52 * u0);
        const a1 = alpha * (0.48 + 0.52 * u1);
        edgeCol[idx8] = color.r;
        edgeCol[idx8 + 1] = color.g;
        edgeCol[idx8 + 2] = color.b;
        edgeCol[idx8 + 3] = a0;
        edgeCol[idx8 + 4] = color.r;
        edgeCol[idx8 + 5] = color.g;
        edgeCol[idx8 + 6] = color.b;
        edgeCol[idx8 + 7] = a1;
      }

      if (e.pulse) {
        for (let j = 0; j < PULSES_PER_EDGE; j++) {
          const u = reducedMotion ? 0.5 : (t * 0.44 + j / PULSES_PER_EDGE + i * 0.137) % 1;
          /* Pulses travel inward from B toward A along the same 3D arc. */
          evalQuad(q0, B, ctrl, A, u);
          pPos.setXYZ(p, q0.x, q0.y, q0.z);
          pSize.setX(p, reducedMotion ? 0 : 0.44 * v * flow * Math.sin(Math.PI * u));
          p++;
        }
      }
    });

    (edgeGeo.getAttribute('position') as BufferAttribute).needsUpdate = true;
    (edgeGeo.getAttribute('color') as BufferAttribute).needsUpdate = true;
    pPos.needsUpdate = true;
    pSize.needsUpdate = true;

    const pxPerUnit = (H * dpr) / (2 * TAN_HALF);
    pointMat.uniforms.uPx!.value = pxPerUnit * scale;

    renderer.render(scene, camera);

    /* ---------- stage-bounded HUD labels (zero ghosting, zero bracket overflow) ---------- */
    const centreDepth = tmp.set(0, 0, 0).applyMatrix4(tilt.matrixWorld).z;
    const sr = tgt.rect;
    const padX = 14;
    const minX = Math.max(8, sr.left + padX);
    const maxX = Math.min(W >= 1280 ? W - 44 : W - 8, sr.right - padX);
    const minY = Math.max(66, sr.top + 52);
    const maxY = Math.min(H - 12, sr.bottom - 38);

    for (const l of labels) {
      const n = nodes[l.node]!;
      /* Tight smoothstep prevents ghosting of the outgoing chapter's label during transitions. */
      const alpha = MathUtils.smoothstep(Math.min(n.vis, 1), 0.42, 0.88);
      if (alpha < 0.02) {
        l.el.style.opacity = '0';
        l.el.style.visibility = 'hidden';
        continue;
      }
      proj.copy(n.pos).multiplyScalar(l.out).applyMatrix4(tilt.matrixWorld);
      const behind = l.side === 'right' && proj.z < centreDepth - 0.45 * scale ? 0.62 : 1;
      proj.project(camera);
      const x = (proj.x * 0.5 + 0.5) * W;
      const y = (-proj.y * 0.5 + 0.5) * H;
      const gap = 16 + n.size * 10;

      /* Flip cleanly to the left side whenever extending right would cross the stage's right viewfinder bracket. */
      const flip = l.side === 'right' && x + gap + l.w > maxX;
      const free = l.side === 'right' ? (flip ? x - gap - l.w : x + gap) : x - l.w / 2;
      const left = MathUtils.clamp(free, minX, Math.max(minX, maxX - l.w));
      const top = MathUtils.clamp(y - l.h / 2, minY, Math.max(minY, maxY - l.h));

      if (l.line && l.dot) {
        const lineW = Math.abs(left - free) < 2 ? Math.max(0, Math.round(gap - n.size * 5 - 3)) : 0;
        if (l.flipped !== flip) {
          l.flipped = flip;
          l.line.style.left = flip ? '100%' : '';
          l.line.style.right = flip ? '' : '100%';
          l.dot.style.left = flip ? '' : '-3px';
          l.dot.style.right = flip ? '-3px' : '';
        }
        if (l.lineW !== lineW) {
          l.lineW = lineW;
          l.line.style.width = `${lineW}px`;
          l.dot.style.display = lineW > 4 ? 'block' : 'none';
        }
      }
      l.el.style.visibility = 'visible';
      l.el.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      l.el.style.opacity = String(alpha * behind);
    }

    if (firstFrame) {
      firstFrame = false;
      sceneBus.setStatus('ready');
    }
  };

  gsap.ticker.add(tick);

  const onLost = (e: Event) => {
    e.preventDefault();
    gsap.ticker.remove(tick);
    sceneBus.setStatus('failed');
  };
  canvas.addEventListener('webglcontextlost', onLost);

  return {
    dispose() {
      gsap.ticker.remove(tick);
      canvas.removeEventListener('webglcontextlost', onLost);
      ro.disconnect();
      for (const l of labels) l.el.remove();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      sceneBus.setStatus('idle');
    },
  };
}
