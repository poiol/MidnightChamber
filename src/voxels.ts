import * as T from "three";

type Paint = number | string;
type Cell = { matrix: T.Matrix4; color: T.Color };

// Group the little pieces by material, not by voxel. Each movable part
// (head, revolver, etc.) needs only one or two draw calls.
export class Blocks {
  private solid: Cell[] = [];
  private lit: Cell[] = [];
  private frame = new T.Matrix4();

  at(x: number, y: number, z: number, yaw: number, build: () => void, scale = 1) {
    const parent = this.frame;
    const frame = new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(scale, scale, scale));
    frame.setPosition(x, y, z);
    this.frame = parent.clone().multiply(frame);
    build();
    this.frame = parent;
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, paint: Paint, glow = false, roll = 0, pitch = 0) {
    const matrix = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, 0, roll));
    matrix.scale(new T.Vector3(w, h, d)).setPosition(x, y, z).premultiply(this.frame);
    (glow ? this.lit : this.solid).push({ matrix, color: new T.Color(paint) });
  }

  // Octagonal, stair-stepped silhouette.
  disk(y: number, radius: number, height: number, paint: Paint, steps = 4) {
    const dx = radius * 2 / (steps * 2 + 1);
    for (let i = -steps; i <= steps; i++) {
      const depth = Math.round(Math.sqrt(radius ** 2 - (dx * i) ** 2) / dx * 2) * dx;
      this.box(i * dx, y, 0, dx + 0.0001, height, depth, paint);
    }
  }

  build(parent: T.Object3D, kit: Kit) {
    const group = new T.Group();
    parent.add(group);
    for (const cells of [this.solid, this.lit]) {
      if (!cells.length) continue;
      const solid = cells === this.solid;
      const mesh = new T.InstancedMesh(kit.cube, solid ? kit.paint : kit.glow, cells.length);
      cells.forEach((cell, i) => {
        mesh.setMatrixAt(i, cell.matrix);
        mesh.setColorAt(i, cell.color);
      });
      mesh.castShadow = mesh.receiveShadow = solid;
      group.add(mesh);
    }
    return group;
  }
}

export class Kit {
  cube = new T.BoxGeometry();
  paint = new T.MeshLambertMaterial();
  glow = new T.MeshBasicMaterial();

  dispose(root: T.Object3D) {
    root.traverse(object => {
      if (object instanceof T.InstancedMesh) object.dispose();
    });
    this.cube.dispose();
    this.paint.dispose();
    this.glow.dispose();
  }
}

export type SeatPosition = [number, number, number];

const cardinalPositions: SeatPosition[] = [
  [0, -3.6, 0], [3.6, 0, -Math.PI / 2],
  [0, 3.6, Math.PI], [-3.6, 0, Math.PI / 2],
];
export function positionsForCount(count: number): SeatPosition[] {
  const seats = Math.max(0, Math.min(8, Math.floor(count)));
  if (seats === 4) return cardinalPositions.map(position => [...position] as SeatPosition);
  const radius = seats >= 7 ? 3.35 : seats >= 5 ? 3.7 : 3.25;
  return Array.from({ length: seats }, (_, i) => {
    const angle = -Math.PI / 2 + i * Math.PI * 2 / seats;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    return [x, z, Math.atan2(-x, -z)];
  });
}
export const positions = positionsForCount(4);
export const inks = ["#ff7053", "#ffdd8a", "#5cf1c6", "#d09aff", "#63b9ff", "#f08cbd", "#b4dc64", "#eb8e4d"];
const brass = 0xe59b45, gold = 0xffd67b, coal = 0x21172a;
const wood = 0x71362a;

export function adventurer(scene: T.Scene, kit: Kit, i: number, seat = positionsForCount(8)[i]) {
  const [x, z, yaw] = seat;
  const root = new T.Group();
  scene.add(root);
  root.position.set(x, 0, z);
  root.rotation.y = yaw;
  const [coat, dark, trim, hair, strand, skin] = [
    [0xbc382c, 0x611d28, 0xf65831, 0x422332, 0x773634, 0xdf8655],
    [0x4c6392, 0x262039, 0xffaf36, 0xbec3d4, 0xf5e7d2, 0xffbc83],
    [0x0b8071, 0x123546, 0x43e6b5, 0x28223b, 0x4d3651, 0xc67457],
    [0x6d399b, 0x362054, 0xe779e7, 0xda552f, 0xff923a, 0xffb577],
    [0x286f91, 0x183d57, 0x70d9e7, 0x192b49, 0x697b9d, 0xe6a978],
    [0x9e4269, 0x57263f, 0xffa4b8, 0x34213b, 0x995d79, 0xffc4a6],
    [0x64823d, 0x33472e, 0xd4dd72, 0x263a31, 0x61754c, 0xd6a57e],
    [0xb96731, 0x663620, 0xffd06b, 0x3a2830, 0x94614a, 0xe6ad84],
  ][i % 8];
  const b = new Blocks();
  const box = b.box.bind(b);
  box(0, 1.63, 0, 1.13, 1.11, .85, dark);
  box(0, 1.71, .05, .84, .88, .84, coat);
  box(0, 1.29, .02, 1.17, .21, .9, 0x402432);
  box(0, 1.29, .49, .28, .2, .08, gold);
  for (const s of [-1, 1]) {
    box(.32 * s, 1.15, .44, .49, .37, 1.12, coal);
    box(.32 * s, .81, .86, .49, .74, .43, dark);
    box(.32 * s, .4, .98, .55, .35, .69, coal);
    box(.32 * s, .59, .89, .53, .11, .5, wood);
    box(.41 * s, 1.72, .455, .11, .66, .06, brass);
    box(.68 * s, 1.94, .1, .41, .47, .68, coat);
    box(.68 * s, 2.16, .1, .43, .08, .66, trim);
    box(.68 * s, 1.79, .46, .45, .38, .79, dark);
    box(.68 * s, 1.8, .82, .46, .39, .15, brass);
    box(.65 * s, 1.8, 1.01, .37, .32, .32, skin);
    box(.51 * s, 1.86, 1.02, .17, .18, .18, skin);
  }
  box(0, 2.09, .1, 1.16, .26, .96, trim);
  box(-.2, 1.93, .53, .45, .26, .17, trim);
  box(.09, 2.03, .62, .2, .2, .11, gold, false, Math.PI / 4);
  box(.09, 2.03, .69, .11, .11, .04, inks[i % inks.length], true, Math.PI / 4);
  for (let k = 0; k < 3; k++) box(.08, 1.5 + k * .14, .49, .07, .07, .07, gold);
  const body = b.build(root, kit);
  const h = new Blocks();
  const v = h.box.bind(h);
  const hidden = i === 2;
  v(0, .03, 0, 1.4, 1.31, 1.28, hair);
  v(0, -.065, .27, 1.26, 1.1, .88, hidden ? coal : skin);
  v(0, .62, .06, 1.5, .28, 1.36, strand);
  for (const s of [-1, 1]) {
    v(s * .69, -.12, .28, .2, .32, .28, skin);
    v(s * .736, -.3, .365, .095, .18, .095, gold);
    v(s * .676, .21, .51, .17, .68, .36, hair);
    v(s * .675, .38, .53, .18, .34, .38, strand);
    v(s * .31, -.034, .724, .274, .236, .045, hidden ? coal : 0xffefce);
    v(s * .275, -.024, .757, .159, .246, .055, hidden ? 0x68fce9 : coal, hidden);
    v(s * .27 - .037, .052, .792, .073, .069, .025, 0xfff4d7, true);
    v(s * .314, .15, .752, .34, .083, .055, hidden ? 0x11585a : 0x42202a, false, s * .17);
    if (!hidden) v(s * .455, -.21, .728, .193, .085, .035, 0xef7654);
    v(s * .6, -.22, -.28, .35, .98, .67, hair);
    if (i === 3 || i === 1) {
      v(s * .665, -.404, .39, .22, .86, .28, strand);
      v(s * .68, -.81, .39, .23, .14, .29, gold);
      v(s * .694, -.94, .39, .19, .17, .23, hair);
    }
  }
  v(0, -.352, .735, .22, .064, .048, 0x783337);
  for (let k = 0; k < 7; k++) {
    const length = [.55, .405, .33, .495, .42, .3, .59][(k + i) % 7];
    v((k - 3) * .185, .72 - length / 2, .715, .19, length, .18, k % 3 ? hair : strand);
  }
  if (i === 0) {
    // Broad leather brim, brass concho, red kerchief.
    h.disk(.594, 1.14, .105, 0x653226, 6);
    h.disk(.65, 1.085, .07, 0xb76833, 6);
    v(0, .95, .01, 1.46, .57, 1.29, 0x9e5029);
    v(0, 1.25, .01, 1.25, .087, 1.08, 0xc47537);
    v(0, .81, .01, 1.51, .194, 1.34, 0x8f1e22);
    v(0, .82, .702, .231, .231, .093, gold, false, Math.PI / 4);
    for (const s of [-1, 1]) {
      v(s * 1.08, .75, 0, .16, .19, 1.03, 0x914327);
      v(s * .44, .8, .69, .084, .084, .044, brass);
    }
    v(0, -.49, .688, 1.29, .36, .26, 0xb11b27);
    v(0, -.342, .725, 1.33, .089, .28, 0xff4931);
    v(0, -.696, .71, .7, .16, .22, 0x8f1b28);
  } else if (i === 1) {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const width = .52 - j * .128;
        v(s * (.46 + j * .063), .82 + j * .125, .19, width, .14, .32, j === 3 ? coal : strand);
        if (j < 3) v(s * (.46 + j * .063), .8 + j * .124, .36, width - .13, .12, .04, 0xf48665);
      }
      v(s * .73, .295, .52, .157, .19, .21, brass);
    }
    v(0, .546, .801, 1.33, .108, .055, brass);
    v(0, .547, .858, .206, .206, .074, 0x2985b5, false, Math.PI / 4);
  } else if (hidden) {
    v(0, .08, -.15, 1.72, 1.54, 1.36, dark);
    v(0, .77, 0, 1.59, .35, 1.51, coat);
    v(0, .95, -.16, 1.25, .195, 1.25, 0x23a48a);
    for (const s of [-1, 1]) {
      v(s * .714, .035, .28, .238, 1.32, 1.1, coat);
      v(s * .672, .031, .86, .1, 1.02, .083, trim);
      v(s * .46, .47, .77, .445, .289, .27, coat);
      v(s * .25, .567, .92, .44, .094, .04, gold);
    }
    v(0, .74, .744, 1.59, .25, .37, coat);
    v(0, .596, .938, .208, .208, .061, gold, false, Math.PI / 4);
    v(0, .596, .979, .112, .112, .04, 0x43ffd4, true, Math.PI / 4);
    v(0, -.43, .75, 1.39, .375, .32, 0x105663);
    v(0, -.31, .91, 1.395, .067, .04, trim);
  } else {
    h.disk(.59, 1.23, .123, 0x412153, 7);
    h.disk(.652, 1.18, .058, 0xa451bb, 7);
    for (let j = 0; j < 6; j++) {
      h.at(-.036 * j * j, 0, 0, 0, () => h.disk(.78 + j * .186, .827 - .116 * j, .202, j === 1 ? 0xeb6844 : coat, 3));
    }
    v(-.986, 1.613, 0, .221, .235, .283, brass);
    v(-1.02, 1.4, 0, .16, .18, .16, 0xffdf79, true);
    v(0, .96, .756, .274, .274, .091, gold, false, Math.PI / 4);
    v(0, .96, .814, .154, .154, .059, 0xeb6aff, true, Math.PI / 4);
  }
  const head = h.build(body, kit);
  head.position.y = 2.86;
  return { root, body, head, yaw };
}

// The local +X axis is the firing direction. The trigger guard is open
// and the cylinder has flutes on both sides, also visible when laid down.
export function revolver(parent: T.Object3D, kit: Kit) {
  const b = new Blocks();
  const p = b.box.bind(b);
  const steel = 0x8392ae, deep = 0x303246, edge = 0xd7e3e8;
  p(.62, .15, 0, 1.18, .196, .19, steel);
  p(.62, .25, 0, 1.18, .044, .16, edge);
  p(.51, .008, 0, .94, .11, .136, deep);
  p(1.097, .295, 0, .106, .099, .06, brass);
  p(1.192, .151, 0, .087, .236, .23, deep);
  p(1.24, .151, 0, .03, .12, .12, coal);
  p(-.225, .098, 0, .77, .41, .24, deep);
  p(-.18, .31, 0, .757, .059, .24, edge);
  p(-.198, .095, 0, .477, .424, .389, brass);
  p(-.198, .095, 0, .482, .31, .464, gold);
  for (const s of [-1, 1]) {
    p(-.175, .159, s * .237, .32, .058, .019, wood);
    p(-.175, .034, s * .237, .32, .058, .019, wood);
    p(-.556, .142, s * .14, .081, .081, .033, gold);
  }
  p(-.606, .257, 0, .136, .216, .111, steel, false, .69);
  p(-.56, -.2, 0, .273, .568, .213, deep, false, -.36);
  p(-.635, -.337, 0, .275, .543, .235, 0x9e4121, false, -.36);
  p(-.645, -.348, 0, .081, .374, .248, 0xd3813b, false, -.36);
  p(-.74, -.601, 0, .32, .09, .261, brass, false, -.18);
  p(-.223, -.337, 0, .464, .047, .065, brass);
  p(-.016, -.218, 0, .052, .212, .065, gold);
  p(-.235, -.173, 0, .06, .177, .083, steel, false, -.44);
  return b.build(parent, kit);
}
