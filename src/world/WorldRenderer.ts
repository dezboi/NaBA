import * as THREE from 'three';
import { FURNITURE_MAP } from '../data/equipment';
import { PlacedFurniture, SavedWorldDiff, WorldKind } from '../data/types';
import { hashCoords } from './rng';
import { MaterialLibrary } from './MaterialLibrary';
import {
  GeneratedSquare,
  SQUARE_SIZE,
  STEP_HEIGHT,
  SurfaceType,
  TileData,
  WorldGenerator,
  WorldProp
} from './WorldGenerator';

const SURFACE_TINTS: Record<SurfaceType, Record<string, number>> = {
  grass: { default: 0x67b856, plain: 0x6cc258, mountains: 0x569e58, suburbs: 0x72c45e, city: 0x64b856 },
  dirt: { default: 0x9c724c },
  sand: { default: 0xf2cb80 },
  rock: { default: 0x8b929e, saturn: 0x645480, volcanic: 0x4b4347 },
  snow: { default: 0xf4f9ff },
  ash: { default: 0x524b50 },
  moon_dust: { default: 0xd5dce8 },
  alien_ground: { default: 0x9b5de5, alien_caps: 0x9353d3, alien_spires: 0x2ec4b6, alien_machines: 0x4f6278 },
  paving: { default: 0xc2c9d4, saturn: 0x786599, skyscraper: 0xe2e8f0 },
  road: { default: 0x647082 },
  wood_floor: { default: 0xd49d6a },
  metal_floor: { default: 0xa6b4c7 },
  carpet: { default: 0xa8586c, skyscraper: 0x57759e },
  garden_bed: { default: 0x825836 },
  shallow_water: { default: 0xffffff },
  deep_water: { default: 0xffffff },
  lava: { default: 0xffffff },
  bridge: { default: 0xb08052 },
  void: { default: 0x000000 }
};

export const WORLD_SKY_COLORS: Record<WorldKind, number> = {
  plain: 0x8fd0ff,
  mountains: 0xa9d4fa,
  desert: 0xfad896,
  volcanic: 0x2a1517,
  moon: 0x090e1f,
  alien_caps: 0x22103b,
  alien_spires: 0x0d2f3d,
  alien_machines: 0x131f2e,
  city: 0x9ad0f5,
  suburbs: 0x98d8ff,
  moonbase: 0x0b1324,
  skyscraper: 0x85c2f2,
  saturn: 0x120926,
  home: 0x90d5ff,
  secret_store: 0x1c1326
};

export const WORLD_LABELS: Record<WorldKind, string> = {
  plain: 'The Plain',
  mountains: 'The Mountains',
  desert: 'The Desert',
  volcanic: 'The Volcanic Lands',
  moon: 'The Moon',
  alien_caps: 'Alien World (Giant Caps)',
  alien_spires: 'Alien World (Crystal Spires)',
  alien_machines: 'Alien World (Old Machines)',
  city: 'The City',
  suburbs: 'The Suburbs',
  moonbase: 'The Moon-Base',
  skyscraper: 'The Skyscraper',
  saturn: 'Prison Planet of Saturn',
  home: 'Your Home',
  secret_store: 'The Secret Store'
};

export class WorldRenderer {
  readonly root = new THREE.Group();
  readonly mats = new MaterialLibrary();
  private chunkGroups = new Map<string, THREE.Group>();
  private furnitureGroup = new THREE.Group();
  private backdropGroup = new THREE.Group();
  private animatedProps: { obj: THREE.Object3D; kind: 'spin' | 'bob' | 'sway'; phase: number }[] = [];
  readonly digCursor: THREE.Group;

  private cliffBoxGeo = new THREE.BoxGeometry(0.97, 1, 0.97);
  private capBoxGeo = new THREE.BoxGeometry(1.015, 0.14, 1.015);
  private fluidBoxGeo = new THREE.BoxGeometry(1.0, 0.34, 1.0);
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private cylGeo = new THREE.CylinderGeometry(0.45, 0.5, 1, 12);
  private coneGeo = new THREE.ConeGeometry(0.65, 1.2, 10);
  private sphereGeo = new THREE.SphereGeometry(0.5, 14, 12);
  private dodecaGeo = new THREE.DodecahedronGeometry(0.5, 1);
  private torusGeo = new THREE.TorusGeometry(0.92, 0.11, 12, 28);
  private tuftGeo = new THREE.ConeGeometry(0.08, 0.24, 5);

  constructor() {
    this.root.add(this.backdropGroup);
    this.root.add(this.furnitureGroup);

    // Tactile glowing golden corner-bracket dig cursor
    this.digCursor = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.42, 0.49, 4);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.rotation.z = Math.PI / 4;
    this.digCursor.add(ring);
    this.root.add(this.digCursor);
  }

  clearAll(): void {
    for (const grp of this.chunkGroups.values()) {
      this.root.remove(grp);
    }
    this.chunkGroups.clear();
    this.animatedProps = [];
    this.backdropGroup.clear();
    this.furnitureGroup.clear();
  }

  updateAnimations(timeSec: number): void {
    this.mats.animateFluids(timeSec);
    this.digCursor.scale.setScalar(1 + Math.sin(timeSec * 5.5) * 0.04);

    for (const ap of this.animatedProps) {
      if (ap.kind === 'spin') {
        ap.obj.rotation.y = timeSec * 1.4 + ap.phase;
      } else if (ap.kind === 'bob') {
        ap.obj.position.y = 0.24 + Math.sin(timeSec * 3.2 + ap.phase) * 0.07;
        ap.obj.rotation.y = timeSec * 1.8 + ap.phase;
      } else if (ap.kind === 'sway') {
        ap.obj.rotation.z = Math.sin(timeSec * 1.5 + ap.phase) * 0.025;
      }
    }
  }

  setupBackdrop(kind: WorldKind): void {
    this.backdropGroup.clear();
    if (kind === 'saturn' || kind === 'moon' || kind === 'moonbase') {
      const starGeo = new THREE.BufferGeometry();
      const pts: number[] = [];
      for (let i = 0; i < 420; i++) {
        pts.push((Math.random() - 0.5) * 190, 8 + Math.random() * 60, (Math.random() - 0.5) * 190);
      }
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.5 }));
      this.backdropGroup.add(stars);

      if (kind === 'saturn') {
        const ring1 = new THREE.Mesh(
          new THREE.RingGeometry(30, 44, 64),
          new THREE.MeshBasicMaterial({ color: 0xe9d5ff, side: THREE.DoubleSide, transparent: true, opacity: 0.36 })
        );
        const ring2 = new THREE.Mesh(
          new THREE.RingGeometry(46, 58, 64),
          new THREE.MeshBasicMaterial({ color: 0xfde68a, side: THREE.DoubleSide, transparent: true, opacity: 0.24 })
        );
        for (const r of [ring1, ring2]) {
          r.rotation.x = Math.PI * 0.42;
          r.rotation.y = 0.25;
          r.position.set(0, -4, -10);
          this.backdropGroup.add(r);
        }
      }
    }
  }

  updateVisibleChunks(
    gen: WorldGenerator,
    playerX: number,
    playerZ: number,
    diff: SavedWorldDiff,
    playTimeSec: number,
    hasPendingParcel: boolean
  ): void {
    const isFiniteWorld =
      gen.kind === 'home' || gen.kind === 'saturn' || gen.kind === 'secret_store' || gen.kind === 'skyscraper';

    const activeKeys = new Set<string>();
    if (isFiniteWorld) {
      const k = `0,0:${gen.currentFloor}`;
      activeKeys.add(k);
      if (!this.chunkGroups.has(k)) {
        const sq = gen.getSquare(0, 0, diff);
        this.buildChunkMesh(gen.kind, k, sq, diff, playTimeSec, hasPendingParcel);
      }
    } else {
      const pcx = Math.floor(playerX / SQUARE_SIZE);
      const pcz = Math.floor(playerZ / SQUARE_SIZE);
      const minCx = Math.floor((playerX - 18) / SQUARE_SIZE);
      const maxCx = Math.floor((playerX + 18) / SQUARE_SIZE);
      const minCz = Math.floor((playerZ - 18) / SQUARE_SIZE);
      const maxCz = Math.floor((playerZ + 18) / SQUARE_SIZE);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          if (Math.abs(cx - pcx) <= 1 && Math.abs(cz - pcz) <= 1) {
            const k = `${cx},${cz}:1`;
            activeKeys.add(k);
            if (!this.chunkGroups.has(k)) {
              const sq = gen.getSquare(cx, cz, diff);
              this.buildChunkMesh(gen.kind, k, sq, diff, playTimeSec, hasPendingParcel);
            }
          }
        }
      }
    }

    for (const [k, grp] of this.chunkGroups.entries()) {
      if (!activeKeys.has(k)) {
        this.root.remove(grp);
        this.chunkGroups.delete(k);
      }
    }
  }

  rebuildChunkAt(
    gen: WorldGenerator,
    tx: number,
    tz: number,
    diff: SavedWorldDiff,
    playTimeSec: number,
    hasPendingParcel: boolean
  ): void {
    const isFiniteWorld =
      gen.kind === 'home' || gen.kind === 'saturn' || gen.kind === 'secret_store' || gen.kind === 'skyscraper';
    const cx = isFiniteWorld ? 0 : Math.floor(tx / SQUARE_SIZE);
    const cz = isFiniteWorld ? 0 : Math.floor(tz / SQUARE_SIZE);
    const k = `${cx},${cz}:${isFiniteWorld ? gen.currentFloor : 1}`;
    const old = this.chunkGroups.get(k);
    if (old) {
      this.root.remove(old);
      this.chunkGroups.delete(k);
    }
    const sq = gen.getSquare(cx, cz, diff);
    this.buildChunkMesh(gen.kind, k, sq, diff, playTimeSec, hasPendingParcel);
  }

  renderHomeFurniture(placed: PlacedFurniture[]): void {
    this.furnitureGroup.clear();
    for (const item of placed) {
      const def = FURNITURE_MAP.get(item.defId);
      if (!def) continue;
      const step = item.floor === 'upstairs' ? 5 : item.floor === 'basement' ? 0 : item.floor === 'garden' ? 1 : 2;
      const y = (step + 1) * STEP_HEIGHT;
      const g = new THREE.Group();
      g.position.set(item.x, y, item.z);
      g.rotation.y = (item.rot * Math.PI) / 2;

      const mat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.55 });
      if (item.defId === 'home_aquarium') {
        const stand = this.mesh(this.boxGeo, this.mats.timberDarkMat, [0.92, 0.44, 0.56], [0, 0.22, 0]);
        const tank = this.mesh(
          this.boxGeo,
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, roughness: 0.15 }),
          [0.86, 0.54, 0.5],
          [0, 0.71, 0]
        );
        const castle = this.mesh(this.coneGeo, this.mats.stuccoCreamMat, [0.22, 0.28, 0.22], [-0.18, 0.6, 0]);
        const fish = this.mesh(this.sphereGeo, new THREE.MeshStandardMaterial({ color: 0xf97316 }), [0.16, 0.1, 0.08], [0.16, 0.76, 0.05]);
        g.add(stand, tank, castle, fish);
      } else if (item.defId === 'arcade_game') {
        const cab = this.mesh(this.boxGeo, mat, [0.72, 1.32, 0.66], [0, 0.66, 0]);
        const marquee = this.mesh(this.boxGeo, this.mats.glassGlowMat, [0.68, 0.18, 0.7], [0, 1.26, 0.04]);
        const scr = this.mesh(
          this.boxGeo,
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8 }),
          [0.52, 0.42, 0.08],
          [0, 0.88, 0.31]
        );
        g.add(cab, marquee, scr);
      } else if (item.defId === 'golden_knot') {
        const ped = this.mesh(this.boxGeo, this.mats.stuccoCreamMat, [0.58, 0.48, 0.58], [0, 0.24, 0]);
        const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.24, 0.07, 48, 10), this.mats.goldMetalMat);
        knot.position.y = 0.84;
        knot.castShadow = true;
        g.add(ped, knot);
      } else if (item.defId === 'beanbag') {
        const bag = this.mesh(this.sphereGeo, mat, [0.85, 0.52, 0.85], [0, 0.24, 0]);
        const cushion = this.mesh(this.sphereGeo, mat, [0.55, 0.35, 0.5], [0, 0.42, -0.1]);
        g.add(bag, cushion);
      } else if (item.defId === 'tall_lamp') {
        const base = this.mesh(this.cylGeo, this.mats.goldMetalMat, [0.42, 0.08, 0.42], [0, 0.04, 0]);
        const pole = this.mesh(this.cylGeo, this.mats.goldMetalMat, [0.1, 1.2, 0.1], [0, 0.64, 0]);
        const shade = this.mesh(this.coneGeo, this.mats.glassGlowMat, [0.58, 0.42, 0.58], [0, 1.32, 0]);
        g.add(base, pole, shade);
      } else {
        const pot = this.mesh(this.cylGeo, this.mats.brickWallMat, [0.52, 0.42, 0.52], [0, 0.21, 0]);
        g.add(pot);
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          const frond = this.mesh(this.boxGeo, mat, [0.16, 0.06, 0.55], [Math.sin(a) * 0.22, 0.62, Math.cos(a) * 0.22]);
          frond.rotation.y = a;
          frond.rotation.x = 0.42;
          g.add(frond);
        }
      }
      this.furnitureGroup.add(g);
    }
  }

  private getSurfaceTint(kind: WorldKind, t: TileData): number {
    const map = SURFACE_TINTS[t.surface] ?? SURFACE_TINTS.grass;
    const base = map[kind] ?? map.default ?? 0x67b856;
    if (t.surface === 'shallow_water' || t.surface === 'deep_water' || t.surface === 'lava') {
      return 0xffffff;
    }
    const c = new THREE.Color(base);
    // Subtle natural variation instead of harsh checkerboard
    const noise = (hashCoords(421, t.tx, t.tz) - 0.5) * 0.045;
    const elevBoost = Math.min(0.11, t.step * 0.01);
    c.offsetHSL(noise * 0.2, 0.02, noise + elevBoost - (t.dug ? 0.14 : 0));
    return c.getHex();
  }

  private buildChunkMesh(
    kind: WorldKind,
    chunkKey: string,
    sq: GeneratedSquare,
    diff: SavedWorldDiff,
    playTimeSec: number,
    hasPendingParcel: boolean
  ): void {
    const group = new THREE.Group();
    const tiles = Array.from(sq.tiles.values()).filter((t) => t.surface !== 'void' && !t.isBuildingRoof);

    // 1. Cliff Strata Base Columns (for all solid tiles)
    const solidTiles = tiles.filter(
      (t) => t.surface !== 'shallow_water' && t.surface !== 'deep_water' && t.surface !== 'lava'
    );
    if (solidTiles.length > 0) {
      const cliffInst = new THREE.InstancedMesh(this.cliffBoxGeo, this.mats.getCliffMaterial(kind), solidTiles.length);
      cliffInst.castShadow = true;
      cliffInst.receiveShadow = true;
      const dummy = new THREE.Object3D();
      solidTiles.forEach((t, idx) => {
        const dugDrop = t.dug ? 0.16 : 0;
        const topY = (t.step + 1) * STEP_HEIGHT - dugDrop - 0.12;
        const h = Math.max(0.28, topY + 0.95);
        dummy.position.set(t.tx, topY - h * 0.5, t.tz);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();
        cliffInst.setMatrixAt(idx, dummy.matrix);
      });
      cliffInst.instanceMatrix.needsUpdate = true;
      group.add(cliffInst);
    }

    // 2. Group top surface caps by SurfaceType so each gets its authentic PBR texture!
    const bySurface = new Map<SurfaceType, TileData[]>();
    for (const t of tiles) {
      const effSurface: SurfaceType = t.dug ? 'dirt' : t.surface;
      const arr = bySurface.get(effSurface) ?? [];
      arr.push(t);
      bySurface.set(effSurface, arr);
    }

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const grassTuftPositions: { x: number; y: number; z: number; rot: number; scale: number; flowerColor?: number }[] = [];

    for (const [surf, list] of bySurface.entries()) {
      const isFluid = surf === 'shallow_water' || surf === 'deep_water' || surf === 'lava';
      const geo = isFluid ? this.fluidBoxGeo : this.capBoxGeo;
      const mat = this.mats.getCapMaterial(surf);
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      inst.receiveShadow = true;
      inst.castShadow = false;

      list.forEach((t, idx) => {
        const dugDrop = t.dug ? 0.16 : 0;
        const topY = (t.step + 1) * STEP_HEIGHT - dugDrop;
        if (isFluid) {
          dummy.position.set(t.tx, topY - 0.24, t.tz);
        } else {
          dummy.position.set(t.tx, topY - 0.06, t.tz);
        }
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        col.setHex(this.getSurfaceTint(kind, t));
        inst.setColorAt(idx, col);

        // Scatter natural 3D grass blades & tiny flowers on untouched grass tiles!
        if (surf === 'grass' && !t.dug && !t.propKey) {
          const h = hashCoords(919, t.tx, t.tz);
          if (h < 0.28) {
            grassTuftPositions.push({
              x: t.tx + (hashCoords(101, t.tx, t.tz) - 0.5) * 0.55,
              y: topY,
              z: t.tz + (hashCoords(203, t.tx, t.tz) - 0.5) * 0.55,
              rot: h * Math.PI * 2,
              scale: 0.75 + (h * 3) % 0.5,
              flowerColor: h < 0.06 ? (h < 0.03 ? 0xfef08a : 0xf9a8d4) : undefined
            });
          }
        }
      });

      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      group.add(inst);
    }

    // 3. Instanced 3D Grass Tufts & Tiny Wildflower Petals
    if (grassTuftPositions.length > 0) {
      const tuftMat = new THREE.MeshStandardMaterial({ color: 0x4ca644, roughness: 0.8 });
      const tuftInst = new THREE.InstancedMesh(this.tuftGeo, tuftMat, grassTuftPositions.length * 2);
      grassTuftPositions.forEach((gp, i) => {
        for (let b = 0; b < 2; b++) {
          dummy.position.set(gp.x + (b - 0.5) * 0.1, gp.y + 0.1, gp.z);
          dummy.rotation.set(0.15 * (b === 0 ? 1 : -1), gp.rot + b * 1.1, 0.2 * (b === 0 ? 1 : -1));
          dummy.scale.setScalar(gp.scale);
          dummy.updateMatrix();
          tuftInst.setMatrixAt(i * 2 + b, dummy.matrix);
        }
        if (gp.flowerColor) {
          const fl = this.mesh(
            this.sphereGeo,
            new THREE.MeshBasicMaterial({ color: gp.flowerColor }),
            [0.12, 0.08, 0.12],
            [gp.x, gp.y + 0.2, gp.z]
          );
          group.add(fl);
        }
      });
      dummy.rotation.set(0, 0, 0);
      tuftInst.instanceMatrix.needsUpdate = true;
      group.add(tuftInst);
    }

    // 4. Sculpted Multi-Part 3D Props & Buildings
    for (const prop of sq.props.values()) {
      const obj = this.buildPropObject(kind, prop, diff, playTimeSec, hasPendingParcel);
      if (obj) group.add(obj);
    }

    // 5. Cozy Cutaway Cottage Architecture at Home
    if (kind === 'home') {
      this.addHomeArchitecture(group);
    }

    this.chunkGroups.set(chunkKey, group);
    this.root.add(group);
  }

  private mesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    scale: [number, number, number],
    pos: [number, number, number]
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(scale[0], scale[1], scale[2]);
    m.position.set(pos[0], pos[1], pos[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  private addGlowHalo(parent: THREE.Object3D, color: number, size: number, pos: [number, number, number]): void {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.mats.softGlowTex,
        color,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    sp.scale.set(size, size, 1);
    sp.position.set(pos[0], pos[1], pos[2]);
    parent.add(sp);
  }

  private addHomeArchitecture(group: THREE.Group): void {
    // Cutaway timber-framed stucco walls with dark oak beams, glowing cottage windows & chimney
    const yMain = 3 * STEP_HEIGHT;
    const yBed = 6 * STEP_HEIGHT;
    const yBase = 1 * STEP_HEIGHT;

    const walls = [
      { x: 0, y: yMain + 0.58, z: -4.45, sx: 11.1, sy: 1.16, sz: 0.24 },
      { x: -5.45, y: yMain + 0.58, z: 0, sx: 0.24, sy: 1.16, sz: 9.1 },
      { x: 12.5, y: yBed + 0.55, z: -4.45, sx: 8.2, sy: 1.1, sz: 0.24 },
      { x: -12, y: yBase + 0.55, z: -4.45, sx: 9.2, sy: 1.1, sz: 0.24 }
    ];
    for (const w of walls) {
      group.add(this.mesh(this.boxGeo, this.mats.stuccoCreamMat, [w.sx, w.sy, w.sz], [w.x, w.y, w.z]));
      group.add(
        this.mesh(this.boxGeo, this.mats.timberDarkMat, [w.sx + 0.06, 0.14, w.sz + 0.06], [w.x, w.y + w.sy * 0.5, w.z])
      );
    }

    // Glowing paned cottage windows & brick chimney behind fireplace
    for (const wx of [-1.2, 1.8, 11.2, 14.2]) {
      const wy = wx > 8 ? yBed + 0.65 : yMain + 0.65;
      group.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [1.1, 0.68, 0.3], [wx, wy, -4.45]));
      group.add(this.mesh(this.boxGeo, this.mats.glassGlowMat, [0.92, 0.5, 0.33], [wx, wy, -4.45]));
    }
    group.add(this.mesh(this.boxGeo, this.mats.brickWallMat, [1.1, 2.3, 0.9], [-3, yMain + 1.15, -4.4]));

    // Cozy island wooden dock & room signs
    const s1 = this.makeSignSprite('Living Room & Kitchen', '#fde68a');
    s1.position.set(0, yMain + 1.85, -3.95);
    const s2 = this.makeSignSprite('Upstairs Bedroom', '#bae6fd');
    s2.position.set(12.5, yBed + 1.8, -3.95);
    const s3 = this.makeSignSprite('Basement Workroom', '#c4b5fd');
    s3.position.set(-12, yBase + 2.2, -3.85);
    group.add(s1, s2, s3);
  }

  private buildPropObject(
    kind: WorldKind,
    prop: WorldProp,
    diff: SavedWorldDiff,
    playTimeSec: number,
    hasPendingParcel: boolean
  ): THREE.Object3D | null {
    // Sculpted Multi-Story Buildings & Storefronts!
    if (prop.kind === 'building_block') {
      return this.buildDetailedBuilding(kind, prop);
    }

    if (prop.kind === 'home_parcel' && !hasPendingParcel) return null;
    if (prop.kind === 'glint' && diff.dugGlints.includes(`${prop.tx},${prop.tz}`)) return null;
    if (prop.kind === 'rock_node' || prop.kind === 'crystal_node') {
      if (diff.brokenRocks.includes(prop.key)) return null;
    }

    const baseY = (prop.step + 1) * STEP_HEIGHT;
    const g = new THREE.Group();
    g.position.set(prop.tx, baseY, prop.tz);

    const felledAt = diff.felledTrees[prop.key];
    const isFelled = felledAt !== undefined && playTimeSec - felledAt < 1200;
    const pickedAt = diff.pickedPlants[prop.key];
    const hasProduce = pickedAt === undefined || playTimeSec - pickedAt >= 600;

    switch (prop.kind) {
      case 'campfire':
      case 'home_fireplace': {
        const isLit = prop.kind === 'home_fireplace' || diff.litFires.includes(prop.key);
        if (prop.kind === 'home_fireplace') {
          // Stone hearth mantelpiece
          g.add(this.mesh(this.boxGeo, this.mats.brickWallMat, [1.35, 1.15, 0.78], [0, 0.58, -0.15]));
          g.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [1.5, 0.14, 0.9], [0, 1.18, -0.12]));
          g.add(this.mesh(this.boxGeo, this.mats.ironDarkMat, [0.78, 0.62, 0.5], [0, 0.31, -0.02]));
        } else {
          // Ring of 8 rounded hearth stones + crossed logs
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            g.add(
              this.mesh(
                this.dodecaGeo,
                this.mats.rockCapMat,
                [0.24, 0.18, 0.24],
                [Math.cos(a) * 0.42, 0.08, Math.sin(a) * 0.42]
              )
            );
          }
          const log1 = this.mesh(this.cylGeo, this.mats.barkOakMat, [0.18, 0.68, 0.18], [0, 0.12, 0]);
          log1.rotation.set(Math.PI / 2, 0.5, 0);
          const log2 = this.mesh(this.cylGeo, this.mats.barkOakMat, [0.18, 0.68, 0.18], [0, 0.14, 0]);
          log2.rotation.set(Math.PI / 2, -0.6, 0);
          g.add(log1, log2);
        }
        if (isLit) {
          const flameOuter = this.mesh(
            this.coneGeo,
            new THREE.MeshBasicMaterial({ color: 0xf97316 }),
            [0.52, 0.64, 0.52],
            [0, 0.38, 0.06]
          );
          const flameInner = this.mesh(
            this.coneGeo,
            new THREE.MeshBasicMaterial({ color: 0xfef08a }),
            [0.3, 0.44, 0.3],
            [0, 0.32, 0.08]
          );
          g.add(flameOuter, flameInner);
          this.addGlowHalo(g, 0xfb923c, 2.1, [0, 0.48, 0.1]);
          if (prop.kind === 'home_fireplace') {
            const fireLight = new THREE.PointLight(0xff8c38, 1.5, 8.5, 1.5);
            fireLight.position.set(0, 0.85, 0.25);
            g.add(fireLight);
          }
        }
        return g;
      }

      case 'chest':
      case 'home_storage_chest': {
        const opened = diff.openedChests.includes(prop.key);
        const woodMat =
          prop.kind === 'home_storage_chest'
            ? new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 })
            : opened
            ? this.mats.timberDarkMat
            : this.mats.woodFloorMat;
        // Chest box + iron corner straps + arched barrel lid + gold lock clasp
        g.add(this.mesh(this.boxGeo, woodMat, [0.78, 0.4, 0.56], [0, 0.2, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.ironDarkMat, [0.82, 0.42, 0.1], [-0.26, 0.21, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.ironDarkMat, [0.82, 0.42, 0.1], [0.26, 0.21, 0]));
        const lidGroup = new THREE.Group();
        lidGroup.position.set(0, 0.4, -0.26);
        const lid = this.mesh(this.cylGeo, woodMat, [0.56, 0.78, 0.42], [0, 0, 0.26]);
        lid.rotation.z = Math.PI / 2;
        const clasp = this.mesh(
          this.boxGeo,
          opened ? this.mats.ironDarkMat : this.mats.goldMetalMat,
          [0.16, 0.18, 0.08],
          [0, -0.02, 0.54]
        );
        lidGroup.add(lid, clasp);
        if (opened) lidGroup.rotation.x = -0.75;
        else this.addGlowHalo(g, 0xfde047, 1.15, [0, 0.45, 0]);
        g.add(lidGroup);
        return g;
      }

      case 'glint': {
        const starGroup = new THREE.Group();
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.2, 0),
          new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.9,
            roughness: 0.15
          })
        );
        starGroup.add(gem);
        starGroup.position.y = 0.24;
        this.addGlowHalo(g, 0xfef08a, 1.1, [0, 0.18, 0]);
        g.add(starGroup);
        this.animatedProps.push({ obj: starGroup, kind: 'bob', phase: prop.tx * 0.7 + prop.tz });
        return g;
      }

      case 'portal_new': {
        // Carved stone pedestal + spinning golden star ring with 4 orbiting 3D stars + luminous veil
        g.add(this.mesh(this.cylGeo, this.mats.pavingCapMat, [1.5, 0.16, 1.5], [0, 0.08, 0]));
        const ringGroup = new THREE.Group();
        ringGroup.position.y = 1.28;
        const ring = new THREE.Mesh(
          this.torusGeo,
          new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xd97706,
            emissiveIntensity: 0.65,
            roughness: 0.25,
            metalness: 0.8
          })
        );
        ringGroup.add(ring);
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI * 2) / 6;
          const st = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.14, 0),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
          );
          st.position.set(Math.cos(a) * 1.06, Math.sin(a) * 1.06, 0);
          ringGroup.add(st);
        }
        const veil = new THREE.Mesh(
          new THREE.CircleGeometry(0.84, 24),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
        );
        veil.position.y = 1.28;
        this.addGlowHalo(g, 0xfacc15, 2.6, [0, 1.28, 0]);
        const sign = this.makeSignSprite('★ New World', '#fef08a');
        sign.position.y = 2.65;
        g.add(ringGroup, veil, sign);
        this.animatedProps.push({ obj: ringGroup, kind: 'spin', phase: 0 });
        return g;
      }

      case 'portal_back': {
        g.add(this.mesh(this.boxGeo, this.mats.pavingCapMat, [1.8, 0.16, 0.9], [0, 0.08, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.rockCapMat, [0.34, 1.75, 0.44], [-0.62, 0.95, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.rockCapMat, [0.34, 1.75, 0.44], [0.62, 0.95, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.pavingCapMat, [1.72, 0.34, 0.52], [0, 1.92, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.goldMetalMat, [0.32, 0.42, 0.56], [0, 1.96, 0]));
        const pane = new THREE.Mesh(
          this.boxGeo,
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.62 })
        );
        pane.scale.set(0.92, 1.66, 0.1);
        pane.position.set(0, 0.95, 0);
        this.addGlowHalo(g, 0x38bdf8, 2.2, [0, 1.0, 0]);
        const sign = this.makeSignSprite(prop.label.replace(/^Stone doorway \(|\)$/g, ''), '#bae6fd');
        sign.position.y = 2.52;
        g.add(pane, sign);
        return g;
      }

      case 'tree':
      case 'fruit_tree':
      case 'flower_plant': {
        return this.buildDetailedFlora(kind, g, prop, isFelled, hasProduce);
      }

      case 'home_veg_plot': {
        // Raised timber planter frame + leafy crop mound + ripe vegetables
        g.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [0.92, 0.14, 0.92], [0, 0.07, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.gardenSoilMat, [0.82, 0.16, 0.82], [0, 0.09, 0]));
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x3fa34d, roughness: 0.75 });
        const vegColor = prop.fruitId === 'carrots' ? 0xf97316 : prop.fruitId === 'tomatoes' ? 0xef4444 : 0x4ade80;
        const vegMat = new THREE.MeshStandardMaterial({ color: vegColor, roughness: 0.5 });
        for (const [ox, oz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
          g.add(this.mesh(this.sphereGeo, leafMat, [0.28, 0.22, 0.28], [ox, 0.22, oz]));
          if (hasProduce) {
            g.add(this.mesh(this.sphereGeo, vegMat, [0.18, 0.18, 0.18], [ox, 0.3, oz]));
          }
        }
        return g;
      }

      case 'rock_node':
      case 'crystal_node': {
        if (prop.kind === 'crystal_node' || prop.subKind === 'obsidian_shard') {
          const cCol =
            prop.subKind === 'obsidian_shard'
              ? 0x4338ca
              : kind === 'moon'
              ? 0xe879f9
              : 0x38bdf8;
          const cMat = new THREE.MeshStandardMaterial({
            color: cCol,
            emissive: cCol,
            emissiveIntensity: 0.35,
            roughness: 0.18,
            metalness: 0.2
          });
          const spires = [
            { pos: [0, 0.52, 0] as [number, number, number], sc: [0.42, 1.04, 0.42] as [number, number, number], rx: 0.08, rz: -0.06 },
            { pos: [-0.22, 0.34, 0.14] as [number, number, number], sc: [0.28, 0.68, 0.28] as [number, number, number], rx: -0.2, rz: 0.28 },
            { pos: [0.22, 0.3, -0.12] as [number, number, number], sc: [0.26, 0.6, 0.26] as [number, number, number], rx: 0.22, rz: -0.26 }
          ];
          for (const s of spires) {
            const m = this.mesh(this.coneGeo, cMat, s.sc, s.pos);
            m.rotation.set(s.rx, 0, s.rz);
            g.add(m);
          }
          return g;
        }
        // Multi-boulder mossy rock cluster
        g.add(this.mesh(this.dodecaGeo, this.mats.rockCapMat, [0.78, 0.62, 0.72], [0, 0.28, 0]));
        g.add(this.mesh(this.dodecaGeo, this.mats.rockCapMat, [0.48, 0.4, 0.46], [0.26, 0.18, 0.2]));
        if (kind === 'plain') {
          g.add(
            this.mesh(
              this.sphereGeo,
              new THREE.MeshStandardMaterial({ color: 0x56ab49, roughness: 0.9 }),
              [0.44, 0.14, 0.4],
              [-0.06, 0.56, 0.04]
            )
          );
        }
        return g;
      }

      case 'spring_pad': {
        g.add(this.mesh(this.cylGeo, this.mats.ironDarkMat, [1.05, 0.12, 1.05], [0, 0.06, 0]));
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.05, 8, 16),
          this.mats.goldMetalMat
        );
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.16;
        const pad = this.mesh(
          this.cylGeo,
          new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.55 }),
          [0.92, 0.1, 0.92],
          [0, 0.24, 0]
        );
        g.add(coil, pad);
        return g;
      }

      case 'jump_ring': {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.46, 0.07, 10, 24),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.22;
        this.addGlowHalo(g, 0x38bdf8, 1.3, [0, 0.2, 0]);
        g.add(ring);
        return g;
      }

      case 'trader_tent': {
        const canopyMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
        g.add(this.mesh(this.coneGeo, canopyMat, [1.85, 1.35, 1.85], [0, 0.95, 0]));
        g.add(this.mesh(this.cylGeo, trimMat, [1.8, 0.35, 1.8], [0, 0.28, 0]));
        g.add(this.mesh(this.cylGeo, this.mats.timberDarkMat, [0.12, 1.75, 0.12], [0, 0.88, 0]));
        g.add(this.mesh(this.sphereGeo, this.mats.glassGlowMat, [0.24, 0.28, 0.24], [0.55, 0.65, 0.55]));
        this.addGlowHalo(g, 0xfbbf24, 1.5, [0.55, 0.65, 0.55]);
        return g;
      }

      case 'hot_spring': {
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI * 2) / 10;
          g.add(
            this.mesh(
              this.dodecaGeo,
              this.mats.rockCapMat,
              [0.34, 0.24, 0.34],
              [Math.cos(a) * 0.76, 0.12, Math.sin(a) * 0.76]
            )
          );
        }
        g.add(
          this.mesh(
            this.cylGeo,
            new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 0.35, roughness: 0.12 }),
            [1.55, 0.14, 1.55],
            [0, 0.08, 0]
          )
        );
        return g;
      }

      default:
        return this.buildDetailedInteractiveStation(g, prop);
    }
  }

  private buildDetailedBuilding(kind: WorldKind, prop: WorldProp): THREE.Group {
    const g = new THREE.Group();
    const w = prop.w ?? 5;
    const d = prop.d ?? 4;
    const hSteps = prop.h ?? 4;
    const baseY = (prop.step + 1) * STEP_HEIGHT;
    const bldgH = hSteps * STEP_HEIGHT;
    const cx = prop.tx + (w - 1) * 0.5;
    const cz = prop.tz + (d - 1) * 0.5;
    const frontZ = prop.tz + d - 0.48;

    const wallMat =
      kind === 'suburbs'
        ? this.mats.stuccoCreamMat
        : (prop.tx + prop.tz) % 2 === 0
        ? this.mats.brickWallMat
        : this.mats.stuccoCreamMat;

    // Main architectural mass + stone cornice + roof parapet / pitched cottage roof
    g.add(this.mesh(this.boxGeo, wallMat, [w - 0.08, bldgH, d - 0.08], [cx, baseY + bldgH * 0.5, cz]));
    g.add(this.mesh(this.boxGeo, this.mats.pavingCapMat, [w + 0.06, 0.16, d + 0.06], [cx, baseY + bldgH - 0.04, cz]));

    if (kind === 'suburbs') {
      // Cozy pitched shingle roof
      const roof = this.mesh(this.coneGeo, this.mats.roofShingleMat, [w * 0.85, 1.15, d * 0.85], [cx, baseY + bldgH + 0.55, cz]);
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
    } else {
      // City rooftop mechanical unit & skylight
      g.add(this.mesh(this.boxGeo, this.mats.metalFloorMat, [1.1, 0.45, 0.9], [cx - 1.1, baseY + bldgH + 0.22, cz - 0.6]));
    }

    // Glowing paned upper & street-level windows
    const rows = Math.max(1, Math.floor(bldgH / 0.95));
    for (let r = 0; r < rows; r++) {
      const wy = baseY + 0.58 + r * 0.88;
      if (wy > baseY + bldgH - 0.35) break;
      for (let col = 0; col < w - 1; col++) {
        const wx = prop.tx + 0.5 + col;
        if (r === 0 && Math.abs(wx - (prop.tx + 2)) < 0.6) continue; // leave doorway clear
        g.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [0.56, 0.48, 0.08], [wx, wy, frontZ]));
        g.add(this.mesh(this.boxGeo, this.mats.glassGlowMat, [0.46, 0.38, 0.1], [wx, wy, frontZ]));
      }
    }

    // Striped shopfront awning + recessed wooden door + overhead shop sign
    const awningCol = this.getStoreColor(prop.subKind);
    const awningMat = new THREE.MeshStandardMaterial({ color: awningCol, roughness: 0.65 });
    const awning = this.mesh(this.boxGeo, awningMat, [w - 0.4, 0.2, 0.85], [cx, baseY + 1.12, frontZ + 0.34]);
    awning.rotation.x = 0.22;
    g.add(awning);

    const doorX = prop.tx + 2;
    g.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [0.76, 0.98, 0.14], [doorX, baseY + 0.49, frontZ + 0.02]));
    g.add(this.mesh(this.sphereGeo, this.mats.goldMetalMat, [0.1, 0.1, 0.1], [doorX + 0.22, baseY + 0.48, frontZ + 0.11]));

    if (prop.subKind !== 'house') {
      const sign = this.makeSignSprite(prop.label, '#ffffff');
      sign.position.set(cx, baseY + 1.56, frontZ + 0.45);
      g.add(sign);
    }

    return g;
  }

  private buildDetailedFlora(
    kind: WorldKind,
    g: THREE.Group,
    prop: WorldProp,
    isFelled: boolean,
    hasProduce: boolean
  ): THREE.Group {
    const isSmallPlant =
      prop.jumpable ||
      prop.subKind.includes('bush') ||
      prop.subKind.includes('pot') ||
      prop.subKind.includes('box') ||
      prop.subKind === 'wildflowers' ||
      prop.subKind === 'heather' ||
      prop.subKind === 'puffball' ||
      prop.subKind === 'moon_vine' ||
      prop.subKind === 'spore_pod' ||
      prop.subKind === 'strawberries' ||
      prop.subKind === 'pumpkin' ||
      prop.subKind === 'cabbage' ||
      prop.subKind === 'carrots' ||
      prop.subKind === 'space_beans' ||
      prop.subKind === 'moon_lettuce';

    if (isFelled) {
      g.add(this.mesh(this.cylGeo, this.mats.barkOakMat, [0.56, 0.28, 0.56], [0, 0.14, 0]));
      g.add(this.mesh(this.cylGeo, this.mats.woodFloorMat, [0.46, 0.3, 0.46], [0, 0.15, 0]));
      return g;
    }

    if (isSmallPlant) {
      if (prop.subKind.includes('pot') || prop.subKind.includes('box')) {
        g.add(this.mesh(this.cylGeo, this.mats.brickWallMat, [0.62, 0.34, 0.62], [0, 0.17, 0]));
      }
      const bushCol =
        kind === 'moon'
          ? 0xa855f7
          : kind === 'volcanic'
          ? 0x9a3412
          : kind.startsWith('alien')
          ? 0x14b8a6
          : 0x3b9441;
      const bushMat = new THREE.MeshStandardMaterial({ color: bushCol, roughness: 0.78 });
      g.add(this.mesh(this.sphereGeo, bushMat, [0.76, 0.56, 0.76], [0, 0.3, 0]));
      g.add(this.mesh(this.sphereGeo, bushMat, [0.52, 0.46, 0.52], [-0.22, 0.24, 0.15]));
      g.add(this.mesh(this.sphereGeo, bushMat, [0.48, 0.42, 0.48], [0.22, 0.22, -0.14]));

      if (hasProduce && (prop.fruitId || prop.flowerId)) {
        const dotCol =
          prop.flowerId
            ? 0xf472b6
            : prop.fruitId === 'pumpkin'
            ? 0xf97316
            : prop.fruitId === 'moon_melon'
            ? 0xc084fc
            : 0xef4444;
        const dotMat = new THREE.MeshStandardMaterial({ color: dotCol, roughness: 0.35 });
        const sc = prop.fruitId === 'pumpkin' || prop.fruitId === 'moon_melon' ? 0.28 : 0.18;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + 0.35;
          g.add(this.mesh(this.sphereGeo, dotMat, [sc, sc, sc], [Math.cos(a) * 0.28, 0.48, Math.sin(a) * 0.28]));
        }
      }
      return g;
    }

    // Full Sculpted Trees
    const treeGroup = new THREE.Group();
    if (prop.subKind === 'cactus') {
      const cMat = new THREE.MeshStandardMaterial({ color: 0x4d9234, roughness: 0.75 });
      treeGroup.add(this.mesh(this.cylGeo, cMat, [0.44, 1.75, 0.44], [0, 0.88, 0]));
      treeGroup.add(this.mesh(this.sphereGeo, cMat, [0.4, 0.4, 0.4], [0, 1.75, 0]));
      // Saguaro side arms
      treeGroup.add(this.mesh(this.boxGeo, cMat, [0.38, 0.18, 0.18], [0.28, 0.92, 0]));
      treeGroup.add(this.mesh(this.cylGeo, cMat, [0.26, 0.58, 0.26], [0.42, 1.18, 0]));
      treeGroup.add(this.mesh(this.boxGeo, cMat, [0.34, 0.18, 0.18], [-0.26, 0.72, 0]));
      treeGroup.add(this.mesh(this.cylGeo, cMat, [0.24, 0.48, 0.24], [-0.38, 0.94, 0]));
    } else if (prop.subKind === 'crystal_spire') {
      const spMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.4,
        roughness: 0.15
      });
      treeGroup.add(this.mesh(this.coneGeo, spMat, [0.72, 2.0, 0.72], [0, 1.0, 0]));
      treeGroup.add(this.mesh(this.coneGeo, spMat, [0.42, 1.1, 0.42], [0.3, 0.55, 0.2]));
    } else if (prop.subKind.includes('palm')) {
      for (let seg = 0; seg < 4; seg++) {
        const lean = seg * 0.08;
        treeGroup.add(
          this.mesh(this.cylGeo, this.mats.barkOakMat, [0.38 - seg * 0.04, 0.46, 0.38 - seg * 0.04], [lean, 0.23 + seg * 0.42, 0])
        );
      }
      const frondMat = new THREE.MeshStandardMaterial({ color: 0x4ca644, roughness: 0.72 });
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const fr = this.mesh(this.boxGeo, frondMat, [0.26, 0.07, 0.98], [0.24 + Math.sin(a) * 0.45, 1.82, Math.cos(a) * 0.45]);
        fr.rotation.y = a;
        fr.rotation.x = 0.35;
        treeGroup.add(fr);
      }
    } else if (prop.subKind.includes('pine') || prop.subKind === 'larch') {
      // 3-Tiered Layered Conifer
      treeGroup.add(this.mesh(this.cylGeo, this.mats.barkOakMat, [0.38, 0.75, 0.38], [0, 0.37, 0]));
      const pineCol =
        prop.subKind === 'snow_pine'
          ? 0xdbeafe
          : prop.subKind === 'ember_pine'
          ? 0xea580c
          : 0x2f7a3e;
      const pineMat = new THREE.MeshStandardMaterial({ color: pineCol, roughness: 0.82 });
      treeGroup.add(this.mesh(this.coneGeo, pineMat, [1.48, 0.92, 1.48], [0, 0.96, 0]));
      treeGroup.add(this.mesh(this.coneGeo, pineMat, [1.16, 0.84, 1.16], [0, 1.44, 0]));
      treeGroup.add(this.mesh(this.coneGeo, pineMat, [0.82, 0.74, 0.82], [0, 1.88, 0]));
    } else if (prop.subKind === 'giant_mushroom') {
      const stalkMat = new THREE.MeshStandardMaterial({ color: 0xe9d5ff, roughness: 0.75 });
      const capMat = new THREE.MeshStandardMaterial({
        color: 0x9333ea,
        emissive: 0x6b21a8,
        emissiveIntensity: 0.28,
        roughness: 0.5
      });
      treeGroup.add(this.mesh(this.cylGeo, stalkMat, [0.46, 1.25, 0.46], [0, 0.62, 0]));
      treeGroup.add(this.mesh(this.sphereGeo, capMat, [1.65, 0.78, 1.65], [0, 1.34, 0]));
    } else {
      // Multi-puff Storybook Broadleaf Tree (Oak / Birch / Apple / Blossom / Rowan / Silver / Flame)
      const trunkMat =
        prop.subKind === 'birch' || prop.subKind === 'silver_tree'
          ? this.mats.barkBirchMat
          : this.mats.barkOakMat;
      treeGroup.add(this.mesh(this.cylGeo, trunkMat, [0.44, 1.05, 0.44], [0, 0.52, 0]));
      // Flared root base
      treeGroup.add(this.mesh(this.coneGeo, trunkMat, [0.68, 0.32, 0.68], [0, 0.16, 0]));

      const crownCol =
        prop.subKind === 'blossom'
          ? 0xf9a8d4
          : prop.subKind === 'flame_tree'
          ? 0xf97316
          : prop.subKind === 'silver_tree' || prop.subKind === 'lantern_tree'
          ? 0xdbeafe
          : prop.subKind === 'coral_tree'
          ? 0xfb7185
          : 0x459e48;
      const crownMat = new THREE.MeshStandardMaterial({ color: crownCol, roughness: 0.78 });
      treeGroup.add(this.mesh(this.sphereGeo, crownMat, [1.34, 1.12, 1.34], [0, 1.44, 0]));
      treeGroup.add(this.mesh(this.sphereGeo, crownMat, [0.95, 0.86, 0.95], [-0.36, 1.24, 0.24]));
      treeGroup.add(this.mesh(this.sphereGeo, crownMat, [0.92, 0.84, 0.92], [0.36, 1.26, -0.22]));
      treeGroup.add(this.mesh(this.sphereGeo, crownMat, [0.85, 0.78, 0.85], [0.14, 1.72, 0.2]));
    }

    if (hasProduce && (prop.fruitId || prop.flowerId)) {
      const pCol =
        prop.flowerId
          ? 0xfb7185
          : prop.fruitId === 'lemons' || prop.fruitId === 'lantern_fruit' || prop.fruitId === 'sun_bubbles'
          ? 0xfde047
          : prop.fruitId === 'peach'
          ? 0xfb923c
          : 0xef4444;
      const pMat = new THREE.MeshStandardMaterial({
        color: pCol,
        emissive: prop.fruitId === 'lantern_fruit' ? 0xfacc15 : 0x000000,
        emissiveIntensity: 0.6,
        roughness: 0.35
      });
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 + 0.3;
        treeGroup.add(this.mesh(this.sphereGeo, pMat, [0.22, 0.22, 0.22], [Math.cos(a) * 0.56, 1.22 + (i % 2) * 0.2, Math.sin(a) * 0.56]));
      }
    }

    g.add(treeGroup);
    this.animatedProps.push({ obj: treeGroup, kind: 'sway', phase: prop.tx * 0.5 + prop.tz * 0.3 });
    return g;
  }

  private buildDetailedInteractiveStation(g: THREE.Group, prop: WorldProp): THREE.Group {
    switch (prop.kind) {
      case 'home_workbench': {
        g.add(this.mesh(this.boxGeo, this.mats.woodFloorMat, [1.25, 0.14, 0.75], [0, 0.68, 0]));
        for (const [lx, lz] of [[-0.5, -0.28], [0.5, -0.28], [-0.5, 0.28], [0.5, 0.28]]) {
          g.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [0.12, 0.66, 0.12], [lx, 0.33, lz]));
        }
        // Iron anvil & hammer on top
        g.add(this.mesh(this.boxGeo, this.mats.ironDarkMat, [0.36, 0.22, 0.22], [-0.28, 0.86, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.goldMetalMat, [0.22, 0.08, 0.18], [0.26, 0.78, 0.08]));
        return g;
      }

      case 'home_alchemy_table': {
        g.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [1.2, 0.72, 0.72], [0, 0.36, 0]));
        const flaskColors = [0x4ade80, 0xf43f5e, 0x38bdf8];
        flaskColors.forEach((fc, i) => {
          const fm = new THREE.MeshStandardMaterial({ color: fc, emissive: fc, emissiveIntensity: 0.5, roughness: 0.15 });
          g.add(this.mesh(this.sphereGeo, fm, [0.24, 0.26, 0.24], [-0.32 + i * 0.32, 0.86, 0]));
          g.add(this.mesh(this.cylGeo, fm, [0.09, 0.16, 0.09], [-0.32 + i * 0.32, 1.0, 0]));
        });
        return g;
      }

      case 'home_stove':
      case 'barbecue':
      case 'old_forge': {
        const bodyMat = prop.kind === 'old_forge' ? this.mats.cliffBasaltMat : this.mats.ironDarkMat;
        g.add(this.mesh(this.boxGeo, bodyMat, [0.88, 0.74, 0.76], [0, 0.37, 0]));
        g.add(
          this.mesh(
            this.cylGeo,
            new THREE.MeshBasicMaterial({ color: 0xf97316 }),
            [0.52, 0.08, 0.52],
            [0, 0.76, 0]
          )
        );
        if (prop.kind === 'old_forge') {
          this.addGlowHalo(g, 0xf97316, 1.8, [0, 0.85, 0]);
        }
        return g;
      }

      case 'home_pantry':
      case 'home_wardrobe': {
        const mat = prop.kind === 'home_wardrobe' ? this.mats.timberDarkMat : this.mats.woodFloorMat;
        g.add(this.mesh(this.boxGeo, mat, [0.92, 1.38, 0.6], [0, 0.69, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.stuccoCreamMat, [0.04, 1.24, 0.06], [0, 0.69, 0.31]));
        g.add(this.mesh(this.sphereGeo, this.mats.goldMetalMat, [0.09, 0.09, 0.09], [-0.1, 0.7, 0.33]));
        g.add(this.mesh(this.sphereGeo, this.mats.goldMetalMat, [0.09, 0.09, 0.09], [0.1, 0.7, 0.33]));
        return g;
      }

      case 'home_mirror': {
        g.add(this.mesh(this.boxGeo, this.mats.goldMetalMat, [0.76, 1.32, 0.14], [0, 0.72, 0]));
        g.add(
          this.mesh(
            this.boxGeo,
            new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.08, metalness: 0.85 }),
            [0.6, 1.14, 0.16],
            [0, 0.72, 0.01]
          )
        );
        return g;
      }

      case 'home_bed': {
        g.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [1.05, 0.32, 1.35], [0, 0.18, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [1.08, 0.78, 0.14], [0, 0.42, -0.62]));
        g.add(
          this.mesh(
            this.boxGeo,
            new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.85 }),
            [0.96, 0.24, 1.16],
            [0, 0.36, 0.04]
          )
        );
        g.add(this.mesh(this.boxGeo, this.mats.stuccoCreamMat, [0.72, 0.16, 0.32], [0, 0.5, -0.36]));
        return g;
      }

      case 'home_mailbox': {
        g.add(this.mesh(this.cylGeo, this.mats.timberDarkMat, [0.16, 0.78, 0.16], [0, 0.39, 0]));
        const boxMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.3 });
        g.add(this.mesh(this.boxGeo, boxMat, [0.44, 0.32, 0.62], [0, 0.86, 0]));
        g.add(
          this.mesh(
            this.boxGeo,
            new THREE.MeshStandardMaterial({ color: 0xef4444 }),
            [0.06, 0.24, 0.12],
            [0.25, 0.96, 0.08]
          )
        );
        return g;
      }

      case 'home_parcel': {
        g.add(this.mesh(this.boxGeo, this.mats.woodFloorMat, [0.56, 0.44, 0.56], [0, 0.22, 0]));
        g.add(this.mesh(this.boxGeo, new THREE.MeshStandardMaterial({ color: 0xef4444 }), [0.58, 0.46, 0.1], [0, 0.22, 0]));
        this.addGlowHalo(g, 0xfacc15, 1.1, [0, 0.3, 0]);
        return g;
      }

      case 'fountain':
      case 'birdbath': {
        const sc = prop.kind === 'fountain' ? 1.35 : 0.85;
        g.add(this.mesh(this.cylGeo, this.mats.pavingCapMat, [1.2 * sc, 0.28, 1.2 * sc], [0, 0.14, 0]));
        g.add(this.mesh(this.cylGeo, this.mats.shallowWaterMat, [1.02 * sc, 0.3, 1.02 * sc], [0, 0.16, 0]));
        g.add(this.mesh(this.cylGeo, this.mats.pavingCapMat, [0.28 * sc, 0.72 * sc, 0.28 * sc], [0, 0.36 * sc, 0]));
        return g;
      }

      case 'doghouse': {
        g.add(this.mesh(this.boxGeo, this.mats.woodFloorMat, [0.82, 0.62, 0.86], [0, 0.31, 0]));
        const roof = this.mesh(this.coneGeo, this.mats.roofShingleMat, [0.95, 0.48, 0.98], [0, 0.84, 0]);
        roof.rotation.y = Math.PI / 4;
        g.add(roof);
        g.add(this.mesh(this.boxGeo, this.mats.ironDarkMat, [0.34, 0.44, 0.1], [0, 0.22, 0.41]));
        return g;
      }

      case 'seat': {
        if (prop.subKind === 'cafe_table') {
          g.add(this.mesh(this.cylGeo, this.mats.ironDarkMat, [0.14, 0.68, 0.14], [0, 0.34, 0]));
          g.add(this.mesh(this.cylGeo, this.mats.stuccoCreamMat, [0.92, 0.08, 0.92], [0, 0.7, 0]));
          g.add(this.mesh(this.cylGeo, this.mats.ironDarkMat, [0.08, 1.45, 0.08], [0, 0.72, 0]));
          g.add(
            this.mesh(
              this.coneGeo,
              new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.7 }),
              [1.35, 0.45, 1.35],
              [0, 1.56, 0]
            )
          );
          return g;
        }
        g.add(this.mesh(this.boxGeo, this.mats.woodFloorMat, [1.08, 0.12, 0.52], [0, 0.34, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.woodFloorMat, [1.08, 0.42, 0.1], [0, 0.58, -0.22]));
        g.add(this.mesh(this.boxGeo, this.mats.ironDarkMat, [0.12, 0.34, 0.48], [-0.44, 0.17, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.ironDarkMat, [0.12, 0.34, 0.48], [0.44, 0.17, 0]));
        return g;
      }

      case 'vending_machine':
      case 'moonbase_food_machine':
      case 'skyscraper_elevator': {
        const col =
          prop.kind === 'skyscraper_elevator'
            ? 0x475569
            : prop.kind === 'moonbase_food_machine'
            ? 0x0284c7
            : 0xdc2626;
        g.add(
          this.mesh(
            this.boxGeo,
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.35 }),
            [0.86, 1.38, 0.68],
            [0, 0.69, 0]
          )
        );
        g.add(this.mesh(this.boxGeo, this.mats.glassGlowMat, [0.62, 0.78, 0.08], [0, 0.84, 0.33]));
        return g;
      }

      case 'moonbase_console':
      case 'moonbase_hologram':
      case 'moonbase_telescope': {
        g.add(this.mesh(this.cylGeo, this.mats.metalFloorMat, [0.76, 0.68, 0.76], [0, 0.34, 0]));
        const holo = new THREE.Mesh(
          prop.kind === 'moonbase_telescope' ? this.cylGeo : this.sphereGeo,
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.85,
            transparent: true,
            opacity: 0.82
          })
        );
        if (prop.kind === 'moonbase_telescope') {
          holo.scale.set(0.28, 0.95, 0.28);
          holo.rotation.x = -0.65;
          holo.position.set(0, 0.95, 0.12);
        } else {
          holo.scale.set(0.56, 0.56, 0.56);
          holo.position.set(0, 1.02, 0);
          this.animatedProps.push({ obj: holo, kind: 'spin', phase: 0 });
        }
        g.add(holo);
        this.addGlowHalo(g, 0x38bdf8, 1.4, [0, 1.0, 0]);
        return g;
      }

      case 'searchable': {
        if (prop.subKind === 'hollow_log') {
          const log = this.mesh(this.cylGeo, this.mats.barkOakMat, [0.46, 1.05, 0.46], [0, 0.22, 0]);
          log.rotation.z = Math.PI / 2;
          g.add(log);
          return g;
        }
        if (prop.subKind === 'giant_rib') {
          for (const zOff of [-0.24, 0, 0.24]) {
            const rib = new THREE.Mesh(
              new THREE.TorusGeometry(0.42, 0.07, 8, 14, Math.PI),
              this.mats.stuccoCreamMat
            );
            rib.position.set(0, 0.08, zOff);
            g.add(rib);
          }
          return g;
        }
        if (prop.subKind === 'crashed_probe') {
          g.add(this.mesh(this.sphereGeo, this.mats.metalFloorMat, [0.95, 0.85, 0.95], [0, 0.42, 0]));
          g.add(this.mesh(this.boxGeo, this.mats.goldMetalMat, [1.55, 0.06, 0.45], [0, 0.55, 0]));
          return g;
        }
        // Crate / bin / dumpster / locker / lab bench / letterbox
        const cMat =
          prop.subKind === 'dumpster'
            ? new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 })
            : prop.subKind === 'crate'
            ? this.mats.woodFloorMat
            : this.mats.metalFloorMat;
        g.add(this.mesh(this.boxGeo, cMat, [0.72, 0.64, 0.68], [0, 0.32, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.ironDarkMat, [0.76, 0.08, 0.72], [0, 0.64, 0]));
        return g;
      }

      case 'city_store':
      case 'suburb_place':
      case 'skyscraper_shop': {
        if (prop.subKind === 'hot_dog_cart' || prop.subKind === 'ice_cream_cart' || prop.subKind === 'newsstand') {
          const cCol = prop.subKind === 'hot_dog_cart' ? 0xea580c : prop.subKind === 'ice_cream_cart' ? 0xec4899 : 0x0284c7;
          g.add(this.mesh(this.boxGeo, new THREE.MeshStandardMaterial({ color: cCol }), [0.92, 0.68, 0.66], [0, 0.4, 0]));
          g.add(this.mesh(this.cylGeo, this.mats.ironDarkMat, [0.08, 1.35, 0.08], [0, 0.75, 0]));
          g.add(this.mesh(this.coneGeo, new THREE.MeshStandardMaterial({ color: cCol }), [1.35, 0.45, 1.35], [0, 1.52, 0]));
          return g;
        }
        // Storefront welcome mat & glowing lantern post at building entrance
        const matCol = this.getStoreColor(prop.subKind);
        g.add(this.mesh(this.boxGeo, new THREE.MeshStandardMaterial({ color: matCol, roughness: 0.9 }), [0.88, 0.05, 0.56], [0, 0.03, 0]));
        return g;
      }

      case 'cairn':
      case 'desert_ruin': {
        for (let i = 0; i < 4; i++) {
          const s = 0.72 - i * 0.14;
          g.add(this.mesh(this.dodecaGeo, this.mats.pavingCapMat, [s, 0.26, s], [0, 0.14 + i * 0.22, 0]));
        }
        if (prop.kind === 'desert_ruin') {
          g.add(this.mesh(this.cylGeo, this.mats.sandCapMat, [0.32, 1.25, 0.32], [-0.45, 0.62, -0.25]));
          g.add(this.mesh(this.cylGeo, this.mats.goldMetalMat, [0.16, 0.38, 0.16], [0.25, 0.2, 0.25]));
        }
        return g;
      }

      case 'sliding_door': {
        const frameMat = prop.subKind === 'wood_door' ? this.mats.timberDarkMat : this.mats.metalFloorMat;
        g.add(this.mesh(this.boxGeo, frameMat, [0.14, 1.18, 0.18], [-0.46, 0.59, 0]));
        g.add(this.mesh(this.boxGeo, frameMat, [0.14, 1.18, 0.18], [0.46, 0.59, 0]));
        g.add(this.mesh(this.boxGeo, frameMat, [1.08, 0.14, 0.22], [0, 1.22, 0]));
        return g;
      }

      case 'odd_book': {
        g.add(this.mesh(this.boxGeo, this.mats.timberDarkMat, [1.05, 1.45, 0.44], [0, 0.72, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.goldMetalMat, [0.14, 0.28, 0.3], [0.12, 0.92, 0.12]));
        this.addGlowHalo(g, 0xfacc15, 1.25, [0.12, 0.92, 0.2]);
        return g;
      }

      case 'moonbase_suit_rack': {
        g.add(this.mesh(this.boxGeo, this.mats.metalFloorMat, [0.95, 1.32, 0.45], [0, 0.66, 0]));
        g.add(this.mesh(this.sphereGeo, this.mats.stuccoCreamMat, [0.34, 0.34, 0.34], [0, 1.04, 0.15]));
        g.add(this.mesh(this.boxGeo, this.mats.stuccoCreamMat, [0.42, 0.48, 0.24], [0, 0.64, 0.15]));
        return g;
      }

      case 'playground_toy': {
        g.add(this.mesh(this.cylGeo, this.mats.ironDarkMat, [0.09, 1.35, 0.09], [-0.48, 0.67, 0]));
        g.add(this.mesh(this.cylGeo, this.mats.ironDarkMat, [0.09, 1.35, 0.09], [0.48, 0.67, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.ironDarkMat, [1.08, 0.09, 0.09], [0, 1.34, 0]));
        g.add(this.mesh(this.boxGeo, new THREE.MeshStandardMaterial({ color: 0xef4444 }), [0.42, 0.06, 0.24], [0, 0.38, 0]));
        return g;
      }

      default: {
        g.add(this.mesh(this.boxGeo, this.mats.woodFloorMat, [0.88, 0.74, 0.66], [0, 0.37, 0]));
        g.add(this.mesh(this.boxGeo, this.mats.goldMetalMat, [0.92, 0.1, 0.7], [0, 0.74, 0]));
        return g;
      }
    }
  }

  private getStoreColor(sub: string): number {
    switch (sub) {
      case 'books':
      case 'school':
        return 0x2563eb;
      case 'pizza':
      case 'fire_station':
      case 'arcade':
        return 0xdc2626;
      case 'tools':
      case 'bakery':
        return 0xd97706;
      case 'candy':
      case 'ice_cream':
        return 0xdb2777;
      case 'hats':
      case 'shoes':
      case 'laundry':
        return 0x0d9488;
      case 'cafe':
      case 'grocer':
      case 'corner_shop':
        return 0x16a34a;
      default:
        return 0x0284c7;
    }
  }

  private makeSignSprite(text: string, color: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 72;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(22, 29, 39, 0.88)';
      ctx.beginPath();
      ctx.roundRect(8, 8, 304, 56, 22);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.slice(0, 22), 160, 37);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.35, 0.54, 1);
    sp.renderOrder = 10;
    return sp;
  }
}
