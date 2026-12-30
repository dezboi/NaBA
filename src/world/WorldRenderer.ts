import * as THREE from 'three';
import { FURNITURE_MAP } from '../data/equipment';
import { PlacedFurniture, SavedWorldDiff, WorldKind } from '../data/types';
import {
  GeneratedSquare,
  SQUARE_SIZE,
  STEP_HEIGHT,
  SurfaceType,
  TileData,
  tileKey,
  WorldGenerator,
  WorldProp
} from './WorldGenerator';

const SURFACE_COLORS: Record<SurfaceType, Record<string, number>> = {
  grass: { default: 0x5aa84f, plain: 0x5fb353, mountains: 0x4f9451, suburbs: 0x65b858, city: 0x58ab50 },
  dirt: { default: 0x8b623f },
  sand: { default: 0xe3b86b },
  rock: { default: 0x767a82, saturn: 0x4c3f63, volcanic: 0x3b3538 },
  snow: { default: 0xf1f6fb },
  ash: { default: 0x3e393d },
  moon_dust: { default: 0xcbd2de },
  alien_ground: { default: 0x7b3fa8, alien_caps: 0x7c3aed, alien_spires: 0x1e8a8a, alien_machines: 0x334155 },
  paving: { default: 0xa2a9b4, saturn: 0x604f7d, skyscraper: 0xd6dce5 },
  road: { default: 0x47505e },
  wood_floor: { default: 0xb68250 },
  metal_floor: { default: 0x7b899b },
  carpet: { default: 0x8a4b5c, skyscraper: 0x4a668c },
  garden_bed: { default: 0x6b482b },
  shallow_water: { default: 0x54b6e8 },
  deep_water: { default: 0x2574b8 },
  lava: { default: 0xf95d16 },
  bridge: { default: 0x5b524d },
  void: { default: 0x000000 }
};

export const WORLD_SKY_COLORS: Record<WorldKind, number> = {
  plain: 0x9bd6ff,
  mountains: 0xb7dcff,
  desert: 0xfbe0a2,
  volcanic: 0x2d1818,
  moon: 0x0b1021,
  alien_caps: 0x281344,
  alien_spires: 0x103542,
  alien_machines: 0x162230,
  city: 0xa8d4f5,
  suburbs: 0xa4dcff,
  moonbase: 0x0d1528,
  skyscraper: 0x8dc5f0,
  saturn: 0x140b29,
  home: 0x99d9ff,
  secret_store: 0x1f1629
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
  private chunkGroups = new Map<string, THREE.Group>();
  private propMeshes = new Map<string, THREE.Object3D>();
  private furnitureGroup = new THREE.Group();
  private backdropGroup = new THREE.Group();
  readonly digCursor: THREE.LineSegments;

  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private cylGeo = new THREE.CylinderGeometry(0.4, 0.45, 1, 8);
  private coneGeo = new THREE.ConeGeometry(0.65, 1.2, 7);
  private sphereGeo = new THREE.SphereGeometry(0.5, 10, 8);
  private torusGeo = new THREE.TorusGeometry(0.85, 0.12, 8, 20);

  constructor() {
    this.root.add(this.backdropGroup);
    this.root.add(this.furnitureGroup);

    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 0.14, 1.02));
    this.digCursor = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 })
    );
    this.root.add(this.digCursor);
  }

  clearAll(): void {
    for (const grp of this.chunkGroups.values()) {
      this.root.remove(grp);
    }
    this.chunkGroups.clear();
    this.propMeshes.clear();
    this.backdropGroup.clear();
    this.furnitureGroup.clear();
  }

  setupBackdrop(kind: WorldKind): void {
    this.backdropGroup.clear();
    if (kind === 'saturn' || kind === 'moon' || kind === 'moonbase') {
      // Stars & Saturn's majestic rings
      const starGeo = new THREE.BufferGeometry();
      const pts: number[] = [];
      for (let i = 0; i < 320; i++) {
        pts.push((Math.random() - 0.5) * 180, 12 + Math.random() * 55, (Math.random() - 0.5) * 180);
      }
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.45 }));
      this.backdropGroup.add(stars);

      if (kind === 'saturn') {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(32, 54, 48),
          new THREE.MeshBasicMaterial({ color: 0xd8b4fe, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
        );
        ring.rotation.x = Math.PI * 0.42;
        ring.rotation.y = 0.25;
        ring.position.set(0, -4, -10);
        this.backdropGroup.add(ring);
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
      // Stream nearby 64x64 squares within view radius (~24 tiles)
      const minCx = Math.floor((playerX - 28) / SQUARE_SIZE);
      const maxCx = Math.floor((playerX + 28) / SQUARE_SIZE);
      const minCz = Math.floor((playerZ - 28) / SQUARE_SIZE);
      const maxCz = Math.floor((playerZ + 28) / SQUARE_SIZE);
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

      const mat = new THREE.MeshLambertMaterial({ color: def.color });
      if (item.defId === 'home_aquarium') {
        const base = new THREE.Mesh(this.boxGeo, new THREE.MeshLambertMaterial({ color: 0x334155 }));
        base.scale.set(0.9, 0.45, 0.55);
        base.position.y = 0.22;
        const tank = new THREE.Mesh(this.boxGeo, new THREE.MeshLambertMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 }));
        tank.scale.set(0.86, 0.55, 0.5);
        tank.position.y = 0.72;
        g.add(base, tank);
      } else if (item.defId === 'arcade_game') {
        const cab = new THREE.Mesh(this.boxGeo, mat);
        cab.scale.set(0.7, 1.35, 0.65);
        cab.position.y = 0.67;
        const scr = new THREE.Mesh(this.boxGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        scr.scale.set(0.5, 0.4, 0.08);
        scr.position.set(0, 0.92, 0.31);
        g.add(cab, scr);
      } else if (item.defId === 'golden_knot') {
        const ped = new THREE.Mesh(this.boxGeo, new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
        ped.scale.set(0.55, 0.5, 0.55);
        ped.position.y = 0.25;
        const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.24, 0.07, 36, 8), mat);
        knot.position.y = 0.82;
        g.add(ped, knot);
      } else if (item.defId === 'beanbag') {
        const bag = new THREE.Mesh(this.sphereGeo, mat);
        bag.scale.set(1.2, 0.75, 1.2);
        bag.position.y = 0.28;
        g.add(bag);
      } else if (item.defId === 'tall_lamp') {
        const pole = new THREE.Mesh(this.cylGeo, new THREE.MeshLambertMaterial({ color: 0x64748b }));
        pole.scale.set(0.15, 1.2, 0.15);
        pole.position.y = 0.6;
        const shade = new THREE.Mesh(this.coneGeo, new THREE.MeshBasicMaterial({ color: 0xfef08a }));
        shade.scale.set(0.55, 0.4, 0.55);
        shade.position.y = 1.28;
        g.add(pole, shade);
      } else {
        // Potted palm
        const pot = new THREE.Mesh(this.cylGeo, new THREE.MeshLambertMaterial({ color: 0xb45309 }));
        pot.scale.set(0.5, 0.4, 0.5);
        pot.position.y = 0.2;
        const crown = new THREE.Mesh(this.coneGeo, mat);
        crown.scale.set(0.9, 0.85, 0.9);
        crown.position.y = 0.78;
        g.add(pot, crown);
      }
      this.furnitureGroup.add(g);
    }
  }

  private getSurfaceColor(kind: WorldKind, t: TileData): number {
    const map = SURFACE_COLORS[t.surface] ?? SURFACE_COLORS.grass;
    const base = map[kind] ?? map.default ?? 0x5aa84f;
    const c = new THREE.Color(base);
    // Subtle checkerboard & elevation tint so stepped tiles read super crisply!
    const checker = ((t.tx + t.tz) & 1) === 0 ? 0.025 : -0.02;
    const elevBoost = Math.min(0.14, t.step * 0.012);
    c.offsetHSL(0, 0, checker + elevBoost - (t.dug ? 0.12 : 0));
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
    const tiles = Array.from(sq.tiles.values()).filter((t) => t.surface !== 'void');
    if (tiles.length > 0) {
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      const inst = new THREE.InstancedMesh(this.boxGeo, mat, tiles.length);
      inst.receiveShadow = true;
      inst.castShadow = true;

      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      tiles.forEach((t, idx) => {
        const dugDrop = t.dug ? 0.16 : 0;
        const topY = (t.step + 1) * STEP_HEIGHT - dugDrop;
        const height = Math.max(0.25, topY + 0.8);
        dummy.position.set(t.tx, topY - height * 0.5, t.tz);
        dummy.scale.set(1, height, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        col.setHex(this.getSurfaceColor(kind, t));
        inst.setColorAt(idx, col);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      group.add(inst);
    }

    // Build 3D props in this square
    for (const prop of sq.props.values()) {
      const obj = this.buildPropObject(kind, prop, diff, playTimeSec, hasPendingParcel);
      if (obj) {
        group.add(obj);
        this.propMeshes.set(prop.key, obj);
      }
    }

    // Home room label signs & cozy walls
    if (kind === 'home') {
      this.addHomeWalls(group);
    }

    this.chunkGroups.set(chunkKey, group);
    this.root.add(group);
  }

  private addHomeWalls(group: THREE.Group): void {
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xd9b382 });
    // Back low cutaway wall for living room/kitchen, bedroom, and basement
    const segments = [
      { x: 0, y: 3 * STEP_HEIGHT + 0.45, z: -4.45, sx: 11, sy: 0.9, sz: 0.18 },
      { x: -5.45, y: 3 * STEP_HEIGHT + 0.45, z: 0, sx: 0.18, sy: 0.9, sz: 9 },
      { x: 12.5, y: 6 * STEP_HEIGHT + 0.45, z: -4.45, sx: 8, sy: 0.9, sz: 0.18 },
      { x: -12, y: 1 * STEP_HEIGHT + 0.45, z: -4.45, sx: 9, sy: 0.9, sz: 0.18 }
    ];
    for (const s of segments) {
      const m = new THREE.Mesh(this.boxGeo, wallMat);
      m.position.set(s.x, s.y, s.z);
      m.scale.set(s.sx, s.sy, s.sz);
      group.add(m);
    }
  }

  private buildPropObject(
    kind: WorldKind,
    prop: WorldProp,
    diff: SavedWorldDiff,
    playTimeSec: number,
    hasPendingParcel: boolean
  ): THREE.Object3D | null {
    if (prop.kind === 'building_block') {
      // Already rendered via elevated instanced tiles; add storefront sign awning!
      const g = new THREE.Group();
      const baseY = (prop.step + 1) * STEP_HEIGHT;
      const awning = new THREE.Mesh(
        this.boxGeo,
        new THREE.MeshLambertMaterial({ color: this.getStoreColor(prop.subKind) })
      );
      awning.scale.set((prop.w ?? 5) - 0.3, 0.25, 0.75);
      awning.position.set(prop.tx + ((prop.w ?? 5) - 1) * 0.5, baseY + 1.15, prop.tz + (prop.d ?? 4) - 0.3);
      g.add(awning);
      return g;
    }

    if (prop.kind === 'home_parcel' && !hasPendingParcel) return null;
    if (prop.kind === 'glint' && diff.dugGlints.includes(`${prop.tx},${prop.tz}`)) return null;
    if (prop.kind === 'rock_node' || prop.kind === 'crystal_node') {
      if (diff.brokenRocks.includes(prop.key)) return null;
    }

    const baseY = (prop.step + 1) * STEP_HEIGHT;
    const g = new THREE.Group();
    g.position.set(prop.tx, baseY, prop.tz);

    // Check felled trees (regrow after 20 minutes = 1200s)
    const felledAt = diff.felledTrees[prop.key];
    const isFelled = felledAt !== undefined && playTimeSec - felledAt < 1200;

    // Check picked fruit/flowers (regrow after 10 minutes = 600s)
    const pickedAt = diff.pickedPlants[prop.key];
    const hasProduce = pickedAt === undefined || playTimeSec - pickedAt >= 600;

    switch (prop.kind) {
      case 'campfire':
      case 'home_fireplace': {
        const isLit = prop.kind === 'home_fireplace' || diff.litFires.includes(prop.key);
        const ring = new THREE.Mesh(this.cylGeo, new THREE.MeshLambertMaterial({ color: 0x57534e }));
        ring.scale.set(1.1, 0.22, 1.1);
        ring.position.y = 0.11;
        g.add(ring);
        if (isLit) {
          const flame = new THREE.Mesh(this.coneGeo, new THREE.MeshBasicMaterial({ color: 0xf97316 }));
          flame.scale.set(0.65, 0.65, 0.65);
          flame.position.y = 0.5;
          const core = new THREE.Mesh(this.coneGeo, new THREE.MeshBasicMaterial({ color: 0xfef08a }));
          core.scale.set(0.38, 0.45, 0.38);
          core.position.y = 0.45;
          g.add(flame, core);
        }
        return g;
      }

      case 'chest':
      case 'home_storage_chest': {
        const opened = diff.openedChests.includes(prop.key);
        const body = new THREE.Mesh(
          this.boxGeo,
          new THREE.MeshLambertMaterial({ color: prop.kind === 'home_storage_chest' ? 0x3b82f6 : opened ? 0x6b533b : 0xb45309 })
        );
        body.scale.set(0.76, 0.48, 0.58);
        body.position.y = 0.24;
        const band = new THREE.Mesh(this.boxGeo, new THREE.MeshLambertMaterial({ color: opened ? 0x94a3b8 : 0xfacc15 }));
        band.scale.set(0.8, 0.12, 0.62);
        band.position.y = opened ? 0.48 : 0.42;
        if (opened) band.rotation.x = -0.55;
        g.add(body, band);
        return g;
      }

      case 'glint': {
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.22, 0),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        star.position.y = 0.18;
        star.scale.set(1, 0.55, 1);
        g.add(star);
        return g;
      }

      case 'portal_new': {
        const ring = new THREE.Mesh(this.torusGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
        ring.position.y = 1.15;
        const glow = new THREE.Mesh(
          new THREE.CircleGeometry(0.75, 16),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
        );
        glow.position.y = 1.15;
        const sign = this.makeSignSprite('★ New World', '#fef08a');
        sign.position.y = 2.45;
        g.add(ring, glow, sign);
        return g;
      }

      case 'portal_back': {
        const pillarL = new THREE.Mesh(this.boxGeo, new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
        pillarL.scale.set(0.28, 1.7, 0.35);
        pillarL.position.set(-0.55, 0.85, 0);
        const pillarR = pillarL.clone();
        pillarR.position.x = 0.55;
        const lintel = new THREE.Mesh(this.boxGeo, new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }));
        lintel.scale.set(1.5, 0.3, 0.42);
        lintel.position.set(0, 1.75, 0);
        const pane = new THREE.Mesh(
          this.boxGeo,
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
        );
        pane.scale.set(0.84, 1.55, 0.08);
        pane.position.set(0, 0.8, 0);
        const sign = this.makeSignSprite(prop.label.replace(/^Stone doorway \(|\)$/g, ''), '#bae6fd');
        sign.position.y = 2.3;
        g.add(pillarL, pillarR, lintel, pane, sign);
        return g;
      }

      case 'tree':
      case 'fruit_tree':
      case 'flower_plant': {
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
          const stump = new THREE.Mesh(this.cylGeo, new THREE.MeshLambertMaterial({ color: 0x78502b }));
          stump.scale.set(0.55, 0.28, 0.55);
          stump.position.y = 0.14;
          g.add(stump);
          return g;
        }

        if (isSmallPlant) {
          const bushColor = kind === 'moon' ? 0xc084fc : kind === 'volcanic' ? 0x7c2d12 : kind.startsWith('alien') ? 0x2dd4bf : 0x3f9142;
          const bush = new THREE.Mesh(this.sphereGeo, new THREE.MeshLambertMaterial({ color: bushColor }));
          bush.scale.set(0.85, 0.65, 0.85);
          bush.position.y = 0.28;
          g.add(bush);
          if (hasProduce && (prop.fruitId || prop.flowerId)) {
            const dotCol = prop.flowerId ? 0xf472b6 : 0xef4444;
            for (let i = 0; i < 3; i++) {
              const dot = new THREE.Mesh(this.sphereGeo, new THREE.MeshBasicMaterial({ color: dotCol }));
              dot.scale.set(0.22, 0.22, 0.22);
              const ang = (i * Math.PI * 2) / 3;
              dot.position.set(Math.cos(ang) * 0.26, 0.45, Math.sin(ang) * 0.26);
              g.add(dot);
            }
          }
          return g;
        }

        // Full tree / giant mushroom / cactus / crystal spire
        if (prop.subKind === 'cactus') {
          const stem = new THREE.Mesh(this.cylGeo, new THREE.MeshLambertMaterial({ color: 0x4d8b31 }));
          stem.scale.set(0.5, 1.7, 0.5);
          stem.position.y = 0.85;
          g.add(stem);
        } else if (prop.subKind === 'crystal_spire') {
          const sp = new THREE.Mesh(this.coneGeo, new THREE.MeshLambertMaterial({ color: 0x38bdf8 }));
          sp.scale.set(0.75, 1.9, 0.75);
          sp.position.y = 1.1;
          g.add(sp);
        } else {
          const trunkCol = prop.subKind === 'birch' || prop.subKind === 'silver_tree' ? 0xe2e8f0 : prop.subKind === 'giant_mushroom' ? 0xd8b4fe : 0x7c4f2b;
          const trunk = new THREE.Mesh(this.cylGeo, new THREE.MeshLambertMaterial({ color: trunkCol }));
          trunk.scale.set(0.42, 0.95, 0.42);
          trunk.position.y = 0.47;
          const crownCol =
            prop.subKind === 'blossom'
              ? 0xf9a8d4
              : prop.subKind === 'snow_pine'
              ? 0xdbeafe
              : prop.subKind === 'flame_tree' || prop.subKind === 'ember_pine'
              ? 0xea580c
              : prop.subKind === 'silver_tree' || prop.subKind === 'lantern_tree'
              ? 0xcbd5e1
              : prop.subKind === 'giant_mushroom'
              ? 0x9333ea
              : prop.subKind === 'coral_tree'
              ? 0xfb7185
              : 0x3d8c40;
          const crown = new THREE.Mesh(
            prop.subKind.includes('pine') || prop.subKind === 'larch' ? this.coneGeo : this.sphereGeo,
            new THREE.MeshLambertMaterial({ color: crownCol })
          );
          crown.scale.set(1.45, 1.25, 1.45);
          crown.position.y = 1.32;
          g.add(trunk, crown);
        }

        if (hasProduce && (prop.fruitId || prop.flowerId)) {
          const pCol = prop.flowerId ? 0xfb7185 : prop.fruitId === 'lemons' || prop.fruitId === 'lantern_fruit' ? 0xfde047 : 0xef4444;
          for (let i = 0; i < 4; i++) {
            const p = new THREE.Mesh(this.sphereGeo, new THREE.MeshBasicMaterial({ color: pCol }));
            p.scale.set(0.26, 0.26, 0.26);
            const ang = (i * Math.PI) / 2 + 0.4;
            p.position.set(Math.cos(ang) * 0.46, 1.18, Math.sin(ang) * 0.46);
            g.add(p);
          }
        }
        return g;
      }

      case 'home_veg_plot': {
        const ready = hasProduce;
        const col = prop.fruitId === 'carrots' ? 0xf97316 : prop.fruitId === 'tomatoes' ? 0xef4444 : 0x4ade80;
        const m = new THREE.Mesh(this.sphereGeo, new THREE.MeshLambertMaterial({ color: ready ? col : 0x65a30d }));
        m.scale.set(ready ? 0.65 : 0.3, ready ? 0.55 : 0.25, ready ? 0.65 : 0.3);
        m.position.y = 0.22;
        g.add(m);
        return g;
      }

      case 'rock_node':
      case 'crystal_node': {
        const col =
          prop.subKind === 'obsidian_shard'
            ? 0x312e81
            : prop.kind === 'crystal_node'
            ? 0x7dd3fc
            : 0x78716c;
        const mesh = new THREE.Mesh(
          prop.kind === 'crystal_node' ? this.coneGeo : new THREE.DodecahedronGeometry(0.44, 0),
          new THREE.MeshLambertMaterial({ color: col })
        );
        mesh.position.y = prop.kind === 'crystal_node' ? 0.6 : 0.38;
        g.add(mesh);
        return g;
      }

      case 'spring_pad': {
        const pad = new THREE.Mesh(this.cylGeo, new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
        pad.scale.set(1.1, 0.16, 1.1);
        pad.position.y = 0.08;
        g.add(pad);
        return g;
      }

      case 'jump_ring': {
        const rLow = new THREE.Mesh(this.torusGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        rLow.scale.set(0.55, 0.55, 0.55);
        rLow.rotation.x = Math.PI / 2;
        rLow.position.y = 0.25;
        g.add(rLow);
        return g;
      }

      case 'trader_tent': {
        const tent = new THREE.Mesh(this.coneGeo, new THREE.MeshLambertMaterial({ color: 0xd97706 }));
        tent.scale.set(1.5, 1.3, 1.5);
        tent.position.y = 0.78;
        g.add(tent);
        return g;
      }

      case 'hot_spring': {
        const pool = new THREE.Mesh(this.cylGeo, new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
        pool.scale.set(1.7, 0.12, 1.7);
        pool.position.y = 0.06;
        g.add(pool);
        return g;
      }

      default: {
        // Store doors, interactive stations, benches, consoles, machines, etc.
        const col = this.getPropColor(prop);
        const m = new THREE.Mesh(this.boxGeo, new THREE.MeshLambertMaterial({ color: col }));
        const tall =
          prop.kind === 'vending_machine' ||
          prop.kind === 'moonbase_food_machine' ||
          prop.kind === 'home_wardrobe' ||
          prop.kind === 'home_mirror' ||
          prop.kind === 'skyscraper_elevator' ||
          prop.kind === 'odd_book';
        m.scale.set(0.76, tall ? 1.25 : 0.65, 0.72);
        m.position.y = tall ? 0.62 : 0.32;
        g.add(m);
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
        return 0xec4899;
      case 'hats':
      case 'shoes':
      case 'laundry':
        return 0x9333ea;
      case 'cafe':
      case 'grocer':
      case 'corner_shop':
        return 0x16a34a;
      default:
        return 0x0ea5e9;
    }
  }

  private getPropColor(prop: WorldProp): number {
    switch (prop.kind) {
      case 'city_store':
      case 'suburb_place':
      case 'skyscraper_shop':
        return this.getStoreColor(prop.subKind);
      case 'old_forge':
      case 'barbecue':
      case 'home_stove':
        return 0xea580c;
      case 'desert_ruin':
      case 'cairn':
        return 0xd6b88d;
      case 'fountain':
      case 'birdbath':
      case 'moonbase_console':
      case 'moonbase_hologram':
      case 'moonbase_telescope':
        return 0x38bdf8;
      case 'home_workbench':
      case 'home_pantry':
      case 'doghouse':
        return 0xa16207;
      case 'home_alchemy_table':
      case 'odd_book':
      case 'secret_counter':
        return 0x9333ea;
      case 'home_bed':
      case 'seat':
        return 0xf43f5e;
      case 'home_mailbox':
        return 0x2563eb;
      case 'home_parcel':
        return 0xfbbf24;
      case 'sliding_door':
        return 0x94a3b8;
      default:
        return 0xcbd5e1;
    }
  }

  private makeSignSprite(text: string, color: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(22, 29, 39, 0.84)';
      ctx.beginPath();
      ctx.roundRect(8, 8, 240, 48, 20);
      ctx.fill();
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.slice(0, 20), 128, 33);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.2, 0.55, 1);
    return sp;
  }
}
