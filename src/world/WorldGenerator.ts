import { SavedWorldDiff, WorldKind } from '../data/types';
import { fbm2D, hashCoords, SeededRng } from './rng';

export type SurfaceType =
  | 'grass'
  | 'dirt'
  | 'sand'
  | 'rock'
  | 'snow'
  | 'ash'
  | 'moon_dust'
  | 'alien_ground'
  | 'paving'
  | 'road'
  | 'wood_floor'
  | 'metal_floor'
  | 'carpet'
  | 'garden_bed'
  | 'shallow_water'
  | 'deep_water'
  | 'lava'
  | 'bridge'
  | 'void';

export type PropKind =
  | 'campfire'
  | 'chest'
  | 'glint'
  | 'portal_new'
  | 'portal_back'
  | 'tree'
  | 'fruit_tree'
  | 'flower_plant'
  | 'bush'
  | 'rock_node'
  | 'crystal_node'
  | 'low_obstacle' // jumpable bush, low rock, fallen log
  | 'searchable' // hollow log, giant rib, meteorite, bin, dumpster, crate, locker, cargo, lab_bench, letterbox, sandpit, crashed_probe
  | 'trader_tent'
  | 'hot_spring'
  | 'cairn'
  | 'desert_ruin'
  | 'old_forge'
  | 'spring_pad'
  | 'jump_ring'
  | 'city_store'
  | 'suburb_place'
  | 'fountain'
  | 'birdbath'
  | 'doghouse'
  | 'barbecue'
  | 'playground_toy'
  | 'seat' // bench, cafe table, lounger, hotel bed, sofa, bunk, pod chair
  | 'moonbase_console'
  | 'moonbase_telescope'
  | 'moonbase_hologram'
  | 'moonbase_food_machine'
  | 'moonbase_suit_rack'
  | 'sliding_door'
  | 'skyscraper_stairs_up'
  | 'skyscraper_stairs_down'
  | 'skyscraper_elevator'
  | 'vending_machine'
  | 'skyscraper_shop'
  | 'odd_book'
  | 'secret_ladder_down'
  | 'secret_counter'
  | 'home_fireplace'
  | 'home_pantry'
  | 'home_stove'
  | 'home_veg_plot'
  | 'home_bed'
  | 'home_wardrobe'
  | 'home_mirror'
  | 'home_workbench'
  | 'home_storage_chest'
  | 'home_alchemy_table'
  | 'home_mailbox'
  | 'home_parcel'
  | 'building_block';

export interface WorldProp {
  key: string;
  kind: PropKind;
  subKind: string;
  label: string;
  tx: number;
  tz: number;
  step: number;
  blocksMove?: boolean;
  jumpable?: boolean;
  canFell?: boolean;
  fruitId?: string;
  flowerId?: string;
  targetTx?: number;
  targetTz?: number;
  targetStep?: number;
  w?: number;
  d?: number;
  h?: number;
  color?: string;
  accent?: string;
}

export interface TileData {
  tx: number;
  tz: number;
  step: number; // integer height step (1 step = 0.42 world Y units)
  surface: SurfaceType;
  isSlope?: boolean;
  isStair?: boolean;
  isIndoor?: boolean;
  isLowGravity?: boolean;
  isBuildingRoof?: boolean;
  dug?: boolean;
  propKey?: string;
}

export const STEP_HEIGHT = 0.42;
export const SQUARE_SIZE = 64; // 64x64 tile square per guide!

export const SKYSCRAPER_FLOOR_TYPES = [
  'offices',
  'hanging_garden',
  'library',
  'hotel',
  'restaurants',
  'swimming_pools',
  'arcade',
  'museum',
  'aquarium',
  'machine_rooms',
  'gym',
  'shops',
  'tv_studios'
] as const;

export function generateSkyscraperFloorOrder(seed: number): string[] {
  const rng = new SeededRng(seed ^ 0x51a7f100);
  const floors: string[] = [];
  while (floors.length < 38) {
    const batch = [...SKYSCRAPER_FLOOR_TYPES];
    rng.shuffle(batch);
    for (const f of batch) {
      if (floors.length < 38) floors.push(f);
    }
  }
  return floors; // floors 2..39 (index 0 = floor 2)
}

export interface GeneratedSquare {
  cx: number;
  cz: number;
  tiles: Map<string, TileData>;
  props: Map<string, WorldProp>;
}

export function tileKey(tx: number, tz: number): string {
  return `${tx},${tz}`;
}

export function isSurfaceDiggable(surface: SurfaceType, isSlope?: boolean, isStair?: boolean): boolean {
  if (isSlope || isStair) return false;
  switch (surface) {
    case 'grass':
    case 'dirt':
    case 'sand':
    case 'snow':
    case 'ash':
    case 'moon_dust':
    case 'alien_ground':
    case 'garden_bed':
      return true;
    default:
      return false;
  }
}

export class WorldGenerator {
  readonly kind: WorldKind;
  readonly seed: number;
  readonly floorOrder: string[];
  currentFloor: number;
  hasBackPortal: boolean;
  backPortalLabel: string;
  private squares = new Map<string, GeneratedSquare>();

  constructor(
    kind: WorldKind,
    seed: number,
    opts?: {
      floorOrder?: string[];
      currentFloor?: number;
      hasBackPortal?: boolean;
      backPortalLabel?: string;
    }
  ) {
    this.kind = kind;
    this.seed = seed;
    this.floorOrder = opts?.floorOrder ?? generateSkyscraperFloorOrder(seed);
    this.currentFloor = opts?.currentFloor ?? 1;
    this.hasBackPortal = opts?.hasBackPortal ?? false;
    this.backPortalLabel = opts?.backPortalLabel ?? 'Previous world';
  }

  clearCache(): void {
    this.squares.clear();
  }

  getSquare(cx: number, cz: number, diff?: SavedWorldDiff): GeneratedSquare {
    // Finite single-square worlds
    if (
      this.kind === 'home' ||
      this.kind === 'saturn' ||
      this.kind === 'secret_store' ||
      this.kind === 'skyscraper'
    ) {
      if (cx !== 0 || cz !== 0) {
        return { cx, cz, tiles: new Map(), props: new Map() };
      }
    }
    const key = `${cx},${cz}:${this.currentFloor}`;
    let sq = this.squares.get(key);
    if (!sq) {
      sq = this.buildSquare(cx, cz);
      this.squares.set(key, sq);
    }
    if (diff) {
      for (const dk of diff.dugTiles) {
        const t = sq.tiles.get(dk);
        if (t) t.dug = true;
      }
    }
    return sq;
  }

  getTile(tx: number, tz: number, diff?: SavedWorldDiff): TileData | undefined {
    if (
      this.kind === 'home' ||
      this.kind === 'saturn' ||
      this.kind === 'secret_store' ||
      this.kind === 'skyscraper'
    ) {
      const sq = this.getSquare(0, 0, diff);
      return sq.tiles.get(tileKey(tx, tz));
    }
    const cx = Math.floor(tx / SQUARE_SIZE);
    const cz = Math.floor(tz / SQUARE_SIZE);
    return this.getSquare(cx, cz, diff).tiles.get(tileKey(tx, tz));
  }

  getPropAt(tx: number, tz: number, diff?: SavedWorldDiff): WorldProp | undefined {
    const t = this.getTile(tx, tz, diff);
    if (!t || !t.propKey) return undefined;
    const cx =
      this.kind === 'home' || this.kind === 'saturn' || this.kind === 'secret_store' || this.kind === 'skyscraper'
        ? 0
        : Math.floor(tx / SQUARE_SIZE);
    const cz =
      this.kind === 'home' || this.kind === 'saturn' || this.kind === 'secret_store' || this.kind === 'skyscraper'
        ? 0
        : Math.floor(tz / SQUARE_SIZE);
    return this.getSquare(cx, cz, diff).props.get(t.propKey);
  }

  private buildSquare(cx: number, cz: number): GeneratedSquare {
    if (this.kind === 'home') return this.buildHomeSquare();
    if (this.kind === 'saturn') return this.buildSaturnSquare();
    if (this.kind === 'secret_store') return this.buildSecretStoreSquare();
    if (this.kind === 'skyscraper') return this.buildSkyscraperFloor(this.currentFloor);
    if (this.kind === 'city') return this.buildCitySquare(cx, cz);
    if (this.kind === 'suburbs') return this.buildSuburbsSquare(cx, cz);
    if (this.kind === 'moonbase') return this.buildMoonbaseSquare(cx, cz);
    return this.buildWildSquare(cx, cz);
  }

  private addProp(sq: GeneratedSquare, prop: WorldProp): void {
    sq.props.set(prop.key, prop);
    const w = prop.w ?? 1;
    const d = prop.d ?? 1;
    for (let dx = 0; dx < w; dx++) {
      for (let dz = 0; dz < d; dz++) {
        const t = sq.tiles.get(tileKey(prop.tx + dx, prop.tz + dz));
        if (t) {
          t.propKey = prop.key;
          if (prop.kind === 'building_block' && prop.h) {
            t.step += prop.h;
            t.isBuildingRoof = true;
          }
        }
      }
    }
  }

  // ==================== HOME ISLAND ====================
  private buildHomeSquare(): GeneratedSquare {
    const sq: GeneratedSquare = { cx: 0, cz: 0, tiles: new Map(), props: new Map() };
    // Island from -14..14 in x and z, surrounded by shallow & deep water
    // Ground floor house: x -5..5, z -4..4 (step 2)
    // Garden behind house: x -4..4, z -10..-5 (step 1)
    // Front yard & mailbox: x -4..4, z 5..10 (step 1)
    // Upstairs bedroom & bathroom cutaway platform: x 8..16, z -4..4 (step 5, joined by indoor stairs x 5..7, z -1)
    // Basement workroom cutaway platform: x -16..-8, z -4..4 (step 0, joined by basement stairs x -7..-6, z -1)
    for (let tx = -18; tx <= 18; tx++) {
      for (let tz = -14; tz <= 14; tz++) {
        let surface: SurfaceType = 'deep_water';
        let step = 0;
        let isStair = false;
        let isIndoor = false;

        const distIsland = Math.hypot(tx * 0.85, tz);
        if (distIsland < 11.5) {
          surface = 'grass';
          step = 1;
        } else if (distIsland < 13.2) {
          surface = 'shallow_water';
          step = 0;
        }

        // Garden behind house (north: z -10..-5)
        if (tx >= -3 && tx <= 3 && tz >= -9 && tz <= -6) {
          surface = 'garden_bed';
          step = 1;
        }

        // Front path
        if (tx >= -1 && tx <= 1 && tz >= 4 && tz <= 9) {
          surface = 'paving';
          step = 1;
        }

        // Main floor house (Living room + Kitchen)
        if (tx >= -5 && tx <= 5 && tz >= -4 && tz <= 4) {
          surface = 'wood_floor';
          step = 2;
          isIndoor = true;
        }
        // Front & back steps
        if (tx === 0 && (tz === 5 || tz === -5)) {
          surface = 'paving';
          step = 1;
          isStair = true;
        }

        // Stairs up to Bedroom/Bathroom (east wing cutaway)
        if (tx >= 6 && tx <= 8 && tz >= -1 && tz <= 0) {
          surface = 'wood_floor';
          step = 2 + (tx - 5); // steps 3, 4, 5
          isStair = true;
          isIndoor = true;
        }
        if (tx >= 9 && tx <= 16 && tz >= -4 && tz <= 4) {
          surface = tz <= -2 && tx >= 13 ? 'paving' : 'wood_floor'; // bathroom corner vs bedroom
          step = 5;
          isIndoor = true;
        }

        // Stairs down to Basement (west wing cutaway)
        if (tx >= -7 && tx <= -6 && tz >= -1 && tz <= 0) {
          surface = 'paving';
          step = tx === -6 ? 1 : 0;
          isStair = true;
          isIndoor = true;
        }
        if (tx >= -16 && tx <= -8 && tz >= -4 && tz <= 4) {
          surface = 'paving';
          step = 0;
          isIndoor = true;
        }

        sq.tiles.set(tileKey(tx, tz), { tx, tz, step, surface, isStair, isIndoor });
      }
    }

    // Home interactive stations
    this.addProp(sq, { key: 'home_fireplace', kind: 'home_fireplace', subKind: 'fireplace', label: 'Fireplace', tx: -3, tz: -3, step: 2, blocksMove: true });
    this.addProp(sq, { key: 'home_stove', kind: 'home_stove', subKind: 'stove', label: 'Stove (Cook)', tx: 3, tz: -3, step: 2, blocksMove: true });
    this.addProp(sq, { key: 'home_pantry', kind: 'home_pantry', subKind: 'pantry', label: 'Pantry', tx: 4, tz: -1, step: 2, blocksMove: true });

    // Doors (auto-opening visual arches)
    this.addProp(sq, { key: 'home_door_front', kind: 'sliding_door', subKind: 'wood_door', label: 'Front door', tx: 0, tz: 4, step: 2 });
    this.addProp(sq, { key: 'home_door_back', kind: 'sliding_door', subKind: 'wood_door', label: 'Back door', tx: 0, tz: -4, step: 2 });

    // Mailbox & parcel spot outside front door
    this.addProp(sq, { key: 'home_mailbox', kind: 'home_mailbox', subKind: 'mailbox', label: 'Mailbox', tx: 2, tz: 6, step: 1, blocksMove: true });
    this.addProp(sq, { key: 'home_parcel', kind: 'home_parcel', subKind: 'parcel', label: 'Delivery parcel', tx: -1, tz: 5, step: 1 });

    // Vegetable patch behind house (cabbages, carrots, tomatoes)
    const crops = [
      { tx: -2, tz: -8, id: 'cabbage', name: 'Cabbages' },
      { tx: 0, tz: -8, id: 'carrots', name: 'Carrots' },
      { tx: 2, tz: -8, id: 'tomatoes', name: 'Tomatoes' },
      { tx: -2, tz: -7, id: 'tomatoes', name: 'Tomatoes' },
      { tx: 0, tz: -7, id: 'cabbage', name: 'Cabbages' },
      { tx: 2, tz: -7, id: 'carrots', name: 'Carrots' }
    ];
    for (const c of crops) {
      this.addProp(sq, {
        key: `home_veg_${c.tx}_${c.tz}`,
        kind: 'home_veg_plot',
        subKind: c.id,
        label: c.name,
        tx: c.tx,
        tz: c.tz,
        step: 1,
        fruitId: c.id
      });
    }

    // Upstairs Bedroom & Bathroom
    this.addProp(sq, { key: 'home_bed', kind: 'home_bed', subKind: 'bed', label: 'Bed (Sleep)', tx: 14, tz: 2, step: 5, blocksMove: true });
    this.addProp(sq, { key: 'home_wardrobe', kind: 'home_wardrobe', subKind: 'wardrobe', label: 'Wardrobe', tx: 10, tz: -3, step: 5, blocksMove: true });
    this.addProp(sq, { key: 'home_mirror', kind: 'home_mirror', subKind: 'mirror', label: 'Mirror', tx: 12, tz: -3, step: 5, blocksMove: true });

    // Basement Workroom
    this.addProp(sq, { key: 'home_workbench', kind: 'home_workbench', subKind: 'workbench', label: 'Workbench', tx: -14, tz: -3, step: 0, blocksMove: true });
    this.addProp(sq, { key: 'home_storage_chest', kind: 'home_storage_chest', subKind: 'storage', label: 'Storage chest', tx: -11, tz: -3, step: 0, blocksMove: true });
    this.addProp(sq, { key: 'home_alchemy_table', kind: 'home_alchemy_table', subKind: 'alchemy', label: 'Alchemy table', tx: -14, tz: 2, step: 0, blocksMove: true });

    // Cozy island apple & blossom trees
    this.addProp(sq, { key: 'home_tree_1', kind: 'fruit_tree', subKind: 'apple', label: 'Apple tree', tx: -8, tz: 6, step: 1, blocksMove: true, fruitId: 'apple' });
    this.addProp(sq, { key: 'home_tree_2', kind: 'flower_plant', subKind: 'blossom', label: 'Blossom tree', tx: 7, tz: 6, step: 1, blocksMove: true, flowerId: 'flower_petals' });

    return sq;
  }

  // ==================== SECRET STORE (ABOVE FLOOR 40) ====================
  private buildSecretStoreSquare(): GeneratedSquare {
    const sq: GeneratedSquare = { cx: 0, cz: 0, tiles: new Map(), props: new Map() };
    for (let tx = -6; tx <= 6; tx++) {
      for (let tz = -6; tz <= 6; tz++) {
        sq.tiles.set(tileKey(tx, tz), {
          tx,
          tz,
          step: 1,
          surface: Math.abs(tx) <= 2 && Math.abs(tz) <= 3 ? 'carpet' : 'wood_floor',
          isIndoor: true
        });
      }
    }
    this.addProp(sq, {
      key: 'secret_counter',
      kind: 'secret_counter',
      subKind: 'counter',
      label: 'Secret store counter',
      tx: 0,
      tz: -3,
      step: 1,
      blocksMove: true
    });
    this.addProp(sq, {
      key: 'secret_ladder_down',
      kind: 'secret_ladder_down',
      subKind: 'ladder',
      label: 'Ladder to Roof',
      tx: 0,
      tz: 4,
      step: 1
    });
    return sq;
  }

  // ==================== PRISON PLANET OF SATURN ====================
  private buildSaturnSquare(): GeneratedSquare {
    const sq: GeneratedSquare = { cx: 0, cz: 0, tiles: new Map(), props: new Map() };
    for (let tx = -22; tx <= 22; tx++) {
      for (let tz = -26; tz <= 22; tz++) {
        let surface: SurfaceType = 'void';
        let step = 0;

        // Landing place (south: z 13..20, x -5..5)
        if (Math.hypot(tx, tz - 16) <= 5.2) {
          surface = 'rock';
          step = 2;
        }
        // Hall of 6 empty cells with broken bars (z 4..12, x -6..6)
        if (tz >= 4 && tz <= 12 && Math.abs(tx) <= 6) {
          surface = Math.abs(tx) <= 2 ? 'paving' : 'rock';
          step = 2;
        }
        // Round arena where Kaiwan is held in chains (center: 0, -10, radius 13.5)
        const arenaDist = Math.hypot(tx, tz + 10);
        if (arenaDist <= 13.5) {
          surface = arenaDist > 12 ? 'rock' : 'paving';
          step = 2;
        }

        if (surface !== 'void') {
          sq.tiles.set(tileKey(tx, tz), { tx, tz, step, surface });
        }
      }
    }

    // Stone doorway leading back to the world you came from
    this.addProp(sq, {
      key: 'saturn_return_door',
      kind: 'portal_back',
      subKind: 'saturn_exit',
      label: 'Stone doorway back',
      tx: 0,
      tz: 19,
      step: 2
    });

    // Broken prison cell bars along the hall (6 cells: 3 left, 3 right)
    for (const czCell of [5, 8, 11]) {
      this.addProp(sq, { key: `cell_L_${czCell}`, kind: 'low_obstacle', subKind: 'broken_bars', label: 'Broken cell bars', tx: -4, tz: czCell, step: 2, blocksMove: true });
      this.addProp(sq, { key: `cell_R_${czCell}`, kind: 'low_obstacle', subKind: 'broken_bars', label: 'Broken cell bars', tx: 4, tz: czCell, step: 2, blocksMove: true });
    }

    return sq;
  }

  // ==================== 40-FLOOR SKYSCRAPER ====================
  private buildSkyscraperFloor(floor: number): GeneratedSquare {
    const sq: GeneratedSquare = { cx: 0, cz: 0, tiles: new Map(), props: new Map() };
    const rng = new SeededRng((this.seed ^ (floor * 918273)) >>> 0);
    const floorType =
      floor === 1 ? 'lobby' : floor === 40 ? 'roof_garden' : this.floorOrder[(floor - 2) % this.floorOrder.length];

    const isGarden = floorType === 'hanging_garden' || floorType === 'roof_garden';
    for (let tx = -14; tx <= 14; tx++) {
      for (let tz = -14; tz <= 14; tz++) {
        let surface: SurfaceType = 'paving';
        if (floorType === 'offices' || floorType === 'hotel' || floorType === 'library') surface = 'carpet';
        if (floorType === 'machine_rooms') surface = 'metal_floor';
        if (isGarden && Math.abs(tx) <= 10 && Math.abs(tz) <= 10 && (Math.abs(tx) > 2 || Math.abs(tz) > 2)) {
          surface = (Math.abs(tx) + Math.abs(tz)) % 5 === 0 ? 'garden_bed' : 'grass';
        }
        if (floorType === 'swimming_pools' && Math.abs(tx) <= 5 && tz >= -5 && tz <= 3) {
          surface = Math.abs(tx) <= 3 && tz >= -3 && tz <= 1 ? 'deep_water' : 'shallow_water';
        }
        sq.tiles.set(tileKey(tx, tz), {
          tx,
          tz,
          step: 1,
          surface,
          isIndoor: floor < 40
        });
      }
    }

    // Two elevators (any of 40 floors) + stairs up/down + floor campfire/hearth safe spot
    this.addProp(sq, { key: `sky_elev_L_${floor}`, kind: 'skyscraper_elevator', subKind: 'elevator', label: `Left Elevator (Floor ${floor}/40)`, tx: -3, tz: -13, step: 1 });
    this.addProp(sq, { key: `sky_elev_R_${floor}`, kind: 'skyscraper_elevator', subKind: 'elevator', label: `Right Elevator (Floor ${floor}/40)`, tx: 3, tz: -13, step: 1 });

    if (floor < 40) {
      this.addProp(sq, { key: `sky_up_${floor}`, kind: 'skyscraper_stairs_up', subKind: 'stairs_up', label: `Stairs to Floor ${floor + 1}`, tx: 12, tz: -12, step: 1 });
    }
    if (floor > 1) {
      this.addProp(sq, { key: `sky_down_${floor}`, kind: 'skyscraper_stairs_down', subKind: 'stairs_down', label: `Stairs to Floor ${floor - 1}`, tx: -12, tz: -12, step: 1 });
    }

    // Safe spot brazier/campfire on every floor
    this.addProp(sq, { key: `campfire_0_0_f${floor}`, kind: 'campfire', subKind: 'campfire', label: 'Floor hearth', tx: 0, tz: -10, step: 1, blocksMove: true });

    if (floor === 1) {
      // Portals in the lobby!
      if (this.hasBackPortal) {
        this.addProp(sq, { key: 'portal_back_0_0', kind: 'portal_back', subKind: 'stone_doorway', label: `Back to ${this.backPortalLabel}`, tx: -4, tz: 8, step: 1 });
      }
      this.addProp(sq, { key: 'portal_new_0_0', kind: 'portal_new', subKind: 'star_ring', label: 'Gold ring of stars (New world)', tx: 4, tz: 8, step: 1 });
    }

    if (floor === 40) {
      // Roof garden: helicopter + small library with Odd book on back shelf!
      this.addProp(sq, { key: 'roof_helicopter', kind: 'low_obstacle', subKind: 'helicopter', label: 'Roof helicopter', tx: -7, tz: 5, step: 1, blocksMove: true });
      this.addProp(sq, { key: 'roof_odd_book', kind: 'odd_book', subKind: 'odd_book', label: 'Odd book on back shelf', tx: 8, tz: -7, step: 1, blocksMove: true });
    }

    // Chests (2-3 per floor)
    const chestCount = rng.int(2, 3);
    for (let i = 0; i < chestCount; i++) {
      const ctx = rng.int(-11, 11);
      const ctz = rng.int(-6, 11);
      const t = sq.tiles.get(tileKey(ctx, ctz));
      if (t && !t.propKey && t.surface !== 'deep_water') {
        this.addProp(sq, { key: `chest_0_0_f${floor}_${i}`, kind: 'chest', subKind: 'chest', label: 'Chest', tx: ctx, tz: ctz, step: 1, blocksMove: true });
      }
    }

    // Glints & trees on garden floors
    if (isGarden) {
      for (let i = 0; i < 5; i++) {
        const gtx = rng.int(-9, 9);
        const gtz = rng.int(-6, 9);
        const t = sq.tiles.get(tileKey(gtx, gtz));
        if (t && !t.propKey && isSurfaceDiggable(t.surface)) {
          this.addProp(sq, { key: `glint_${gtx}_${gtz}_f${floor}`, kind: 'glint', subKind: 'glint', label: 'Glinting ground', tx: gtx, tz: gtz, step: 1 });
        }
      }
      for (let i = 0; i < 4; i++) {
        const ptx = rng.int(-9, 9);
        const ptz = rng.int(-5, 9);
        const t = sq.tiles.get(tileKey(ptx, ptz));
        if (t && !t.propKey) {
          const isLemon = i % 2 === 0;
          this.addProp(sq, {
            key: `sky_tree_${floor}_${i}`,
            kind: 'fruit_tree',
            subKind: isLemon ? 'lemon' : 'peach',
            label: isLemon ? 'Potted lemon tree' : 'Peach tree',
            tx: ptx,
            tz: ptz,
            step: 1,
            blocksMove: true,
            fruitId: isLemon ? 'lemons' : 'peach'
          });
        }
      }
    }

    // Vending machines, seats, shops, arcade
    this.addProp(sq, { key: `sky_vend_${floor}`, kind: 'vending_machine', subKind: 'vending', label: 'Vending machine', tx: -12, tz: 0, step: 1, blocksMove: true });

    const seatName =
      floorType === 'hotel' ? 'Hotel bed' : floorType === 'swimming_pools' ? 'Poolside lounger' : 'Sofa';
    this.addProp(sq, { key: `sky_seat_${floor}`, kind: 'seat', subKind: floorType, label: seatName, tx: 11, tz: 2, step: 1 });

    if (floorType === 'shops' || floor === 1 || floor % 4 === 0) {
      this.addProp(sq, { key: `sky_shop_${floor}`, kind: 'skyscraper_shop', subKind: 'clothes_and_home', label: 'Skyscraper store', tx: -8, tz: -4, step: 1, blocksMove: true });
    }
    if (floorType === 'arcade') {
      this.addProp(sq, { key: `sky_arcade_${floor}`, kind: 'city_store', subKind: 'arcade', label: 'Arcade machine', tx: 6, tz: -3, step: 1, blocksMove: true });
    }

    return sq;
  }

  // ==================== THE CITY ====================
  private buildCitySquare(cx: number, cz: number): GeneratedSquare {
    const sq: GeneratedSquare = { cx, cz, tiles: new Map(), props: new Map() };
    const rng = new SeededRng((this.seed ^ (cx * 73856093) ^ (cz * 19349663)) >>> 0);
    const x0 = cx * SQUARE_SIZE;
    const z0 = cz * SQUARE_SIZE;
    const blockElev = ((Math.abs(cx * 3 + cz * 5) % 3) * 2) + 1;

    for (let lx = 0; lx < SQUARE_SIZE; lx++) {
      for (let lz = 0; lz < SQUARE_SIZE; lz++) {
        const tx = x0 + lx;
        const tz = z0 + lz;
        let surface: SurfaceType = 'paving';
        let step = blockElev;
        let isSlope = false;

        const onStreetX = lx < 8 || lx >= 56 || (lx >= 28 && lx < 36);
        const onStreetZ = lz < 8 || lz >= 56 || (lz >= 28 && lz < 36);
        if (onStreetX || onStreetZ) {
          surface = 'road';
          if (lx < 3 || lx >= 61 || lz < 3 || lz >= 61) {
            step = 1;
            isSlope = true;
          }
        }

        // Southeast quadrant is a lush City Park with pond, grass & garden beds!
        if (lx >= 37 && lx <= 54 && lz >= 37 && lz <= 54) {
          surface = (lx + lz) % 7 === 0 ? 'garden_bed' : 'grass';
          const pDist = Math.hypot(lx - 46, lz - 46);
          if (pDist < 2.6) surface = 'deep_water';
          else if (pDist < 3.8) surface = 'shallow_water';
        }

        sq.tiles.set(tileKey(tx, tz), { tx, tz, step, surface, isSlope });
      }
    }

    // Campfire in the park + fountain
    this.addProp(sq, { key: `campfire_${cx}_${cz}`, kind: 'campfire', subKind: 'campfire', label: 'Park brazier', tx: x0 + 40, tz: z0 + 40, step: blockElev, blocksMove: true });
    this.addProp(sq, { key: `fountain_${cx}_${cz}`, kind: 'fountain', subKind: 'fountain', label: 'City fountain (1 coin)', tx: x0 + 32, tz: z0 + 32, step: blockElev, blocksMove: true });

    // Portals near start or 1 per square
    this.placeSquarePortals(sq, cx, cz, x0 + 33, z0 + 38, blockElev, rng);

    // City blocks with named stores (doors usable from front/back)
    const stores = [
      { sub: 'books', name: 'Books Store' },
      { sub: 'tools', name: 'Tools Store' },
      { sub: 'pizza', name: 'Pizza Store' },
      { sub: 'cafe', name: 'Cafe' },
      { sub: 'bakery', name: 'Bakery' },
      { sub: 'candy', name: 'Candy Store' },
      { sub: 'ice_cream', name: 'Ice Cream Store' },
      { sub: 'hats', name: 'Hats Store' },
      { sub: 'shoes', name: 'Shoes Store' },
      { sub: 'arcade', name: 'Arcade' },
      { sub: 'grocer', name: 'Grocer' },
      { sub: 'toys', name: 'Toys Store' }
    ];
    rng.shuffle(stores);

    const lots = [
      { lx: 11, lz: 11 },
      { lx: 19, lz: 11 },
      { lx: 11, lz: 20 },
      { lx: 19, lz: 20 },
      { lx: 39, lz: 11 },
      { lx: 47, lz: 11 },
      { lx: 11, lz: 40 },
      { lx: 19, lz: 40 }
    ];
    lots.forEach((lot, idx) => {
      const st = stores[idx % stores.length];
      // Building mass (5x4, roof 4 steps up)
      this.addProp(sq, {
        key: `bldg_${cx}_${cz}_${idx}`,
        kind: 'building_block',
        subKind: st.sub,
        label: st.name,
        tx: x0 + lot.lx,
        tz: z0 + lot.lz,
        step: blockElev,
        w: 6,
        d: 4,
        h: 5,
        blocksMove: false
      });
      // Storefront interactive door in front
      this.addProp(sq, {
        key: `store_${cx}_${cz}_${idx}`,
        kind: 'city_store',
        subKind: st.sub,
        label: st.name,
        tx: x0 + lot.lx + 2,
        tz: z0 + lot.lz + 4,
        step: blockElev
      });
    });

    // Rooftop chest + springy pad to reach rooftop!
    this.addProp(sq, {
      key: `pad_${cx}_${cz}`,
      kind: 'spring_pad',
      subKind: 'spring_pad',
      label: 'Springy pad',
      tx: x0 + 9,
      tz: z0 + 13,
      step: blockElev,
      targetTx: x0 + 13,
      targetTz: z0 + 13,
      targetStep: blockElev + 5
    });
    this.addProp(sq, {
      key: `chest_high_${cx}_${cz}`,
      kind: 'chest',
      subKind: 'chest',
      label: 'Rooftop chest',
      tx: x0 + 14,
      tz: z0 + 12,
      step: blockElev + 5,
      blocksMove: true
    });

    // Jump rings
    this.addProp(sq, {
      key: `ring_${cx}_${cz}`,
      kind: 'jump_ring',
      subKind: 'jump_ring',
      label: 'Jump ring',
      tx: x0 + 38,
      tz: z0 + 16,
      step: blockElev,
      targetTx: x0 + 41,
      targetTz: z0 + 13,
      targetStep: blockElev + 5
    });

    // Newsstand, hot dog cart, ice cream cart, benches, bins/dumpsters/crates
    this.addProp(sq, { key: `news_${cx}_${cz}`, kind: 'city_store', subKind: 'newsstand', label: 'Newsstand', tx: x0 + 27, tz: z0 + 27, step: blockElev, blocksMove: true });
    this.addProp(sq, { key: `hotdog_${cx}_${cz}`, kind: 'city_store', subKind: 'hot_dog_cart', label: 'Hot dog cart', tx: x0 + 36, tz: z0 + 27, step: blockElev, blocksMove: true });
    this.addProp(sq, { key: `icecart_${cx}_${cz}`, kind: 'city_store', subKind: 'ice_cream_cart', label: 'Ice cream cart', tx: x0 + 36, tz: z0 + 37, step: blockElev, blocksMove: true });
    this.addProp(sq, { key: `bench_${cx}_${cz}_1`, kind: 'seat', subKind: 'bench', label: 'Park bench', tx: x0 + 42, tz: z0 + 38, step: blockElev });
    this.addProp(sq, { key: `cafe_tbl_${cx}_${cz}`, kind: 'seat', subKind: 'cafe_table', label: 'Café table', tx: x0 + 26, tz: z0 + 18, step: blockElev });

    for (let i = 0; i < 6; i++) {
      const bx = x0 + rng.int(9, 54);
      const bz = z0 + rng.int(9, 54);
      const t = sq.tiles.get(tileKey(bx, bz));
      if (t && !t.propKey && !t.isBuildingRoof && t.surface === 'paving') {
        const sub = rng.pick(['bin', 'dumpster', 'crate']);
        this.addProp(sq, { key: `bin_${cx}_${cz}_${i}`, kind: 'searchable', subKind: sub, label: sub === 'bin' ? 'Street bin' : sub === 'dumpster' ? 'Dumpster' : 'Wooden crate', tx: bx, tz: bz, step: t.step, blocksMove: true });
      }
    }

    // Park glints, chests, apple trees, berry bushes, tomato pots, flower boxes
    this.populateChestsAndGlints(sq, cx, cz, rng, 6, 3);
    this.addProp(sq, { key: `city_apple_${cx}_${cz}`, kind: 'fruit_tree', subKind: 'apple', label: 'Apple tree', tx: x0 + 51, tz: z0 + 40, step: blockElev, blocksMove: true, canFell: true, fruitId: 'apple' });
    this.addProp(sq, { key: `city_berry_${cx}_${cz}`, kind: 'fruit_tree', subKind: 'berry_bush', label: 'Berry bush', tx: x0 + 51, tz: z0 + 50, step: blockElev, jumpable: true, fruitId: 'red_berries' });
    this.addProp(sq, { key: `city_tom_${cx}_${cz}`, kind: 'fruit_tree', subKind: 'tomato_pot', label: 'Tomato pot', tx: x0 + 26, tz: z0 + 44, step: blockElev, fruitId: 'tomatoes' });
    this.addProp(sq, { key: `city_flw_${cx}_${cz}`, kind: 'flower_plant', subKind: 'flower_box', label: 'Flower box', tx: x0 + 18, tz: z0 + 25, step: blockElev, flowerId: 'flower_petals' });

    return sq;
  }

  // ==================== THE SUBURBS ====================
  private buildSuburbsSquare(cx: number, cz: number): GeneratedSquare {
    const sq: GeneratedSquare = { cx, cz, tiles: new Map(), props: new Map() };
    const rng = new SeededRng((this.seed ^ (cx * 4123123) ^ (cz * 8765431)) >>> 0);
    const x0 = cx * SQUARE_SIZE;
    const z0 = cz * SQUARE_SIZE;

    for (let lx = 0; lx < SQUARE_SIZE; lx++) {
      for (let lz = 0; lz < SQUARE_SIZE; lz++) {
        const tx = x0 + lx;
        const tz = z0 + lz;
        let surface: SurfaceType = 'grass';
        let step = 1;
        let isSlope = false;

        if (lx >= 29 && lx <= 34 || lz >= 29 && lz <= 34) {
          surface = 'road';
        }
        // Lookout hill in NE park
        const hillDist = Math.hypot(lx - 48, lz - 14);
        if (hillDist < 5) {
          step = 5;
        } else if (hillDist < 8) {
          step = 3;
          isSlope = lx === 48 || lz === 14;
        }
        // Pond in SE park
        const pondDist = Math.hypot(lx - 47, lz - 48);
        if (pondDist < 3) surface = 'deep_water';
        else if (pondDist < 4.3) surface = 'shallow_water';

        sq.tiles.set(tileKey(tx, tz), { tx, tz, step, surface, isSlope });
      }
    }

    this.addProp(sq, { key: `campfire_${cx}_${cz}`, kind: 'campfire', subKind: 'campfire', label: 'Park campfire', tx: x0 + 40, tz: z0 + 42, step: 1, blocksMove: true });
    this.placeSquarePortals(sq, cx, cz, x0 + 35, z0 + 36, 1, rng);

    // Suburb civic buildings & shops (School, Fire Station, Corner Shop, Diner, Laundry)
    const places = [
      { lx: 8, lz: 8, sub: 'school', name: 'Suburban School' },
      { lx: 19, lz: 8, sub: 'fire_station', name: 'Fire Station' },
      { lx: 8, lz: 20, sub: 'corner_shop', name: 'Corner Shop' },
      { lx: 19, lz: 20, sub: 'diner', name: 'Suburban Diner' },
      { lx: 8, lz: 40, sub: 'laundry', name: 'Laundry' },
      { lx: 19, lz: 40, sub: 'house', name: 'Cottage House' }
    ];
    places.forEach((p, idx) => {
      this.addProp(sq, { key: `sub_bldg_${cx}_${cz}_${idx}`, kind: 'building_block', subKind: p.sub, label: p.name, tx: x0 + p.lx, tz: z0 + p.lz, step: 1, w: 5, d: 4, h: 3 });
      if (p.sub !== 'house') {
        this.addProp(sq, { key: `sub_door_${cx}_${cz}_${idx}`, kind: 'suburb_place', subKind: p.sub, label: p.name, tx: x0 + p.lx + 2, tz: z0 + p.lz + 4, step: 1 });
      }
      // Letterbox in front
      this.addProp(sq, { key: `letterbox_${cx}_${cz}_${idx}`, kind: 'searchable', subKind: 'letterbox', label: 'Letterbox', tx: x0 + p.lx, tz: z0 + p.lz + 5, step: 1, blocksMove: true });
    });

    // Doghouse, barbecue, birdbath, sandpit, playground toys
    this.addProp(sq, { key: `doghouse_${cx}_${cz}`, kind: 'doghouse', subKind: 'doghouse', label: 'Doghouse', tx: x0 + 25, tz: z0 + 43, step: 1, blocksMove: true });
    this.addProp(sq, { key: `bbq_${cx}_${cz}`, kind: 'barbecue', subKind: 'barbecue', label: 'Barbecue (Cook)', tx: x0 + 25, tz: z0 + 39, step: 1, blocksMove: true });
    this.addProp(sq, { key: `birdbath_${cx}_${cz}`, kind: 'birdbath', subKind: 'birdbath', label: 'Birdbath (1 coin)', tx: x0 + 16, tz: z0 + 48, step: 1, blocksMove: true });
    this.addProp(sq, { key: `sandpit_${cx}_${cz}`, kind: 'searchable', subKind: 'sandpit', label: 'Sandpit', tx: x0 + 39, tz: z0 + 52, step: 1 });
    this.addProp(sq, { key: `swing_${cx}_${cz}`, kind: 'playground_toy', subKind: 'swing', label: 'Playground swing', tx: x0 + 42, tz: z0 + 54, step: 1 });
    this.addProp(sq, { key: `bench_sub_${cx}_${cz}`, kind: 'seat', subKind: 'bench', label: 'Garden bench', tx: x0 + 44, tz: z0 + 42, step: 1 });

    // Springy pad & jump ring onto Lookout hill chest!
    this.addProp(sq, { key: `pad_${cx}_${cz}`, kind: 'spring_pad', subKind: 'spring_pad', label: 'Springy pad', tx: x0 + 40, tz: z0 + 14, step: 1, targetTx: x0 + 46, targetTz: z0 + 14, targetStep: 5 });
    this.addProp(sq, { key: `ring_${cx}_${cz}`, kind: 'jump_ring', subKind: 'jump_ring', label: 'Jump ring', tx: x0 + 48, tz: z0 + 23, step: 1, targetTx: x0 + 48, targetTz: z0 + 16, targetStep: 5 });
    this.addProp(sq, { key: `chest_high_${cx}_${cz}`, kind: 'chest', subKind: 'chest', label: 'Lookout chest', tx: x0 + 48, tz: z0 + 14, step: 5, blocksMove: true });

    // Kitchen gardens (strawberries, pumpkins, cabbage, carrots, peach trees, flowers)
    const gardenCrops = ['strawberries', 'pumpkin', 'cabbage', 'carrots'];
    gardenCrops.forEach((cid, i) => {
      const gx = x0 + 10 + i * 3;
      const gz = z0 + 52;
      const t = sq.tiles.get(tileKey(gx, gz));
      if (t) t.surface = 'garden_bed';
      this.addProp(sq, { key: `sub_crop_${cx}_${cz}_${i}`, kind: 'fruit_tree', subKind: cid, label: cid[0].toUpperCase() + cid.slice(1), tx: gx, tz: gz, step: 1, fruitId: cid });
    });
    this.addProp(sq, { key: `sub_peach_${cx}_${cz}`, kind: 'fruit_tree', subKind: 'peach', label: 'Peach tree', tx: x0 + 38, tz: z0 + 38, step: 1, blocksMove: true, canFell: true, fruitId: 'peach' });
    this.addProp(sq, { key: `sub_flw_${cx}_${cz}`, kind: 'flower_plant', subKind: 'rose_bush', label: 'Rose bush', tx: x0 + 15, tz: z0 + 52, step: 1, flowerId: 'flower_petals' });

    this.populateChestsAndGlints(sq, cx, cz, rng, 7, 3);
    return sq;
  }

  // ==================== THE MOON-BASE ====================
  private buildMoonbaseSquare(cx: number, cz: number): GeneratedSquare {
    const sq: GeneratedSquare = { cx, cz, tiles: new Map(), props: new Map() };
    const rng = new SeededRng((this.seed ^ (cx * 991123) ^ (cz * 554123)) >>> 0);
    const x0 = cx * SQUARE_SIZE;
    const z0 = cz * SQUARE_SIZE;

    for (let lx = 0; lx < SQUARE_SIZE; lx++) {
      for (let lz = 0; lz < SQUARE_SIZE; lz++) {
        const tx = x0 + lx;
        const tz = z0 + lz;
        // Corridors along center cross (28..35) + 4 wing rooms, NE wing is open moon-dust yard (low gravity!), SW wing is Greenhouse/Garden Dome
        const inCorr = (lx >= 28 && lx <= 35) || (lz >= 28 && lz <= 35);
        const inNW = lx >= 8 && lx <= 25 && lz >= 8 && lz <= 25; // Lab & Star Room
        const inSE = lx >= 38 && lx <= 55 && lz >= 38 && lz <= 55; // Bunk, Mess & Suit Room
        const inSW = lx >= 8 && lx <= 25 && lz >= 38 && lz <= 55; // Greenhouse Dome
        const inNE = lx >= 38 && lx <= 58 && lz >= 6 && lz <= 25; // Open Moon Dust Yard (Low gravity!)

        let surface: SurfaceType = 'metal_floor';
        let step = 1;
        let isIndoor = true;
        let isLowGravity = false;

        if (inCorr || inNW || inSE) {
          surface = 'metal_floor';
          step = 1;
        } else if (inSW) {
          surface = (lx + lz) % 3 === 0 ? 'garden_bed' : 'grass';
          step = 1;
        } else if (inNE) {
          surface = 'moon_dust';
          step = lx > 50 && lz < 14 ? 5 : 1;
          isIndoor = false;
          isLowGravity = true;
        } else {
          // Raised bulkhead walls separating rooms from vacuum/dust
          surface = 'moon_dust';
          step = 4;
          isIndoor = false;
          isLowGravity = true;
        }

        // Airlocks / doorways connecting corridors to rooms at lx=26..27 or 36..37
        if ((lz >= 15 && lz <= 18 && (lx === 26 || lx === 27 || lx === 36 || lx === 37)) ||
            (lz >= 45 && lz <= 48 && (lx === 26 || lx === 27 || lx === 36 || lx === 37))) {
          surface = 'metal_floor';
          step = 1;
          isIndoor = true;
          isLowGravity = false;
        }

        sq.tiles.set(tileKey(tx, tz), { tx, tz, step, surface, isIndoor, isLowGravity });
      }
    }

    // Sliding doors at room entrances
    this.addProp(sq, { key: `door_nw_${cx}_${cz}`, kind: 'sliding_door', subKind: 'sci_door', label: 'Sliding door', tx: x0 + 26, tz: z0 + 16, step: 1 });
    this.addProp(sq, { key: `door_ne_${cx}_${cz}`, kind: 'sliding_door', subKind: 'airlock', label: 'Airlock door', tx: x0 + 37, tz: z0 + 16, step: 1 });
    this.addProp(sq, { key: `door_sw_${cx}_${cz}`, kind: 'sliding_door', subKind: 'sci_door', label: 'Greenhouse door', tx: x0 + 26, tz: z0 + 46, step: 1 });
    this.addProp(sq, { key: `door_se_${cx}_${cz}`, kind: 'sliding_door', subKind: 'sci_door', label: 'Quarters door', tx: x0 + 37, tz: z0 + 46, step: 1 });

    // Central corridor hearth/safe beacon & portals
    this.addProp(sq, { key: `campfire_${cx}_${cz}`, kind: 'campfire', subKind: 'campfire', label: 'Base thermal beacon', tx: x0 + 31, tz: z0 + 31, step: 1, blocksMove: true });
    this.placeSquarePortals(sq, cx, cz, x0 + 33, z0 + 34, 1, rng);

    // NW Lab & Star room: Lab benches, Control console, Telescope, Hologram table
    this.addProp(sq, { key: `lab1_${cx}_${cz}`, kind: 'searchable', subKind: 'lab_bench', label: 'Lab bench', tx: x0 + 12, tz: z0 + 12, step: 1, blocksMove: true });
    this.addProp(sq, { key: `lab2_${cx}_${cz}`, kind: 'searchable', subKind: 'lab_bench', label: 'Lab bench', tx: x0 + 16, tz: z0 + 12, step: 1, blocksMove: true });
    this.addProp(sq, { key: `console_${cx}_${cz}`, kind: 'moonbase_console', subKind: 'console', label: 'Control console (Treasure scan)', tx: x0 + 20, tz: z0 + 12, step: 1, blocksMove: true });
    this.addProp(sq, { key: `telescope_${cx}_${cz}`, kind: 'moonbase_telescope', subKind: 'telescope', label: 'Telescope (Look at Saturn)', tx: x0 + 12, tz: z0 + 21, step: 1, blocksMove: true });
    this.addProp(sq, { key: `holo_${cx}_${cz}`, kind: 'moonbase_hologram', subKind: 'hologram', label: 'Hologram table (Charged shot)', tx: x0 + 18, tz: z0 + 20, step: 1, blocksMove: true });

    // SE Quarters: Food machine, Bunk, Pod chair, Space suit rack, Lockers & Cargo
    this.addProp(sq, { key: `foodmach_${cx}_${cz}`, kind: 'moonbase_food_machine', subKind: 'food_machine', label: 'Food machine', tx: x0 + 41, tz: z0 + 41, step: 1, blocksMove: true });
    this.addProp(sq, { key: `bunk_${cx}_${cz}`, kind: 'seat', subKind: 'bunk', label: 'Moon-base bunk', tx: x0 + 51, tz: z0 + 41, step: 1 });
    this.addProp(sq, { key: `podchair_${cx}_${cz}`, kind: 'seat', subKind: 'pod_chair', label: 'Pod chair', tx: x0 + 51, tz: z0 + 45, step: 1 });
    this.addProp(sq, { key: `suitrack_${cx}_${cz}`, kind: 'moonbase_suit_rack', subKind: 'suit_rack', label: 'Space suit rack', tx: x0 + 41, tz: z0 + 52, step: 1, blocksMove: true });
    for (let i = 0; i < 4; i++) {
      this.addProp(sq, { key: `locker_${cx}_${cz}_${i}`, kind: 'searchable', subKind: i % 2 === 0 ? 'locker' : 'cargo', label: i % 2 === 0 ? 'Locker' : 'Cargo crate', tx: x0 + 45 + i * 2, tz: z0 + 52, step: 1, blocksMove: true });
    }

    // SW Greenhouse crops: space beans, moon lettuce, strawberries, peach tree, flower pot
    this.addProp(sq, { key: `mb_beans_${cx}_${cz}`, kind: 'fruit_tree', subKind: 'space_beans', label: 'Space beans rack', tx: x0 + 12, tz: z0 + 42, step: 1, fruitId: 'space_beans' });
    this.addProp(sq, { key: `mb_lettuce_${cx}_${cz}`, kind: 'fruit_tree', subKind: 'moon_lettuce', label: 'Moon lettuce tray', tx: x0 + 16, tz: z0 + 42, step: 1, fruitId: 'moon_lettuce' });
    this.addProp(sq, { key: `mb_peach_${cx}_${cz}`, kind: 'fruit_tree', subKind: 'peach', label: 'Greenhouse peach tree', tx: x0 + 20, tz: z0 + 49, step: 1, blocksMove: true, fruitId: 'peach' });
    this.addProp(sq, { key: `mb_flower_${cx}_${cz}`, kind: 'flower_plant', subKind: 'flower_pot', label: 'Flower pot', tx: x0 + 12, tz: z0 + 50, step: 1, flowerId: 'flower_petals' });

    // NE Open Moon Dust Yard: Springy pad + jump ring + high chest!
    this.addProp(sq, { key: `pad_${cx}_${cz}`, kind: 'spring_pad', subKind: 'spring_pad', label: 'Springy pad', tx: x0 + 46, tz: z0 + 12, step: 1, targetTx: x0 + 53, targetTz: z0 + 10, targetStep: 5 });
    this.addProp(sq, { key: `ring_${cx}_${cz}`, kind: 'jump_ring', subKind: 'jump_ring', label: 'Jump ring', tx: x0 + 48, tz: z0 + 18, step: 1, targetTx: x0 + 54, targetTz: z0 + 12, targetStep: 5 });
    this.addProp(sq, { key: `chest_high_${cx}_${cz}`, kind: 'chest', subKind: 'chest', label: 'High yard chest', tx: x0 + 55, tz: z0 + 10, step: 5, blocksMove: true });

    this.populateChestsAndGlints(sq, cx, cz, rng, 7, 3);
    return sq;
  }

  // ==================== WILD & ALIEN WORLDS ====================
  private buildWildSquare(cx: number, cz: number): GeneratedSquare {
    const sq: GeneratedSquare = { cx, cz, tiles: new Map(), props: new Map() };
    const rng = new SeededRng((this.seed ^ (cx * 83492791) ^ (cz * 2971215073)) >>> 0);
    const x0 = cx * SQUARE_SIZE;
    const z0 = cz * SQUARE_SIZE;

    for (let lx = 0; lx < SQUARE_SIZE; lx++) {
      for (let lz = 0; lz < SQUARE_SIZE; lz++) {
        const tx = x0 + lx;
        const tz = z0 + lz;
        const n = fbm2D(this.seed, tx, tz, this.kind === 'mountains' ? 18 : 24, 3);
        const ridge = fbm2D(this.seed + 7717, tx, tz, 11, 2);

        let step = 1;
        let surface: SurfaceType = 'grass';
        let isLowGravity = false;

        if (this.kind === 'plain') {
          step = Math.max(0, Math.floor(n * 5.2));
          surface = 'grass';
          if (n < 0.24) {
            step = 0;
            surface = n < 0.17 ? 'deep_water' : 'shallow_water';
          }
        } else if (this.kind === 'mountains') {
          step = Math.max(0, Math.floor(Math.pow(n, 1.25) * 18));
          surface = step >= 9 ? 'snow' : step >= 5 ? 'rock' : 'grass';
          if (n < 0.2) {
            step = 0;
            surface = n < 0.14 ? 'deep_water' : 'shallow_water';
          }
        } else if (this.kind === 'desert') {
          // Rolling dunes + flat-topped mesas + occasional green oasis
          step = n > 0.72 ? 6 : Math.max(1, Math.floor(n * 4.5));
          surface = 'sand';
          if (n < 0.19 && ridge > 0.45) {
            step = 0;
            surface = n < 0.14 ? 'deep_water' : 'grass';
          }
        } else if (this.kind === 'volcanic') {
          step = Math.max(1, Math.floor(n * 9));
          surface = 'ash';
          if (n < 0.25) {
            step = 0;
            // Natural bridges across lava streams
            surface = Math.abs((tx + tz) % 13) <= 1 ? 'bridge' : 'lava';
          }
        } else if (this.kind === 'moon') {
          // Mountains & craters under dark sky, low gravity
          const crater = Math.hypot((lx - 22), (lz - 42));
          step = crater < 6 ? 0 : crater < 8 ? 4 : Math.max(1, Math.floor(n * 8));
          surface = 'moon_dust';
          isLowGravity = true;
        } else {
          // Alien worlds: Giant caps, Crystal spires, Old machines
          step = Math.max(1, Math.floor(n * 7));
          surface = this.kind === 'alien_machines' && (tx + tz) % 4 === 0 ? 'metal_floor' : 'alien_ground';
          if (n < 0.2) {
            step = 0;
            surface = n < 0.14 ? 'deep_water' : 'shallow_water';
          }
        }

        // Flatten a gentle spawn clearing near (0, 0) in square (0, 0)
        if (cx === 0 && cz === 0 && Math.hypot(tx, tz) < 8) {
          step = 1;
          if (surface === 'deep_water' || surface === 'shallow_water' || surface === 'lava') {
            surface = this.kind === 'desert' ? 'sand' : this.kind === 'volcanic' ? 'ash' : this.kind === 'moon' ? 'moon_dust' : this.kind.startsWith('alien') ? 'alien_ground' : 'grass';
          }
        }

        sq.tiles.set(tileKey(tx, tz), { tx, tz, step, surface, isLowGravity });
      }
    }

    // Cut stairs/slopes where adjacent terraces differ by 1-2 steps along main axes (especially mountains)
    for (let lx = 2; lx < SQUARE_SIZE - 2; lx++) {
      for (let lz = 2; lz < SQUARE_SIZE - 2; lz++) {
        const tx = x0 + lx;
        const tz = z0 + lz;
        const t = sq.tiles.get(tileKey(tx, tz));
        const tn = sq.tiles.get(tileKey(tx, tz - 1));
        if (t && tn && Math.abs(t.step - tn.step) === 1 && (lx % 9 === 0)) {
          t.isSlope = true;
          if (this.kind === 'mountains') t.isStair = true;
        }
      }
    }

    // Campfire (1 per 64x64 square)
    const cfX = cx === 0 && cz === 0 ? 3 : x0 + 32;
    const cfZ = cx === 0 && cz === 0 ? -3 : z0 + 32;
    const cfTile = this.ensureDryGround(sq, cfX, cfZ);
    this.addProp(sq, { key: `campfire_${cx}_${cz}`, kind: 'campfire', subKind: 'campfire', label: 'Campfire', tx: cfX, tz: cfZ, step: cfTile.step, blocksMove: true });

    // Portals (close to start of world in (0,0), plus in outer squares)
    const pX = cx === 0 && cz === 0 ? 5 : x0 + rng.int(16, 48);
    const pZ = cx === 0 && cz === 0 ? 4 : z0 + rng.int(16, 48);
    const pTile = this.ensureDryGround(sq, pX, pZ);
    this.placeSquarePortals(sq, cx, cz, pX, pZ, pTile.step, rng);

    // High spire plateau with chest + Springy pad (all except plain) + Jump rings (all except plain & skyscraper)
    if (this.kind !== 'plain') {
      const hx = x0 + 18;
      const hz = z0 + 18;
      const baseStep = sq.tiles.get(tileKey(hx - 4, hz))?.step ?? 1;
      const highStep = baseStep + 5;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const ht = this.ensureDryGround(sq, hx + dx, hz + dz);
          ht.step = highStep;
        }
      }
      const padTile = this.ensureDryGround(sq, hx - 4, hz);
      this.addProp(sq, { key: `pad_${cx}_${cz}`, kind: 'spring_pad', subKind: 'spring_pad', label: 'Springy pad', tx: hx - 4, tz: hz, step: padTile.step, targetTx: hx - 1, targetTz: hz, targetStep: highStep });
      const ringTile = this.ensureDryGround(sq, hx, hz + 5);
      this.addProp(sq, { key: `ring_${cx}_${cz}`, kind: 'jump_ring', subKind: 'jump_ring', label: 'Jump ring', tx: hx, tz: hz + 5, step: ringTile.step, targetTx: hx, targetTz: hz + 1, targetStep: highStep });
      this.addProp(sq, { key: `chest_high_${cx}_${cz}`, kind: 'chest', subKind: 'chest', label: 'High plateau chest', tx: hx, tz: hz, step: highStep, blocksMove: true });
    }

    // World-specific wild landmarks
    this.populateWildLandmarks(sq, cx, cz, x0, z0, rng);

    // Chests (up to 3) & Glints (up to 9)
    this.populateChestsAndGlints(sq, cx, cz, rng, rng.int(6, 9), rng.int(2, 3));

    // Trees, fruit bushes, flowers, rocks/crystals, searchable logs/ribs/meteorites, jumpable obstacles
    this.populateFloraAndRocks(sq, cx, cz, x0, z0, rng);

    return sq;
  }

  private ensureDryGround(sq: GeneratedSquare, tx: number, tz: number): TileData {
    let t = sq.tiles.get(tileKey(tx, tz));
    if (!t) {
      t = { tx, tz, step: 1, surface: 'grass' };
      sq.tiles.set(tileKey(tx, tz), t);
    }
    if (t.surface === 'deep_water' || t.surface === 'shallow_water' || t.surface === 'lava') {
      t.surface = this.kind === 'desert' ? 'sand' : this.kind === 'volcanic' ? 'ash' : this.kind === 'moon' ? 'moon_dust' : this.kind.startsWith('alien') ? 'alien_ground' : 'grass';
      t.step = Math.max(1, t.step);
    }
    return t;
  }

  private placeSquarePortals(sq: GeneratedSquare, cx: number, cz: number, tx: number, tz: number, step: number, rng: SeededRng): void {
    if (cx === 0 && cz === 0) {
      if (this.hasBackPortal) {
        const bt = this.ensureDryGround(sq, tx - 3, tz);
        this.addProp(sq, {
          key: 'portal_back_0_0',
          kind: 'portal_back',
          subKind: 'stone_doorway',
          label: `Stone doorway (${this.backPortalLabel})`,
          tx: tx - 3,
          tz,
          step: bt.step
        });
      }
      this.addProp(sq, {
        key: 'portal_new_0_0',
        kind: 'portal_new',
        subKind: 'star_ring',
        label: 'Gold ring of stars (New world)',
        tx,
        tz,
        step
      });
    } else if (rng.chance(0.75)) {
      this.addProp(sq, {
        key: `portal_new_${cx}_${cz}`,
        kind: 'portal_new',
        subKind: 'star_ring',
        label: 'Gold ring of stars (New world)',
        tx,
        tz,
        step
      });
    }
  }

  private populateWildLandmarks(sq: GeneratedSquare, cx: number, cz: number, x0: number, z0: number, rng: SeededRng): void {
    const isWild5 =
      this.kind === 'plain' ||
      this.kind === 'mountains' ||
      this.kind === 'desert' ||
      this.kind === 'volcanic' ||
      this.kind === 'moon';

    // Traveling trader's tent (in all 5 wild worlds, ~30% of squares, and guaranteed at (1,0) or (0,1) or 25% of (0,0))
    if (isWild5 && (rng.chance(0.32) || (Math.abs(cx) + Math.abs(cz) === 1))) {
      const lx = x0 + rng.int(12, 50);
      const lz = z0 + rng.int(12, 50);
      const t = this.ensureDryGround(sq, lx, lz);
      if (!t.propKey) {
        this.addProp(sq, { key: `trader_${cx}_${cz}`, kind: 'trader_tent', subKind: 'trader', label: 'Traveling trader’s tent', tx: lx, tz: lz, step: t.step, blocksMove: true });
      }
    }

    if (this.kind === 'mountains') {
      const hsTile = this.ensureDryGround(sq, x0 + 44, z0 + 22);
      this.addProp(sq, { key: `hotspring_${cx}_${cz}`, kind: 'hot_spring', subKind: 'hot_spring', label: 'Hot spring', tx: x0 + 44, tz: z0 + 22, step: hsTile.step });
      const cairnTile = this.ensureDryGround(sq, x0 + 26, z0 + 44);
      this.addProp(sq, { key: `cairn_${cx}_${cz}`, kind: 'cairn', subKind: 'cairn', label: 'Mountain cairn (Offer flint)', tx: x0 + 26, tz: z0 + 44, step: cairnTile.step, blocksMove: true });
    } else if (this.kind === 'desert') {
      const ruinTile = this.ensureDryGround(sq, x0 + 45, z0 + 45);
      this.addProp(sq, { key: `ruin_${cx}_${cz}`, kind: 'desert_ruin', subKind: 'desert_ruin', label: 'Desert ruin & scroll', tx: x0 + 45, tz: z0 + 45, step: ruinTile.step, blocksMove: true });
    } else if (this.kind === 'volcanic') {
      const forgeTile = this.ensureDryGround(sq, x0 + 44, z0 + 26);
      this.addProp(sq, { key: `forge_${cx}_${cz}`, kind: 'old_forge', subKind: 'old_forge', label: 'The old forge (Heat weapon)', tx: x0 + 44, tz: z0 + 26, step: forgeTile.step, blocksMove: true });
    } else if (this.kind === 'moon') {
      const probeTile = this.ensureDryGround(sq, x0 + 46, z0 + 40);
      this.addProp(sq, { key: `probe_${cx}_${cz}`, kind: 'searchable', subKind: 'crashed_probe', label: 'Crashed probe', tx: x0 + 46, tz: z0 + 40, step: probeTile.step, blocksMove: true });
    }
  }

  private populateChestsAndGlints(sq: GeneratedSquare, cx: number, cz: number, rng: SeededRng, glintMax: number, chestMax: number): void {
    const x0 = cx * SQUARE_SIZE;
    const z0 = cz * SQUARE_SIZE;

    let glints = 0;
    for (let tries = 0; tries < 90 && glints < glintMax; tries++) {
      const tx = x0 + rng.int(4, SQUARE_SIZE - 5);
      const tz = z0 + rng.int(4, SQUARE_SIZE - 5);
      const t = sq.tiles.get(tileKey(tx, tz));
      if (t && !t.propKey && !t.isBuildingRoof && isSurfaceDiggable(t.surface, t.isSlope, t.isStair)) {
        this.addProp(sq, { key: `glint_${tx}_${tz}`, kind: 'glint', subKind: 'glint', label: 'Glinting ground', tx, tz, step: t.step });
        glints++;
      }
    }

    let chests = 0;
    for (let tries = 0; tries < 60 && chests < chestMax; tries++) {
      const tx = x0 + rng.int(5, SQUARE_SIZE - 6);
      const tz = z0 + rng.int(5, SQUARE_SIZE - 6);
      const t = sq.tiles.get(tileKey(tx, tz));
      if (t && !t.propKey && !t.isBuildingRoof && t.surface !== 'deep_water' && t.surface !== 'lava' && t.surface !== 'road') {
        this.addProp(sq, { key: `chest_${cx}_${cz}_${chests}`, kind: 'chest', subKind: 'chest', label: 'Chest', tx, tz, step: t.step, blocksMove: true });
        chests++;
      }
    }
  }

  private populateFloraAndRocks(sq: GeneratedSquare, cx: number, cz: number, x0: number, z0: number, rng: SeededRng): void {
    for (let i = 0; i < 68; i++) {
      const tx = x0 + rng.int(2, SQUARE_SIZE - 3);
      const tz = z0 + rng.int(2, SQUARE_SIZE - 3);
      if (cx === 0 && cz === 0 && Math.hypot(tx, tz) < 5) continue;
      const t = sq.tiles.get(tileKey(tx, tz));
      if (!t || t.propKey || t.isSlope || t.isStair || t.surface === 'deep_water' || t.surface === 'shallow_water' || t.surface === 'lava' || t.surface === 'bridge') {
        continue;
      }

      const roll = rng.next();
      if (roll < 0.34) {
        // Trees / tall flora
        const treeSpec = this.pickTreeForWorld(rng);
        this.addProp(sq, {
          key: `tree_${tx}_${tz}`,
          kind: treeSpec.fruitId ? 'fruit_tree' : treeSpec.flowerId ? 'flower_plant' : 'tree',
          subKind: treeSpec.sub,
          label: treeSpec.label,
          tx,
          tz,
          step: t.step,
          blocksMove: true,
          canFell: treeSpec.canFell,
          fruitId: treeSpec.fruitId,
          flowerId: treeSpec.flowerId
        });
      } else if (roll < 0.56) {
        // Fruit bush or flower bush
        const bushSpec = this.pickBushForWorld(rng);
        this.addProp(sq, {
          key: `bush_${tx}_${tz}`,
          kind: bushSpec.fruitId ? 'fruit_tree' : 'flower_plant',
          subKind: bushSpec.sub,
          label: bushSpec.label,
          tx,
          tz,
          step: t.step,
          jumpable: true,
          fruitId: bushSpec.fruitId,
          flowerId: bushSpec.flowerId
        });
      } else if (roll < 0.74) {
        // Breakable rock / crystal / obsidian shard / meteorite
        const isCrystal = this.kind === 'mountains' || this.kind === 'volcanic' || this.kind === 'moon' || this.kind === 'alien_spires';
        this.addProp(sq, {
          key: `rock_${tx}_${tz}`,
          kind: isCrystal && rng.chance(0.55) ? 'crystal_node' : 'rock_node',
          subKind: this.kind === 'volcanic' ? 'obsidian_shard' : this.kind === 'moon' ? 'moon_crystal' : 'rock',
          label: this.kind === 'volcanic' ? 'Obsidian shard' : isCrystal ? 'Crystal cluster' : 'Mossy rock',
          tx,
          tz,
          step: t.step,
          blocksMove: true
        });
      } else if (roll < 0.85) {
        // Searchable wild object: hollow log, giant ribs, meteorite
        const sSub = this.kind === 'desert' ? 'giant_rib' : this.kind === 'moon' ? 'meteorite' : 'hollow_log';
        const sLabel = sSub === 'giant_rib' ? 'Giant ribs' : sSub === 'meteorite' ? 'Fallen meteorite' : 'Hollow log';
        this.addProp(sq, {
          key: `search_${tx}_${tz}`,
          kind: 'searchable',
          subKind: sSub,
          label: sLabel,
          tx,
          tz,
          step: t.step,
          jumpable: true
        });
      } else {
        // Jumpable low rock, bush or log
        this.addProp(sq, {
          key: `low_${tx}_${tz}`,
          kind: 'low_obstacle',
          subKind: 'low_bush',
          label: 'Low bush',
          tx,
          tz,
          step: t.step,
          jumpable: true
        });
      }
    }
  }

  private pickTreeForWorld(rng: SeededRng): { sub: string; label: string; canFell: boolean; fruitId?: string; flowerId?: string } {
    switch (this.kind) {
      case 'plain':
        return rng.pick([
          { sub: 'oak', label: 'Oak tree', canFell: true },
          { sub: 'birch', label: 'Birch tree', canFell: true },
          { sub: 'pine', label: 'Pine tree', canFell: true },
          { sub: 'apple', label: 'Apple tree', canFell: true, fruitId: 'apple' },
          { sub: 'blossom', label: 'Blossom tree', canFell: true, flowerId: 'flower_petals' }
        ]);
      case 'mountains':
        return rng.pick([
          { sub: 'snow_pine', label: 'Snowy pine', canFell: true },
          { sub: 'larch', label: 'Larch tree', canFell: true },
          { sub: 'rowan', label: 'Rowan tree', canFell: true, fruitId: 'rowan_berries' }
        ]);
      case 'desert':
        return rng.pick([
          { sub: 'cactus', label: 'Tall cactus', canFell: false, flowerId: 'desert_blossom' },
          { sub: 'acacia', label: 'Acacia tree', canFell: true },
          { sub: 'date_palm', label: 'Date palm', canFell: true, fruitId: 'dates' },
          { sub: 'coconut_palm', label: 'Coconut palm', canFell: true, fruitId: 'coconut' }
        ]);
      case 'volcanic':
        return rng.pick([
          { sub: 'flame_tree', label: 'Flame tree', canFell: true },
          { sub: 'ember_pine', label: 'Ember pine', canFell: true },
          { sub: 'ash_tree', label: 'Ash tree', canFell: true, flowerId: 'ember_buds' }
        ]);
      case 'moon':
        return rng.pick([
          { sub: 'silver_tree', label: 'Silver tree', canFell: true },
          { sub: 'lantern_tree', label: 'Lantern tree', canFell: true, fruitId: 'lantern_fruit' }
        ]);
      case 'alien_caps':
        return rng.pick([
          { sub: 'giant_mushroom', label: 'Giant mushroom', canFell: true },
          { sub: 'bubble_tree', label: 'Bubble tree', canFell: true, fruitId: 'sun_bubbles' }
        ]);
      case 'alien_spires':
        return rng.pick([
          { sub: 'crystal_spire', label: 'Crystal spire', canFell: false },
          { sub: 'coral_tree', label: 'Coral tree', canFell: true, flowerId: 'coral_blossom' },
          { sub: 'fan_tree', label: 'Fan tree', canFell: true }
        ]);
      case 'alien_machines':
        return rng.pick([
          { sub: 'wire_tree', label: 'Wire tree', canFell: false },
          { sub: 'bubble_tree', label: 'Tendril pylon', canFell: false, fruitId: 'sun_bubbles' }
        ]);
      default:
        return { sub: 'oak', label: 'Oak tree', canFell: true };
    }
  }

  private pickBushForWorld(rng: SeededRng): { sub: string; label: string; fruitId?: string; flowerId?: string } {
    switch (this.kind) {
      case 'plain':
        return rng.chance(0.55)
          ? { sub: 'berry_bush', label: 'Berry bush', fruitId: 'red_berries' }
          : { sub: 'wildflowers', label: 'Wildflowers', flowerId: 'flower_petals' };
      case 'mountains':
        return rng.pick([
          { sub: 'juniper', label: 'Juniper bush', fruitId: 'juniper_berries' },
          { sub: 'holly', label: 'Holly bush', flowerId: 'holly_berries' },
          { sub: 'heather', label: 'Heather', flowerId: 'flower_petals' }
        ]);
      case 'desert':
        return rng.chance(0.55)
          ? { sub: 'prickly_pear', label: 'Prickly pear cactus', fruitId: 'prickly_pears' }
          : { sub: 'desert_flower', label: 'Flowering desert bush', flowerId: 'desert_blossom' };
      case 'volcanic':
        return rng.chance(0.55)
          ? { sub: 'ember_bush', label: 'Ember bush', fruitId: 'fire_peppers' }
          : { sub: 'cinder_bush', label: 'Cinder bush', flowerId: 'ember_buds' };
      case 'moon':
        return rng.chance(0.5)
          ? { sub: 'moon_vine', label: 'Moon melon vine', fruitId: 'moon_melon' }
          : { sub: 'puffball', label: 'Silver puffball', flowerId: 'moon_blossom' };
      default:
        return rng.chance(0.5)
          ? { sub: 'alien_bush', label: 'Bubble bush', fruitId: 'bubble_fruit' }
          : { sub: 'spore_pod', label: 'Spore pod', flowerId: 'coral_blossom' };
    }
  }
}
