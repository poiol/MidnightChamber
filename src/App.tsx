import {
  ArrowRight, Check, Copy, Crosshair, DoorOpen, Eye, Flame, Ghost,
  Link2, LockKeyhole, RotateCw, ScrollText, Sparkles, Timer, UserX, Users, X, Zap,
} from "lucide-react";
import * as THREE from "three";
import { useCallback, useEffect, useRef, useState } from "react";
import characters from "./data/characters.json";
import { ITEMS, ROUND_EVENTS, TALENTS, type ClientMessage, type Effect, type LogEntry, type PublicRoom, type RoomMessage, type SelfState } from "./shared";
import { adventurer, inks, Kit, positions, positionsForCount, revolver } from "./voxels";

const ROOM_KEY_PREFIX = "midnight-chamber:room:";
const NICKNAME_KEY = "midnight-chamber:nickname";
const SHOWCASE_KEYS = ["Amiya", "Texas", "Exusiai", "Ch'en", "Surtr", "Skadi", "Blaze", "Mudrock"]
  .map(name => characters.find(character => character.nameEn === name)?.key)
  .filter((key): key is string => Boolean(key));
function GitHubMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
    <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.1c-3.1.67-3.76-1.31-3.76-1.31-.51-1.29-1.24-1.63-1.24-1.63-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15 1 .1.68 2.49 3.9 1.75.1-.72.4-1.21.72-1.49-2.48-.28-5.09-1.24-5.09-5.53 0-1.22.44-2.21 1.15-2.99-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.44 3.05-1.14 3.05-1.14.61 1.54.23 2.68.11 2.96.72.78 1.15 1.77 1.15 2.99 0 4.3-2.62 5.24-5.12 5.52.4.35.76 1.03.76 2.08v3.09c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
  </svg>;
}
function token() { return [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join(""); }
function guestName() {
  const saved = localStorage.getItem(NICKNAME_KEY)?.trim();
  if (saved) return saved.replace(/\s+/g, " ").slice(0, 12);
  const generated = `夜客-${token().slice(0, 4).toUpperCase()}`;
  localStorage.setItem(NICKNAME_KEY, generated);
  return generated;
}
function cleanNickname(value: string) { return value.trim().replace(/\s+/g, " ").slice(0, 12); }
function roomFromUrl() { return new URLSearchParams(location.search).get("room")?.toUpperCase() ?? ""; }
function roomToken(code: string) { return localStorage.getItem(`${ROOM_KEY_PREFIX}${code}`); }
type SoundCue = "round" | "item" | "loot" | "live" | "blank" | "damage" | "death" | "coins";
let soundContext: AudioContext | null = null;
function unlockSounds() {
  if (typeof window === "undefined" || !window.AudioContext) return;
  soundContext ??= new AudioContext();
  if (soundContext.state === "suspended") void soundContext.resume().catch(() => {});
}
function playSound(cue: SoundCue) {
  const context = soundContext;
  if (!context) return;
  if (context.state === "suspended") void context.resume().catch(() => {});
  const now = context.currentTime + .015;
  const tone = (frequency: number, duration: number, wave: OscillatorType, volume: number, delay = 0, endFrequency?: number) => {
    const start = now + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + .02);
  };
  const noise = (duration: number, volume: number, cutoff: number) => {
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(now);
    source.stop(now + duration + .02);
  };
  const burst = (duration: number, volume: number, frequency: number, delay = 0) => {
    const start = now + delay;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) {
      const envelope = 1 - i / samples.length;
      samples[i] = (Math.random() * 2 - 1) * envelope * envelope;
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 1.15;
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .002);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(start);
    source.stop(start + duration + .02);
  };
  if (cue === "round") {
    tone(520, .18, "triangle", .045);
    tone(780, .24, "triangle", .04, .1);
    tone(1040, .18, "sine", .025, .2);
  } else if (cue === "item") {
    tone(680, .075, "square", .025);
    tone(980, .13, "triangle", .04, .065);
  } else if (cue === "loot") {
    tone(820, .1, "triangle", .045);
    tone(1120, .13, "triangle", .04, .075);
    tone(1480, .16, "sine", .03, .15);
  } else if (cue === "live") {
    burst(.065, .42, 1850);
    tone(68, .28, "sine", .14, 0, 34);
    tone(108, .22, "sawtooth", .1, .004, 42);
    tone(2400, .045, "square", .055, .008, 980);
  } else if (cue === "blank") {
    tone(180, .11, "square", .035, 0, 92);
    tone(510, .065, "triangle", .025, .02, 230);
    burst(.018, .035, 1100, .006);
  } else if (cue === "damage") {
    tone(240, .13, "sine", .07, 0, 82);
    tone(760, .08, "triangle", .038, .045, 460);
  } else if (cue === "coins") {
    burst(.025, .055, 3200);
    tone(1160, .085, "triangle", .05, .018, 780);
    tone(1740, .075, "triangle", .045, .052, 1210);
    tone(2360, .06, "sine", .035, .088, 1650);
    tone(920, .09, "triangle", .042, .13, 610);
    tone(1510, .075, "triangle", .038, .172, 990);
    burst(.022, .045, 2800, .205);
  } else {
    noise(.2, .14, 620);
    tone(100, .32, "sawtooth", .11, 0, 38);
    tone(780, .12, "triangle", .04, .08, 370);
    tone(540, .14, "triangle", .035, .17, 260);
  }
}
type Fx = Effect & { key: string; text: string };
type Actor = ReturnType<typeof adventurer> & {
  model: THREE.Object3D | null;
  mixer: THREE.AnimationMixer | null;
  rigAction: THREE.AnimationAction | null;
  poseBones: Array<{ bone: THREE.Bone; restZ: number; sway: number }>;
  requestId: number;
  focusRing: THREE.Mesh;
  closedEyes: THREE.Group;
  gun: THREE.Group;
  gunModel: THREE.Group;
  gunRest: THREE.Vector3;
  gunRestYaw: number;
};
type CoinBody = {
  active: boolean;
  age: number;
  settledAt: number;
  bounces: number;
  pileHeight: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rotation: THREE.Vector3;
  spin: THREE.Vector3;
};

function characterByKey(key?: string) {
  return characters.find(character => character.key === key);
}

type ItemRole = "offense" | "defense" | "healing" | "utility";

function itemRole(itemId: string): ItemRole {
  if (["jammer", "mark", "swindle", "overcharge", "silverbullet", "burst"].includes(itemId)) return "offense";
  if (["plate", "coin", "smoke", "mirrorplate", "pocketwatch"].includes(itemId)) return "defense";
  if (["patch", "tonic", "cigarette", "expiredmedicine", "fatecoin", "wilddie", "highroller"].includes(itemId)) return "healing";
  return "utility";
}

function itemRoleLabel(role: ItemRole): string {
  return role === "offense" ? "进攻" : role === "defense" ? "防御" : role === "healing" ? "治疗" : "功能";
}

function logTextParts(text: string, players: PublicRoom["players"]) {
  const names = [...new Set(players.map(player => player.name).filter(Boolean))].sort((a, b) => b.length - a.length);
  const itemNames = ITEMS.map(item => item.name).sort((a, b) => b.length - a.length);
  const choices = [...new Set([...names, ...itemNames])];
  const escaped = choices.map(value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(第\\s*\\d+\\s*轮|\\d+\\s*点(?:耐久|伤害)|${escaped.join("|")})`, "g");
  return text.split(pattern).filter(Boolean).map((part, index) => {
    if (/^第\s*\d+\s*轮$/.test(part)) return <strong className="log-mark log-round" key={`${part}-${index}`}>{part}</strong>;
    if (/^\d+\s*点(?:耐久|伤害)$/.test(part)) return <strong className="log-mark log-damage" key={`${part}-${index}`}>{part}</strong>;
    const playerIndex = players.findIndex(player => player.name === part);
    if (playerIndex >= 0) return <strong className="log-mark log-player" key={`${part}-${index}`} style={{ color: inks[playerIndex] }}>{part}</strong>;
    if (itemNames.includes(part)) return <strong className="log-mark log-item" key={`${part}-${index}`}>{part}</strong>;
    return <span key={`${part}-${index}`}>{part}</span>;
  });
}

function disposeAvatar(root: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
}

function TavernScene({ room, self, logs, secondsLeft, onAim }: { room: PublicRoom | null; self: SelfState | null; logs: LogEntry[]; secondsLeft: number; onAim: (id: string) => boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const eventBanner = useRef<HTMLDivElement>(null);
  const [fx, setFx] = useState<Fx | null>(null);
  const [focusedId, setFocusedId] = useState("");
  const lastLog = useRef("");
  const lastRoundCue = useRef("");
  const healthHistory = useRef(new Map<string, number>());
  const coinBurst = useRef<(index: number, count: number, seed: string) => void>(() => {});
  const clearCoinField = useRef<() => void>(() => {});
  const sparkBurst = useRef<(index: number, seed: string) => void>(() => {});
  const tagNodes = useRef(new Map<string, HTMLButtonElement>());
  const coinGameKey = useRef("");
  const canTarget = !!(room?.phase === "playing" && self && room.turnPlayerId === self.id);
  const active = useRef({ room, onAim, canTarget });
  active.current = { room, onAim, canTarget };
  const actors = useRef<Actor[]>([]);
  const burstRef = useRef<THREE.Group | null>(null);
  const flashRef = useRef<THREE.PointLight | null>(null);
  const lights = useRef<{
    warm: THREE.PointLight;
    room: THREE.PointLight;
    table: THREE.PointLight;
    window: THREE.PointLight;
    fill: THREE.HemisphereLight;
    moon: THREE.DirectionalLight;
    lanterns: THREE.PointLight[];
    spotlight: THREE.SpotLight;
    fire: THREE.PointLight;
    snow: THREE.Group;
    lanternFlame: THREE.MeshStandardMaterial;
    glows: THREE.Sprite[];
  } | null>(null);
  const aimState = useRef({ shooterId: "", targetId: "", enabled: false });
  aimState.current = { shooterId: room?.turnPlayerId ?? "", targetId: focusedId, enabled: room?.phase === "playing" };
  const displayKeys = room
    ? room.players.map((player, index) => player.characterKey ?? SHOWCASE_KEYS[index % SHOWCASE_KEYS.length] ?? "")
    : SHOWCASE_KEYS;
  const displaySignature = displayKeys.join("|");
  useEffect(() => {
    if (!host.current) return;
    const container = host.current, scene = new THREE.Scene();
    const tableOffsetZ = .82;
    scene.background = new THREE.Color(0x17191d); scene.fog = new THREE.Fog(0x17191d, 20, 40);
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
    const cameraTarget = new THREE.Vector3(0, 1.7, tableOffsetZ);
    const cameraAzimuth = .22;
    let cameraDistance = 17.8;
    let cameraHeight = 12.6;
    const placeCamera = () => {
      camera.position.set(Math.sin(cameraAzimuth) * cameraDistance, cameraHeight, Math.cos(cameraAzimuth) * cameraDistance);
      camera.lookAt(cameraTarget);
    };
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; container.appendChild(renderer.domElement);
    const resize = () => {
      const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight;
      const portrait = w / h < .82;
      const narrowPortrait = w / h < .6;
      renderer.setPixelRatio(Math.min(devicePixelRatio, narrowPortrait ? 2 : portrait ? 1.8 : 1.6));
      renderer.toneMappingExposure = portrait ? .96 : .92;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = narrowPortrait ? 58 : portrait ? 54 : 35;
      cameraDistance = narrowPortrait ? 18.6 : portrait ? 18 : 17.8;
      cameraHeight = narrowPortrait ? 13.8 : portrait ? 13.4 : 12.6;
      cameraTarget.y = narrowPortrait ? 1.35 : portrait ? 1.45 : 1.7;
      const fog = scene.fog as THREE.Fog;
      fog.near = portrait ? 30 : 20;
      fog.far = portrait ? 56 : 40;
      placeCamera();
      camera.updateProjectionMatrix();
    };
    resize(); addEventListener("resize", resize);
    const kit = new Kit();
    const portrait = innerWidth / innerHeight < .82;
    const fill = new THREE.HemisphereLight(0xffe5c3, 0x263a45, portrait ? 2.9 : 2.15); scene.add(fill);
    const moon = new THREE.DirectionalLight(0xffd59b, 2.45); moon.position.set(-8, 16, 9); moon.castShadow = true;
    moon.shadow.mapSize.set(portrait ? 1024 : 1536, portrait ? 1024 : 1536); moon.shadow.camera.left = -12; moon.shadow.camera.right = 12; moon.shadow.camera.top = 12; moon.shadow.camera.bottom = -12; moon.shadow.camera.near = 1; moon.shadow.camera.far = 34; moon.shadow.bias = -.0003; moon.shadow.normalBias = .035; moon.shadow.radius = 2.4; scene.add(moon);
    const lamp = new THREE.PointLight(0xffae55, 5.6, 15, 2); lamp.position.set(0, 7, 1); scene.add(lamp);
    const lamp2 = new THREE.PointLight(0x55d8ca, 2.8, 15, 2); lamp2.position.set(0, 4, -5.8); scene.add(lamp2);
    const tableLight = new THREE.PointLight(0xffc46d, 2.6, 8.5, 2); tableLight.position.set(0, 4.8, tableOffsetZ); scene.add(tableLight);
    const windowLight = new THREE.PointLight(0x6fa8ff, 1.7, 13, 2); windowLight.position.set(0, 4.6, -7.25); scene.add(windowLight);
    const lanterns = [-8.1, 8.1].map(x => {
      const lantern = new THREE.PointLight(0xffb04d, 3, 12, 2);
      lantern.position.set(x, 5.5, -7.55);
      scene.add(lantern);
      return lantern;
    });
    const lanternFlame = new THREE.MeshStandardMaterial({ color: 0xffbd58, emissive: 0xff6d28, emissiveIntensity: 1.5, roughness: .4 });
    const fireLight = new THREE.PointLight(0xff6a2c, 2.8, 9, 2);
    fireLight.position.set(7.2, 2.2, -3.1);
    scene.add(fireLight);
    const spotlight = new THREE.SpotLight(0xffe3a0, 0, 22, Math.PI / 8, .55, 1.2);
    spotlight.position.set(0, 8, 0);
    spotlight.target.position.set(0, 1.5, 0);
    spotlight.castShadow = true;
    scene.add(spotlight, spotlight.target);
    lights.current = { warm: lamp, room: lamp2, table: tableLight, window: windowLight, fill, moon, lanterns, spotlight, fire: fireLight, snow: new THREE.Group(), lanternFlame, glows: [] };
    const mat = (color: number, rough = 1, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const addBox = (pos: [number, number, number], scale: [number, number, number], color: number, parent: THREE.Object3D = scene, material?: THREE.Material) => { const mesh = new THREE.Mesh(cube, material ?? mat(color)); mesh.position.set(...pos); mesh.scale.set(...scale); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; };
    const addCylinder = (pos: [number, number, number], radiusTop: number, radiusBottom: number, height: number, color: number, parent: THREE.Object3D = scene, material?: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 24), material ?? mat(color));
      mesh.position.set(...pos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = 64;
    glowCanvas.height = 64;
    const glowContext = glowCanvas.getContext("2d");
    if (glowContext) {
      const gradient = glowContext.createRadialGradient(32, 32, 1, 32, 32, 32);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(.22, "rgba(255,255,255,.82)");
      gradient.addColorStop(.58, "rgba(255,255,255,.2)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      glowContext.fillStyle = gradient;
      glowContext.fillRect(0, 0, 64, 64);
    }
    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    glowTexture.colorSpace = THREE.SRGBColorSpace;
    const addGlow = (pos: [number, number, number], color: number, size: number, opacity: number) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      sprite.position.set(...pos);
      sprite.scale.set(size, size, 1);
      scene.add(sprite);
      lights.current?.glows.push(sprite);
      return sprite;
    };
    addBox([0, -.55, 0], [18, .4, 17], 0x3a3538);
    addBox([0, -.32, 0], [10.4, .045, 10.4], 0x57363a);
    addBox([0, -.29, 0], [9.9, .025, 9.9], 0x68423f);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(4.85, 48), mat(0x3d2932, .94, .02));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = -.255;
    rug.receiveShadow = true;
    scene.add(rug);
    const rugTrim = new THREE.Mesh(new THREE.TorusGeometry(4.72, .055, 6, 48), mat(0x9b613c, .6, .15));
    rugTrim.rotation.x = -Math.PI / 2;
    rugTrim.position.y = -.235;
    rugTrim.receiveShadow = true;
    scene.add(rugTrim);
    const tableShadow = new THREE.Mesh(new THREE.CircleGeometry(3.25, 40), new THREE.MeshBasicMaterial({ color: 0x151219, transparent: true, opacity: .3, depthWrite: false }));
    tableShadow.rotation.x = -Math.PI / 2;
    tableShadow.position.set(0, -.19, tableOffsetZ);
    scene.add(tableShadow);
    const windowCenters = [-5.6, 0, 5.6];
    const windowWidth = 3.15, windowBottom = 1.85, windowTop = 6.25;
    const wallRanges: [number, number][] = [[-9, -7.175], [-4.025, -1.575], [1.575, 4.025], [7.175, 9]];
    for (const [left, right] of wallRanges) addBox([(left + right) / 2, 3.9, -8.35], [right - left, 7.2, .24], 0x583a3b);
    addBox([0, windowBottom / 2, -8.35], [18, windowBottom, .24], 0x60403e);
    addBox([0, (windowTop + 7.5) / 2, -8.35], [18, 7.5 - windowTop, .24], 0x60403e);
    const skyMat = new THREE.MeshBasicMaterial({ color: 0x142642 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x527698, roughness: .24, metalness: .3, transparent: true, opacity: .2, depthWrite: false });
    for (const x of windowCenters) {
      const middle = (windowBottom + windowTop) / 2;
      addBox([x, middle, -8.49], [windowWidth - .2, windowTop - windowBottom - .16, .035], 0x142642, scene, skyMat);
      addBox([x, middle, -8.39], [windowWidth - .34, windowTop - windowBottom - .3, .035], 0x527698, scene, glassMat);
      for (let k = 0; k < 7; k++) {
        const offset = -1.25 + k * .42, height = .35 + (k % 3) * .23;
        addBox([x + offset, windowBottom + height / 2, -8.445], [.35, height, .055], k % 2 ? 0x101d38 : 0x172442, scene, new THREE.MeshBasicMaterial({ color: k % 2 ? 0x101d38 : 0x172442 }));
        if (k === 2 || k === 5) addBox([x + offset + .05, windowBottom + height + .12, -8.435], [.08, .12, .05], 0xe8a75b, scene, new THREE.MeshBasicMaterial({ color: 0xe8a75b }));
      }
      for (const side of [-1, 1]) addBox([x + side * (windowWidth / 2), middle, -8.15], [.16, windowTop - windowBottom + .12, .2], 0x9b633d);
      for (const y of [windowBottom, windowTop]) addBox([x, y, -8.15], [windowWidth + .16, .19, .2], 0xb87843);
      addBox([x, middle, -8.13], [.12, windowTop - windowBottom, .2], 0x8b593b);
      addBox([x, middle, -8.12], [windowWidth, .1, .2], 0x8b593b);
      addBox([x, windowBottom - .16, -8.01], [windowWidth + .42, .21, .4], 0xc68a4e);
      addGlow([x, middle, -8.46], 0x76a9ff, 3.65, .105);
    }
    const sideCenters = [-5.55, -1.85, 1.85, 5.55], sideWidth = 2.8;
    const sideRanges: [number, number][] = [[-8.25, -6.95], [-4.15, -3.25], [-.45, .45], [3.25, 4.15], [6.95, 8.25]];
    for (const side of [-1, 1]) {
      const wallX = side * 8.8;
      for (const [start, end] of sideRanges) addBox([wallX, 3.9, (start + end) / 2], [.24, 7.2, end - start], 0x583a3b);
      addBox([wallX, windowBottom / 2, 0], [.24, windowBottom, 16.5], 0x60403e);
      addBox([wallX, (windowTop + 7.5) / 2, 0], [.24, 7.5 - windowTop, 16.5], 0x60403e);
      for (const z of sideCenters) {
        const middle = (windowBottom + windowTop) / 2;
        addBox([side * 9.02, middle, z], [.035, windowTop - windowBottom - .12, sideWidth - .16], 0x112340, scene, new THREE.MeshBasicMaterial({ color: 0x112340 }));
        addBox([side * 8.98, middle, z], [.035, windowTop - windowBottom - .25, sideWidth - .28], 0x527698, scene, glassMat);
        for (let k = 0; k < 4; k++) {
          const offset = -.95 + k * .62, height = .32 + (k % 3) * .2;
          addBox([side * 8.94, windowBottom + height / 2, z + offset], [.05, height, .4], k % 2 ? 0x101d38 : 0x172442, scene, new THREE.MeshBasicMaterial({ color: k % 2 ? 0x101d38 : 0x172442 }));
        }
        for (const end of [-1, 1]) addBox([side * 8.62, middle, z + end * sideWidth / 2], [.2, windowTop - windowBottom + .12, .16], 0x9b633d);
        for (const y of [windowBottom, windowTop]) addBox([side * 8.62, y, z], [.2, .19, sideWidth + .16], 0xb87843);
        addBox([side * 8.61, middle, z], [.2, .12, sideWidth], 0x8b593b);
        addBox([side * 8.48, windowBottom - .16, z], [.4, .21, sideWidth + .38], 0xc68a4e);
      }
    }
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xd6e8ff });
    addBox([-6.3, 5.45, -8.43], [.54, .54, .04], 0xd6e8ff, scene, moonMat);
    for (const [x, y] of [[-4.9, 5.45], [-6.8, 4.4], [-5.2, 3.55], [-.7, 5.35], [.85, 3.55], [4.8, 3.5], [5.2, 5.4], [6.4, 4.1]]) {
      addBox([x, y, -8.43], [.08, .08, .04], 0xbddcff, scene, new THREE.MeshBasicMaterial({ color: 0xbddcff }));
    }
    for (const x of [-8.1, 8.1]) {
      addBox([x, 6.05, -7.55], [.16, 1.2, .16], 0x704432);
      addBox([x, 5.55, -7.55], [.5, .18, .48], 0x9c572f);
      addBox([x, 5.04, -7.55], [.34, .72, .34], 0xffbd58, scene, lanternFlame);
      addBox([x, 4.57, -7.55], [.5, .14, .48], 0x8b4d35);
      addGlow([x, 5.02, -7.7], 0xffa349, 2.7, .2);
    }
    addBox([0, 1.25, -6.9], [7.6, 1.6, 1.3], 0x61332b);
    addBox([0, 2.12, -6.9], [7.95, .19, 1.48], 0xd28a43);
    addBox([0, 2.33, -6.9], [7.66, .12, 1.25], 0x914e32);
    for (let x = -3.3; x <= 3.3; x += .66) { addBox([x, 1.27, -6.23], [.11, 1.36, .04], 0x9f6037); addBox([x, .71, -6.19], [.12, .085, .045], 0xe0a456); }
    for (let row = 0; row < 2; row++) {
      for (const x of [-2.7, 2.7]) {
        addBox([x, 3.28 + row * 1.02, -7.62], [2.22, .14, .66], 0x9c613b);
      }
      for (let k = 0; k < 6; k++) {
        const colors = [0x47b0aa, 0xe57e42, 0x9f72d2, 0xd6c75f, 0x56a0e6];
        const side = k < 3 ? -1 : 1, local = (k % 3) - 1;
        const x = side * 2.7 + local * .6;
        const bottle = addBox([x, 3.73 + row * 1.02, -7.72], [.3, .78 + (k % 3) * .1, .27], colors[(k + row * 2) % colors.length], scene, mat(colors[(k + row * 2) % colors.length], .28, .15));
        bottle.rotation.z = ((k % 3) - 1) * .06;
        addBox([x, 4.05 + row * 1.02, -7.72], [.16, .13, .16], 0xe3b75f);
      }
    }
    addBox([-7.5, 2.1, -6.9], [1.3, 3.2, 1.2], 0x452b2c); addBox([-7.5, 3.75, -6.9], [1.6, .18, 1.55], 0xc58a43);
    for (let k = 0; k < 5; k++) addBox([-7.95 + (k % 3) * .42, 4.16 + Math.floor(k / 3) * .46, -6.9], [.22, .62, .22], [0x47b0aa, 0xe57e42, 0x9f72d2, 0xd6c75f, 0x56a0e6][k], scene, mat([0x47b0aa, 0xe57e42, 0x9f72d2, 0xd6c75f, 0x56a0e6][k], .28, .15));
    const hearth = addBox([7.2, 1.5, -3.2], [2.5, 3, 1.2], 0x3a2934);
    for (let k = 0; k < 5; k++) addBox([6.45 + (k % 3) * .65, 2.45 + Math.floor(k / 3) * .6, -3.84], [.52, .52, .28], 0x7f4b3b);
    addBox([7.2, 1.15, -3.92], [1.55, .55, .13], 0x171723);
    for (let k = 0; k < 9; k++) { const ember = addBox([6.6 + Math.random() * 1.2, 1.47 + Math.random() * 1.1, -3.8], [.12 + Math.random() * .14, .5 + Math.random() * .8, .12], k % 2 ? 0xffb23f : 0xf0522b); ember.userData.phase = Math.random() * 10; }
    addGlow([7.2, 2.45, -3.86], 0xff7b3f, 2.55, .16);
    const snow = lights.current!.snow;
    const snowGeometry = new THREE.BoxGeometry(.055, .055, .055);
    const snowMaterial = new THREE.MeshBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: .9 });
    for (let k = 0; k < (portrait ? 52 : 84); k++) {
      const flake = new THREE.Mesh(snowGeometry, snowMaterial);
      const window = Math.floor(Math.random() * 7);
      if (window < 3) {
        const x = windowCenters[window] + (Math.random() - .5) * 2.7;
        flake.position.set(x, windowBottom + .15 + Math.random() * (windowTop - windowBottom - .3), -8.22);
      } else {
        const side = window < 5 ? -1 : 1, z = sideCenters[Math.floor(Math.random() * sideCenters.length)] + (Math.random() - .5) * 2.4;
        flake.position.set(side * 8.72, windowBottom + .15 + Math.random() * (windowTop - windowBottom - .3), z);
        flake.userData.side = side;
      }
      flake.userData.side ??= 0;
      flake.userData.drift = Math.random() * 10;
      flake.userData.speed = .3 + Math.random() * .55;
      snow.add(flake);
    }
    snow.visible = false;
    scene.add(snow);
    const moteCount = portrait ? 26 : 44;
    const motePositions = new Float32Array(moteCount * 3);
    const moteSpeeds = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - .5) * 13.5;
      motePositions[i * 3 + 1] = .55 + Math.random() * 5.9;
      motePositions[i * 3 + 2] = -6.2 + Math.random() * 9.2;
      moteSpeeds[i] = .035 + Math.random() * .08;
    }
    const moteGeometry = new THREE.BufferGeometry();
    moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
    const moteMaterial = new THREE.PointsMaterial({ color: 0xffd88b, size: portrait ? .045 : .055, transparent: true, opacity: .46, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const motes = new THREE.Points(moteGeometry, moteMaterial);
    motes.frustumCulled = false;
    scene.add(motes);
    const table = new THREE.Group(); table.position.z = tableOffsetZ; scene.add(table);
    addGlow([0, 1.75, tableOffsetZ + .02], 0xffb957, 4.7, .075);
    addCylinder([0, .76, 0], 1.68, 1.95, .65, 0x53383a, table);
    addCylinder([0, .38, 0], 2.08, 2.2, .18, 0x493438, table);
    addCylinder([0, 1.18, 0], 2.75, 2.75, .34, 0x593238, table);
    addCylinder([0, 1.42, 0], 2.63, 2.63, .2, 0xb8773c, table);
    addCylinder([0, 1.56, 0], 2.47, 2.47, .12, 0x25766e, table);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, .075, 6, 32), mat(0xf1c96f, .3, .8));
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 1.64;
    outerRing.castShadow = true;
    outerRing.receiveShadow = true;
    table.add(outerRing);
    addCylinder([0, 1.65, 0], .78, .78, .045, 0x241d22, table);
    addCylinder([0, 1.69, 0], .61, .61, .025, 0xa92e37, table);
    const rouletteInnerRing = new THREE.Mesh(new THREE.TorusGeometry(.61, .035, 5, 24), mat(0xf1c96f, .3, .8));
    rouletteInnerRing.rotation.x = Math.PI / 2;
    rouletteInnerRing.position.y = 1.71;
    rouletteInnerRing.castShadow = true;
    rouletteInnerRing.receiveShadow = true;
    table.add(rouletteInnerRing);
    for (let k = 0; k < 12; k++) {
      const angle = k * Math.PI / 6;
      const marker = addBox([Math.cos(angle) * .4, 1.715, Math.sin(angle) * .4], [.12, .025, .28], k % 2 ? 0x2a2024 : 0xe3c66e, table);
      marker.rotation.y = -angle;
    }
    addCylinder([0, 1.735, 0], .16, .16, .05, 0xe3b75f, table, mat(0xe3b75f, .25, .75));
    const eyeGeometry = new THREE.BoxGeometry(.2, .035, .035);
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0x211719, depthTest: false });
    const maximumSeats = positionsForCount(8);
    actors.current = maximumSeats.map((position, i) => {
      const seat = adventurer(scene, kit, i, position);
      seat.root.visible = false;
      seat.root.userData.avatarReady = false;
      const [x, z] = position;
      const gun = new THREE.Group();
      const gunModel = new THREE.Group();
      gunModel.rotation.x = Math.PI / 2;
      revolver(gunModel, kit);
      gun.add(gunModel);
      gun.scale.setScalar(.36);
      const radius = Math.hypot(x, z) || 1;
      const gunRest = new THREE.Vector3(x / radius * 2.12, 1.7, z / radius * 2.12);
      gun.position.copy(gunRest);
      const dx = -gunRest.x, dz = -gunRest.z;
      const gunRestYaw = Math.atan2(-dz, dx);
      gun.rotation.y = gunRestYaw;
      gun.visible = false;
      table.add(gun);
      const focusRing = new THREE.Mesh(
        new THREE.RingGeometry(1.03, 1.13, 8),
        new THREE.MeshBasicMaterial({ color: inks[i], transparent: true, opacity: 0, side: THREE.DoubleSide }),
      );
      focusRing.rotation.x = -Math.PI / 2;
      focusRing.position.y = .035;
      focusRing.visible = false;
      seat.root.add(focusRing);
      const closedEyes = new THREE.Group();
      closedEyes.position.set(0, 2.78, .59);
      for (const eyeX of [-.22, .22]) {
        const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
        eye.position.x = eyeX;
        eye.renderOrder = 6;
        closedEyes.add(eye);
      }
      closedEyes.visible = false;
      seat.root.add(closedEyes);
      return { ...seat, model: null, mixer: null, rigAction: null, poseBones: [], requestId: 0, focusRing, closedEyes, gun, gunModel, gunRest, gunRestYaw };
    });
    actors.current.forEach((actor, index) => {
      actor.root.userData.playerIndex = index;
      actor.root.traverse(obj => { obj.userData.avatar = true; });
    });
    const burst = new THREE.Group(); scene.add(burst); burstRef.current = burst;
    const impactRing = new THREE.Mesh(
      new THREE.RingGeometry(.12, .2, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd47a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    impactRing.rotation.x = -Math.PI / 2;
    impactRing.visible = false;
    scene.add(impactRing);
    const fxFlash = new THREE.PointLight(0xffd27a, 0, 6.5, 2);
    scene.add(fxFlash);
    flashRef.current = fxFlash;
    for (let k = 0; k < 16; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .1), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xffd86e : 0x47efdf, transparent: true }));
      p.visible = false;
      burst.add(p);
    }
    const playSpark = (index: number, seed: string) => {
      const [x, z] = positionsForCount(active.current.room?.players.length ?? SHOWCASE_KEYS.length)[index] ?? positions[index] ?? [0, 0, 0];
      burst.position.set(x, 2.2, z + tableOffsetZ);
      burst.userData.startedAt = performance.now() / 1000;
      burst.userData.seed = seed;
      burst.visible = true;
      impactRing.position.copy(burst.position);
      impactRing.userData.startedAt = burst.userData.startedAt;
      impactRing.visible = true;
      impactRing.scale.setScalar(.2);
      (impactRing.material as THREE.MeshBasicMaterial).opacity = .72;
      burst.children.forEach(child => {
        child.visible = true;
        child.scale.setScalar(.75);
        const material = (child as THREE.Mesh).material;
        if (!Array.isArray(material)) material.opacity = 1;
      });
    };
    sparkBurst.current = playSpark;
    const coinGeometry = new THREE.CylinderGeometry(.14, .14, .045, 10);
    const coinMaterial = new THREE.MeshStandardMaterial({ color: 0xd59a37, metalness: .78, roughness: .24, emissive: 0x3b2509, emissiveIntensity: .42 });
    const coinMesh = new THREE.InstancedMesh(coinGeometry, coinMaterial, 320);
    coinMesh.frustumCulled = false;
    scene.add(coinMesh);
    const coins: CoinBody[] = Array.from({ length: 320 }, () => ({
      active: false,
      age: 0,
      settledAt: 0,
      bounces: 0,
      pileHeight: 0,
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      rotation: new THREE.Vector3(),
      spin: new THREE.Vector3(),
    }));
    const coinDummy = new THREE.Object3D();
    coinDummy.position.set(0, -100, 0);
    coinDummy.scale.setScalar(0);
    coinDummy.updateMatrix();
    for (let i = 0; i < coins.length; i++) coinMesh.setMatrixAt(i, coinDummy.matrix);
    coinMesh.instanceMatrix.needsUpdate = true;
    clearCoinField.current = () => {
      coins.forEach(coin => {
        coin.active = false;
        coin.age = 0;
        coin.settledAt = 0;
        coin.bounces = 0;
        coin.pileHeight = 0;
      });
      for (let i = 0; i < coins.length; i++) coinMesh.setMatrixAt(i, coinDummy.matrix);
      coinMesh.instanceMatrix.needsUpdate = true;
    };
    const emitCoins = (index: number, count: number, seed: string) => {
      const [x, z] = positionsForCount(active.current.room?.players.length ?? SHOWCASE_KEYS.length)[index] ?? positions[index] ?? [0, 0, 0];
      let randomState = [...seed].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 2166136261);
      const random = () => {
        randomState = (randomState * 1664525 + 1013904223) >>> 0;
        return randomState / 4294967296;
      };
      for (let i = 0; i < count; i++) {
        const body = coins.find(coin => !coin.active) ?? coins.reduce((oldest, coin) => coin.age > oldest.age ? coin : oldest);
        const angle = random() * Math.PI * 2;
        const spread = count > 12 ? 1.2 : .82;
        const offsetRadius = Math.sqrt(random()) * spread;
        const speed = 1.25 + random() * (count > 12 ? 2.9 : 1.7);
        body.active = true;
        body.age = 0;
        body.settledAt = 0;
        body.bounces = 0;
        body.pileHeight = .1 + (1 - offsetRadius / spread) * (count > 12 ? .62 : .36) + random() * .12;
        body.position.set(x + Math.cos(angle) * offsetRadius, 2.08 + random() * .36, z + tableOffsetZ + Math.sin(angle) * offsetRadius);
        body.velocity.set(Math.cos(angle) * speed, 2 + random() * (count > 12 ? 3.1 : 2.2), Math.sin(angle) * speed);
        body.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
        body.spin.set((random() - .5) * 13, (random() - .5) * 9, (random() - .5) * 13);
      }
    };
    coinBurst.current = emitCoins;
    const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
    const playerAtPointer = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(actors.current.map(actor => actor.root), true)[0]?.object;
      let node: THREE.Object3D | null = hit ?? null;
      while (node && node.userData.playerIndex === undefined) node = node.parent;
      const index = node ? Number(node.userData.playerIndex) : -1;
      if (index >= 0) return active.current.room?.players[index];
      const projected = new THREE.Vector3();
      let closest: { player: PublicRoom["players"][number]; distance: number } | undefined;
      const hitRadius = Math.max(48, Math.min(108, rect.width * .085));
      actors.current.forEach((actor, actorIndex) => {
        const player = active.current.room?.players[actorIndex];
        if (!player || player.health <= 0 || !actor.root.visible) return;
        actor.root.getWorldPosition(projected);
        projected.y += 1.25;
        projected.project(camera);
        if (projected.z < -1 || projected.z > 1) return;
        const x = rect.left + (projected.x + 1) * rect.width / 2;
        const y = rect.top + (1 - projected.y) * rect.height / 2;
        const distance = Math.hypot(e.clientX - x, e.clientY - y);
        if (distance <= hitRadius && (!closest || distance < closest.distance)) closest = { player, distance };
      });
      return closest?.player;
    };
    const move = (e: PointerEvent) => {
      const player = playerAtPointer(e);
      const canSelect = active.current.canTarget && !!player && player.health > 0;
      renderer.domElement.style.cursor = canSelect ? "crosshair" : "default";
      actors.current.forEach((actor, index) => {
        actor.root.userData.pointerHover = Boolean(canSelect && active.current.room?.players[index]?.id === player?.id);
      });
    };
    const leave = () => {
      renderer.domElement.style.cursor = "default";
      actors.current.forEach(actor => { actor.root.userData.pointerHover = false; });
    };
    const click = (e: MouseEvent) => {
      const player = playerAtPointer(e);
      if (player && active.current.onAim(player.id)) {
        setFocusedId(player.id);
      }
    };
    renderer.domElement.addEventListener("click", click);
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerleave", leave);
    let raf = 0; const timer = new THREE.Timer();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const outward = new THREE.Vector3();
    const fallAxis = new THREE.Vector3();
    const fallRotation = new THREE.Quaternion();
    const seatRotation = new THREE.Quaternion();
    const loop = () => {
      timer.update();
      const delta = timer.getDelta(), t = timer.getElapsed();
      const roomState = active.current.room;
      const seatLayout = positionsForCount(roomState?.players.length ?? SHOWCASE_KEYS.length);
      actors.current.forEach((actor, i) => {
        const seat = seatLayout[i];
        const player = roomState?.players[i];
        const tag = player ? tagNodes.current.get(player.id) : undefined;
        if (!seat || !actor.root.userData.avatarReady) {
          actor.root.visible = false;
          actor.gun.visible = false;
          actor.focusRing.visible = false;
          if (tag) tag.style.visibility = "hidden";
          return;
        }
        actor.root.visible = true;
        actor.gun.visible = true;
        if (tag) tag.style.visibility = "visible";
        const [seatX, seatZ, yaw] = seat;
        const seatRadius = Math.hypot(seatX, seatZ) || 1;
        actor.gunRest.set(seatX / seatRadius * 2.12, 1.7, seatZ / seatRadius * 2.12);
        actor.gunRestYaw = Math.atan2(actor.gunRest.z, -actor.gunRest.x);
        actor.gun.position.x = actor.gunRest.x;
        actor.gun.position.z = actor.gunRest.z;
        const deathAt = Number(actor.root.userData.deathAt ?? 0);
        if (deathAt > 0) {
          const fall = Math.min(1, Math.max(0, (performance.now() / 1000 - deathAt) / .62));
          const easedFall = fall * fall * (3 - 2 * fall);
          outward.set(seatX, 0, seatZ).normalize();
          fallAxis.crossVectors(worldUp, outward).normalize();
          fallRotation.setFromAxisAngle(fallAxis, easedFall * Math.PI / 2);
          seatRotation.setFromAxisAngle(worldUp, yaw);
          actor.root.quaternion.copy(fallRotation).multiply(seatRotation);
          actor.root.position.set(seatX + outward.x * .2 * easedFall, 0, seatZ + tableOffsetZ + outward.z * .2 * easedFall);
        } else {
          actor.root.quaternion.setFromAxisAngle(worldUp, yaw);
          actor.root.position.set(seatX, 0, seatZ + tableOffsetZ);
        }
        if (tag) {
          const projected = new THREE.Vector3(actor.root.position.x, 4.08, actor.root.position.z).project(camera);
          const left = (projected.x * .5 + .5) * container.clientWidth;
          let top = (1 - (projected.y * .5 + .5)) * container.clientHeight;
          const banner = eventBanner.current?.getBoundingClientRect();
          if (banner && left + tag.offsetWidth / 2 > banner.left && left - tag.offsetWidth / 2 < banner.right) {
            const labelTop = top - tag.offsetHeight * 1.15;
            if (labelTop < banner.bottom + 8) top = banner.bottom + 8 + tag.offsetHeight * 1.15;
          }
          tag.style.left = `${left}px`;
          tag.style.top = `${top}px`;
        }
        actor.head.rotation.z = Math.sin(t * .65 + i) * .018;
        actor.body.rotation.z = Math.sin(t * .45 + i * 2) * .012;
        actor.mixer?.update(delta);
        for (const pose of actor.poseBones) {
          pose.bone.rotation.z = pose.restZ + Math.sin(t * 1.15 + i * .8) * pose.sway;
        }
        const shooter = roomState?.players.find(player => player.id === aimState.current.shooterId);
        const targetIndex = roomState?.players.findIndex(player => player.id === aimState.current.targetId) ?? -1;
        const aiming = aimState.current.enabled && shooter?.id === roomState?.players[i]?.id && targetIndex >= 0;
        const shotUntil = Number(actor.gun.userData.shotUntil ?? 0);
        const firingAt = performance.now() / 1000 < shotUntil;
        const aimedIndex = aiming ? targetIndex : firingAt ? Number(actor.gun.userData.targetIndex ?? -1) : -1;
        const lifted = aimedIndex >= 0;
        let desiredYaw = actor.gunRestYaw;
        if (aimedIndex >= 0) {
          const targetPosition = seatLayout[aimedIndex];
          if (!targetPosition) return;
          const dx = targetPosition[0] - actor.gunRest.x;
          const dz = targetPosition[1] - actor.gunRest.z;
          desiredYaw = Math.atan2(-dz, dx);
        }
        actor.gun.position.y += (actor.gunRest.y + (lifted ? .67 : 0) - actor.gun.position.y) * Math.min(1, delta * 10);
        const yawDiff = Math.atan2(Math.sin(desiredYaw - actor.gun.rotation.y), Math.cos(desiredYaw - actor.gun.rotation.y));
        actor.gun.rotation.y += yawDiff * Math.min(1, delta * 10);
        actor.gunModel.rotation.x += ((lifted ? 0 : Math.PI / 2) - actor.gunModel.rotation.x) * Math.min(1, delta * 8);
        const pulseAt = Number(actor.root.userData.pulseAt ?? -10);
        const pulse = Math.max(0, 1 - (performance.now() / 1000 - pulseAt) / .85);
        const hovering = Boolean(actor.root.userData.pointerHover);
        actor.focusRing.visible = Boolean(actor.root.userData.active || actor.root.userData.targeted || hovering || pulse > 0);
        const ringMaterial = actor.focusRing.material as THREE.MeshBasicMaterial;
        ringMaterial.opacity = actor.root.userData.targeted ? .96 : hovering ? .76 : actor.root.userData.active ? .48 : pulse * .8;
        if (actor.model && deathAt <= 0) actor.model.position.z = pulse > 0 ? -Math.sin(pulse * Math.PI) * .17 : 0;
      });
      for (const child of hearth.children) if (child.userData.phase) child.scale.y = .8 + Math.sin(t * 3 + child.userData.phase) * .22;
      if (lights.current) {
        const lightState = lights.current;
        const warmFlicker = .94 + Math.sin(t * 3.1) * .035 + Math.sin(t * 8.7) * .018;
        lightState.warm.intensity = Number(lightState.warm.userData.baseIntensity ?? lightState.warm.intensity) * warmFlicker;
        lightState.table.intensity = Number(lightState.table.userData.baseIntensity ?? lightState.table.intensity) * (.97 + Math.sin(t * 2.2) * .025);
        lightState.fire.intensity = Number(lightState.fire.userData.baseIntensity ?? lightState.fire.intensity) * (.86 + Math.sin(t * 5.2) * .12 + Math.sin(t * 11.4) * .05);
        lightState.lanterns.forEach((light, index) => {
          const base = Number(light.userData.baseIntensity ?? light.intensity);
          light.intensity = base * (.94 + Math.sin(t * 3.7 + index * 1.7) * .045);
        });
      }
      for (const flake of snow.children) {
        if (!snow.visible) break;
        flake.position.y -= Number(flake.userData.speed) * delta;
        const drift = Math.sin(t * 1.1 + Number(flake.userData.drift)) * delta * .12;
        if (flake.userData.side) flake.position.z += drift;
        else flake.position.x += drift;
        if (flake.position.y < windowBottom + .15) flake.position.y = windowTop - .15 + Math.random() * .3;
      }
      if (lights.current?.spotlight.visible) {
        lights.current.spotlight.target.position.set(Math.cos(t * .55) * 1.55, 1.55, Math.sin(t * .55) * 1.55);
        lights.current.spotlight.target.updateMatrixWorld();
      }
      if (burst.visible) {
        const age = performance.now() / 1000 - Number(burst.userData.startedAt ?? performance.now() / 1000);
        burst.children.forEach((child, i) => {
          const angle = i * 2.399 + Number(burst.userData.seed?.length ?? 0);
          const radius = age * (1.4 + i % 3 * .35);
          child.position.set(Math.cos(angle) * radius, Math.sin(i * 1.7) * radius + age * 1.2, Math.sin(angle) * radius);
          child.scale.setScalar(Math.max(.01, .75 * (1 - age / .62)));
          const material = (child as THREE.Mesh).material;
          if (!Array.isArray(material)) material.opacity = Math.max(0, 1 - age / .62);
          child.visible = age < .62;
        });
        if (age > .62) burst.visible = false;
      }
      if (impactRing.visible) {
        const ringAge = performance.now() / 1000 - Number(impactRing.userData.startedAt ?? performance.now() / 1000);
        const ringMaterial = impactRing.material as THREE.MeshBasicMaterial;
        impactRing.scale.setScalar(.2 + ringAge * 3.8);
        ringMaterial.opacity = Math.max(0, .72 - ringAge * 1.25);
        if (ringAge > .62) impactRing.visible = false;
      }
      if (fxFlash.intensity > 0) {
        const flashAge = performance.now() / 1000 - Number(fxFlash.userData.startedAt ?? performance.now() / 1000);
        fxFlash.intensity = Math.max(0, 13 * (1 - flashAge / .12));
      }
      const moteAttribute = moteGeometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const yIndex = i * 3 + 1;
        motePositions[yIndex] -= moteSpeeds[i] * delta;
        if (motePositions[yIndex] < .35) motePositions[yIndex] = 6.2 + Math.random() * .4;
        motePositions[i * 3] += Math.sin(t * .35 + i) * delta * .006;
      }
      moteAttribute.needsUpdate = true;
      let coinMatricesChanged = false;
      for (let i = 0; i < coins.length; i++) {
        const coin = coins[i];
        if (!coin.active) continue;
        coin.age += delta;
        if (coin.settledAt > 0) continue;
        coin.velocity.y -= 9.8 * delta;
        coin.position.addScaledVector(coin.velocity, delta);
        coin.rotation.addScaledVector(coin.spin, delta);
        const overTable = Math.hypot(coin.position.x, coin.position.z - tableOffsetZ) < 2.5;
        const onCarpet = Math.abs(coin.position.x) < 4.95 && Math.abs(coin.position.z) < 4.95;
        const surface = (overTable ? 1.65 : onCarpet ? -.25 : -.3225) + coin.pileHeight;
        if (coin.position.y < surface + .03 && coin.velocity.y < 0) {
          coin.position.y = surface + .03;
          const impact = Math.abs(coin.velocity.y);
          if (impact > .75 && coin.bounces < 3) {
            coin.velocity.y = impact * .38;
            coin.velocity.x *= .76;
            coin.velocity.z *= .76;
            coin.spin.multiplyScalar(.68);
            coin.bounces += 1;
          } else {
            coin.velocity.set(0, 0, 0);
            coin.spin.set(0, 0, 0);
            coin.rotation.x = 0;
            coin.rotation.z = 0;
            coin.settledAt = coin.age;
          }
        }
        coinDummy.position.copy(coin.position);
        coinDummy.rotation.set(coin.rotation.x, coin.rotation.y, coin.rotation.z);
        coinDummy.scale.setScalar(.92);
        coinDummy.updateMatrix();
        coinMesh.setMatrixAt(i, coinDummy.matrix);
        coinMatricesChanged = true;
      }
      if (coinMatricesChanged) {
        coinMesh.instanceMatrix.needsUpdate = true;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      renderer.domElement.removeEventListener("click", click);
      renderer.domElement.removeEventListener("pointermove", move);
      renderer.domElement.removeEventListener("pointerleave", leave);
      for (const actor of actors.current) {
        actor.requestId += 1;
        if (actor.model) disposeAvatar(actor.model);
      }
      coinBurst.current = () => {};
      clearCoinField.current = () => {};
      sparkBurst.current = () => {};
      eyeGeometry.dispose();
      eyeMaterial.dispose();
      coinGeometry.dispose();
      coinMaterial.dispose();
      moteGeometry.dispose();
      moteMaterial.dispose();
      glowTexture.dispose();
      rug.geometry.dispose();
      (rug.material as THREE.Material).dispose();
      rugTrim.geometry.dispose();
      (rugTrim.material as THREE.Material).dispose();
      tableShadow.geometry.dispose();
      (tableShadow.material as THREE.Material).dispose();
      impactRing.geometry.dispose();
      (impactRing.material as THREE.Material).dispose();
      (burst.children as THREE.Mesh[]).forEach(child => {
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      });
      lights.current?.glows.forEach(sprite => (sprite.material as THREE.Material).dispose());
      coinMesh.dispose();
      actors.current = [];
      burstRef.current = null;
      lights.current = null;
      flashRef.current = null;
      timer.dispose();
      kit.dispose(scene);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      import("three/addons/loaders/GLTFLoader.js"),
      import("three/addons/libs/meshopt_decoder.module.js"),
      import("three/addons/utils/SkeletonUtils.js"),
    ]).then(([{ GLTFLoader }, { MeshoptDecoder }, SkeletonUtils]) => {
      if (cancelled) return;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      actors.current.forEach((actor, index) => {
        const key = displayKeys[index] ?? "";
        const character = characterByKey(key);
        if (character && actor.root.userData.characterKey === character.key && actor.model) {
          actor.root.userData.avatarReady = true;
          return;
        }

        actor.requestId += 1;
        const requestId = actor.requestId;
        actor.root.visible = false;
        actor.gun.visible = false;
        actor.root.userData.avatarReady = false;
        actor.mixer?.stopAllAction();
        actor.mixer = null;
        actor.rigAction = null;
        actor.poseBones = [];
        if (actor.model) {
          actor.root.remove(actor.model);
          disposeAvatar(actor.model);
          actor.model = null;
        }
        actor.body.visible = true;
        actor.head.visible = true;
        actor.root.userData.characterKey = character?.key ?? "";
        if (!character) return;
        void loader.loadAsync(character.model).then(gltf => {
          if (cancelled || actor.requestId !== requestId) {
            disposeAvatar(gltf.scene);
            return;
          }
          const model = SkeletonUtils.clone(gltf.scene);
          const bounds = new THREE.Box3().setFromObject(model);
          const size = bounds.getSize(new THREE.Vector3());
          const center = bounds.getCenter(new THREE.Vector3());
          const scale = 3.25 / Math.max(size.y, 0.01);
          const group = new THREE.Group();
          group.add(model);
          group.scale.setScalar(scale);
          group.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
          group.traverse(object => {
            if (object instanceof THREE.Mesh) object.castShadow = object.receiveShadow = true;
          });
          actor.model = group;
          actor.root.add(group);
          actor.body.visible = false;
          actor.head.visible = false;
          actor.root.userData.avatarReady = true;
          const idle = gltf.animations.find(clip => clip.name.toLowerCase() === "idle");
          group.traverse(object => {
            if (!(object instanceof THREE.Bone)) return;
            if (object.name === "upper_arm.L") actor.poseBones.push({ bone: object, restZ: -.96, sway: .035 });
            if (object.name === "upper_arm.R") actor.poseBones.push({ bone: object, restZ: .96, sway: .035 });
            if (object.name === "forearm.L") actor.poseBones.push({ bone: object, restZ: .34, sway: .018 });
            if (object.name === "forearm.R") actor.poseBones.push({ bone: object, restZ: -.34, sway: .018 });
          });
          if (idle) {
            actor.mixer = new THREE.AnimationMixer(group);
            actor.mixer.timeScale = .72;
            actor.rigAction = actor.mixer.clipAction(idle).setEffectiveWeight(1).play();
          }
        }).catch(error => {
          if (!cancelled && actor.requestId === requestId) {
            actor.root.userData.avatarReady = true;
            console.warn(`Could not load character model ${character.name}:`, error);
          }
        });
      });
    }).catch(error => {
      if (!cancelled) console.warn("Could not initialize character models:", error);
    });
    return () => { cancelled = true; };
  }, [displaySignature]);
  useEffect(() => {
    actors.current.forEach(actor => { actor.root.userData.hover = 0; });
    const index = room?.players.findIndex(player => player.id === room.turnPlayerId) ?? -1;
    const focused = room?.players.findIndex(player => player.id === focusedId) ?? -1;
    actors.current.forEach((actor, i) => {
      actor.root.userData.active = i === index && room?.phase === "playing";
      actor.root.userData.targeted = i === focused;
    });
  }, [room?.phase, room?.turnPlayerId, focusedId, room?.players.map(player => `${player.id}:${player.health}:${player.characterKey}`).join("|")]);
  useEffect(() => {
    setFocusedId("");
  }, [room?.turnPlayerId, room?.round]);
  useEffect(() => {
    if (!room || room.phase !== "playing") {
      lastRoundCue.current = "";
      return;
    }
    const roundKey = `${room.code}:${room.round}`;
    if (lastRoundCue.current !== roundKey) {
      lastRoundCue.current = roundKey;
      playSound("round");
    }
  }, [room?.code, room?.phase, room?.round]);
  useEffect(() => {
    if (!room) {
      healthHistory.current.clear();
      return;
    }
    if (room.phase !== "lobby") {
      const gameKey = room.players.map(player => player.id).join("|");
      if (gameKey && gameKey !== coinGameKey.current) {
        coinGameKey.current = gameKey;
        clearCoinField.current();
      }
    }
    room.players.forEach((player, index) => {
      const actor = actors.current[index];
      const previousHealth = healthHistory.current.get(player.id);
      if (actor && previousHealth !== undefined && previousHealth > 0 && player.health === 0) {
        const hit = [...room.logs].reverse().find(log => log.fx?.type === "shot" && log.fx.target === player.id && log.fx.damage > 0);
        actor.root.userData.deathAt = performance.now() / 1000;
        actor.root.position.y = 0;
        actor.root.rotation.x = 0;
        actor.closedEyes.visible = true;
        if (actor.mixer) actor.mixer.timeScale = 0;
        coinBurst.current(index, 72, hit?.id ?? `${player.id}:${room.round}`);
        sparkBurst.current(index, hit?.id ?? player.id);
        playSound("death");
        playSound("coins");
      } else if (actor && player.health > 0) {
        actor.root.userData.deathAt = 0;
        actor.root.position.y = 0;
        actor.root.rotation.x = 0;
        actor.closedEyes.visible = false;
        if (actor.mixer) actor.mixer.timeScale = .72;
      } else if (actor && previousHealth === undefined && player.health === 0) {
        actor.root.userData.deathAt = performance.now() / 1000 - .62;
        actor.root.position.y = .12;
        actor.root.rotation.x = -Math.PI / 2;
        actor.closedEyes.visible = true;
        if (actor.mixer) actor.mixer.timeScale = 0;
      }
      healthHistory.current.set(player.id, player.health);
    });
  }, [room?.phase, room?.players.map(player => `${player.id}:${player.health}`).join("|")]);
  useEffect(() => {
    const lighting = lights.current;
    if (!lighting) return;
    const presets: Record<string, { warm: number; fill: number; moon: number; lantern: number; snow: boolean; spotlight: number }> = {
      blackout: { warm: 0, fill: .16, moon: 2.8, lantern: 0, snow: false, spotlight: 0 },
      spotlight: { warm: 3.4, fill: 2.8, moon: 1.5, lantern: 1.8, snow: false, spotlight: 15 },
      supply: { warm: 9.5, fill: 3.3, moon: 1.8, lantern: 5.5, snow: false, spotlight: 0 },
      static: { warm: 4.5, fill: 3.2, moon: 2.8, lantern: 3.4, snow: true, spotlight: 0 },
      crosswind: { warm: 4.6, fill: 3, moon: 3.2, lantern: 2.8, snow: false, spotlight: 0 },
      luckybreak: { warm: 8.4, fill: 3.5, moon: 1.9, lantern: 5.8, snow: false, spotlight: 4 },
      jackpot: { warm: 9.2, fill: 3.4, moon: 1.8, lantern: 5.6, snow: false, spotlight: 0 },
      quiet: { warm: 7.5, fill: innerWidth / innerHeight < .82 ? 5.2 : 3.1, moon: 2.4, lantern: 4.8, snow: false, spotlight: 0 },
    };
    const preset = presets[room?.eventId ?? "quiet"] ?? presets.quiet;
    lighting.warm.color.setHex(room?.eventId === "blackout" || room?.eventId === "crosswind" ? 0x7895de : room?.eventId === "supply" ? 0x63e1cf : room?.eventId === "jackpot" ? 0xffce62 : 0xffae55);
    lighting.warm.intensity = preset.warm;
    lighting.warm.userData.baseIntensity = preset.warm;
    lighting.room.intensity = room?.eventId === "blackout" ? 0 : 4;
    lighting.room.color.setHex(room?.eventId === "supply" ? 0x36b9a5 : room?.eventId === "crosswind" ? 0x597ce0 : room?.eventId === "jackpot" ? 0xe2a13e : 0x55d8ca);
    lighting.table.color.setHex(room?.eventId === "blackout" ? 0x7d91ca : room?.eventId === "supply" ? 0x70ffe4 : room?.eventId === "jackpot" ? 0xffd26e : 0xffc46d);
    lighting.table.intensity = room?.eventId === "blackout" ? .3 : preset.warm * .28 + 1.2;
    lighting.table.userData.baseIntensity = lighting.table.intensity;
    lighting.window.color.setHex(room?.eventId === "blackout" || room?.eventId === "static" || room?.eventId === "crosswind" ? 0x8db7ff : 0x6fa8ff);
    lighting.window.intensity = room?.eventId === "blackout" ? 5.2 : room?.eventId === "static" ? 2.9 : 1.15;
    lighting.fill.intensity = preset.fill;
    lighting.moon.color.setHex(room?.eventId === "blackout" || room?.eventId === "static" || room?.eventId === "crosswind" ? 0x9abef2 : 0xffd59b);
    lighting.moon.intensity = preset.moon;
    lighting.lanterns.forEach(light => { light.intensity = preset.lantern; light.userData.baseIntensity = preset.lantern; });
    lighting.fire.intensity = room?.eventId === "blackout" ? 0 : room?.eventId === "spotlight" ? 1.8 : room?.eventId === "crosswind" ? 1.5 : 4.5;
    lighting.fire.userData.baseIntensity = lighting.fire.intensity;
    lighting.lanternFlame.emissiveIntensity = preset.lantern > 0 ? 1.5 : 0;
    lighting.lanternFlame.color.setHex(preset.lantern > 0 ? 0xffbd58 : 0x202432);
    lighting.spotlight.intensity = preset.spotlight;
    lighting.spotlight.visible = preset.spotlight > 0;
    lighting.snow.visible = preset.snow;
    lighting.glows.forEach((sprite, index) => {
      const material = sprite.material as THREE.SpriteMaterial;
      if (index < 3) {
        material.color.setHex(room?.eventId === "blackout" || room?.eventId === "static" || room?.eventId === "crosswind" ? 0x9fc2ff : 0x76a9ff);
        material.opacity = room?.eventId === "blackout" ? .2 : .105;
      } else if (index < 5) {
        material.opacity = preset.lantern > 0 ? .2 : 0;
      } else if (index === 5) {
        material.opacity = lighting.fire.intensity > 0 ? .16 : 0;
      } else {
        material.opacity = room?.eventId === "blackout" ? .035 : .075;
      }
    });
  }, [room?.eventId]);
  useEffect(() => {
    const lastId = logs.at(-1)?.id ?? "";
    if (!lastLog.current) { lastLog.current = lastId; return; }
    const previousIndex = logs.findIndex(log => log.id === lastLog.current);
    const freshEffects = logs.slice(previousIndex >= 0 ? previousIndex + 1 : 0).filter(log => log.fx);
    lastLog.current = lastId;
    if (!freshEffects.length) return;
    for (const entry of freshEffects) {
      const effect = entry.fx;
      if (!effect) continue;
      if (effect.type === "use") playSound("item");
      if (effect.type === "loot") playSound("loot");
      if (effect.type === "focus") playSound("round");
      const index = room?.players.findIndex(player => player.id === effect.target) ?? -1;
      if (index >= 0) actors.current[index].root.userData.pulseAt = performance.now() / 1000;
      if (effect.type === "shot") {
        playSound(effect.live ? "live" : "blank");
        const sourceIndex = room?.players.findIndex(player => player.id === effect.source) ?? -1;
        if (sourceIndex >= 0) {
          actors.current[sourceIndex].root.userData.pulseAt = performance.now() / 1000;
          actors.current[sourceIndex].gun.userData.shotUntil = performance.now() / 1000 + .72;
          actors.current[sourceIndex].gun.userData.targetIndex = index;
          const flash = flashRef.current;
          if (flash) {
            actors.current[sourceIndex].gun.getWorldPosition(flash.position);
            flash.userData.startedAt = performance.now() / 1000;
            flash.intensity = 13;
          }
          setFocusedId("");
        }
        const target = room?.players[index];
        if (effect.damage > 0 && target && target.health > 0) {
          coinBurst.current(index, 18, entry.id);
          playSound("damage");
          playSound("coins");
        }
      }
      if (index >= 0) sparkBurst.current(index, entry.id);
    }
    const fresh = freshEffects.at(-1)!;
    setFx({ ...fresh.fx!, key: fresh.id, text: fresh.text });
    const timeout = window.setTimeout(() => setFx(null), 2200);
    return () => clearTimeout(timeout);
  }, [logs, room?.players]);
  useEffect(() => {
    if (!self?.talentId || (room?.phase !== "talent" && room?.phase !== "playing")) return;
    const index = room.players.findIndex(player => player.id === self.id);
    if (index >= 0) actors.current[index].root.userData.pulseAt = performance.now() / 1000;
  }, [room?.phase, room?.players, self?.id, self?.talentId]);
  const event = ROUND_EVENTS.find(e => e.id === room?.eventId) ?? ROUND_EVENTS[4];
  const featuredPlayer = room?.players.find(player => player.id === focusedId)
    ?? room?.players.find(player => player.id === room.turnPlayerId)
    ?? room?.players[0];
  const featuredCharacter = characterByKey(featuredPlayer?.characterKey);
  const activePlayer = room?.players.find(player => player.id === room.turnPlayerId);
  const targetPlayer = room?.players.find(player => player.id === focusedId);
  const usedItem = fx?.type === "use" ? ITEMS.find(item => fx.text.includes(item.name)) : undefined;
  const selfShotEffect = fx?.type === "use" && fx.text.includes("朝自己开枪");
  const selfShotRecovered = selfShotEffect && (fx.text.includes("恢复 1 点") || fx.text.includes("回血触发"));
  const shotTarget = fx?.type === "shot" ? room?.players.find(player => player.id === fx.target) : undefined;
  const callout = fx
    ? fx.type === "shot"
      ? {
          kind: fx.live ? "live" : "blank",
          eyebrow: fx.live ? "砰！枪响了" : "咔哒，空的",
          title: fx.live ? (shotTarget?.health === 0 ? "倒下了！" : fx.damage > 0 ? "打中了！" : "被挡住了") : "这枪没装实弹",
          detail: fx.live
            ? fx.damage > 0
              ? `${shotTarget?.name ?? "对方"}掉了 ${fx.damage} 点血`
              : `${shotTarget?.name ?? "对方"}把这一枪挡下来了`
            : "没人掉血，先松口气",
        }
      : {
          kind: usedItem ? `item-${usedItem.id}` : fx.type,
          eyebrow: selfShotEffect ? "自己来一枪" : usedItem ? `道具：${usedItem.name}` : fx.type === "loot" ? "捡到好东西" : fx.type === "focus" ? "大家都盯上他了" : "效果触发",
          title: selfShotEffect
            ? selfShotRecovered
              ? fx.text.includes("耐久已满") ? "回血触发了，但血已满" : "运气不错，回了 1 点血"
              : "可惜，这次没回上"
            : usedItem?.name ?? (fx.type === "loot" ? "拿到一件新道具" : fx.type === "focus" ? "集火反应来了" : "有东西生效了"),
          detail: selfShotEffect
            ? selfShotRecovered ? "空弹有 75% 概率回血，这次吃到了" : "空弹有 75% 概率回血，这次没吃到"
            : fx.type === "loot" ? "手气不错，背包里多了一件东西" : fx.text,
        }
    : room?.phase === "playing"
      ? targetPlayer && activePlayer?.id === self?.id
        ? { kind: "aim", eyebrow: "瞄准好了", title: `就他了，瞄准 ${targetPlayer.name}`, detail: "点一下开枪，也可以换个人" }
        : activePlayer?.id === self?.id
          ? { kind: "turn", eyebrow: `第 ${String(room.round).padStart(2, "0")} 轮`, title: "到你了，选个人开一枪", detail: "点别人开枪，点自己试试空弹回血，也能重新装弹" }
          : activePlayer
            ? { kind: "watch", eyebrow: `第 ${String(room.round).padStart(2, "0")} 轮`, title: `${activePlayer.name} 正在出手`, detail: "看好枪口，下一声可能就是砰！" }
            : null
      : null;
  return <div className="tavern" ref={host}>
    <div className="scene-vignette" />
    <div ref={eventBanner} className={`event-banner ${room ? "in-room" : ""} ${room?.eventId ?? "quiet"} ${fx ? "event-pulse" : ""}`}>
      <div className="event-kicker"><Sparkles size={15} />{room?.phase === "playing" ? `第 ${String(room.round).padStart(2, "0")} 轮 · 今晚的规矩` : "MIDNIGHT TAVERN · ROUND RULE"}</div>
      <strong>{room ? event.name : "午夜酒馆"}</strong>
      <small>{room ? event.description : "3–8 位夜客围桌入席，等待今晚的第一声枪响。"}</small>
    </div>
    {callout && <div key={fx?.key ?? `${room?.round}:${room?.turnPlayerId}:${focusedId}`} className={`center-callout is-${callout.kind} ${callout.kind === "turn" && activePlayer?.id === self?.id ? "is-your-turn" : ""} ${fx ? "is-beat" : ""}`} aria-live={callout.kind === "turn" && activePlayer?.id === self?.id ? "assertive" : "polite"}><small>{callout.eyebrow}</small><strong>{callout.title}</strong><span>{callout.detail}</span></div>}
    {!room && <div className="scene-title"><div className="pixel-title">午夜弹局</div><div className="title-sub">MIDNIGHT CHAMBER <i /> PRIVATE TABLE</div></div>}
    <div className="table-legend"><span />3–8 人私桌 <b>{room ? `${room.players.length}/8` : "私密房间"}</b></div>
    {featuredCharacter && (!room || room.phase === "lobby") && <aside className="character-inspector">
      <small>角色档案 / {featuredCharacter.profZh}</small>
      <strong>{featuredCharacter.name} <i>{featuredCharacter.nameEn}</i></strong>
      <p>{featuredCharacter.usage}</p>
      <p>{featuredCharacter.desc}</p>
      <small className="character-credit">同人模型资源：<a href="https://github.com/Douglath/arknights-character-console" target="_blank" rel="noreferrer">Douglath</a> · <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noreferrer">CC BY-NC 4.0</a> · 已压缩优化</small>
    </aside>}
    {room?.players.map((player, i) => {
      const character = characterByKey(player.characterKey);
      const summary = character
        ? `${character.name} / ${character.nameEn}${player.nickname ? `\n玩家昵称：${player.nickname}` : ""}\n${character.usage}\n${character.desc}`
        : player.nickname;
      const nicknameLabel = player.nickname && player.nickname !== player.name ? `玩家：${player.nickname}` : "";
      const nicknameNote = nicknameLabel ? `${nicknameLabel} · ` : "";
      return <button key={player.id} ref={element => { if (element) tagNodes.current.set(player.id, element); else tagNodes.current.delete(player.id); }} className={`avatar-tag avatar-${i} ${player.id === room.turnPlayerId ? "is-turn" : ""} ${player.id === self?.id ? "is-self" : ""}`} onClick={() => { if (onAim(player.id)) setFocusedId(player.id); }} aria-label={`${player.name}，${summary}`} title={summary}>
        <i style={{ background: inks[i] }} />
        <span><strong>{player.name}{player.id === self?.id && <em className="self-marker">你</em>}{player.id === room.turnPlayerId && room.phase === "playing" && <em className="turn-seconds">{secondsLeft}s</em>}</strong><small className={player.health > 0 ? "" : "is-dead"}>{player.id === self?.id ? "你的角色 · " : ""}{player.health > 0 ? `${nicknameNote}${"♥".repeat(player.health)}` : `死亡${nicknameLabel ? ` · ${nicknameLabel}` : ""}`}</small></span>
      </button>;
    })}
  </div>;
}

function App() {
  const [code, setCode] = useState(roomFromUrl()), [room, setRoom] = useState<PublicRoom | null>(null), [self, setSelf] = useState<SelfState | null>(null), [spectator, setSpectator] = useState(false), [online, setOnline] = useState(false), [busy, setBusy] = useState(false), [toast, setToast] = useState<{ id: number; kind: "error" | "notice"; text: string } | null>(null), [aim, setAim] = useState(""), [targetItem, setTargetItem] = useState(""), [nickname, setNickname] = useState(() => guestName()), [now, setNow] = useState(Date.now());
  const [logsOpen, setLogsOpen] = useState(() => typeof window !== "undefined" && window.innerWidth > 820);
  const socket = useRef<WebSocket | null>(null), reconnect = useRef(true), retry = useRef<number | null>(null);
  const toastId = useRef(0);
  const timeoutRequest = useRef({ key: "", sentAt: 0 });
  const logList = useRef<HTMLDivElement>(null);
  const logGestureStart = useRef<number | null>(null);
  const logTouchStart = useRef<number | null>(null);
  const showToast = useCallback((text: string, kind: "error" | "notice" = "notice") => {
    setToast({ id: ++toastId.current, kind, text });
  }, []);
  const connect = useCallback((input: string, who: string, supplied?: string, fillBots = false) => { const roomCode = input.trim().toUpperCase(); if (!/^[A-HJ-NP-Z2-9]{6}$/.test(roomCode)) return showToast("房间码需要 6 位字母或数字", "error"); const t = supplied ?? roomToken(roomCode) ?? token(); localStorage.setItem(`${ROOM_KEY_PREFIX}${roomCode}`, t); setCode(roomCode); setBusy(true); setToast(null); reconnect.current = true; socket.current?.close(); const protocol = location.protocol === "https:" ? "wss:" : "ws:"; const ws = new WebSocket(`${protocol}//${location.host}/api/rooms/${roomCode}/ws?token=${t}&name=${encodeURIComponent(who)}`); socket.current = ws; ws.onopen = () => { setOnline(true); setBusy(false); history.replaceState({}, "", `/?room=${roomCode}`); if (fillBots) ws.send(JSON.stringify({ type: "start", fill: true } satisfies ClientMessage)); }; ws.onmessage = e => { const m = JSON.parse(e.data) as RoomMessage; if (m.type === "error") return showToast(m.message, "error"); if (m.type === "kicked") { reconnect.current = false; if (retry.current) clearTimeout(retry.current); showToast(m.message, "error"); socket.current = null; ws.close(1000, "kicked"); setRoom(null); setSelf(null); setSpectator(false); setOnline(false); setTargetItem(""); setAim(""); history.replaceState({}, "", "/"); return; } setRoom(m.room); setSelf(m.self); setSpectator(m.isSpectator); }; ws.onclose = () => { setOnline(false); if (reconnect.current && socket.current === ws) { if (retry.current) clearTimeout(retry.current); retry.current = window.setTimeout(() => connect(roomCode, who, t), 1800); } }; ws.onerror = () => { setBusy(false); showToast("连接暂时中断", "error"); }; }, [showToast]);
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => {
      setToast(current => current?.id === toast.id ? null : current);
    }, 4200);
    return () => clearTimeout(timeout);
  }, [toast]);
  useEffect(() => { const c = roomFromUrl(), t = roomToken(c); if (c && t) connect(c, guestName(), t); const id = window.setInterval(() => setNow(Date.now()), 350); return () => { clearInterval(id); reconnect.current = false; if (retry.current) clearTimeout(retry.current); socket.current?.close(); }; }, [connect]);
  const send = (message: ClientMessage) => { if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message)); };
  const saveNickname = () => {
    const next = cleanNickname(nickname);
    if (!next) return showToast("昵称不能为空", "error");
    localStorage.setItem(NICKNAME_KEY, next);
    setNickname(next);
    if (room?.phase === "lobby" && self && !spectator) send({ type: "rename", name: next });
    showToast(room?.phase === "lobby" && self && !spectator ? "昵称已更新，房间里会同步显示。" : "昵称已记住，下次入席会沿用。");
  };
  const create = async (fillBots = false) => { setBusy(true); const who = guestName(); try { const response = await fetch("/api/rooms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: who }) }); const result = await response.json() as { code?: string; token?: string; error?: string }; if (!response.ok || !result.code || !result.token) throw new Error(result.error ?? "开桌失败"); connect(result.code, who, result.token, fillBots); } catch (e) { setBusy(false); showToast(e instanceof Error ? e.message : "开桌失败", "error"); } };
  const leave = () => { reconnect.current = false; send({ type: "leave" }); socket.current?.close(); socket.current = null; setRoom(null); setSelf(null); setOnline(false); setToast(null); setTargetItem(""); history.replaceState({}, "", "/"); };
  const copy = async () => { if (!room) return; try { await navigator.clipboard.writeText(`${location.origin}/?room=${room.code}`); showToast("邀请链接已复制"); } catch { showToast(`房间码 ${room.code}`); } };
  const selected = room?.players.find(p => p.id === aim), current = room?.players.find(p => p.id === room.turnPlayerId), canAct = !!(room?.phase === "playing" && !room.talentDraftPlayerId && self && current?.id === self.id && !spectator), canUseItem = canAct && !!self && (self.unlimitedItemsThisRound || self.usedItemsThisRound < self.itemLimit), event = ROUND_EVENTS.find(e => e.id === room?.eventId) ?? ROUND_EVENTS[4], left = room?.deadlineAt ? Math.max(0, Math.ceil((room.deadlineAt - now) / 1000)) : 0;
  const jammer = targetItem === "jammer";
  const targetItemName = ITEMS.find(item => item.id === targetItem)?.name;
  const isBonusDraft = !!(room?.phase === "playing" && self && room.talentDraftPlayerId === self.id);
  const isInitialDraft = room?.phase === "talent";
  const canResolveTimeout = !!(room?.deadlineAt && left <= 0 && room &&
    (spectator || !!self) && (room.phase === "talent" || room.phase === "playing"));
  const visibleLogs = [...(room?.logs ?? []), ...(self?.privateLogs ?? [])].sort((a, b) => a.at - b.at);
  const latestLogId = visibleLogs.at(-1)?.id;
  useEffect(() => {
    if (!canResolveTimeout || !room?.deadlineAt) return;
    const key = `${room.phase}:${room.round}:${room.turnPlayerId}:${room.talentDraftPlayerId}:${room.deadlineAt}`;
    const request = () => {
      if (timeoutRequest.current.key === key && Date.now() - timeoutRequest.current.sentAt < 1200) return;
      timeoutRequest.current = { key, sentAt: Date.now() };
      send({ type: "timeout" });
    };
    request();
    const timer = window.setInterval(request, 1300);
    return () => clearInterval(timer);
  }, [canResolveTimeout, left, room?.deadlineAt, room?.phase, room?.round]);
  useEffect(() => {
    if (!logsOpen) return;
    const frame = requestAnimationFrame(() => logList.current?.scrollTo({ top: logList.current.scrollHeight, behavior: "auto" }));
    return () => cancelAnimationFrame(frame);
  }, [logsOpen, visibleLogs.length, latestLogId]);
  useEffect(() => {
    if (!logsOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLogsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [logsOpen]);
  const action = (kind: "fire" | "reload") => { if (kind === "fire") { if (!aim) return showToast("先点个人，自己也能选"); send({ type: "action", action: "fire", targetId: aim }); } else send({ type: "action", action: "reload" }); setAim(""); setTargetItem(""); };
  const logCount = visibleLogs.length;
  return <main className="game-shell"
    onPointerDownCapture={unlockSounds}
    onTouchStart={event => { logGestureStart.current = event.changedTouches[0]?.clientX ?? null; }}
    onTouchEnd={event => {
      const start = logGestureStart.current, end = event.changedTouches[0]?.clientX;
      logGestureStart.current = null;
      if (start === null || end === undefined) return;
      if (!logsOpen && start >= window.innerWidth - 24 && start - end > 72) setLogsOpen(true);
      else if (logsOpen && end - start > 72) setLogsOpen(false);
    }}>
    <TavernScene room={room} self={self} logs={visibleLogs} secondsLeft={left} onAim={id => { if (id === self?.id && targetItem) { showToast("这个道具得对别人用"); return false; } if (targetItem) { send({ type: "use_item", itemId: targetItem, targetId: id }); setTargetItem(""); setAim(""); } else setAim(id); return true; }} />
    <div className="ui-layer"><header className="topbar"><div className="brand-chip"><span className="sigil">✦</span><div><b>MIDNIGHT CHAMBER</b><small>午夜弹局 · 私桌</small></div></div>{room ? <div className="topbar-tools"><button className="log-toggle" aria-label={logsOpen ? "关闭战况日志" : "打开战况日志"} aria-expanded={logsOpen} aria-controls="battle-log" onClick={() => setLogsOpen(value => !value)}><ScrollText size={16} /><span>战况日志</span><b>{logCount}</b></button><div className="room-chip"><LockKeyhole size={13} />{room.code}<button onClick={copy} title="复制邀请链接" aria-label="复制邀请链接"><Copy size={14} /></button></div></div> : <div className="status-chip"><span />离线演示场</div>}</header>
    {!room && <section className="home-dock">
      <div className="home-heading"><span className="eyebrow"><Flame size={13} />PRIVATE TABLE / 03-08</span><strong>今晚开局</strong></div>
      <div className="home-controls">
        <button className="primary" disabled={busy} onClick={() => create()}><DoorOpen size={16} />创建私桌</button>
        <span className="home-divider">或输入房间码</span>
        <div className="join-box"><input aria-label="房间码" maxLength={6} value={code} placeholder="ROOM CODE" onChange={e => setCode(e.target.value.toUpperCase())} /><button className="secondary" disabled={busy} onClick={() => code.trim().toLowerCase() === "poipoi" ? create(true) : connect(code, guestName())}><ArrowRight size={16} />{code.trim().toLowerCase() === "poipoi" ? "测试对局" : "入席"}</button></div>
      </div>
      <div className="home-footer"><a className="github-link" href="https://github.com/poiol/MidnightChamber" target="_blank" rel="noreferrer" title="打开项目 GitHub 仓库" aria-label="打开项目 GitHub 仓库"><GitHubMark /><span>GitHub</span></a><small>角色模型采用 <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noreferrer">CC BY-NC 4.0</a> 非商业许可；本作是非官方同人，角色权利归原权利人。</small></div>
    </section>}
    {room && <section className={`room-dock is-${room.phase}`}><div className="room-head"><div><span className="eyebrow"><Users size={13} />{spectator ? "观战席" : "PRIVATE TABLE"} / {room.players.length}/8</span><h2>{room.phase === "lobby" ? "等人入席" : room.phase === "talent" ? "选定你的天赋" : room.phase === "ended" ? "牌局散场" : `第 ${room.round} 轮 · ${event.name}`}</h2></div><div className="room-actions"><button className="ghost" onClick={copy}><Link2 size={14} />邀请</button><button className="ghost" onClick={leave}><X size={14} />离席</button></div></div>
    {room.phase === "lobby" && <><div className="lobby-profile"><label htmlFor="lobby-nickname">你的昵称</label><div><input id="lobby-nickname" maxLength={12} value={nickname} onChange={event => setNickname(event.target.value)} onKeyDown={event => { if (event.key === "Enter") saveNickname(); }} /><button className="secondary" disabled={!self || spectator} onClick={saveNickname}><Check size={14} />保存</button></div><small>本机记住，之后入席会沿用</small></div><div className="seat-row">{room.players.map((p, i) => <div className="seat-pill" key={p.id}><span style={{ background: inks[i] }}>{p.name[0]}</span><div><b>{p.name}</b><small>{p.online ? "已入席" : "离线"}</small></div>{p.host && <i title="大厅房主"><Ghost size={12} /></i>}{self?.host && p.id !== self.id && <button className="kick-button" title={`请 ${p.name} 离席`} aria-label={`请 ${p.name} 离席`} onClick={() => send({ type: "kick", targetId: p.id })}><UserX size={13} /></button>}</div>)}{Array.from({ length: 8 - room.players.length }, (_, i) => <div className="seat-pill empty" key={i}><span>?</span><div><b>等待夜客</b><small>分享链接入席</small></div></div>)}</div><div className="lobby-footer"><span>{spectator ? "你正在观战" : online ? "实时连接中" : "重连中"}</span>{self?.host && <button className="start-button" disabled={room.players.length < 3 || room.players.some(p => !p.online)} onClick={() => send({ type: "start" })}><Zap size={16} />洗牌并发牌</button>}</div></>}
    {(isInitialDraft || isBonusDraft) && self && <div className="talent-draft"><div className="draft-note"><Sparkles size={18} /><div><b>{isBonusDraft ? "灵感迸发：选择额外天赋" : self.talentId ? `已选定「${TALENTS.find(t => t.id === self.talentId)?.name}」` : "从三张天赋中选一张"}</b><small>{isBonusDraft ? "仅本次选择对其他玩家保密" : self.talentId ? "等其他夜客完成选择，随后开始牌局" : "点选后立即锁定 · 只有你能看见这组三选一"}</small></div><span className="draft-status">{self.talentId && !isBonusDraft ? "已锁定" : "待选择"}</span></div><div className="talent-row">{self.talentChoices.map((id, i) => { const t = TALENTS.find(x => x.id === id)!; const chosen = !isBonusDraft && self.talentId === id; return <button key={id} className={`talent-card ${chosen ? "chosen" : ""}`} disabled={!!self.talentId && !isBonusDraft} onClick={() => send({ type: "choose_talent", talentId: id })}><span>天赋 0{i + 1}</span><strong>{t.name}</strong><p>{t.description}</p><i>{chosen ? <Check size={19} /> : <Sparkles size={18} />}</i><b>{chosen ? "已选定" : "点此选择"}</b></button>; })}</div></div>}
    {room.phase === "playing" && <div className={`action-dock ${canAct ? "is-your-turn" : ""}`}>
      <div className={`turn-readout ${canAct ? "your-turn" : ""}`}>
        <span className="eyebrow"><Crosshair size={15} />{room.talentDraftPlayerId ? "有人在挑额外天赋" : canAct ? "到你了" : current ? `等 ${current.name} 出手` : "等一下，正在同步"}</span>
        <strong>{left}<small>秒</small></strong>
        <span className="ammo-readout"><b className="live-count">实弹 {self?.liveRemaining ?? 0}</b><b className="blank-count">空弹 {self?.blankRemaining ?? 0}</b>{self?.nextBullet !== null && self?.nextBullet !== undefined && <b className={self.nextBullet ? "live-count" : "blank-count"}>下发 {self.nextBullet ? "实弹" : "空弹"}</b>}</span>
        {!!self?.activeEffects.length && <div className="active-effects" aria-label="当前生效的天赋和道具"><small>当前效果</small><div>{self.activeEffects.map(effect => <span key={effect.id} className={`effect-chip is-${effect.category}`} title={effect.description}><i>{effect.source === "talent" ? "天赋" : "道具"}</i><b>{effect.name}</b></span>)}</div></div>}
      </div>
      <div className="item-area">
        <div className="item-heading"><b>随身道具</b><span>本轮用量 <strong>{self?.usedItemsThisRound ?? 0}/{self?.unlimitedItemsThisRound ? "∞" : self?.itemLimit ?? 1}</strong>{self?.unlimitedItemsThisRound ? <em>本轮无限</em> : self?.freeItemAvailable ? <em>含免费次数</em> : null}</span></div>
        <div className="item-strip">{self?.items.map((id, i) => {
          const item = ITEMS.find(x => x.id === id)!;
          const role = itemRole(id);
          const needsTarget = ["jammer", "handcuffs", "mark", "swindle", "snapshot"].includes(id);
          return <button key={`${id}-${i}`} className={`item-button is-${role} ${targetItem === id ? "is-arming" : ""}`} disabled={!canUseItem} onClick={() => {
            if (needsTarget) {
              setTargetItem(value => value === id ? "" : id);
              setAim("");
            } else send({ type: "use_item", itemId: id });
          }} title={item.description}><span>{item.mark}</span><small>{item.name}</small><em className="item-role">{itemRoleLabel(role)}</em><i>{targetItem === id ? "点一位对手就能用" : item.description}</i></button>;
        })}{self?.items.length === 0 && <p className="empty-items">暂无道具</p>}</div>
      </div>
      <div className="action-area">
        <div className={`target-guide ${targetItem ? "is-arming" : selected ? selected.id === self?.id ? "has-self-target" : "has-target" : ""}`}>{targetItem ? `${targetItemName}准备好了，点一位对手` : room.talentDraftPlayerId ? "等额外天赋选完再动" : selected ? `准备打 ${selected.name}${selected.id === self?.id ? " · 空弹有 75% 概率回血" : ""}` : canAct ? "点个人开枪，点自己试试空弹回血" : spectator ? "旁观中，看看他们怎么打" : "等对方操作..."}</div>
        <div className="action-buttons"><button disabled={!canAct || !!targetItem} className="fire-button" onClick={() => action("fire")}><Crosshair size={18} />{selected ? `朝 ${selected.name} 开枪` : "先选个人开枪"}</button><button disabled={!canAct || !!targetItem} onClick={() => action("reload")} title="消耗剩余弹药，重新装入三发实弹和三发空弹"><RotateCw size={17} />重新装弹</button></div>
      </div>
    </div>}
    {room.phase === "ended" && <div className="ended-dock"><Sparkles size={18} /><b>最后一位夜客是 {room.players.find(p => p.id === room.winnerId)?.name ?? "无人"}</b><button onClick={() => send({ type: "start" })}><RotateCw size={15} />再来一局</button></div>}</section>}
    {toast && <div className={`toast ${toast.kind}`} role={toast.kind === "error" ? "alert" : "status"} aria-live={toast.kind === "error" ? "assertive" : "polite"}>
      {toast.kind === "error" ? <X size={14} /> : <Check size={14} />}
      <span>{toast.text}</span>
      <button className="toast-close" onClick={() => setToast(null)} title="关闭提示" aria-label="关闭提示"><X size={14} /></button>
    </div>}
    {room && <>
      <button className={`log-scrim ${logsOpen ? "is-open" : ""}`} aria-label="关闭战况日志" tabIndex={logsOpen ? 0 : -1} onClick={() => setLogsOpen(false)} />
      <aside id="battle-log" className={`log-drawer ${logsOpen ? "is-open" : ""}`} aria-label="战况日志" aria-hidden={!logsOpen}>
        <div className="log-drawer-head"><div><span className="eyebrow"><ScrollText size={14} /> MATCH RECORD / {String(room.round).padStart(2, "0")}</span><h2>战况日志</h2></div><button className="log-close" aria-label="关闭战况日志" title="关闭战况日志" tabIndex={logsOpen ? 0 : -1} onClick={() => setLogsOpen(false)}><X size={18} /></button></div>
        <div className="log-legend"><span><i className="legend-player" />角色</span><span><i className="legend-item" />道具</span><span><i className="legend-damage" />伤害 / 回复</span><span><i className="legend-time" />时间</span></div>
        <div className="log-list" ref={logList} role="log" aria-live="polite" aria-relevant="additions"
          onTouchStart={event => { logTouchStart.current = event.changedTouches[0]?.clientX ?? null; }}
          onTouchEnd={event => {
            const start = logTouchStart.current, end = event.changedTouches[0]?.clientX;
            logTouchStart.current = null;
            if (start !== null && end !== undefined && end - start > 72) setLogsOpen(false);
          }}>
          {visibleLogs.length ? visibleLogs.map(entry => <article className={`log-entry is-${entry.kind}`} key={entry.id}>
            <header><span>{entry.kind === "shot" ? "枪击" : entry.kind === "item" ? "道具" : entry.kind === "event" ? "事件" : entry.kind === "danger" ? "危险" : "记录"}</span><time dateTime={new Date(entry.at).toISOString()}>{new Date(entry.at).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</time><b>R{String(entry.round).padStart(2, "0")}</b></header>
            <p>{logTextParts(entry.text, room.players)}</p>
          </article>) : <p className="log-empty">牌局开始后，行动记录会显示在这里。</p>}
        </div>
      </aside>
    </>}
    </div></main>;
}
export default App;
