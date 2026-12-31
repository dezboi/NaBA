import * as THREE from 'three';
import { ANIMAL_MAP, KAIWAN_DEF, MONSTERS, PEACEFUL_ANIMALS } from '../data/creatures';
import { DIG_TOOL_MAP, POTION_MAP, WEAPON_MAP } from '../data/equipment';
import { FOODS, POWERUP_MAP, RESOURCES, TREASURES } from '../data/items';
import {
  AnimalDef,
  KeptWorldState,
  MonsterDef,
  PortalBagCategory,
  PowerUpId,
  RecipeWorldReq,
  SaveGameData,
  WorldKind
} from '../data/types';
import { sfx } from '../engine/AudioFX';
import { VFXManager } from '../engine/VFXManager';
import {
  buildAnimalMesh,
  buildKaiwanMesh,
  buildMorganRig,
  buildMonsterMesh,
  MorganRig
} from '../entities/ModelFactory';
import {
  isSurfaceDiggable,
  STEP_HEIGHT,
  TileData,
  WorldGenerator,
  WorldProp
} from '../world/WorldGenerator';
import { WORLD_LABELS, WORLD_SKY_COLORS, WorldRenderer } from '../world/WorldRenderer';
import {
  addToPack,
  addTreasure,
  ALL_PORTAL_CATEGORIES,
  awardPotionScroll,
  awardScrapOfPaper,
  emptyWorldDiff,
  getCountInPack,
  getItemDisplayName,
  removeFromPack,
  saveGameToStorage,
  worldToCategory
} from './SaveManager';
import { generateSkyscraperFloorOrder } from '../world/WorldGenerator';

export interface ContextAction {
  label: string;
  icon: string;
  kind:
    | 'prop'
    | 'chop'
    | 'break_rock'
    | 'pick'
    | 'climb_pcad'
    | 'fish_cast'
    | 'fish_reel'
    | 'feed_animal'
    | 'furniture';
  prop?: WorldProp;
  animalUid?: string;
  furnitureUid?: string;
}

export interface EngineUICallbacks {
  onToast: (msg: string, color?: string) => void;
  onOpenModal: (modalKind: string, payload?: unknown) => void;
  onConfirmNewWorld: (loseWorldName: string, loseBag: boolean, onConfirm: () => void) => void;
  onWinKaiwan: () => void;
  onHudDirty: () => void;
}

interface ActiveMonster {
  uid: string;
  def: MonsterDef;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  hitAggro: boolean;
  aiState: 'idle' | 'chase' | 'windup' | 'act' | 'cooldown' | 'burrowed';
  aiTimer: number;
  dirX: number;
  dirZ: number;
  slowTimer: number;
  burnTimer: number;
  burnTick: number;
  bleedTimer: number;
  glueTimer: number;
  freezeTimer: number;
  telegraphLine?: THREE.Mesh;
}

interface ActiveAnimal {
  uid: string;
  def: AnimalDef;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  timer: number;
  leadingTo?: { tx: number; tz: number };
}

interface GroundDrop {
  uid: string;
  kind: 'resource' | 'food' | 'treasure' | 'powerup' | 'weapon';
  id: string;
  count: number;
  x: number;
  y: number;
  z: number;
  age: number;
  mesh: THREE.Object3D;
}

interface Projectile {
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  maxDist: number;
  traveled: number;
  pierce?: boolean;
  splash?: boolean;
  slow?: boolean;
  burn?: boolean;
  homing?: boolean;
  barbed?: boolean;
  sticky?: boolean;
  hitSet: Set<string>;
  mesh: THREE.Object3D;
}

interface ShockRing {
  x: number;
  y: number;
  z: number;
  radius: number;
  maxRadius: number;
  speed: number;
  damage: number;
  hitPlayer: boolean;
  mesh: THREE.Mesh;
}

interface FallingShardMark {
  x: number;
  y: number;
  z: number;
  timer: number;
  damage: number;
  mesh: THREE.Mesh;
}

export class GameEngine {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.OrthographicCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly worldRenderer = new WorldRenderer();
  readonly vfx = new VFXManager();
  private sunLight!: THREE.DirectionalLight;
  private callbacks: EngineUICallbacks;

  save: SaveGameData;
  worldGen!: WorldGenerator;

  // Camera & View (0 = North at top, 1 = East, 2 = South, 3 = West)
  viewQuarter = 0;
  private currentCamAngle = Math.PI / 4;
  private baseFrustum = 7.6;

  // Morgan state
  morgan!: MorganRig;
  px = 0;
  py = 0.84;
  pz = 0;
  vy = 0;
  facingAngle = 0; // 0 = +Z (South), Math.PI = -Z (North)
  onGround = true;
  private walkPhase = 0;
  private swingAnim = 0;
  private attackCooldown = 0;
  private swingCounter = 0; // for Keen edge
  private invulnTimer = 0;
  private shieldBeltTimer = 0;
  private medPackTimer = 0;
  private campfireHealTimer = 0;
  private lavaTouchCooldown = 0;
  private playerSlowTimer = 0;
  isRestingOnSeat = false;
  restingLabel = '';
  private climbAnim?: {
    t: number;
    dur: number;
    sx: number;
    sy: number;
    sz: number;
    ex: number;
    ey: number;
    ez: number;
  };

  // Input state
  moveInput = { x: 0, y: 0 }; // screen-space (-1..1)
  holdingAttack = false;
  holdingDig = false;
  holdingAction = false;
  private chargeHoldTime = 0;

  // Digging / Chopping / Rock breaking progress
  private digTargetKey = '';
  private digStrikesDone = 0;
  private digCooldown = 0;
  private chopProgress: Record<string, number> = {};
  private rockProgress: Record<string, number> = {};
  private actionCooldown = 0;

  // Fishing state
  fishingState?: {
    active: boolean;
    biteWindow: number;
    waitTimer: number;
    floatMesh: THREE.Object3D;
  };

  // Active Power-ups (remaining seconds)
  activeBuffs: Partial<Record<PowerUpId, number>> = {};

  // Friendly Dog state
  private dogMesh?: THREE.Group;
  private dogTarget?: { tx: number; tz: number };
  private dogFindsLeft = 0;
  private dogSniffTimer = 0;

  // Entities
  private entityGroup = new THREE.Group();
  private monsters: ActiveMonster[] = [];
  private animals: ActiveAnimal[] = [];
  private drops: GroundDrop[] = [];
  private projectiles: Projectile[] = [];
  private shockRings: ShockRing[] = [];
  private fallingShards: FallingShardMark[] = [];
  private bagMesh?: THREE.Group;
  private pointerArrow: THREE.Mesh;

  private spawnTimer = 4;
  private toughSpawnCooldown = 32;
  private autoSaveTimer = 0;
  paused = false;

  // Kaiwan Boss State
  kaiwan?: {
    awake: boolean;
    hp: number;
    maxHp: number;
    phase: 1 | 2 | 3;
    x: number;
    y: number;
    z: number;
    state: 'idle' | 'slam_wind' | 'charge_wind' | 'charge_run' | 'shards_wind' | 'sky_wind' | 'rest';
    timer: number;
    dirX: number;
    dirZ: number;
    burnTimer: number;
    burnTick: number;
    outOfArenaTimer: number;
    rig: { root: THREE.Group; ring: THREE.Mesh; chains: THREE.Group };
  };

  currentContextAction: ContextAction | null = null;

  constructor(container: HTMLElement, save: SaveGameData, callbacks: EngineUICallbacks) {
    this.save = save;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.OrthographicCamera(
      -this.baseFrustum * aspect,
      this.baseFrustum * aspect,
      this.baseFrustum,
      -this.baseFrustum,
      -120,
      220
    );

    // 3-Point Toy-Diorama Storybook Lighting + Soft Shadows
    const hemi = new THREE.HemisphereLight(0xfff9eb, 0x3b4d66, 0.86);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 1.52);
    this.sunLight.position.set(16, 28, 14);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -14;
    this.sunLight.shadow.camera.right = 14;
    this.sunLight.shadow.camera.top = 14;
    this.sunLight.shadow.camera.bottom = -14;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.024;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.46);
    rimLight.position.set(-18, 16, -16);
    this.scene.add(rimLight);

    this.scene.add(this.worldRenderer.root);
    this.scene.add(this.entityGroup);
    this.scene.add(this.vfx.root);

    // Pointer arrow around Morgan (for Dropped Bag, Treasure Finder, or Treasure Scan)
    this.pointerArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.55, 6),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    this.pointerArrow.rotation.x = Math.PI / 2;
    this.pointerArrow.visible = false;
    this.scene.add(this.pointerArrow);

    this.rebuildMorganModel();
    this.loadCurrentLocation();
    this.handleResize(container.clientWidth, container.clientHeight);
  }

  handleResize(w: number, h: number): void {
    this.renderer.setSize(w, h);
    this.updateProjection();
  }

  updateProjection(): void {
    const size = this.renderer.getSize(new THREE.Vector2());
    const aspect = size.x / Math.max(1, size.y);
    const f = this.baseFrustum / Math.max(0.66, Math.min(2.0, this.save.zoom));
    this.camera.left = -f * aspect;
    this.camera.right = f * aspect;
    this.camera.top = f;
    this.camera.bottom = -f;
    this.camera.updateProjectionMatrix();
  }

  setZoom(nextZoom: number): void {
    this.save.zoom = Math.max(0.67, Math.min(2.0, nextZoom));
    this.updateProjection();
    saveGameToStorage(this.save);
  }

  turnView(delta: 1 | -1): void {
    this.viewQuarter = (this.viewQuarter + delta + 4) % 4;
    this.callbacks.onHudDirty();
  }

  rebuildMorganModel(): void {
    if (this.morgan) {
      this.scene.remove(this.morgan.root);
    }
    const sock = this.save.weaponSockets[this.save.equippedWeapon];
    const ironFists = this.save.equippedAbility === 'iron_fists';
    const glowing = (this.activeBuffs.glowing_weapon ?? 0) > 0;
    this.morgan = buildMorganRig(
      this.save.appearance,
      this.save.equippedWeapon,
      sock?.gemId,
      ironFists,
      glowing
    );
    this.morgan.root.position.set(this.px, this.py, this.pz);
    this.morgan.root.rotation.y = this.facingAngle;
    this.scene.add(this.morgan.root);
  }

  getActiveWorldKind(): WorldKind {
    if (this.save.currentLocation === 'home') return 'home';
    if (this.save.currentLocation === 'saturn') return 'saturn';
    if (this.save.currentLocation === 'secret_store') return 'secret_store';
    return this.save.keptWorlds[this.save.activeWorldUid]?.kind ?? 'plain';
  }

  getActiveDiff() {
    if (this.save.currentLocation !== 'world') return emptyWorldDiff();
    return this.save.keptWorlds[this.save.activeWorldUid].diff;
  }

  loadCurrentLocation(): void {
    this.clearEntities();
    this.worldRenderer.clearAll();
    this.isRestingOnSeat = false;
    this.cancelFishing();

    const loc = this.save.currentLocation;
    if (loc === 'home') {
      this.worldGen = new WorldGenerator('home', 777);
      this.px = 0;
      this.pz = 3;
      const t = this.worldGen.getTile(0, 3);
      this.py = ((t?.step ?? 2) + 1) * STEP_HEIGHT;
      this.worldRenderer.renderHomeFurniture(this.save.placedFurniture);
    } else if (loc === 'secret_store') {
      this.worldGen = new WorldGenerator('secret_store', 888);
      this.px = 0;
      this.pz = 3;
      this.py = 2 * STEP_HEIGHT;
    } else if (loc === 'saturn') {
      this.worldGen = new WorldGenerator('saturn', 999);
      this.px = 0;
      this.pz = 16;
      this.py = 3 * STEP_HEIGHT;
      this.spawnKaiwan();
    } else {
      const kw = this.save.keptWorlds[this.save.activeWorldUid];
      const other = this.save.otherWorldUid ? this.save.keptWorlds[this.save.otherWorldUid] : undefined;
      this.worldGen = new WorldGenerator(kw.kind, kw.seed, {
        floorOrder: kw.floorOrder,
        currentFloor: kw.currentFloor ?? 1,
        hasBackPortal: Boolean(other),
        backPortalLabel: other ? WORLD_LABELS[other.kind] : 'Previous world'
      });
      this.px = kw.playerPos.x;
      this.pz = kw.playerPos.z;
      const t = this.worldGen.getTile(Math.round(this.px), Math.round(this.pz), kw.diff);
      this.py = ((t?.step ?? 1) + 1) * STEP_HEIGHT - (t?.dug ? 0.16 : 0);
      this.rebuildBagMesh();
    }

    const kind = this.getActiveWorldKind();
    const skyCol = WORLD_SKY_COLORS[kind];
    this.scene.background = new THREE.Color(skyCol);
    this.scene.fog = new THREE.FogExp2(skyCol, 0.0085);
    this.worldRenderer.setupBackdrop(kind);
    this.vfx.clear();
    this.vfx.setupAmbientParticles(kind);
    this.refreshChunks();
    this.vy = 0;
    this.onGround = true;
    this.spawnTimer = 3.5;
    this.callbacks.onHudDirty();
  }

  private refreshChunks(): void {
    const hasParcel =
      this.save.currentLocation === 'home' &&
      this.save.pendingDeliveries.length > 0 &&
      this.save.hasLeftHomeSinceOrder;
    this.worldRenderer.updateVisibleChunks(
      this.worldGen,
      this.px,
      this.pz,
      this.getActiveDiff(),
      this.save.playTimeSec,
      hasParcel
    );
  }

  private clearEntities(): void {
    this.entityGroup.clear();
    this.monsters = [];
    this.animals = [];
    this.drops = [];
    this.projectiles = [];
    this.shockRings = [];
    this.fallingShards = [];
    this.kaiwan = undefined;
    this.bagMesh = undefined;
    this.dogMesh = undefined;
  }

  // ==================== HOME REMOTE & PORTALS & LIT CANDLE ====================

  pressRemote(): void {
    if (this.kaiwan?.awake) {
      this.callbacks.onToast('The remote does nothing while Kaiwan is awake!', '#ef4444');
      return;
    }
    if (this.save.currentLocation === 'home') {
      // Return back where we were!
      if (this.save.returnToWorldPos?.fromSecretStore) {
        this.save.currentLocation = 'secret_store';
      } else if (this.save.currentLocation === 'home') {
        this.save.currentLocation = 'world';
        const kw = this.save.keptWorlds[this.save.activeWorldUid];
        if (this.save.returnToWorldPos && kw) {
          kw.playerPos = {
            x: this.save.returnToWorldPos.x,
            y: this.save.returnToWorldPos.y,
            z: this.save.returnToWorldPos.z
          };
          if (this.save.returnToWorldPos.floor) kw.currentFloor = this.save.returnToWorldPos.floor;
        }
      }
      if (this.save.pendingDeliveries.length > 0) {
        this.save.hasLeftHomeSinceOrder = true;
      }
      sfx.chime();
      this.loadCurrentLocation();
      this.callbacks.onToast(`Returned to ${WORLD_LABELS[this.getActiveWorldKind()]}`, '#38bdf8');
    } else {
      if (this.save.currentLocation === 'world') {
        const kw = this.save.keptWorlds[this.save.activeWorldUid];
        if (kw) {
          kw.playerPos = { x: this.px, y: this.py, z: this.pz };
        }
      }
      this.save.returnToWorldPos = {
        x: this.px,
        y: this.py,
        z: this.pz,
        floor: this.worldGen.currentFloor,
        fromSecretStore: this.save.currentLocation === 'secret_store'
      };
      this.save.currentLocation = 'home';
      sfx.chime();
      this.loadCurrentLocation();
      this.callbacks.onToast('Welcome home!', '#4ade80');
    }
    saveGameToStorage(this.save);
  }

  useLitCandle(): void {
    if (!this.save.hasLitCandle) return;
    if (this.save.currentLocation === 'saturn') {
      this.callbacks.onToast('You are already on Saturn!', '#c084fc');
      return;
    }
    if (this.save.currentLocation === 'world') {
      const kw = this.save.keptWorlds[this.save.activeWorldUid];
      if (kw) kw.playerPos = { x: this.px, y: this.py, z: this.pz };
    }
    this.save.currentLocation = 'saturn';
    sfx.chime();
    this.loadCurrentLocation();
    this.callbacks.onToast('The lit candle carries you to the Prison Planet of Saturn...', '#c084fc');
    saveGameToStorage(this.save);
  }

  drinkQuickTonic(): void {
    const hasRoot = getCountInPack(this.save, 'root_tonic') > 0;
    const hasTea = getCountInPack(this.save, 'petal_tea') > 0;
    const id = hasRoot ? 'root_tonic' : hasTea ? 'petal_tea' : null;
    if (!id) {
      this.callbacks.onToast('No root tonic or petal tea in your pack!', '#f97316');
      return;
    }
    this.usePotionFromPack(id);
  }

  usePotionFromPack(potionId: string): void {
    const def = POTION_MAP.get(potionId);
    if (!def) return;
    if (potionId === 'heart_potion' && this.save.maxHearts >= 10) {
      this.callbacks.onToast('You already have the maximum 10 hearts!', '#facc15');
      return;
    }
    if (!removeFromPack(this.save, potionId, 1)) return;
    sfx.heal();
    switch (potionId) {
      case 'root_tonic':
        this.healPlayer(3);
        this.callbacks.onToast('Drank Root tonic (+3 hearts)', '#4ade80');
        break;
      case 'petal_tea':
        this.healPlayer(5);
        this.callbacks.onToast('Drank Petal tea (+5 hearts)', '#fb7185');
        break;
      case 'heart_potion':
        this.save.maxHearts = Math.min(10, this.save.maxHearts + 1);
        this.save.hearts = this.save.maxHearts;
        this.callbacks.onToast(`Max hearts raised to ${this.save.maxHearts}!`, '#ef4444');
        break;
      case 'swift_potion':
        this.activeBuffs.swift_feather = 60;
        this.callbacks.onToast('Swift potion: faster walking for 1 minute!', '#38bdf8');
        break;
      case 'lucky_potion':
        this.activeBuffs.lucky_wish = 180;
        this.callbacks.onToast('Lucky potion: better finds for 3 minutes!', '#facc15');
        break;
      case 'mighty_potion':
        this.activeBuffs.mighty_berry = 60;
        this.callbacks.onToast('Mighty potion: double hit damage for 1 minute!', '#f43f5e');
        break;
      case 'holly_potion':
        this.activeBuffs.guard_stone = 20;
        this.callbacks.onToast('Holly potion: invulnerable for 20 seconds!', '#dc2626');
        break;
      case 'sun_potion':
        this.activeBuffs.sunshine = 120;
        this.callbacks.onToast('Sun potion: sunshine healing for 2 minutes!', '#fde047');
        break;
      case 'ember_potion':
        this.activeBuffs.glowing_weapon = 180;
        this.rebuildMorganModel();
        this.callbacks.onToast('Ember potion: glowing weapon for 3 minutes!', '#f97316');
        break;
      case 'seeker_potion':
        this.activeBuffs.treasure_scan = 120;
        this.callbacks.onToast('Seeker potion: treasure pointer for 2 minutes!', '#c084fc');
        break;
      case 'bouncy_potion':
        this.activeBuffs.bouncy_feet = 60;
        this.callbacks.onToast('Bouncy potion: high jumps for 1 minute!', '#2dd4bf');
        break;
      case 'hiding_potion':
        this.activeBuffs.hidden = 60;
        this.callbacks.onToast('Hiding potion: hidden from monsters for 1 minute!', '#94a3b8');
        break;
      case 'freezing_potion':
        for (const m of this.monsters) {
          if (Math.hypot(m.x - this.px, m.z - this.pz) < 7) {
            m.freezeTimer = m.def.isTough ? 3 : 6;
          }
        }
        this.callbacks.onToast('Freezing potion froze nearby monsters!', '#67e8f9');
        break;
    }
    this.callbacks.onHudDirty();
  }

  private enterNewPortal(): void {
    const activeKw = this.save.keptWorlds[this.save.activeWorldUid];
    if (activeKw) activeKw.playerPos = { x: this.px, y: this.py, z: this.pz };

    const doTravel = () => {
      // Remove old otherWorldUid if two worlds were kept
      if (this.save.otherWorldUid) {
        const lostUid = this.save.otherWorldUid;
        if (this.save.droppedBag?.worldUid === lostUid) {
          this.save.droppedBag = undefined;
        }
        delete this.save.keptWorlds[lostUid];
      }

      // Draw next world kind from portalDeck (never same category as current world)
      const curCat = worldToCategory(activeKw.kind);
      if (!this.save.portalDeck || this.save.portalDeck.length === 0) {
        this.save.portalDeck = [...ALL_PORTAL_CATEGORIES].sort(() => Math.random() - 0.5);
      }
      let idx = this.save.portalDeck.findIndex((c) => c !== curCat);
      if (idx === -1) {
        this.save.portalDeck = ALL_PORTAL_CATEGORIES.filter((c) => c !== curCat).sort(() => Math.random() - 0.5);
        idx = 0;
      }
      const nextCat: PortalBagCategory = this.save.portalDeck.splice(idx, 1)[0];
      let nextKind: WorldKind;
      if (nextCat === 'alien') {
        const variants: WorldKind[] = ['alien_caps', 'alien_spires', 'alien_machines'];
        nextKind = variants[Math.floor(Math.random() * variants.length)];
      } else {
        nextKind = nextCat;
      }

      const newUid = `world_${Date.now()}`;
      const seed = Math.floor(Math.random() * 0x7fffffff) || 13579;
      const startX = nextKind === 'city' ? 33 : nextKind === 'suburbs' ? 32 : nextKind === 'moonbase' ? 31 : 0;
      const startZ = nextKind === 'city' ? 35 : nextKind === 'suburbs' ? 33 : nextKind === 'moonbase' ? 33 : 0;

      const newWorld: KeptWorldState = {
        uid: newUid,
        kind: nextKind,
        seed,
        floorOrder: generateSkyscraperFloorOrder(seed),
        currentFloor: 1,
        playerPos: { x: startX, y: 0.84, z: startZ },
        safePos: { x: startX, y: 0.84, z: startZ, floor: 1 },
        diff: emptyWorldDiff()
      };

      this.save.otherWorldUid = this.save.activeWorldUid;
      this.save.activeWorldUid = newUid;
      this.save.keptWorlds[newUid] = newWorld;
      if (!this.save.visitedWorlds.includes(nextKind)) {
        this.save.visitedWorlds.push(nextKind);
      }
      if (this.save.pendingDeliveries.length > 0) {
        this.save.hasLeftHomeSinceOrder = true;
      }
      sfx.chime();
      this.loadCurrentLocation();
      this.callbacks.onToast(`Arrived in ${WORLD_LABELS[nextKind]}!`, '#facc15');
      saveGameToStorage(this.save);
    };

    if (this.save.otherWorldUid) {
      const older = this.save.keptWorlds[this.save.otherWorldUid];
      const hasBagThere = this.save.droppedBag?.worldUid === this.save.otherWorldUid;
      this.callbacks.onConfirmNewWorld(WORLD_LABELS[older.kind], hasBagThere, doTravel);
    } else {
      doTravel();
    }
  }

  private enterBackPortal(): void {
    if (this.save.currentLocation === 'saturn') {
      this.save.currentLocation = 'world';
      sfx.chime();
      this.loadCurrentLocation();
      this.callbacks.onToast(`Returned to ${WORLD_LABELS[this.getActiveWorldKind()]}`, '#38bdf8');
      saveGameToStorage(this.save);
      return;
    }
    if (!this.save.otherWorldUid) return;
    const cur = this.save.keptWorlds[this.save.activeWorldUid];
    if (cur) cur.playerPos = { x: this.px, y: this.py, z: this.pz };
    const swap = this.save.activeWorldUid;
    this.save.activeWorldUid = this.save.otherWorldUid;
    this.save.otherWorldUid = swap;
    sfx.chime();
    this.loadCurrentLocation();
    this.callbacks.onToast(`Returned to ${WORLD_LABELS[this.getActiveWorldKind()]}`, '#38bdf8');
    saveGameToStorage(this.save);
  }

  // ==================== MAIN UPDATE LOOP ====================

  update(dt: number): void {
    if (this.paused) return;
    const clampedDt = Math.min(0.05, dt);
    this.save.playTimeSec += clampedDt;

    // Auto-save every 5 seconds
    this.autoSaveTimer += clampedDt;
    if (this.autoSaveTimer >= 5) {
      this.autoSaveTimer = 0;
      if (this.save.currentLocation === 'world') {
        const kw = this.save.keptWorlds[this.save.activeWorldUid];
        if (kw) kw.playerPos = { x: this.px, y: this.py, z: this.pz };
      }
      saveGameToStorage(this.save);
    }

    // Timers & active buffs
    if (this.invulnTimer > 0) this.invulnTimer -= clampedDt;
    if (this.shieldBeltTimer > 0) this.shieldBeltTimer -= clampedDt;
    if (this.playerSlowTimer > 0) this.playerSlowTimer -= clampedDt;
    if (this.lavaTouchCooldown > 0) this.lavaTouchCooldown -= clampedDt;
    if (this.attackCooldown > 0) this.attackCooldown -= clampedDt;
    if (this.digCooldown > 0) this.digCooldown -= clampedDt;
    if (this.actionCooldown > 0) this.actionCooldown -= clampedDt;

    let buffExpired = false;
    for (const k of Object.keys(this.activeBuffs) as PowerUpId[]) {
      const rem = (this.activeBuffs[k] ?? 0) - clampedDt;
      if (rem <= 0) {
        delete this.activeBuffs[k];
        buffExpired = true;
        if (k === 'glowing_weapon') this.rebuildMorganModel();
        if (k === 'friendly_dog' && this.dogMesh) {
          this.entityGroup.remove(this.dogMesh);
          this.dogMesh = undefined;
        }
      } else {
        this.activeBuffs[k] = rem;
      }
    }
    if (buffExpired) this.callbacks.onHudDirty();

    // Medical backpack (+0.5 heart / 12s) & Sunshine (+0.5 heart / 4s)
    if (this.save.ownedGear.includes('medical_backpack')) {
      this.medPackTimer += clampedDt;
      if (this.medPackTimer >= 12) {
        this.medPackTimer = 0;
        this.healPlayer(0.5);
      }
    }
    if ((this.activeBuffs.sunshine ?? 0) > 0) {
      this.campfireHealTimer += clampedDt * 0.175;
      if (this.campfireHealTimer >= 0.7) {
        this.campfireHealTimer = 0;
        this.healPlayer(0.5);
      }
    }

    this.updatePlayerMovement(clampedDt);
    this.updateCampfiresAndResting(clampedDt);
    this.updateContextAndCursor();
    this.updatePlayerActions(clampedDt);
    this.updateFishing(clampedDt);
    this.updateFriendlyDog(clampedDt);
    this.updateMonstersAndSpawning(clampedDt);
    this.updateKaiwan(clampedDt);
    this.updateAnimals(clampedDt);
    this.updateProjectilesAndRings(clampedDt);
    this.updateGroundDrops(clampedDt);
    this.updatePointerArrow();
    this.worldRenderer.updateAnimations(this.save.playTimeSec);
    this.vfx.update(clampedDt, this.px, this.py, this.pz);
    this.updateCamera(clampedDt);

    this.renderer.render(this.scene, this.camera);
  }

  // ==================== MOVEMENT, CLIFFS, JUMPING ====================

  private isCurrentTileLowGravity(): boolean {
    const kind = this.getActiveWorldKind();
    if (kind === 'moon') return true;
    const t = this.worldGen.getTile(Math.round(this.px), Math.round(this.pz), this.getActiveDiff());
    return Boolean(t?.isLowGravity);
  }

  triggerJump(): void {
    if (this.climbAnim) return;
    if (this.isRestingOnSeat) {
      this.isRestingOnSeat = false;
      this.callbacks.onHudDirty();
      return;
    }
    if (!this.onGround) {
      // Mid-air attack abilities are triggered by attack button; jump button only jumps from ground
      return;
    }
    const lowGrav = this.isCurrentTileLowGravity();
    const bouncy = (this.activeBuffs.bouncy_feet ?? 0) > 0;
    const moonBoots = this.save.ownedGear.includes('moon_boots');
    let jumpVel = 4.9; // clears 1 step (0.42) cleanly
    if (moonBoots) jumpVel = 6.5; // clears 2 steps (0.84)
    if (bouncy) jumpVel = 8.4;
    if (lowGrav) jumpVel *= 1.38;
    this.vy = jumpVel;
    this.onGround = false;
    sfx.jump();
  }

  private updatePlayerMovement(dt: number): void {
    // Rope / P-CAD climb tween
    if (this.climbAnim) {
      this.climbAnim.t += dt;
      const p = Math.min(1, this.climbAnim.t / this.climbAnim.dur);
      this.px = this.climbAnim.sx + (this.climbAnim.ex - this.climbAnim.sx) * p;
      this.pz = this.climbAnim.sz + (this.climbAnim.ez - this.climbAnim.sz) * p;
      this.py = this.climbAnim.sy + (this.climbAnim.ey - this.climbAnim.sy) * p + Math.sin(p * Math.PI) * 0.35;
      if (p >= 1) {
        this.climbAnim = undefined;
        this.vy = 0;
        this.onGround = true;
      }
      this.morgan.root.position.set(this.px, this.py, this.pz);
      return;
    }

    const diff = this.getActiveDiff();
    const curTile = this.worldGen.getTile(Math.round(this.px), Math.round(this.pz), diff);
    const curGroundY = curTile ? (curTile.step + 1) * STEP_HEIGHT - (curTile.dug ? 0.16 : 0) : STEP_HEIGHT;

    // Input vector rotated by camera quarter-turn
    // At viewQuarter=0: camera sits at SE (+X, +Z) or directly aligned so North (-Z) is top of screen!
    // Wait: let's make sure at viewQuarter=0, screen Up (moveInput.y < 0) moves straight North (-Z) and screen Right (moveInput.x > 0) moves East (+X)!
    const ix = this.moveInput.x;
    const iy = this.moveInput.y;
    const mag = Math.hypot(ix, iy);

    if (mag > 0.06) {
      if (this.isRestingOnSeat) {
        this.isRestingOnSeat = false;
        this.callbacks.onHudDirty();
      }
      this.cancelFishing();

      const rotAng = -this.viewQuarter * (Math.PI / 2);
      const nx = ix / Math.max(1, mag);
      const ny = iy / Math.max(1, mag);
      const wx = nx * Math.cos(rotAng) - ny * Math.sin(rotAng);
      const wz = nx * Math.sin(rotAng) + ny * Math.cos(rotAng);

      // Base speed: 4.6 tiles/sec per guide!
      let speed = 4.6;
      // Only best speed gear counts!
      if (this.save.ownedGear.includes('roller_skates')) speed *= 1.4;
      else if (this.save.ownedGear.includes('sand_striders')) speed *= 1.28;
      else if (this.save.ownedGear.includes('springy_boots')) speed *= 1.15;

      if ((this.activeBuffs.swift_feather ?? 0) > 0) speed *= 1.33;
      if (this.playerSlowTimer > 0) speed *= 0.55;
      if (curTile?.surface === 'shallow_water' && !this.save.ownedGear.includes('yellow_wellies')) {
        speed *= 0.55;
      }

      const stepDist = speed * dt;
      const candX = this.px + wx * stepDist;
      const candZ = this.pz + wz * stepDist;

      this.facingAngle = Math.atan2(wx, wz);

      if (this.canStepTo(candX, candZ, diff)) {
        this.px = candX;
        this.pz = candZ;
        this.save.stepsWalked += stepDist;
      } else if (this.canStepTo(candX, this.pz, diff)) {
        this.px = candX;
        this.save.stepsWalked += Math.abs(wx * stepDist);
      } else if (this.canStepTo(this.px, candZ, diff)) {
        this.pz = candZ;
        this.save.stepsWalked += Math.abs(wz * stepDist);
      }

      this.walkPhase += stepDist * 3.4;
      this.refreshChunks();
    }

    // Vertical physics (gravity, gliding cloak, spring pads, jump rings)
    const targetTile = this.worldGen.getTile(Math.round(this.px), Math.round(this.pz), diff);
    const targetGroundY = targetTile
      ? (targetTile.step + 1) * STEP_HEIGHT - (targetTile.dug ? 0.16 : 0)
      : curGroundY;

    if (this.py > targetGroundY + 0.03 || !this.onGround) {
      const lowGrav = this.isCurrentTileLowGravity();
      let grav = lowGrav ? 9.5 : 19.5;
      const gliding = this.vy < 0 && this.save.ownedGear.includes('gliding_cloak') && this.py - targetGroundY > 0.7;
      if (gliding) {
        this.vy = Math.max(this.vy - grav * dt, -2.1);
      } else {
        this.vy -= grav * dt;
      }
      this.py += this.vy * dt;
      if (this.py <= targetGroundY) {
        this.py = targetGroundY;
        this.vy = 0;
        this.onGround = true;
      }
    } else {
      this.py = targetGroundY;
      this.vy = 0;
      this.onGround = true;
    }

    // Check Springy pads & Jump rings on current tile
    if (this.onGround && targetTile?.propKey) {
      const prop = this.worldGen.getPropAt(targetTile.tx, targetTile.tz, diff);
      if (
        prop &&
        (prop.kind === 'spring_pad' || prop.kind === 'jump_ring') &&
        prop.targetTx !== undefined &&
        prop.targetTz !== undefined &&
        prop.targetStep !== undefined
      ) {
        sfx.jump();
        this.climbAnim = {
          t: 0,
          dur: 0.52,
          sx: this.px,
          sy: this.py,
          sz: this.pz,
          ex: prop.targetTx,
          ey: (prop.targetStep + 1) * STEP_HEIGHT,
          ez: prop.targetTz
        };
      }
    }

    // Animate Morgan limbs
    this.morgan.root.position.set(this.px, this.py, this.pz);
    this.morgan.root.rotation.y = this.facingAngle;
    const stride = mag > 0.06 && this.onGround ? Math.sin(this.walkPhase) * 0.55 : 0;
    this.morgan.leftLeg.rotation.x = stride;
    this.morgan.rightLeg.rotation.x = -stride;
    this.morgan.leftArm.rotation.x = -stride * 0.7;

    if (this.swingAnim > 0) {
      this.swingAnim = Math.max(0, this.swingAnim - dt * 5.5);
      this.morgan.rightArm.rotation.x = -1.35 + (1 - this.swingAnim) * 1.6;
    } else {
      this.morgan.rightArm.rotation.x = stride * 0.7;
    }
    this.morgan.bodyGroup.position.y = this.isRestingOnSeat ? -0.22 : 0;
  }

  private canStepTo(nx: number, nz: number, diff: ReturnType<GameEngine['getActiveDiff']>): boolean {
    const tx = Math.round(nx);
    const tz = Math.round(nz);
    const dest = this.worldGen.getTile(tx, tz, diff);
    if (!dest || dest.surface === 'void' || dest.surface === 'deep_water') return false;

    if (dest.surface === 'lava') {
      if (this.lavaTouchCooldown <= 0) {
        this.lavaTouchCooldown = 0.85;
        if (!this.save.ownedGear.includes('ember_ward')) {
          this.damagePlayer(0.5, false, true);
          this.callbacks.onToast('Ouch! Lava burns for half a heart!', '#f97316');
        }
      }
      return false;
    }

    // Check blocking props (trees, chests, buildings, stations)
    const prop = this.worldGen.getPropAt(tx, tz, diff);
    if (prop) {
      const felledAt = diff.felledTrees[prop.key];
      const isFelled = felledAt !== undefined && this.save.playTimeSec - felledAt < 1200;
      const isBrokenRock =
        (prop.kind === 'rock_node' || prop.kind === 'crystal_node') && diff.brokenRocks.includes(prop.key);

      if (!isFelled && !isBrokenRock) {
        if (prop.jumpable) {
          // Jumpable bushes, low rocks and logs can be jumped over!
          const tileTop = (dest.step + 1) * STEP_HEIGHT;
          if (this.py < tileTop + 0.24) return false;
        } else if (prop.blocksMove) {
          return false;
        }
      }
    }

    const destTop = (dest.step + 1) * STEP_HEIGHT - (dest.dug ? 0.16 : 0);
    const curTile = this.worldGen.getTile(Math.round(this.px), Math.round(this.pz), diff);
    const curStep = curTile?.step ?? dest.step;
    const stepDiff = dest.step - curStep;

    // Going up
    if (destTop > this.py + 0.15) {
      if ((dest.isSlope || dest.isStair || curTile?.isSlope || curTile?.isStair) && stepDiff <= 1) {
        this.py = destTop;
        return true;
      }
      return false;
    }

    // Dropping down
    const dropSteps = curStep - dest.step;
    const maxDrop = this.isCurrentTileLowGravity() ? 6 : 3;
    if (dropSteps > maxDrop) {
      if (this.save.ownedGear.includes('gliding_cloak')) {
        return true; // float down!
      }
      if (this.save.ownedUtility.includes('rope') && dropSteps >= 2) {
        // Walk over cliff edge -> Rope climbs down safely!
        this.climbAnim = {
          t: 0,
          dur: Math.min(1.1, 0.35 + dropSteps * 0.06),
          sx: this.px,
          sy: this.py,
          sz: this.pz,
          ex: tx,
          ey: destTop,
          ez: tz
        };
        this.callbacks.onToast('Climbed down cliff with Rope', '#b45309');
        return false;
      }
      return false;
    }

    return true;
  }

  // ==================== CAMPFIRES, SAFE SPOTS & RESTING ====================

  private updateCampfiresAndResting(dt: number): void {
    const diff = this.getActiveDiff();
    const ptx = Math.round(this.px);
    const ptz = Math.round(this.pz);

    // Check nearby campfires / fireplace / hot springs within 2.3 tiles
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const prop = this.worldGen.getPropAt(ptx + dx, ptz + dz, diff);
        if (!prop) continue;
        const dist = Math.hypot(prop.tx - this.px, prop.tz - this.pz);
        if (prop.kind === 'campfire' && dist < 2.2) {
          if (!diff.litFires.includes(prop.key) && this.save.currentLocation === 'world') {
            diff.litFires.push(prop.key);
            const kw = this.save.keptWorlds[this.save.activeWorldUid];
            if (kw) {
              kw.safePos = { x: this.px, y: this.py, z: this.pz, floor: this.worldGen.currentFloor };
            }
            this.worldRenderer.rebuildChunkAt(
              this.worldGen,
              prop.tx,
              prop.tz,
              diff,
              this.save.playTimeSec,
              false
            );
            sfx.chime();
            this.callbacks.onToast('Campfire lit! Safe spot saved.', '#f97316');
          }
          // Standing beside lit campfire heals 0.5 heart every 0.7s
          this.campfireHealTimer += dt;
          if (this.campfireHealTimer >= 0.7) {
            this.campfireHealTimer = 0;
            this.healPlayer(0.5);
          }
        } else if (prop.kind === 'home_fireplace' && dist < 2.4) {
          this.campfireHealTimer += dt;
          if (this.campfireHealTimer >= 0.7) {
            this.campfireHealTimer = 0;
            this.healPlayer(0.5);
          }
        } else if (prop.kind === 'hot_spring' && dist < 1.9) {
          // Hot springs give back 0.5 heart every 0.5s
          this.campfireHealTimer += dt * 1.4;
          if (this.campfireHealTimer >= 0.7) {
            this.campfireHealTimer = 0;
            this.healPlayer(0.5);
          }
        }
      }
    }

    if (this.isRestingOnSeat) {
      this.campfireHealTimer += dt * 0.7;
      if (this.campfireHealTimer >= 0.7) {
        this.campfireHealTimer = 0;
        this.healPlayer(0.5);
      }
    }
  }

  healPlayer(amount: number): void {
    if (this.save.hearts >= this.save.maxHearts) return;
    this.save.hearts = Math.min(this.save.maxHearts, Math.round((this.save.hearts + amount) * 4) / 4);
    this.callbacks.onHudDirty();
  }

  damagePlayer(rawDamage: number, isProjectile: boolean, isFireOrLava = false): void {
    if (this.save.currentLocation === 'home' || this.save.currentLocation === 'secret_store') return;
    if (this.climbAnim) return; // Nothing can hurt you while on the rope/P-CAD line!
    if (this.invulnTimer > 0 || (this.activeBuffs.guard_stone ?? 0) > 0) return;

    if (isFireOrLava && this.save.ownedGear.includes('ember_ward')) return;
    if (isProjectile && this.save.ownedGear.includes('sturdy_umbrella')) {
      sfx.swing();
      this.callbacks.onToast('Bounced off Sturdy umbrella!', '#60a5fa');
      return;
    }
    if (this.save.ownedGear.includes('shield_belt') && this.shieldBeltTimer <= 0) {
      this.shieldBeltTimer = 10;
      sfx.chime();
      this.callbacks.onToast('Shield belt absorbed the hit!', '#a855f7');
      return;
    }

    let dmg = rawDamage;
    // Best armour piece counts
    if (this.save.ownedGear.includes('iron_armour')) dmg *= 1 / 3;
    else if (this.save.ownedGear.includes('shell_vest')) dmg *= 0.5;
    // Stone skin halves damage on top of armour!
    if (this.save.equippedAbility === 'stone_skin') dmg *= 0.5;

    dmg = Math.max(0.25, Math.round(dmg * 4) / 4);
    this.save.hearts = Math.max(0, Math.round((this.save.hearts - dmg) * 4) / 4);
    this.invulnTimer = 1.0; // 1 second invulnerability after a hit
    this.isRestingOnSeat = false;
    sfx.hurt();
    this.callbacks.onHudDirty();

    if (this.save.hearts <= 0) {
      this.handlePlayerFall();
    }
  }

  private handlePlayerFall(): void {
    // At zero hearts you fall: wake at last safe spot with full hearts, power-ups stop, loose resources stay in a bag!
    this.activeBuffs = {};
    if (this.dogMesh) {
      this.entityGroup.remove(this.dogMesh);
      this.dogMesh = undefined;
    }
    this.save.hearts = this.save.maxHearts;

    if (this.save.currentLocation === 'saturn') {
      // Reset Kaiwan and return to Saturn landing or active world safe spot
      this.px = 0;
      this.pz = 16;
      this.py = 3 * STEP_HEIGHT;
      if (this.kaiwan) {
        this.kaiwan.awake = false;
        this.kaiwan.hp = this.kaiwan.maxHp;
        this.kaiwan.phase = 1;
        this.kaiwan.rig.chains.visible = true;
      }
      this.callbacks.onToast('You fell before Kaiwan! Woke at the landing crag.', '#ef4444');
      this.callbacks.onHudDirty();
      return;
    }

    const kw = this.save.keptWorlds[this.save.activeWorldUid];
    const looseResources: { id: string; count: number }[] = [];
    for (let i = this.save.pack.length - 1; i >= 0; i--) {
      if (this.save.pack[i].kind === 'resource') {
        looseResources.push({ id: this.save.pack[i].id, count: this.save.pack[i].count });
        this.save.pack.splice(i, 1);
      }
    }
    if (looseResources.length > 0 && kw) {
      // Merge with existing bag if in same world, or drop new bag
      this.save.droppedBag = {
        worldUid: kw.uid,
        x: this.px,
        y: this.py,
        z: this.pz,
        floor: this.worldGen.currentFloor,
        items: looseResources
      };
    }

    if (kw) {
      if (kw.safePos.floor && kw.kind === 'skyscraper') {
        kw.currentFloor = kw.safePos.floor;
        this.worldGen.currentFloor = kw.safePos.floor;
        this.worldRenderer.clearAll();
      }
      this.px = kw.safePos.x;
      this.py = kw.safePos.y;
      this.pz = kw.safePos.z;
    }
    this.rebuildMorganModel();
    this.rebuildBagMesh();
    this.refreshChunks();
    saveGameToStorage(this.save);
    this.callbacks.onToast('You fell! Woke at your safe spot. Touch your bag to recover resources.', '#f97316');
    this.callbacks.onHudDirty();
  }

  private rebuildBagMesh(): void {
    if (this.bagMesh) {
      this.entityGroup.remove(this.bagMesh);
      this.bagMesh = undefined;
    }
    const bag = this.save.droppedBag;
    if (
      !bag ||
      this.save.currentLocation !== 'world' ||
      bag.worldUid !== this.save.activeWorldUid ||
      (bag.floor && bag.floor !== this.worldGen.currentFloor)
    ) {
      return;
    }
    const g = new THREE.Group();
    const sack = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0xd97706 })
    );
    sack.position.y = 0.32;
    const knot = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.22, 6),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 })
    );
    knot.position.y = 0.68;
    g.add(sack, knot);
    g.position.set(bag.x, bag.y, bag.z);
    this.bagMesh = g;
    this.entityGroup.add(g);
  }

  // ==================== TARGET TILE, DIGGING & CONTEXTUAL GREEN BUTTON ====================

  private getFrontTileCoords(): { tx: number; tz: number } {
    const fx = Math.sin(this.facingAngle);
    const fz = Math.cos(this.facingAngle);
    return {
      tx: Math.round(this.px + fx * 1.05),
      tz: Math.round(this.pz + fz * 1.05)
    };
  }

  private updateContextAndCursor(): void {
    const diff = this.getActiveDiff();
    const front = this.getFrontTileCoords();
    const ft = this.worldGen.getTile(front.tx, front.tz, diff);
    if (
      ft &&
      this.save.currentLocation === 'world' &&
      !ft.dug &&
      !ft.isBuildingRoof &&
      isSurfaceDiggable(ft.surface, ft.isSlope, ft.isStair)
    ) {
      const topY = (ft.step + 1) * STEP_HEIGHT;
      this.worldRenderer.digCursor.position.set(ft.tx, topY + 0.04, ft.tz);
      this.worldRenderer.digCursor.visible = true;
    } else {
      this.worldRenderer.digCursor.visible = false;
    }

    // Determine best Green Button contextual action (`C`)
    const prevLabel = this.currentContextAction?.label ?? '';
    this.currentContextAction = this.computeContextAction(diff, front, ft);
    if ((this.currentContextAction?.label ?? '') !== prevLabel) {
      this.callbacks.onHudDirty();
    }
  }

  private computeContextAction(
    diff: ReturnType<GameEngine['getActiveDiff']>,
    front: { tx: number; tz: number },
    frontTile?: TileData
  ): ContextAction | null {
    // 1. If actively fishing, show Reel in!
    if (this.fishingState?.active) {
      return {
        label: this.fishingState.biteWindow > 0 ? 'Reel in NOW!' : 'Reel in',
        icon: '🎣',
        kind: 'fish_reel'
      };
    }

    // 2. At Home: check placed furniture directly in front first
    if (this.save.currentLocation === 'home') {
      const furn = this.save.placedFurniture.find(
        (f) => Math.hypot(f.x - front.tx, f.z - front.tz) < 0.9
      );
      if (furn) {
        return { label: 'Turn / Pick up furniture', icon: '🪑', kind: 'furniture', furnitureUid: furn.uid };
      }
    }

    // 3. P-CAD Climb facing a land cliff >= 2 steps high!
    if (
      this.save.ownedUtility.includes('pcad') &&
      frontTile &&
      !frontTile.isBuildingRoof &&
      frontTile.surface !== 'void'
    ) {
      const curTile = this.worldGen.getTile(Math.round(this.px), Math.round(this.pz), diff);
      const curStep = curTile?.step ?? 1;
      if (frontTile.step - curStep >= 2 && !frontTile.propKey) {
        return { label: 'Climb cliff (P-CAD)', icon: '🧗', kind: 'climb_pcad' };
      }
    }

    // 4. Friendly wild animal waiting when player carries fruit!
    const hasFruit = this.save.pack.some((s) => s.kind === 'food' && FOODS.find((f) => f.id === s.id)?.cooksPairInto === 'grilled_fruit_skewer');
    if (hasFruit && this.isWild5World()) {
      for (const a of this.animals) {
        if (!a.leadingTo && Math.hypot(a.x - this.px, a.z - this.pz) < 2.2) {
          return { label: `Share fruit with ${a.def.name}`, icon: '🍎', kind: 'feed_animal', animalUid: a.uid };
        }
      }
    }

    // 5. Nearest interactive prop within 1.85 tiles
    const ptx = Math.round(this.px);
    const ptz = Math.round(this.pz);
    let bestProp: WorldProp | undefined;
    let bestDist = 1.95;

    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const prop = this.worldGen.getPropAt(ptx + dx, ptz + dz, diff);
        if (!prop || prop.kind === 'building_block' || prop.kind === 'glint' || prop.kind === 'low_obstacle' || prop.kind === 'sliding_door' || prop.kind === 'spring_pad' || prop.kind === 'jump_ring') {
          continue;
        }
        const d = Math.hypot(prop.tx - this.px, prop.tz - this.pz);
        if (d < bestDist) {
          // Check validity of prop
          if (prop.kind === 'home_parcel' && !(this.save.pendingDeliveries.length > 0 && this.save.hasLeftHomeSinceOrder)) continue;
          if (prop.kind === 'chest' && diff.openedChests.includes(prop.key)) continue;
          if (prop.kind === 'searchable' && diff.usedProps[prop.key]) continue;
          if ((prop.kind === 'rock_node' || prop.kind === 'crystal_node') && diff.brokenRocks.includes(prop.key)) continue;

          if (prop.kind === 'tree' || prop.kind === 'fruit_tree' || prop.kind === 'flower_plant' || prop.kind === 'home_veg_plot') {
            const felledAt = diff.felledTrees[prop.key];
            if (felledAt !== undefined && this.save.playTimeSec - felledAt < 1200) continue;
            const pickedMap = prop.kind === 'home_veg_plot' ? this.save.homeVegPickedAt : diff.pickedPlants;
            const pickedAt = pickedMap[prop.key];
            const hasProduce = (prop.fruitId || prop.flowerId) && (pickedAt === undefined || this.save.playTimeSec - pickedAt >= 600);
            if (!hasProduce && !(prop.canFell && this.getBestOwnedAxe())) continue;
          }
          if ((prop.kind === 'rock_node' || prop.kind === 'crystal_node') && !this.canBreakRocks()) continue;

          bestDist = d;
          bestProp = prop;
        }
      }
    }

    if (bestProp) {
      if (bestProp.kind === 'rock_node' || bestProp.kind === 'crystal_node') {
        return { label: `Break ${bestProp.label}`, icon: '⛏️', kind: 'break_rock', prop: bestProp };
      }
      if (bestProp.kind === 'tree' || bestProp.kind === 'fruit_tree' || bestProp.kind === 'flower_plant' || bestProp.kind === 'home_veg_plot') {
        const pickedMap = bestProp.kind === 'home_veg_plot' ? this.save.homeVegPickedAt : diff.pickedPlants;
        const pickedAt = pickedMap[bestProp.key];
        const hasProduce = (bestProp.fruitId || bestProp.flowerId) && (pickedAt === undefined || this.save.playTimeSec - pickedAt >= 600);
        if (hasProduce) {
          return { label: `Pick ${bestProp.label}`, icon: '🍓', kind: 'pick', prop: bestProp };
        }
        return { label: `Chop ${bestProp.label}`, icon: '🪓', kind: 'chop', prop: bestProp };
      }
      return { label: bestProp.label, icon: '✨', kind: 'prop', prop: bestProp };
    }

    // 6. Facing deep water in Plain, Mountains or Desert with Fishing rod + tackle!
    const wk = this.getActiveWorldKind();
    if (
      (wk === 'plain' || wk === 'mountains' || wk === 'desert') &&
      frontTile?.surface === 'deep_water' &&
      this.save.ownedUtility.includes('fishing_rod') &&
      this.save.ownedUtility.includes('fishing_tackle')
    ) {
      return { label: 'Fish', icon: '🎣', kind: 'fish_cast' };
    }

    return null;
  }

  private getBestOwnedAxe() {
    const order = ['plasma_axe', 'obsidian_axe', 'iron_axe', 'copper_axe', 'flint_axe'];
    for (const id of order) {
      if (this.save.ownedWeapons.includes(id)) return WEAPON_MAP.get(id)!;
    }
    return null;
  }

  private canBreakRocks(): boolean {
    const dt = DIG_TOOL_MAP.get(this.save.equippedDigTool);
    return Boolean(
      dt?.breaksRocksInstant ||
      this.save.ownedDigTools.includes('iron_pick') ||
      this.save.ownedDigTools.includes('star_drill') ||
      this.save.ownedUtility.includes('pickaxe')
    );
  }

  private isWild5World(): boolean {
    const k = this.getActiveWorldKind();
    return k === 'plain' || k === 'mountains' || k === 'desert' || k === 'volcanic' || k === 'moon';
  }

  private updatePlayerActions(dt: number): void {
    // Charged shot charging indicator
    const wDef = WEAPON_MAP.get(this.save.equippedWeapon)!;
    if (this.holdingAttack && wDef.isRanged && this.save.equippedAbility === 'charged_shot') {
      this.chargeHoldTime += dt;
      if (this.morgan.chargeLight) {
        const mat = this.morgan.chargeLight.material as THREE.MeshBasicMaterial;
        mat.color.setHex(this.chargeHoldTime >= 0.85 ? 0xffffff : 0x38bdf8);
      }
    } else {
      if (this.chargeHoldTime >= 0.85 && wDef.isRanged && this.save.equippedAbility === 'charged_shot') {
        this.performAttack(3.5);
      }
      this.chargeHoldTime = 0;
      if (this.morgan.chargeLight) {
        const mat = this.morgan.chargeLight.material as THREE.MeshBasicMaterial;
        mat.color.set(wDef.bladeColor ?? '#38bdf8');
      }
    }

    if (this.holdingAttack && !(wDef.isRanged && this.save.equippedAbility === 'charged_shot')) {
      if (this.attackCooldown <= 0) {
        this.performAttack(1);
      }
    }

    if (this.holdingDig && this.digCooldown <= 0) {
      this.performDigStrike();
    }

    if (this.holdingAction && this.actionCooldown <= 0 && this.currentContextAction) {
      const k = this.currentContextAction.kind;
      if (k === 'chop' || k === 'break_rock') {
        this.triggerContextAction();
      }
    }
  }

  triggerAttackTap(): void {
    const wDef = WEAPON_MAP.get(this.save.equippedWeapon)!;
    if (this.attackCooldown <= 0 && !(wDef.isRanged && this.save.equippedAbility === 'charged_shot' && this.holdingAttack)) {
      this.performAttack(1);
    }
  }

  // ==================== DIGGING, CHOPPING, ROCKS, CHESTS & FISHING ====================

  performDigStrike(): void {
    if (this.save.currentLocation !== 'world') return;
    const diff = this.getActiveDiff();
    const front = this.getFrontTileCoords();
    const ft = this.worldGen.getTile(front.tx, front.tz, diff);
    if (!ft || ft.dug || ft.isBuildingRoof || !isSurfaceDiggable(ft.surface, ft.isSlope, ft.isStair)) {
      return;
    }

    const tool = DIG_TOOL_MAP.get(this.save.equippedDigTool) ?? DIG_TOOL_MAP.get('shovel_pick')!;
    this.digCooldown = 0.28;
    this.swingAnim = 1;
    sfx.dig();
    this.vfx.spawnBurst(ft.tx, (ft.step + 1) * STEP_HEIGHT + 0.12, ft.tz, 0x8b623f, 7, 2.2);

    const key = `${ft.tx},${ft.tz}`;
    if (this.digTargetKey !== key) {
      this.digTargetKey = key;
      this.digStrikesDone = 0;
    }
    this.digStrikesDone++;

    if (this.digStrikesDone >= tool.strikes) {
      this.digStrikesDone = 0;
      ft.dug = true;
      if (!diff.dugTiles.includes(key)) diff.dugTiles.push(key);

      // Clear dog target if we dug near where the dog jumped!
      if (this.dogTarget && Math.hypot(this.dogTarget.tx - ft.tx, this.dogTarget.tz - ft.tz) <= 1.6) {
        this.dogTarget = undefined;
        this.spawnTreasureAndOreAt(ft.tx, ft.tz, (ft.step + 1) * STEP_HEIGHT, true);
      }

      const prop = this.worldGen.getPropAt(ft.tx, ft.tz, diff);
      if (prop?.kind === 'glint' && !diff.dugGlints.includes(key)) {
        diff.dugGlints.push(key);
        this.spawnGlintFinds(ft.tx, ft.tz, (ft.step + 1) * STEP_HEIGHT, tool.id === 'star_drill');
      } else {
        this.spawnOrdinaryDigFinds(ft, tool);
      }

      this.worldRenderer.rebuildChunkAt(this.worldGen, ft.tx, ft.tz, diff, this.save.playTimeSec, false);
    }
  }

  private getWorldResourcePool(kind: WorldKind): { ore: string; gem: string; extras: string[]; worldReq: RecipeWorldReq } {
    switch (kind) {
      case 'mountains':
        return { ore: 'iron_ore', gem: 'ice_crystal', extras: ['flint', 'tough_root'], worldReq: 'mountains' };
      case 'desert':
        return { ore: 'gold_nugget', gem: 'turquoise', extras: ['desert_glass', 'flint', 'tough_root'], worldReq: 'desert' };
      case 'volcanic':
        return { ore: 'obsidian', gem: 'fire_gem', extras: ['sulphur', 'iron_ore', 'flint'], worldReq: 'volcanic' };
      case 'moon':
        return { ore: 'moonsilver', gem: 'starstone', extras: ['moon_ice', 'flint'], worldReq: 'moon' };
      case 'alien_caps':
      case 'alien_spires':
      case 'alien_machines':
        return { ore: 'strange_alloy', gem: 'void_gem', extras: ['old_circuit', 'tough_root'], worldReq: 'alien' };
      case 'city':
        return { ore: 'city_steel', gem: 'ruby', extras: ['nuts_and_bolts', 'tough_root'], worldReq: 'city' };
      case 'suburbs':
        return { ore: 'brass_scrap', gem: 'cats_eye_marble', extras: ['packet_of_seeds', 'tough_root'], worldReq: 'suburbs' };
      case 'moonbase':
        return { ore: 'titanium', gem: 'earthlight_opal', extras: ['spare_fuse', 'moon_ice'], worldReq: 'moonbase' };
      case 'skyscraper':
        return { ore: 'bright_chrome', gem: 'sunset_topaz', extras: ['giant_paperclip', 'tough_root'], worldReq: 'skyscraper' };
      default:
        return { ore: 'copper_nugget', gem: 'amber', extras: ['flint', 'tough_root', 'river_clay'], worldReq: 'plain' };
    }
  }

  private pickWorldTreasure(worldReq: RecipeWorldReq): string {
    const pool = TREASURES.filter((t) => t.world === worldReq);
    if (pool.length === 0) return 'pearl_comb';
    // Weighted by inverse worth ("the dearest are the rarest")
    const weights = pool.map((t) => 1 / Math.pow(t.worth, 1.15));
    const sum = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) return pool[i].id;
    }
    return pool[0].id;
  }

  private spawnGlintFinds(tx: number, tz: number, y: number, isStarDrill: boolean): void {
    const wk = this.getActiveWorldKind();
    const pool = this.getWorldResourcePool(wk);
    const lucky = (this.activeBuffs.lucky_wish ?? 0) > 0;

    // Glinting ground ALWAYS holds a treasure and 1-2 pieces of world's ore, often a gem too!
    this.spawnDrop('treasure', this.pickWorldTreasure(pool.worldReq), 1, tx, y, tz);
    this.spawnDrop('resource', pool.ore, Math.random() < 0.55 || lucky ? 2 : 1, tx, y, tz);
    if (Math.random() < (lucky ? 0.85 : 0.65)) {
      this.spawnDrop('resource', pool.gem, 1, tx, y, tz);
    }

    // Shard of Saturn's ring on the moon! (6 in 100 with first shovel-pick, 9 in 100 with star drill)
    if (wk === 'moon') {
      const chance = isStarDrill ? 0.09 : 0.06 + (lucky ? 0.03 : 0);
      if (Math.random() < chance) {
        this.spawnDrop('resource', 'saturn_shard', 1, tx, y, tz);
        sfx.chime();
        this.callbacks.onToast('You unearthed a Shard of Saturn’s ring!', '#fde047');
      }
    }

    // Now and then Old spear under glinting ground if not owned
    if (!this.save.ownedWeapons.includes('old_spear') && Math.random() < 0.12) {
      this.spawnDrop('weapon', 'old_spear', 1, tx, y, tz);
    }
  }

  private spawnTreasureAndOreAt(tx: number, tz: number, y: number, guaranteed: boolean): void {
    const pool = this.getWorldResourcePool(this.getActiveWorldKind());
    if (guaranteed) {
      this.spawnDrop('treasure', this.pickWorldTreasure(pool.worldReq), 1, tx, y, tz);
      this.spawnDrop('resource', pool.ore, 1, tx, y, tz);
    }
  }

  private spawnOrdinaryDigFinds(ft: TileData, tool: NonNullable<ReturnType<typeof DIG_TOOL_MAP.get>>): void {
    const lucky = (this.activeBuffs.lucky_wish ?? 0) > 0;
    if (Math.random() > tool.findChance + (lucky ? 0.12 : 0)) return;

    const wk = this.getActiveWorldKind();
    const pool = this.getWorldResourcePool(wk);
    const y = (ft.step + 1) * STEP_HEIGHT;
    const count = Math.random() < tool.doubleBonus + (lucky ? 0.15 : 0) ? 2 : 1;

    // Near water -> river clay on plain
    let nearWater = false;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nt = this.worldGen.getTile(ft.tx + dx, ft.tz + dz);
      if (nt?.surface === 'shallow_water' || nt?.surface === 'deep_water') nearWater = true;
    }

    const r = Math.random();
    if (r < 0.04 + tool.gemBonus * 0.35) {
      this.spawnDrop('resource', pool.gem, 1, ft.tx, y, ft.tz);
    } else if (r < 0.42) {
      this.spawnDrop('resource', pool.ore, count, ft.tx, y, ft.tz);
    } else if (nearWater && wk === 'plain' && r < 0.72) {
      this.spawnDrop('resource', 'river_clay', count, ft.tx, y, ft.tz);
    } else if (r < 0.88) {
      const pick = pool.extras[Math.floor(Math.random() * pool.extras.length)];
      this.spawnDrop('resource', pick, count, ft.tx, y, ft.tz);
    } else if (r < 0.95) {
      this.spawnDrop('treasure', 'old_coin', 1, ft.tx, y, ft.tz);
    } else {
      const pups: PowerUpId[] = ['heart', 'swift_feather', 'mighty_berry', 'guard_stone'];
      this.spawnDrop('powerup', pups[Math.floor(Math.random() * pups.length)], 1, ft.tx, y, ft.tz);
    }
  }

  triggerContextAction(): void {
    const act = this.currentContextAction;
    if (!act || this.actionCooldown > 0) return;
    this.actionCooldown = 0.28;
    const diff = this.getActiveDiff();

    if (act.kind === 'climb_pcad') {
      const front = this.getFrontTileCoords();
      const ft = this.worldGen.getTile(front.tx, front.tz, diff);
      if (ft) {
        sfx.jump();
        this.climbAnim = {
          t: 0,
          dur: Math.min(0.95, 0.35 + ft.step * 0.05),
          sx: this.px,
          sy: this.py,
          sz: this.pz,
          ex: ft.tx,
          ey: (ft.step + 1) * STEP_HEIGHT,
          ez: ft.tz
        };
      }
      return;
    }

    if (act.kind === 'furniture' && act.furnitureUid) {
      const idx = this.save.placedFurniture.findIndex((f) => f.uid === act.furnitureUid);
      if (idx >= 0) {
        const item = this.save.placedFurniture[idx];
        if (item.rot < 3) {
          item.rot++;
          this.callbacks.onToast('Turned furniture', '#38bdf8');
        } else {
          this.save.placedFurniture.splice(idx, 1);
          this.save.ownedFurniture[item.defId] = (this.save.ownedFurniture[item.defId] ?? 0) + 1;
          this.callbacks.onToast('Picked up furniture into pack', '#facc15');
        }
        this.worldRenderer.renderHomeFurniture(this.save.placedFurniture);
      }
      return;
    }

    if (act.kind === 'feed_animal' && act.animalUid) {
      const anim = this.animals.find((a) => a.uid === act.animalUid);
      const fruitSlot = this.save.pack.find(
        (s) => s.kind === 'food' && FOODS.find((f) => f.id === s.id)?.cooksPairInto === 'grilled_fruit_skewer'
      );
      if (anim && fruitSlot) {
        removeFromPack(this.save, fruitSlot.id, 1);
        const tx = Math.round(this.px + (Math.random() < 0.5 ? -4 : 4));
        const tz = Math.round(this.pz + (Math.random() < 0.5 ? -4 : 4));
        anim.leadingTo = { tx, tz };
        sfx.chime();
        this.callbacks.onToast(`The ${anim.def.name} runs toward something buried nearby!`, '#4ade80');
        this.callbacks.onHudDirty();
      }
      return;
    }

    if (act.kind === 'fish_cast') {
      this.startFishing();
      return;
    }
    if (act.kind === 'fish_reel') {
      this.reelFishing();
      return;
    }

    const prop = act.prop;
    if (!prop) return;

    if (act.kind === 'pick') {
      const mult = this.save.ownedGear.includes('garden_gloves') ? 2 : 1;
      const amt = (2 + Math.floor(Math.random() * 3)) * mult;
      if (prop.kind === 'home_veg_plot') {
        this.save.homeVegPickedAt[prop.key] = this.save.playTimeSec;
        const id = prop.fruitId!;
        const added = addToPack(this.save, id, 'food', amt);
        const overflow = amt - added;
        if (overflow > 0) {
          this.save.pantry[id] = (this.save.pantry[id] ?? 0) + overflow;
          this.callbacks.onToast(`Picked ${amt} ${getItemDisplayName(id)} (${overflow} sent to pantry)`, '#4ade80');
        } else {
          this.callbacks.onToast(`Picked ${amt} ${getItemDisplayName(id)}`, '#4ade80');
        }
      } else {
        diff.pickedPlants[prop.key] = this.save.playTimeSec;
        if (prop.fruitId) {
          addToPack(this.save, prop.fruitId, 'food', amt);
          this.callbacks.onToast(`Picked ${amt} ${getItemDisplayName(prop.fruitId)}`, '#4ade80');
        } else if (prop.flowerId) {
          addToPack(this.save, prop.flowerId, 'resource', amt);
          this.callbacks.onToast(`Picked ${amt} ${getItemDisplayName(prop.flowerId)}`, '#fb7185');
        }
      }
      sfx.pickup();
      this.worldRenderer.rebuildChunkAt(
        this.worldGen,
        prop.tx,
        prop.tz,
        diff,
        this.save.playTimeSec,
        this.save.pendingDeliveries.length > 0 && this.save.hasLeftHomeSinceOrder
      );
      this.callbacks.onHudDirty();
      return;
    }

    if (act.kind === 'chop') {
      const axe = this.getBestOwnedAxe();
      if (!axe) return;
      this.swingAnim = 1;
      sfx.dig();
      const y = (prop.step + 1) * STEP_HEIGHT;
      this.vfx.spawnSlashArc(this.px, this.py, this.pz, this.facingAngle, 1.45, '#fef08a', false);
      this.vfx.spawnBurst(prop.tx, y + 0.55, prop.tz, 0xa16207, 6, 2.3);
      const needed = axe.treeChops ?? 5;
      this.chopProgress[prop.key] = (this.chopProgress[prop.key] ?? 0) + 1;
      if (this.chopProgress[prop.key] >= needed) {
        delete this.chopProgress[prop.key];
        diff.felledTrees[prop.key] = this.save.playTimeSec;
        this.vfx.spawnBurst(prop.tx, y + 1.0, prop.tz, 0x4ade80, 12, 3.0);
        const woodCount = 3 + Math.floor(Math.random() * 3); // 3 to 5 pieces of wood
        this.spawnDrop('resource', 'wood', woodCount, prop.tx, y, prop.tz);
        this.worldRenderer.rebuildChunkAt(this.worldGen, prop.tx, prop.tz, diff, this.save.playTimeSec, false);
      }
      return;
    }

    if (act.kind === 'break_rock') {
      const dt = DIG_TOOL_MAP.get(this.save.equippedDigTool);
      const instant =
        Boolean(dt?.breaksRocksInstant) ||
        this.save.ownedDigTools.includes('iron_pick') ||
        this.save.ownedDigTools.includes('star_drill');
      const needed = instant ? 1 : 4;
      this.swingAnim = 1;
      sfx.dig();
      const y = (prop.step + 1) * STEP_HEIGHT;
      const isCrystal = prop.kind === 'crystal_node' || prop.subKind === 'obsidian_shard';
      this.vfx.spawnBurst(prop.tx, y + 0.4, prop.tz, isCrystal ? 0x38bdf8 : 0x9ca3af, 7, 2.5);
      this.rockProgress[prop.key] = (this.rockProgress[prop.key] ?? 0) + 1;
      if (this.rockProgress[prop.key] >= needed) {
        delete this.rockProgress[prop.key];
        diff.brokenRocks.push(prop.key);
        this.vfx.spawnBurst(prop.tx, y + 0.5, prop.tz, isCrystal ? 0xe879f9 : 0xd6d3d1, 12, 3.2);
        const pool = this.getWorldResourcePool(this.getActiveWorldKind());
        this.spawnDrop('resource', pool.ore, 2 + Math.floor(Math.random() * 2), prop.tx, y, prop.tz);
        if (Math.random() < (isCrystal ? 0.55 : 0.2)) {
          this.spawnDrop('resource', pool.gem, 1, prop.tx, y, prop.tz);
        }
        if (Math.random() < 0.24) {
          this.spawnDrop('resource', 'heart_quartz', 1, prop.tx, y, prop.tz);
        }
        this.worldRenderer.rebuildChunkAt(this.worldGen, prop.tx, prop.tz, diff, this.save.playTimeSec, false);
      }
      return;
    }

    // Handle all interactive world / home / skyscraper props!
    this.handlePropInteraction(prop);
  }

  private handlePropInteraction(prop: WorldProp): void {
    const diff = this.getActiveDiff();
    const wk = this.getActiveWorldKind();
    const y = (prop.step + 1) * STEP_HEIGHT;

    switch (prop.kind) {
      case 'portal_new':
        this.enterNewPortal();
        break;
      case 'portal_back':
        this.enterBackPortal();
        break;
      case 'chest': {
        if (diff.openedChests.includes(prop.key)) return;
        diff.openedChests.push(prop.key);
        sfx.chime();
        this.vfx.spawnBurst(prop.tx, y + 0.55, prop.tz, 0xfacc15, 12, 2.8);
        const pool = this.getWorldResourcePool(wk);
        this.spawnDrop('treasure', this.pickWorldTreasure(pool.worldReq), 1, prop.tx, y, prop.tz);
        this.spawnDrop('resource', pool.ore, 1 + Math.floor(Math.random() * 3), prop.tx, y, prop.tz);
        const extra = pool.extras[Math.floor(Math.random() * pool.extras.length)];
        this.spawnDrop('resource', extra, 2, prop.tx, y, prop.tz);
        // 1/3 chance of old_spear or stone_hammer if player doesn't have both!
        const missingFound = ['old_spear', 'stone_hammer'].filter((w) => !this.save.ownedWeapons.includes(w));
        if (missingFound.length > 0 && Math.random() < 0.34) {
          this.spawnDrop('weapon', missingFound[0], 1, prop.tx, y, prop.tz);
        }
        this.worldRenderer.rebuildChunkAt(this.worldGen, prop.tx, prop.tz, diff, this.save.playTimeSec, false);
        break;
      }
      case 'searchable': {
        diff.usedProps[prop.key] = 1;
        sfx.pickup();
        const lucky = (this.activeBuffs.lucky_wish ?? 0) > 0;
        if (prop.subKind === 'crashed_probe' || prop.subKind === 'lab_bench') {
          const msg = awardScrapOfPaper(this.save, wk);
          if (msg) this.callbacks.onToast(msg, '#38bdf8');
          this.spawnDrop('treasure', 'old_coin', 3, prop.tx, y, prop.tz);
          if (prop.subKind === 'crashed_probe') {
            this.spawnDrop('resource', 'moonsilver', 2, prop.tx, y, prop.tz);
          }
        } else if (prop.subKind === 'sandpit') {
          this.spawnDrop('treasure', Math.random() < 0.5 ? 'rubber_duck' : 'toy_robot', 1, prop.tx, y, prop.tz);
        } else if (prop.subKind === 'letterbox') {
          if (Math.random() < 0.35 + (lucky ? 0.25 : 0)) {
            const msg = awardScrapOfPaper(this.save, wk);
            if (msg) this.callbacks.onToast(msg, '#38bdf8');
          } else if (Math.random() < 0.7) {
            this.spawnDrop('treasure', 'old_coin', 1, prop.tx, y, prop.tz);
          } else {
            this.callbacks.onToast('Letterbox was empty.', '#94a3b8');
          }
        } else {
          // Hollow log, giant rib, meteorite, bin, dumpster, crate, locker, cargo
          const pool = this.getWorldResourcePool(wk);
          this.spawnDrop('treasure', 'old_coin', 1 + Math.floor(Math.random() * 2), prop.tx, y, prop.tz);
          this.spawnDrop('resource', pool.ore, 1, prop.tx, y, prop.tz);
          if (Math.random() < (lucky ? 0.5 : 0.28)) {
            if (this.isWild5World() && Math.random() < 0.45) {
              this.callbacks.onToast(awardPotionScroll(this.save), '#c084fc');
            } else {
              const msg = awardScrapOfPaper(this.save, wk);
              if (msg) this.callbacks.onToast(msg, '#38bdf8');
            }
          }
          // Now and then a monster is hiding inside!
          if (Math.random() < 0.18) {
            this.spawnSingleMonsterAt(prop.tx + 0.6, prop.tz + 0.6);
            this.callbacks.onToast('A monster jumped out!', '#ef4444');
          }
        }
        this.callbacks.onHudDirty();
        break;
      }
      case 'campfire':
      case 'barbecue':
      case 'home_stove':
        this.callbacks.onOpenModal('cook');
        break;
      case 'cairn': {
        if (removeFromPack(this.save, 'flint', 1)) {
          this.activeBuffs.lucky_wish = 45;
          sfx.chime();
          this.callbacks.onToast('Placed flint on the cairn: 45s of better finds!', '#facc15');
          this.callbacks.onHudDirty();
        } else {
          this.callbacks.onToast('Carry a piece of flint to place on the cairn.', '#94a3b8');
        }
        break;
      }
      case 'desert_ruin': {
        if (diff.usedProps[prop.key]) {
          this.callbacks.onToast('This ruin’s urns and scroll have already been searched.', '#94a3b8');
          return;
        }
        diff.usedProps[prop.key] = 1;
        sfx.chime();
        this.spawnDrop('treasure', 'painted_urn', 1, prop.tx, y, prop.tz);
        if (!this.save.learnedAbilities.includes('stone_skin')) {
          this.save.learnedAbilities.push('stone_skin');
          if (!this.save.equippedAbility) this.save.equippedAbility = 'stone_skin';
          this.callbacks.onToast('Ancient scroll taught you Stone skin (hits hurt half as much)!', '#facc15');
        } else if (Math.random() < 0.6) {
          this.callbacks.onToast(awardPotionScroll(this.save), '#c084fc');
        } else {
          this.spawnDrop('treasure', 'old_coin', 5, prop.tx, y, prop.tz);
        }
        this.callbacks.onHudDirty();
        break;
      }
      case 'old_forge': {
        const w = WEAPON_MAP.get(this.save.equippedWeapon)!;
        if (w.isRanged) {
          this.callbacks.onToast('Weapons that shoot can’t be heated in the forge!', '#f97316');
          return;
        }
        this.activeBuffs.glowing_weapon = 180;
        this.rebuildMorganModel();
        sfx.chime();
        this.callbacks.onToast(`${w.name} heated! +1 damage & burns monsters for 3 minutes!`, '#f97316');
        this.callbacks.onHudDirty();
        break;
      }
      case 'fountain': {
        if (this.save.coins < 1) {
          this.callbacks.onToast('Need 1 coin to make a wish at the fountain.', '#94a3b8');
          return;
        }
        this.save.coins -= 1;
        this.activeBuffs.lucky_wish = 90;
        sfx.chime();
        this.callbacks.onToast('Fountain wish granted: better finds for 90 seconds!', '#facc15');
        this.callbacks.onHudDirty();
        break;
      }
      case 'birdbath': {
        if (this.save.coins < 1) {
          this.callbacks.onToast('Need 1 coin to drop into the birdbath.', '#94a3b8');
          return;
        }
        this.save.coins -= 1;
        sfx.chime();
        if (Math.random() < 0.65) {
          this.spawnDrop('resource', 'flower_petals', 3, prop.tx, y, prop.tz);
          this.callbacks.onToast('Birds fluttered up and left flower petals!', '#fb7185');
        } else {
          this.spawnDrop('treasure', 'rubber_duck', 1, prop.tx, y, prop.tz);
          this.callbacks.onToast('Birds splashed up a rubber duck!', '#facc15');
        }
        this.callbacks.onHudDirty();
        break;
      }
      case 'doghouse': {
        const lastUsed = diff.usedProps[prop.key] ?? -9999;
        if (this.save.playTimeSec - lastUsed < 600) {
          this.callbacks.onToast('The dog is resting. Come back in a few minutes!', '#94a3b8');
          return;
        }
        diff.usedProps[prop.key] = this.save.playTimeSec;
        this.summonFriendlyDog();
        break;
      }
      case 'seat':
      case 'playground_toy': {
        this.isRestingOnSeat = true;
        this.restingLabel = prop.label;
        this.px = prop.tx;
        this.pz = prop.tz;
        this.callbacks.onToast(
          prop.kind === 'playground_toy' ? `Playing on ${prop.label}! Move or jump to get off.` : `Resting on ${prop.label} (+0.5 heart/s)`,
          '#4ade80'
        );
        this.callbacks.onHudDirty();
        break;
      }
      case 'moonbase_telescope':
        this.activeBuffs.lucky_wish = 90;
        sfx.chime();
        this.callbacks.onToast('You see Saturn’s rings up close! Lucky finds for 90 seconds.', '#fde047');
        this.callbacks.onHudDirty();
        break;
      case 'moonbase_console':
        this.activeBuffs.treasure_scan = 90;
        sfx.chime();
        this.callbacks.onToast('Treasure scan active for 90 seconds!', '#22d3ee');
        this.callbacks.onHudDirty();
        break;
      case 'moonbase_hologram':
        this.callbacks.onOpenModal('ability_teacher', { abilityId: 'charged_shot', title: 'Hologram Table' });
        break;
      case 'moonbase_food_machine':
        this.callbacks.onOpenModal('shop', { shopKind: 'moonbase_food', title: 'Space Food Machine', propKey: prop.key });
        break;
      case 'moonbase_suit_rack':
        this.callbacks.onOpenModal('clothes_shop', { shopKind: 'space_suit', title: 'Space Suit Rack' });
        break;
      case 'trader_tent':
        this.callbacks.onOpenModal('shop', { shopKind: 'trader', title: 'Traveling Trader’s Tent', propKey: prop.key });
        break;
      case 'city_store':
        if (prop.subKind === 'arcade') {
          this.playArcade(prop);
        } else if (prop.subKind === 'hats' || prop.subKind === 'shoes') {
          this.callbacks.onOpenModal('clothes_shop', { shopKind: prop.subKind, title: prop.label });
        } else {
          this.callbacks.onOpenModal('shop', { shopKind: prop.subKind, title: prop.label, propKey: prop.key });
        }
        break;
      case 'suburb_place':
        if (prop.subKind === 'school') {
          this.callbacks.onOpenModal('ability_teacher', { abilityId: 'ground_pound', title: 'Suburban School' });
        } else if (prop.subKind === 'laundry') {
          this.callbacks.onOpenModal('clothes_shop', { shopKind: 'all_regular', title: 'Suburban Laundry' });
        } else {
          this.callbacks.onOpenModal('shop', { shopKind: prop.subKind, title: prop.label, propKey: prop.key });
        }
        break;
      case 'skyscraper_stairs_up':
        this.changeSkyscraperFloor(Math.min(40, this.worldGen.currentFloor + 1));
        break;
      case 'skyscraper_stairs_down':
        this.changeSkyscraperFloor(Math.max(1, this.worldGen.currentFloor - 1));
        break;
      case 'skyscraper_elevator':
        this.callbacks.onOpenModal('elevator', { currentFloor: this.worldGen.currentFloor });
        break;
      case 'vending_machine':
        this.callbacks.onOpenModal('shop', { shopKind: 'vending', title: 'Skyscraper Vending Machine', propKey: prop.key });
        break;
      case 'skyscraper_shop':
        this.callbacks.onOpenModal('skyscraper_store', { title: 'Skyscraper Boutique & Home Store' });
        break;
      case 'odd_book':
        this.save.currentLocation = 'secret_store';
        sfx.chime();
        this.loadCurrentLocation();
        this.callbacks.onToast('The shelf swings open... You climb up into the Secret Store!', '#fde047');
        break;
      case 'secret_ladder_down':
        this.save.currentLocation = 'world';
        this.px = 8;
        this.pz = -5;
        sfx.chime();
        this.loadCurrentLocation();
        break;
      case 'secret_counter':
        this.callbacks.onOpenModal('secret_store');
        break;
      case 'home_bed':
        this.save.hearts = this.save.maxHearts;
        sfx.heal();
        this.callbacks.onToast('You slept soundly. All hearts restored!', '#4ade80');
        this.callbacks.onHudDirty();
        break;
      case 'home_pantry':
        this.callbacks.onOpenModal('pantry');
        break;
      case 'home_storage_chest':
        this.callbacks.onOpenModal('storage_chest');
        break;
      case 'home_workbench':
        this.callbacks.onOpenModal('workbench');
        break;
      case 'home_alchemy_table':
        this.callbacks.onOpenModal('alchemy');
        break;
      case 'home_mailbox':
        this.callbacks.onOpenModal('mailbox');
        break;
      case 'home_wardrobe':
        this.callbacks.onOpenModal('wardrobe');
        break;
      case 'home_mirror':
        this.callbacks.onOpenModal('character_creator', { fromMirror: true });
        break;
      case 'home_parcel': {
        for (const d of this.save.pendingDeliveries) {
          const added = addToPack(this.save, d.itemId, d.itemKind, d.count);
          const rem = d.count - added;
          if (rem > 0) {
            if (d.itemKind === 'food') this.save.pantry[d.itemId] = (this.save.pantry[d.itemId] ?? 0) + rem;
            else this.save.storageChest[d.itemId] = (this.save.storageChest[d.itemId] ?? 0) + rem;
          }
        }
        this.save.pendingDeliveries = [];
        this.save.hasLeftHomeSinceOrder = false;
        sfx.chime();
        this.worldRenderer.rebuildChunkAt(this.worldGen, 0, 0, emptyWorldDiff(), this.save.playTimeSec, false);
        this.callbacks.onToast('Opened your delivery parcel!', '#facc15');
        this.callbacks.onHudDirty();
        break;
      }
    }
  }

  changeSkyscraperFloor(floor: number): void {
    const kw = this.save.keptWorlds[this.save.activeWorldUid];
    if (!kw || kw.kind !== 'skyscraper') return;
    kw.currentFloor = floor;
    this.worldGen.currentFloor = floor;
    this.px = 0;
    this.pz = -11;
    this.py = 2 * STEP_HEIGHT;
    this.clearEntities();
    this.worldRenderer.clearAll();
    this.rebuildBagMesh();
    this.refreshChunks();
    sfx.chime();
    const fType =
      floor === 1 ? 'Lobby' : floor === 40 ? 'Roof Garden' : this.worldGen.floorOrder[(floor - 2) % this.worldGen.floorOrder.length].replace(/_/g, ' ');
    this.callbacks.onToast(`Floor ${floor}: ${fType.toUpperCase()}`, '#38bdf8');
    this.callbacks.onHudDirty();
  }

  private playArcade(prop: WorldProp): void {
    if (this.save.coins < 1) {
      this.callbacks.onToast('Need 1 coin to play the arcade!', '#94a3b8');
      return;
    }
    this.save.coins -= 1;
    const lucky = (this.activeBuffs.lucky_wish ?? 0) > 0;
    if (Math.random() < (lucky ? 0.72 : 0.5)) {
      sfx.chime();
      const y = (prop.step + 1) * STEP_HEIGHT;
      const r = Math.random();
      if (r < 0.16) {
        this.spawnDrop('treasure', 'tram_token', 1, prop.tx, y + 0.4, prop.tz + 1);
        this.callbacks.onToast('Jackpot! Won a Tram token!', '#facc15');
      } else if (r < 0.48) {
        this.spawnDrop('treasure', 'old_coin', 3, prop.tx, y + 0.4, prop.tz + 1);
        this.callbacks.onToast('Winner! 3 coins!', '#facc15');
      } else if (r < 0.76) {
        addToPack(this.save, 'bag_of_gumdrops', 'food', 1);
        this.callbacks.onToast('Won a Bag of gumdrops!', '#ec4899');
      } else {
        addToPack(this.save, 'city_steel', 'resource', 2);
        this.callbacks.onToast('Won 2 City steel!', '#38bdf8');
      }
    } else {
      sfx.dig();
      this.callbacks.onToast('So close! Try again for 1 coin.', '#94a3b8');
    }
    this.callbacks.onHudDirty();
  }

  // ==================== FISHING & FRIENDLY DOG ====================

  private startFishing(): void {
    const front = this.getFrontTileCoords();
    const g = new THREE.Group();
    const bob = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    g.add(bob);
    g.position.set(front.tx, STEP_HEIGHT * 0.85, front.tz);
    this.entityGroup.add(g);
    this.fishingState = {
      active: true,
      waitTimer: 1.5 + Math.random() * 2.4,
      biteWindow: 0,
      floatMesh: g
    };
    sfx.jump();
    this.callbacks.onToast('Cast line! Wait for the float to dip under...', '#38bdf8');
    this.callbacks.onHudDirty();
  }

  private cancelFishing(): void {
    if (!this.fishingState) return;
    this.entityGroup.remove(this.fishingState.floatMesh);
    this.fishingState = undefined;
  }

  private updateFishing(dt: number): void {
    if (!this.fishingState) return;
    if (this.fishingState.biteWindow > 0) {
      this.fishingState.biteWindow -= dt;
      this.fishingState.floatMesh.position.y = STEP_HEIGHT * 0.45;
      if (this.fishingState.biteWindow <= 0) {
        // Missed bite: wait for next one!
        this.fishingState.waitTimer = 1.6 + Math.random() * 2.2;
        this.callbacks.onHudDirty();
      }
    } else {
      this.fishingState.waitTimer -= dt;
      this.fishingState.floatMesh.position.y = STEP_HEIGHT * 0.85 + Math.sin(this.save.playTimeSec * 4) * 0.04;
      if (this.fishingState.waitTimer <= 0) {
        this.fishingState.biteWindow = 1.25;
        sfx.pickup();
        this.callbacks.onToast('SPLASH! Reel in now!', '#facc15');
        this.callbacks.onHudDirty();
      }
    }
  }

  private reelFishing(): void {
    if (!this.fishingState) return;
    const hadBite = this.fishingState.biteWindow > 0;
    this.cancelFishing();
    if (!hadBite) {
      this.callbacks.onToast('Reeled in too early and caught nothing.', '#94a3b8');
      this.callbacks.onHudDirty();
      return;
    }
    sfx.chime();
    const wk = this.getActiveWorldKind();
    if (Math.random() < 0.67) {
      const fishId =
        wk === 'mountains' ? 'mountain_trout' : wk === 'desert' ? 'desert_sunfish' : 'striped_perch';
      addToPack(this.save, fishId, 'food', 1);
      this.callbacks.onToast(`Caught a ${getItemDisplayName(fishId)}!`, '#4ade80');
    } else {
      const r = Math.random();
      if (r < 0.42) {
        addToPack(this.save, 'golden_scale', 'resource', 1);
        this.callbacks.onToast('Fished up a rare Golden scale!', '#facc15');
      } else if (r < 0.72) {
        const pool = this.getWorldResourcePool(wk);
        const tid = this.pickWorldTreasure(pool.worldReq);
        addTreasure(this.save, tid, 1);
        this.callbacks.onToast(`Fished up treasure: ${getItemDisplayName(tid)}!`, '#fde047');
      } else {
        addTreasure(this.save, 'old_coin', 3);
        this.callbacks.onToast('Fished up 3 old coins!', '#facc15');
      }
    }
    this.callbacks.onHudDirty();
  }

  private summonFriendlyDog(): void {
    if (this.dogMesh) this.entityGroup.remove(this.dogMesh);
    const dogDef = ANIMAL_MAP.get('corgi')!;
    this.dogMesh = buildAnimalMesh(dogDef);
    this.dogMesh.position.set(this.px + 1, this.py, this.pz + 1);
    this.entityGroup.add(this.dogMesh);
    this.activeBuffs.friendly_dog = 180;
    this.dogFindsLeft = 4;
    this.dogSniffTimer = 4;
    this.dogTarget = undefined;
    sfx.chime();
    this.callbacks.onToast('A friendly dog trotted out to follow you for 3 minutes!', '#facc15');
    this.callbacks.onHudDirty();
  }

  private updateFriendlyDog(dt: number): void {
    if (!this.dogMesh || (this.activeBuffs.friendly_dog ?? 0) <= 0) return;
    const diff = this.getActiveDiff();
    if (!this.dogTarget && this.dogFindsLeft > 0) {
      this.dogSniffTimer -= dt;
      if (this.dogSniffTimer <= 0) {
        this.dogSniffTimer = 8;
        const tx = Math.round(this.px + (Math.random() < 0.5 ? -4 : 4));
        const tz = Math.round(this.pz + (Math.random() < 0.5 ? -4 : 4));
        const t = this.worldGen.getTile(tx, tz, diff);
        if (t && !t.dug && isSurfaceDiggable(t.surface, t.isSlope, t.isStair)) {
          this.dogTarget = { tx, tz };
          this.dogFindsLeft--;
          sfx.chime();
          this.callbacks.onToast('Woof! The dog found something buried—dig where it jumps!', '#facc15');
        }
      }
    }

    const goalX = this.dogTarget ? this.dogTarget.tx : this.px - Math.sin(this.facingAngle) * 1.4;
    const goalZ = this.dogTarget ? this.dogTarget.tz : this.pz - Math.cos(this.facingAngle) * 1.4;
    const dx = goalX - this.dogMesh.position.x;
    const dz = goalZ - this.dogMesh.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.25) {
      const sp = 5.2 * dt;
      this.dogMesh.position.x += (dx / d) * Math.min(d, sp);
      this.dogMesh.position.z += (dz / d) * Math.min(d, sp);
      this.dogMesh.rotation.y = Math.atan2(dx, dz);
    }
    const gt = this.worldGen.getTile(Math.round(this.dogMesh.position.x), Math.round(this.dogMesh.position.z), diff);
    const baseY = ((gt?.step ?? 1) + 1) * STEP_HEIGHT;
    const hop = this.dogTarget && d <= 0.4 ? Math.abs(Math.sin(this.save.playTimeSec * 9)) * 0.45 : 0;
    this.dogMesh.position.y = baseY + hop;
  }

  // ==================== COMBAT, WEAPONS, GEMS, UPGRADES & ABILITIES ====================

  private performAttack(chargeMult = 1): void {
    const wDef = WEAPON_MAP.get(this.save.equippedWeapon) ?? WEAPON_MAP.get('simple_sword')!;
    const sock = this.save.weaponSockets[wDef.id] ?? {};
    const gemId = sock.gemId;
    const upgId = sock.upgradeId;
    const ability = this.save.equippedAbility;

    // Air abilities: Flying kick & Ground pound!
    if (!this.onGround && (ability === 'flying_kick' || ability === 'ground_pound')) {
      this.attackCooldown = 0.55;
      this.swingAnim = 1;
      sfx.swing();
      if (ability === 'flying_kick') {
        const nearest = this.findNearestTarget(6.5);
        if (nearest) {
          this.px = nearest.x - Math.sin(this.facingAngle) * 0.7;
          this.pz = nearest.z - Math.cos(this.facingAngle) * 0.7;
          this.applyHitToTarget(nearest.uid, wDef.damage * 1.8, 2.4, gemId, false, false);
        }
      } else {
        // Ground pound
        this.vy = -14;
        for (const m of [...this.monsters]) {
          if (Math.hypot(m.x - this.px, m.z - this.pz) <= 3.1) {
            this.applyHitToTarget(m.uid, wDef.damage * 1.6, 3.2, gemId, false, false);
          }
        }
        if (this.kaiwan?.awake && Math.hypot(this.kaiwan.x - this.px, this.kaiwan.z - this.pz) <= 3.4) {
          this.applyHitToKaiwan(wDef.damage * 1.6, gemId, false);
        }
      }
      return;
    }

    // Cooldown calculation
    let cd = wDef.cooldownSec;
    if (!wDef.isRanged && upgId === 'silk_wrap') cd *= 0.75;
    if (wDef.isRanged && upgId === 'quick_loader') cd *= 0.7;
    if (ability === 'iron_fists') cd *= 0.55;
    this.attackCooldown = Math.max(0.11, cd);
    this.swingAnim = 1;
    this.swingCounter++;

    // Reach calculation (Turquoise gem +25%)
    let reach = ability === 'iron_fists' ? 1.2 : wDef.reach;
    if (gemId === 'turquoise') reach *= 1.25;

    // Auto-face nearest monster or Kaiwan in reach
    const nearest = this.findNearestTarget(wDef.isRanged ? reach : reach + 0.7);
    if (nearest) {
      this.facingAngle = Math.atan2(nearest.x - this.px, nearest.z - this.pz);
    }

    // Base damage calculation
    let dmg = wDef.damage * chargeMult;
    if ((this.activeBuffs.mighty_berry ?? 0) > 0) dmg *= 2;
    if ((this.activeBuffs.glowing_weapon ?? 0) > 0 && !wDef.isRanged) dmg += 1;
    if (ability === 'keen_edge' && this.swingCounter % 3 === 0) dmg *= 2;
    if (gemId === 'amber' && Math.random() < 1 / 7) dmg *= 3;
    if (gemId === 'earthlight_opal') {
      const missingFrac = 1 - this.save.hearts / Math.max(1, this.save.maxHearts);
      dmg *= 1 + 0.8 * missingFrac;
    }

    const appliesSlow = wDef.special === 'slow' || wDef.special === 'comet' || gemId === 'ice_crystal';
    const appliesBurn =
      wDef.special === 'burn' ||
      wDef.special === 'flamer' ||
      gemId === 'fire_gem' ||
      ((this.activeBuffs.glowing_weapon ?? 0) > 0 && !wDef.isRanged);

    // RANGED WEAPONS (unless Iron fists)
    if (wDef.isRanged && ability !== 'iron_fists') {
      sfx.shoot();
      if (upgId === 'power_coil') dmg *= 1.4;
      this.fireRangedWeapon(wDef, dmg, reach, upgId, gemId, appliesSlow, appliesBurn);
      return;
    }

    // MELEE SWING (or Spin strike when holding attack)
    sfx.swing();
    let knock = wDef.knockback;
    if (upgId === 'heavy_grip') knock *= 1.85;
    if (ability === 'open_palm') knock *= 2.4;
    const spinAllAround = ability === 'spin_strike' && this.holdingAttack;
    const halfArcRad = spinAllAround ? Math.PI : ((wDef.arcDeg * 0.5 + 18) * Math.PI) / 180;
    const slashCol = appliesBurn ? '#fb923c' : appliesSlow ? '#7dd3fc' : wDef.bladeColor ?? '#fef08a';
    this.vfx.spawnSlashArc(this.px, this.py, this.pz, this.facingAngle, reach, slashCol, spinAllAround);

    let hitAny = false;
    for (const m of [...this.monsters]) {
      if (m.aiState === 'burrowed') continue;
      const dx = m.x - this.px;
      const dz = m.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= reach + 0.55) {
        const ang = Math.atan2(dx, dz);
        const diffAng = Math.abs(Math.atan2(Math.sin(ang - this.facingAngle), Math.cos(ang - this.facingAngle)));
        if (diffAng <= halfArcRad || dist < 0.75) {
          this.applyHitToTarget(m.uid, dmg, knock, gemId, appliesSlow, appliesBurn);
          hitAny = true;
        }
      }
    }

    if (this.kaiwan?.awake) {
      const dx = this.kaiwan.x - this.px;
      const dz = this.kaiwan.z - this.pz;
      if (Math.hypot(dx, dz) <= reach + 1.15) {
        this.applyHitToKaiwan(dmg, gemId, appliesBurn);
        hitAny = true;
      }
    }

    // With an axe in hand, attack button also chops nearest tree when no monster in reach!
    if (!hitAny && wDef.isAxe && this.currentContextAction?.kind === 'chop') {
      this.triggerContextAction();
    }
  }

  private fireRangedWeapon(
    wDef: NonNullable<ReturnType<typeof WEAPON_MAP.get>>,
    dmg: number,
    reach: number,
    upgId: string | undefined,
    gemId: string | undefined,
    appliesSlow: boolean,
    appliesBurn: boolean
  ): void {
    // Storm staff: immediate chain lightning!
    if (wDef.special === 'chain') {
      const first = this.findNearestTarget(reach);
      if (!first) return;
      const maxJumps = 1 + 3 + (upgId === 'triple_nozzle' ? 2 : 0);
      const jumpRange = upgId === 'seeking_scope' ? 7.5 : 4.2;
      const hitIds = new Set<string>();
      let curPos = { x: this.px, z: this.pz };
      let curDmg = dmg;
      for (let j = 0; j < maxJumps; j++) {
        let best: { uid: string; x: number; z: number; isKaiwan?: boolean } | null = null;
        let bestD = j === 0 ? reach : jumpRange;
        for (const m of this.monsters) {
          if (hitIds.has(m.uid) || m.aiState === 'burrowed') continue;
          const d = Math.hypot(m.x - curPos.x, m.z - curPos.z);
          if (d <= bestD) {
            bestD = d;
            best = { uid: m.uid, x: m.x, z: m.z };
          }
        }
        if (!best && this.kaiwan?.awake && !hitIds.has('kaiwan')) {
          const d = Math.hypot(this.kaiwan.x - curPos.x, this.kaiwan.z - curPos.z);
          if (d <= bestD) best = { uid: 'kaiwan', x: this.kaiwan.x, z: this.kaiwan.z, isKaiwan: true };
        }
        if (!best) break;
        hitIds.add(best.uid);
        if (best.isKaiwan) this.applyHitToKaiwan(curDmg, gemId, appliesBurn);
        else this.applyHitToTarget(best.uid, curDmg, 1.0, gemId, appliesSlow, appliesBurn);
        curPos = { x: best.x, z: best.z };
        curDmg *= 0.82;
      }
      return;
    }

    const fanAngles =
      wDef.special === 'scatter'
        ? [-0.3, -0.18, -0.06, 0.06, 0.18, 0.3]
        : upgId === 'triple_nozzle'
        ? [-0.2, 0, 0.2]
        : [0];
    const mult = upgId === 'triple_nozzle' && wDef.special !== 'scatter' ? 0.78 : 1;
    const speed = wDef.special === 'beam' ? 22 : wDef.special === 'flamer' ? 11 : 15;

    for (const offset of fanAngles) {
      const ang = this.facingAngle + offset;
      const col = wDef.bladeColor ?? wDef.color;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(upgId === 'power_coil' ? 0.22 : 0.15, 6, 6),
        new THREE.MeshBasicMaterial({ color: col })
      );
      mesh.position.set(this.px, this.py + 0.55, this.pz);
      this.entityGroup.add(mesh);
      this.projectiles.push({
        fromPlayer: true,
        x: this.px,
        y: this.py + 0.55,
        z: this.pz,
        vx: Math.sin(ang) * speed,
        vz: Math.cos(ang) * speed,
        damage: dmg * mult,
        maxDist: reach,
        traveled: 0,
        pierce: wDef.special === 'beam' || wDef.special === 'flamer',
        splash: wDef.special === 'splash' || wDef.special === 'comet',
        slow: appliesSlow,
        burn: appliesBurn,
        homing: upgId === 'seeking_scope',
        barbed: upgId === 'barbed_tips',
        sticky: upgId === 'sticky_shot',
        hitSet: new Set(),
        mesh
      });
    }
  }

  private findNearestTarget(maxDist: number): { uid: string; x: number; z: number } | null {
    let best: { uid: string; x: number; z: number } | null = null;
    let bestD = maxDist;
    for (const m of this.monsters) {
      if (m.aiState === 'burrowed') continue;
      const d = Math.hypot(m.x - this.px, m.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = { uid: m.uid, x: m.x, z: m.z };
      }
    }
    if (this.kaiwan?.awake) {
      const d = Math.hypot(this.kaiwan.x - this.px, this.kaiwan.z - this.pz);
      if (d < bestD + 0.9) {
        best = { uid: 'kaiwan', x: this.kaiwan.x, z: this.kaiwan.z };
      }
    }
    return best;
  }

  private applyHitToTarget(
    uid: string,
    dmg: number,
    knockback: number,
    gemId?: string,
    slow = false,
    burn = false,
    barbed = false,
    sticky = false,
    isBounce = false
  ): void {
    const m = this.monsters.find((x) => x.uid === uid);
    if (!m || m.aiState === 'burrowed') return;
    sfx.hit();
    m.hp -= dmg;
    m.hitAggro = true;
    this.vfx.spawnBurst(m.x, m.y + 0.5, m.z, burn ? 0xf97316 : slow ? 0x7dd3fc : 0xfef08a, 6, 2.4);
    this.vfx.spawnFloatingNumber(m.x, m.y, m.z, `-${Number(dmg.toFixed(1))}`, burn ? '#fb923c' : '#fef08a');

    const dx = m.x - this.px;
    const dz = m.z - this.pz;
    const d = Math.max(0.1, Math.hypot(dx, dz));
    const kb = m.def.isTough ? knockback * 0.15 : knockback;
    m.x += (dx / d) * kb * 0.42;
    m.z += (dz / d) * kb * 0.42;

    if (slow) m.slowTimer = 2.5;
    if (burn && !m.def.isFire) m.burnTimer = 3.0;
    if (barbed) m.bleedTimer = 4.0;
    if (sticky && !m.def.isTough) m.glueTimer = 1.6;

    // Gem effects!
    if (!isBounce) {
      if (gemId === 'void_gem') {
        for (const other of this.monsters) {
          if (other.uid !== m.uid && Math.hypot(other.x - m.x, other.z - m.z) < 3.5) {
            other.x += (m.x - other.x) * 0.35;
            other.z += (m.z - other.z) * 0.35;
          }
        }
      }
      if (gemId === 'cats_eye_marble') {
        const second = this.monsters.find(
          (o) => o.uid !== m.uid && Math.hypot(o.x - m.x, o.z - m.z) < 3.4
        );
        if (second) this.applyHitToTarget(second.uid, dmg * 0.5, knockback * 0.5, undefined, slow, burn, false, false, true);
      }
      if (gemId === 'starstone') {
        for (const other of [...this.monsters]) {
          if (other.uid !== m.uid && Math.hypot(other.x - m.x, other.z - m.z) < 2.6) {
            this.applyHitToTarget(other.uid, dmg * 0.35, 0.4, undefined, false, false, false, false, true);
          }
        }
      }
    }

    if (m.hp <= 0) {
      this.onMonsterBeaten(m, gemId);
    }
  }

  private onMonsterBeaten(m: ActiveMonster, gemId?: string): void {
    const idx = this.monsters.indexOf(m);
    if (idx >= 0) this.monsters.splice(idx, 1);
    this.entityGroup.remove(m.mesh);
    if (m.telegraphLine) this.entityGroup.remove(m.telegraphLine);

    this.save.monstersBeaten++;
    if (gemId === 'ruby') this.healPlayer(0.25);

    const lucky = (this.activeBuffs.lucky_wish ?? 0) > 0;
    for (const dr of m.def.drops) {
      if (Math.random() <= dr.chance + (lucky ? 0.1 : 0)) {
        const cnt = dr.min && dr.max ? dr.min : Math.random() < (lucky ? 0.35 : 0.2) ? 2 : 1;
        this.spawnDrop('resource', dr.id, cnt, m.x, m.y, m.z);
      }
    }

    if (m.def.isTough) {
      // Tough wild creature / Security robot guaranteed loot!
      if (m.def.fixedCoins) this.spawnDrop('treasure', 'old_coin', m.def.fixedCoins, m.x, m.y, m.z);
      if (m.def.fixedGem) this.spawnDrop('resource', m.def.fixedGem, 1, m.x, m.y, m.z);
      this.spawnDrop('powerup', 'heart', 1, m.x, m.y, m.z);
      const scrapMsg = awardScrapOfPaper(this.save, this.getActiveWorldKind());
      if (scrapMsg) this.callbacks.onToast(scrapMsg, '#38bdf8');
    } else {
      // 1 in 5 drops a heart; ~1 in 25 drops a power-up instead; ~1 in 12 drops an old coin
      const r = Math.random();
      if (r < 0.04) {
        const pups: PowerUpId[] = ['swift_feather', 'mighty_berry', 'guard_stone'];
        this.spawnDrop('powerup', pups[Math.floor(Math.random() * pups.length)], 1, m.x, m.y, m.z);
      } else if (r < 0.24) {
        this.spawnDrop('powerup', 'heart', 1, m.x, m.y, m.z);
      }
      if (Math.random() < 1 / 12 + (lucky ? 0.08 : 0)) {
        this.spawnDrop('treasure', 'old_coin', 1, m.x, m.y, m.z);
      }
    }

    if (gemId === 'sunset_topaz' && Math.random() < 0.5) {
      this.spawnDrop('treasure', 'old_coin', Math.random() < 0.5 ? 2 : 1, m.x, m.y, m.z);
    }
    this.callbacks.onHudDirty();
  }

  // ==================== MONSTER SPAWNING & AI ====================

  private updateMonstersAndSpawning(dt: number): void {
    const wk = this.getActiveWorldKind();
    const canHaveMonsters =
      this.save.currentLocation === 'world' && !this.isRestingOnSeat;

    if (canHaveMonsters) {
      this.spawnTimer -= dt;
      this.toughSpawnCooldown -= dt;
      if (this.spawnTimer <= 0 && this.monsters.length < 3) {
        this.spawnTimer = 6 + Math.random() * 7; // every 6 to 13 seconds!
        this.spawnWorldMonster();
      }
    }

    const diff = this.getActiveDiff();
    const hidden = (this.activeBuffs.hidden ?? 0) > 0;
    const baseNotice = this.save.ownedGear.includes('hotel_slippers') ? 5.0 : 8.5;

    for (const m of [...this.monsters]) {
      // Status DoTs
      if (m.burnTimer > 0) {
        m.burnTimer -= dt;
        m.burnTick += dt;
        if (m.burnTick >= 1.0) {
          m.burnTick = 0;
          m.hp -= 1;
          if (m.hp <= 0) {
            this.onMonsterBeaten(m);
            continue;
          }
        }
      }
      if (m.bleedTimer > 0) {
        m.bleedTimer -= dt;
        m.hp -= 0.45 * dt;
        if (m.hp <= 0) {
          this.onMonsterBeaten(m);
          continue;
        }
      }
      if (m.slowTimer > 0) m.slowTimer -= dt;
      if (m.glueTimer > 0) m.glueTimer -= dt;
      if (m.freezeTimer > 0) {
        m.freezeTimer -= dt;
        continue;
      }

      const distToPlayer = Math.hypot(this.px - m.x, this.pz - m.z);
      if (distToPlayer > 34) {
        this.entityGroup.remove(m.mesh);
        if (m.telegraphLine) this.entityGroup.remove(m.telegraphLine);
        this.monsters.splice(this.monsters.indexOf(m), 1);
        continue;
      }

      // Campfire safe zone: monsters stay ~7 tiles away from lit campfires!
      let nearLitFire = false;
      for (const fk of diff.litFires) {
        const sq = this.worldGen.getSquare(
          wk === 'skyscraper' ? 0 : Math.floor(m.x / 64),
          wk === 'skyscraper' ? 0 : Math.floor(m.z / 64),
          diff
        );
        const fp = sq.props.get(fk);
        if (fp && Math.hypot(fp.tx - this.px, fp.tz - this.pz) < 6.8) nearLitFire = true;
      }

      const noticeLim = m.hitAggro ? 13 : hidden ? 0 : baseNotice;
      const notices = !nearLitFire && distToPlayer <= noticeLim;

      const speedMult = (m.slowTimer > 0 ? 0.42 : 1) * (m.glueTimer > 0 ? 0 : 1);
      m.aiTimer -= dt;

      if (!notices) {
        m.aiState = 'idle';
        m.mesh.scale.setScalar(m.def.scale ?? 1);
      } else {
        this.stepMonsterAI(m, dt, distToPlayer, speedMult);
      }

      const gt = this.worldGen.getTile(Math.round(m.x), Math.round(m.z), diff);
      m.y = ((gt?.step ?? 1) + 1) * STEP_HEIGHT;
      m.mesh.position.set(m.x, m.y, m.z);
      m.mesh.visible = m.aiState !== 'burrowed';
    }
  }

  private stepMonsterAI(m: ActiveMonster, dt: number, dist: number, speedMult: number): void {
    const toPx = (this.px - m.x) / Math.max(0.01, dist);
    const toPz = (this.pz - m.z) / Math.max(0.01, dist);

    if (m.aiState === 'idle' || m.aiState === 'chase') {
      m.mesh.rotation.y = Math.atan2(toPx, toPz);
      const moveSp = (m.def.style === 'flier' ? 3.8 : m.def.style === 'heavy' ? 2.1 : 2.9) * speedMult;

      // Trigger attack windup when in range!
      const triggerRange =
        m.def.style === 'heavy' || m.def.style === 'security_robot' || m.def.id === 'frost_giant' || m.def.id === 'fire_drake' || m.def.id === 'crystal_golem'
          ? 6.8
          : m.def.style === 'charger' || m.def.style === 'flier' || m.def.id === 'great_boar'
          ? 4.6
          : 2.3;

      if (dist <= triggerRange && m.aiTimer <= 0) {
        m.aiState = m.def.id === 'sandworm' ? 'burrowed' : 'windup';
        m.aiTimer = m.def.isTough ? 0.85 : 0.62;
        m.dirX = toPx;
        m.dirZ = toPz;
        // Squash / swell telegraph!
        const s = m.def.scale ?? 1;
        m.mesh.scale.set(s * 1.25, s * 0.72, s * 1.25);

        if (m.def.style === 'security_robot' || m.def.id === 'great_boar' || m.def.id === 'fire_drake') {
          this.showRedLineTelegraph(m, 7.5);
        }
      } else if (dist > 1.1) {
        m.x += toPx * moveSp * dt;
        m.z += toPz * moveSp * dt;
      }
    } else if (m.aiState === 'burrowed') {
      // Sandworm burrows toward player, shakes, then bursts out!
      m.x += toPx * 4.4 * dt;
      m.z += toPz * 4.4 * dt;
      if (m.aiTimer <= 0) {
        m.aiState = 'act';
        m.aiTimer = 0.45;
        if (Math.hypot(this.px - m.x, this.pz - m.z) < 1.65) {
          this.damagePlayer(m.def.damage, false);
        }
      }
    } else if (m.aiState === 'windup') {
      if (m.aiTimer <= 0) {
        const s = m.def.scale ?? 1;
        m.mesh.scale.setScalar(s);
        if (m.telegraphLine) {
          this.entityGroup.remove(m.telegraphLine);
          m.telegraphLine = undefined;
        }
        m.aiState = 'act';
        m.aiTimer = m.def.style === 'charger' || m.def.id === 'great_boar' ? 0.55 : 0.32;

        // Execute attack!
        if (m.def.style === 'security_robot') {
          if (dist < 2.1) {
            if (dist < 2.2) this.damagePlayer(m.def.damage, false);
          } else {
            this.fireEnemyShot(m.x, m.y + 0.7, m.z, m.dirX * 15, m.dirZ * 15, m.def.damage, 0xef4444);
          }
        } else if (m.def.id === 'frost_giant') {
          for (const off of [-0.25, 0, 0.25]) {
            const a = Math.atan2(m.dirX, m.dirZ) + off;
            this.fireEnemyShot(m.x, m.y + 0.8, m.z, Math.sin(a) * 9, Math.cos(a) * 9, 0.75, 0xbae6fd);
          }
        } else if (m.def.id === 'fire_drake') {
          if (dist < 3.8) {
            this.fireEnemyShot(m.x, m.y + 0.7, m.z, m.dirX * 11, m.dirZ * 11, 1.0, 0xf97316, true);
          } else {
            this.fireEnemyShot(m.x, m.y + 0.8, m.z, m.dirX * 9.5, m.dirZ * 9.5, 0.75, 0xef4444, true);
          }
        } else if (m.def.id === 'crystal_golem') {
          this.spawnShockRing(m.x, m.y + 0.12, m.z, 6.5, 5.2, 0.75, 0xf472b6);
        } else if (m.def.style === 'heavy') {
          if (dist < 2.2) {
            this.damagePlayer(m.def.damage, false, m.def.isFire);
          } else {
            this.fireEnemyShot(m.x, m.y + 0.7, m.z, m.dirX * 8.5, m.dirZ * 8.5, 0.75, m.def.isFire ? 0xf97316 : 0x93c5fd, m.def.isFire);
          }
        }
      }
    } else if (m.aiState === 'act') {
      if (
        m.def.style === 'hopper' ||
        m.def.style === 'charger' ||
        m.def.style === 'flier' ||
        m.def.style === 'lurker' ||
        m.def.id === 'great_boar'
      ) {
        const dashSp = m.def.style === 'charger' || m.def.id === 'great_boar' ? 8.2 : 5.8;
        m.x += m.dirX * dashSp * dt;
        m.z += m.dirZ * dashSp * dt;
        if (Math.hypot(this.px - m.x, this.pz - m.z) < 1.15) {
          this.damagePlayer(m.def.damage, false, m.def.isFire);
          if (m.def.slowsOnHit) this.playerSlowTimer = 2.5;
        }
      }
      if (m.aiTimer <= 0) {
        m.aiState = 'cooldown';
        m.aiTimer = m.def.isTough ? 1.55 : 1.05;
      }
    } else if (m.aiState === 'cooldown') {
      if (m.aiTimer <= 0) {
        m.aiState = 'chase';
        m.aiTimer = 0.7;
      }
    }
  }

  private showRedLineTelegraph(m: ActiveMonster, len: number): void {
    if (m.telegraphLine) this.entityGroup.remove(m.telegraphLine);
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.05, len),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.78 })
    );
    const ang = Math.atan2(m.dirX, m.dirZ);
    line.rotation.y = ang;
    line.position.set(m.x + m.dirX * (len * 0.5), m.y + 0.08, m.z + m.dirZ * (len * 0.5));
    this.entityGroup.add(line);
    m.telegraphLine = line;
  }

  private spawnWorldMonster(): void {
    const ang = Math.random() * Math.PI * 2;
    const dist = 9.5 + Math.random() * 4;
    this.spawnSingleMonsterAt(this.px + Math.cos(ang) * dist, this.pz + Math.sin(ang) * dist);
  }

  private spawnSingleMonsterAt(sx: number, sz: number): void {
    const wk = this.getActiveWorldKind();
    const diff = this.getActiveDiff();
    const t = this.worldGen.getTile(Math.round(sx), Math.round(sz), diff);
    if (!t || t.surface === 'void' || t.surface === 'deep_water' || t.surface === 'lava') return;

    const worldKey = wk.startsWith('alien') ? 'alien' : wk;
    const hasToughAlready = this.monsters.some((m) => m.def.isTough);

    // Spawn tough creature / Security robot occasionally (1 at a time)
    if (!hasToughAlready && this.toughSpawnCooldown <= 0 && Math.random() < 0.25) {
      const tough = MONSTERS.find((m) => m.world === worldKey && m.isTough);
      if (tough) {
        this.toughSpawnCooldown = 55;
        this.instantiateMonster(tough, sx, sz, (t.step + 1) * STEP_HEIGHT);
        this.callbacks.onToast(`Watch out! A ${tough.name} appeared!`, '#f97316');
        return;
      }
    }

    let pool = MONSTERS.filter((m) => m.world === worldKey && !m.isTough);
    if (wk === 'moonbase' && !t.isIndoor) {
      pool = pool.filter((m) => m.outdoorAllowedInBase);
    }
    if (pool.length === 0) return;

    // In alien_machines, Drones are much commoner!
    let def = pool[Math.floor(Math.random() * pool.length)];
    if (wk === 'alien_machines' && Math.random() < 0.55) {
      def = MONSTERS.find((m) => m.id === 'drone') ?? def;
    }
    this.instantiateMonster(def, sx, sz, (t.step + 1) * STEP_HEIGHT);
  }

  private instantiateMonster(def: MonsterDef, x: number, z: number, y: number): void {
    const mesh = buildMonsterMesh(def);
    mesh.position.set(x, y, z);
    this.entityGroup.add(mesh);
    this.monsters.push({
      uid: `m_${Date.now()}_${Math.random()}`,
      def,
      mesh,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      hp: def.hp,
      maxHp: def.hp,
      hitAggro: false,
      aiState: 'idle',
      aiTimer: 0.5,
      dirX: 0,
      dirZ: 1,
      slowTimer: 0,
      burnTimer: 0,
      burnTick: 0,
      bleedTimer: 0,
      glueTimer: 0,
      freezeTimer: 0
    });
  }

  // ==================== KAIWAN BOSS ON SATURN (480 HP, 3 PHASES) ====================

  private spawnKaiwan(): void {
    const rig = buildKaiwanMesh();
    const y = 3 * STEP_HEIGHT;
    rig.root.position.set(0, y, -10);
    this.entityGroup.add(rig.root);
    this.kaiwan = {
      awake: false,
      hp: KAIWAN_DEF.hp,
      maxHp: KAIWAN_DEF.hp,
      phase: 1,
      x: 0,
      y,
      z: -10,
      state: 'idle',
      timer: 1.2,
      dirX: 0,
      dirZ: 1,
      burnTimer: 0,
      burnTick: 0,
      outOfArenaTimer: 0,
      rig
    };
  }

  private applyHitToKaiwan(dmg: number, gemId?: string, burn = false): void {
    if (!this.kaiwan || !this.kaiwan.awake) return;
    sfx.hit();
    this.kaiwan.hp = Math.max(0, this.kaiwan.hp - dmg);
    // Frost blade doesn't slow him and nothing knocks him back; Flame blade DOES burn him!
    if (burn) this.kaiwan.burnTimer = 3.0;

    // Phase changes at 2/3 (320 HP) and 1/3 (160 HP)!
    if (this.kaiwan.phase === 1 && this.kaiwan.hp <= (this.kaiwan.maxHp * 2) / 3) {
      this.kaiwan.phase = 2;
      sfx.roar();
      this.spawnShockRing(this.kaiwan.x, this.kaiwan.y + 0.12, this.kaiwan.z, 13, 6.5, 1, 0xfacc15);
      this.callbacks.onToast('Kaiwan roars! Falling shards awaken!', '#c084fc');
    } else if (this.kaiwan.phase === 2 && this.kaiwan.hp <= this.kaiwan.maxHp / 3) {
      this.kaiwan.phase = 3;
      sfx.roar();
      this.spawnShockRing(this.kaiwan.x, this.kaiwan.y + 0.12, this.kaiwan.z, 13, 7.5, 1, 0xef4444);
      this.callbacks.onToast('Kaiwan enters his final fury!', '#ef4444');
    }

    if (this.kaiwan.hp <= 0) {
      this.onKaiwanBeaten(gemId);
    }
    this.callbacks.onHudDirty();
  }

  private onKaiwanBeaten(gemId?: string): void {
    if (!this.kaiwan) return;
    if (gemId === 'ruby') this.healPlayer(0.25);
    this.entityGroup.remove(this.kaiwan.rig.root);
    this.kaiwan = undefined;
    this.save.monstersBeaten++;
    this.save.kaiwanBeatenCount++;
    this.save.hearts = this.save.maxHearts; // Beating Kaiwan fills your hearts!
    sfx.chime();
    saveGameToStorage(this.save);
    this.callbacks.onHudDirty();
    this.callbacks.onWinKaiwan();
  }

  private updateKaiwan(dt: number): void {
    if (!this.kaiwan) return;
    const k = this.kaiwan;
    k.rig.ring.rotation.z += dt * 1.8;

    const dist = Math.hypot(this.px - k.x, this.pz - k.z);
    if (!k.awake) {
      if (dist <= KAIWAN_DEF.wakeRadius) {
        k.awake = true;
        k.rig.chains.visible = false;
        sfx.roar();
        this.callbacks.onToast('Kaiwan shatters his chains and awakens!', '#c084fc');
        this.callbacks.onHudDirty();
      }
      return;
    }

    // Stay out of arena (center 0, -10, radius 13.5) for 4 seconds -> resets to full strength!
    if (Math.hypot(this.px, this.pz + 10) > 13.8) {
      k.outOfArenaTimer += dt;
      if (k.outOfArenaTimer >= 4) {
        k.awake = false;
        k.hp = k.maxHp;
        k.phase = 1;
        k.x = 0;
        k.z = -10;
        k.rig.root.position.set(0, k.y, -10);
        k.rig.chains.visible = true;
        this.callbacks.onToast('Kaiwan returned to full strength.', '#94a3b8');
        this.callbacks.onHudDirty();
        return;
      }
    } else {
      k.outOfArenaTimer = 0;
    }

    if (k.burnTimer > 0) {
      k.burnTimer -= dt;
      k.burnTick += dt;
      if (k.burnTick >= 1) {
        k.burnTick = 0;
        this.applyHitToKaiwan(1);
        if (!this.kaiwan) return;
      }
    }

    // 14% quicker each phase change!
    const speedFactor = k.phase === 1 ? 1 : k.phase === 2 ? 1.14 : 1.3;
    k.timer -= dt * speedFactor;

    const toPx = (this.px - k.x) / Math.max(0.01, dist);
    const toPz = (this.pz - k.z) / Math.max(0.01, dist);

    if (k.state === 'idle') {
      k.rig.root.rotation.y = Math.atan2(toPx, toPz);
      if (dist > 2.6) {
        k.x += toPx * 2.5 * speedFactor * dt;
        k.z += toPz * 2.5 * speedFactor * dt;
      }
      if (k.timer <= 0) {
        const choices: ('slam_wind' | 'shards_wind' | 'charge_wind' | 'sky_wind')[] =
          k.phase >= 2
            ? ['slam_wind', 'shards_wind', 'charge_wind', 'sky_wind']
            : ['slam_wind', 'shards_wind', 'charge_wind'];
        k.state = choices[Math.floor(Math.random() * choices.length)];
        k.timer = 0.78;
        k.dirX = toPx;
        k.dirZ = toPz;
        k.rig.root.scale.set(1.14, 0.86, 1.14);
      }
    } else if (k.state === 'slam_wind' && k.timer <= 0) {
      k.rig.root.scale.setScalar(1);
      if (dist < 3.0) this.damagePlayer(2, false);
      this.spawnShockRing(k.x, k.y + 0.12, k.z, 13, 6.2, 1, 0xfde047);
      if (k.phase >= 2) {
        // Second ring after each slam from first change!
        setTimeout(() => {
          if (this.kaiwan?.awake) {
            this.spawnShockRing(this.kaiwan.x, this.kaiwan.y + 0.12, this.kaiwan.z, 13, 6.2, 1, 0xc084fc);
          }
        }, 420);
      }
      k.state = 'rest';
      k.timer = 1.25;
    } else if (k.state === 'shards_wind' && k.timer <= 0) {
      k.rig.root.scale.setScalar(1);
      // Ring shards in a fan: 3 at first, then 5, then 7 (1.5 dmg each; umbrella blocks!)
      const count = k.phase === 1 ? 3 : k.phase === 2 ? 5 : 7;
      const baseA = Math.atan2(k.dirX, k.dirZ);
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * 0.22;
        const a = baseA + off;
        this.fireEnemyShot(k.x, k.y + 1.4, k.z, Math.sin(a) * 10.5, Math.cos(a) * 10.5, 1.5, 0xfacc15);
      }
      k.state = 'idle';
      k.timer = 1.1;
    } else if (k.state === 'charge_wind' && k.timer <= 0) {
      k.rig.root.scale.setScalar(1);
      k.state = 'charge_run';
      k.timer = 0.75;
    } else if (k.state === 'charge_run') {
      const nx = k.x + k.dirX * 13 * dt;
      const nz = k.z + k.dirZ * 13 * dt;
      if (Math.hypot(nx, nz + 10) < 12.2) {
        k.x = nx;
        k.z = nz;
      }
      if (Math.hypot(this.px - k.x, this.pz - k.z) < 1.8) {
        this.damagePlayer(2, false);
      }
      if (k.timer <= 0) {
        k.state = 'rest';
        k.timer = 1.35;
      }
    } else if (k.state === 'sky_wind' && k.timer <= 0) {
      k.rig.root.scale.setScalar(1);
      // Falling shards where ground is marked: 8 in phase 2, 11 in phase 3 (1.5 dmg each)
      const count = k.phase === 2 ? 8 : 11;
      for (let i = 0; i < count; i++) {
        const mx = i === 0 ? this.px : (Math.random() - 0.5) * 18;
        const mz = i === 0 ? this.pz : -10 + (Math.random() - 0.5) * 18;
        if (Math.hypot(mx, mz + 10) <= 12) {
          this.spawnFallingShardMark(mx, k.y + 0.06, mz, 1.15, 1.5);
        }
      }
      k.state = 'rest';
      k.timer = 1.25;
    } else if (k.state === 'rest' && k.timer <= 0) {
      k.state = 'idle';
      k.timer = 0.9;
    }

    k.rig.root.position.set(k.x, k.y, k.z);
  }

  private fireEnemyShot(x: number, y: number, z: number, vx: number, vz: number, damage: number, color: number, isFire = false): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 6, 6),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.set(x, y, z);
    this.entityGroup.add(mesh);
    this.projectiles.push({
      fromPlayer: false,
      x,
      y,
      z,
      vx,
      vz,
      damage,
      maxDist: 16,
      traveled: 0,
      burn: isFire,
      hitSet: new Set(),
      mesh
    });
  }

  private spawnShockRing(x: number, y: number, z: number, maxRadius: number, speed: number, damage: number, color: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.05, 32),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.entityGroup.add(mesh);
    this.shockRings.push({ x, y, z, radius: 0.6, maxRadius, speed, damage, hitPlayer: false, mesh });
  }

  private spawnFallingShardMark(x: number, y: number, z: number, timer: number, damage: number): void {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(1.1, 16),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.entityGroup.add(mesh);
    this.fallingShards.push({ x, y, z, timer, damage, mesh });
  }

  private updateProjectilesAndRings(dt: number): void {
    const sock = this.save.weaponSockets[this.save.equippedWeapon];
    const gemId = sock?.gemId;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.fromPlayer && p.homing) {
        const tgt = this.findNearestTarget(8);
        if (tgt) {
          const sp = Math.hypot(p.vx, p.vz);
          const dx = tgt.x - p.x;
          const dz = tgt.z - p.z;
          const d = Math.max(0.1, Math.hypot(dx, dz));
          p.vx = p.vx * 0.88 + (dx / d) * sp * 0.12;
          p.vz = p.vz * 0.88 + (dz / d) * sp * 0.12;
        }
      }

      const stepX = p.vx * dt;
      const stepZ = p.vz * dt;
      p.x += stepX;
      p.z += stepZ;
      p.traveled += Math.hypot(stepX, stepZ);
      p.mesh.position.set(p.x, p.y, p.z);

      let remove = p.traveled >= p.maxDist;

      if (p.fromPlayer) {
        for (const m of [...this.monsters]) {
          if (p.hitSet.has(m.uid) || m.aiState === 'burrowed') continue;
          if (Math.hypot(m.x - p.x, m.z - p.z) < 0.85) {
            p.hitSet.add(m.uid);
            this.applyHitToTarget(m.uid, p.damage, 1.1, gemId, p.slow, p.burn, p.barbed, p.sticky);
            if (p.splash) {
              for (const o of [...this.monsters]) {
                if (o.uid !== m.uid && Math.hypot(o.x - p.x, o.z - p.z) < 2.5) {
                  this.applyHitToTarget(o.uid, p.damage * 0.6, 0.8, undefined, p.slow, p.burn);
                }
              }
            }
            if (!p.pierce) {
              remove = true;
              break;
            }
          }
        }
        if (!remove && this.kaiwan?.awake && !p.hitSet.has('kaiwan')) {
          if (Math.hypot(this.kaiwan.x - p.x, this.kaiwan.z - p.z) < 1.35) {
            p.hitSet.add('kaiwan');
            this.applyHitToKaiwan(p.damage, gemId, p.burn);
            if (!p.pierce) remove = true;
          }
        }
      } else {
        if (Math.hypot(this.px - p.x, this.pz - p.z) < 0.72) {
          this.damagePlayer(p.damage, true, p.burn);
          remove = true;
        }
      }

      if (remove) {
        this.entityGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Expanding ground rings (jump over them!)
    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const r = this.shockRings[i];
      r.radius += r.speed * dt;
      r.mesh.scale.setScalar(r.radius);
      const dist = Math.hypot(this.px - r.x, this.pz - r.z);
      if (!r.hitPlayer && Math.abs(dist - r.radius) < 0.45 && this.py < r.y + 0.35) {
        r.hitPlayer = true;
        this.damagePlayer(r.damage, false);
      }
      if (r.radius >= r.maxRadius) {
        this.entityGroup.remove(r.mesh);
        this.shockRings.splice(i, 1);
      }
    }

    // Falling sky shards
    for (let i = this.fallingShards.length - 1; i >= 0; i--) {
      const f = this.fallingShards[i];
      f.timer -= dt;
      if (f.timer <= 0) {
        if (Math.hypot(this.px - f.x, this.pz - f.z) < 1.15) {
          this.damagePlayer(f.damage, false);
        }
        this.entityGroup.remove(f.mesh);
        this.fallingShards.splice(i, 1);
      }
    }
  }

  // ==================== PEACEFUL ANIMALS ====================

  private updateAnimals(dt: number): void {
    const wk = this.getActiveWorldKind();
    if (this.save.currentLocation !== 'world') return;

    const worldKey = wk.startsWith('alien') ? 'alien' : wk;
    if (this.animals.length < 4 && Math.random() < dt * 0.5) {
      const pool = PEACEFUL_ANIMALS.filter((a) => a.worlds.includes(worldKey as WorldKind | 'alien'));
      if (pool.length > 0) {
        const def = pool[Math.floor(Math.random() * pool.length)];
        const ang = Math.random() * Math.PI * 2;
        const x = this.px + Math.cos(ang) * 9;
        const z = this.pz + Math.sin(ang) * 9;
        const t = this.worldGen.getTile(Math.round(x), Math.round(z), this.getActiveDiff());
        if (t && t.surface !== 'void' && t.surface !== 'lava') {
          const mesh = buildAnimalMesh(def);
          const y = (t.step + 1) * STEP_HEIGHT;
          mesh.position.set(x, y, z);
          this.entityGroup.add(mesh);
          this.animals.push({
            uid: `a_${Date.now()}_${Math.random()}`,
            def,
            mesh,
            x,
            y,
            z,
            dirX: Math.cos(ang),
            dirZ: Math.sin(ang),
            timer: 2
          });
        }
      }
    }

    const hasFruit = this.save.pack.some(
      (s) => s.kind === 'food' && FOODS.find((f) => f.id === s.id)?.cooksPairInto === 'grilled_fruit_skewer'
    );

    for (let i = this.animals.length - 1; i >= 0; i--) {
      const a = this.animals[i];
      const dist = Math.hypot(this.px - a.x, this.pz - a.z);
      if (dist > 32) {
        this.entityGroup.remove(a.mesh);
        this.animals.splice(i, 1);
        continue;
      }

      if (a.leadingTo) {
        const dx = a.leadingTo.tx - a.x;
        const dz = a.leadingTo.tz - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.3) {
          a.x += (dx / d) * 3.8 * dt;
          a.z += (dz / d) * 3.8 * dt;
          a.mesh.rotation.y = Math.atan2(dx, dz);
        } else {
          // Arrived at buried spot: pop up treasure + ore!
          this.spawnTreasureAndOreAt(a.leadingTo.tx, a.leadingTo.tz, a.y, true);
          a.leadingTo = undefined;
          sfx.chime();
          this.callbacks.onToast(`The ${a.def.name} uncovered a buried find!`, '#facc15');
        }
      } else if (hasFruit && this.isWild5World() && dist < 3.5) {
        // Friendly wild animals wait for you when you carry fruit!
        a.mesh.rotation.y = Math.atan2(this.px - a.x, this.pz - a.z);
      } else {
        a.timer -= dt;
        if (a.timer <= 0) {
          a.timer = 1.8 + Math.random() * 2.5;
          const ang = dist < 2.5 ? Math.atan2(a.x - this.px, a.z - this.pz) : Math.random() * Math.PI * 2;
          a.dirX = Math.cos(ang);
          a.dirZ = Math.sin(ang);
        }
        const sp = a.def.behavior === 'fast' ? 4.4 : a.def.behavior === 'slow' ? 0.8 : 1.7;
        a.x += a.dirX * sp * dt;
        a.z += a.dirZ * sp * dt;
        a.mesh.rotation.y = Math.atan2(a.dirX, a.dirZ);
      }

      const t = this.worldGen.getTile(Math.round(a.x), Math.round(a.z), this.getActiveDiff());
      const hop = a.def.behavior === 'hop' ? Math.abs(Math.sin(this.save.playTimeSec * 7)) * 0.22 : 0;
      a.y = ((t?.step ?? 1) + 1) * STEP_HEIGHT + hop;
      a.mesh.position.set(a.x, a.y, a.z);
    }
  }

  // ==================== GROUND DROPS, BAG RECOVERY & WAYPOINT POINTER ====================

  spawnDrop(kind: GroundDrop['kind'], id: string, count: number, x: number, y: number, z: number): void {
    const col =
      kind === 'treasure'
        ? 0xfacc15
        : kind === 'powerup'
        ? POWERUP_MAP.get(id as PowerUpId)?.color ?? '#ef4444'
        : kind === 'weapon'
        ? '#38bdf8'
        : RESOURCES.find((r) => r.id === id)?.color ?? '#4ade80';
    const mesh = new THREE.Mesh(
      kind === 'treasure' ? new THREE.OctahedronGeometry(0.2, 0) : new THREE.BoxGeometry(0.26, 0.26, 0.26),
      new THREE.MeshLambertMaterial({ color: col })
    );
    const ox = x + (Math.random() - 0.5) * 0.65;
    const oz = z + (Math.random() - 0.5) * 0.65;
    mesh.position.set(ox, y + 0.25, oz);
    this.entityGroup.add(mesh);
    this.drops.push({
      uid: `d_${Date.now()}_${Math.random()}`,
      kind,
      id,
      count,
      x: ox,
      y,
      z: oz,
      age: 0,
      mesh
    });
  }

  private updateGroundDrops(dt: number): void {
    // Recover dropped resource bag on touch!
    const bag = this.save.droppedBag;
    if (
      bag &&
      this.save.currentLocation === 'world' &&
      bag.worldUid === this.save.activeWorldUid &&
      (!bag.floor || bag.floor === this.worldGen.currentFloor) &&
      Math.hypot(bag.x - this.px, bag.z - this.pz) < 1.35
    ) {
      for (const item of bag.items) {
        addToPack(this.save, item.id, 'resource', item.count);
      }
      this.save.droppedBag = undefined;
      this.rebuildBagMesh();
      sfx.chime();
      this.callbacks.onToast('Recovered all resources from your bag!', '#4ade80');
      this.callbacks.onHudDirty();
    }

    // Pocket magnet pulls finds from 4.4 tiles instead of 1.9!
    const pullRadius = this.save.ownedGear.includes('pocket_magnet') ? 4.4 : 1.9;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.mesh.rotation.y += dt * 2.4;
      d.mesh.position.y = d.y + 0.24 + Math.sin(d.age * 4) * 0.08;

      const dist = Math.hypot(this.px - d.x, this.pz - d.z);
      // Vanish after 3 minutes (180s) or if far away
      if (d.age > 180 || dist > 48) {
        this.entityGroup.remove(d.mesh);
        this.drops.splice(i, 1);
        continue;
      }

      if (dist <= pullRadius) {
        const sp = 9.5 * dt;
        d.x += ((this.px - d.x) / Math.max(0.05, dist)) * sp;
        d.z += ((this.pz - d.z) / Math.max(0.05, dist)) * sp;
        d.mesh.position.x = d.x;
        d.mesh.position.z = d.z;
      }

      if (dist < 0.65) {
        this.collectDrop(d);
        this.entityGroup.remove(d.mesh);
        this.drops.splice(i, 1);
      }
    }
  }

  private collectDrop(d: GroundDrop): void {
    if (d.kind === 'resource' || d.kind === 'food') {
      const added = addToPack(this.save, d.id, d.kind, d.count);
      if (added > 0) {
        sfx.pickup();
        this.callbacks.onToast(`+${added} ${getItemDisplayName(d.id)}`, '#4ade80');
      } else {
        this.callbacks.onToast('Pack is full (60/60)! Store resources at home.', '#f97316');
      }
    } else if (d.kind === 'treasure') {
      addTreasure(this.save, d.id, d.count);
      sfx.coin();
      this.callbacks.onToast(
        d.id === 'old_coin'
          ? `+${d.count * (this.save.ownedGear.includes('executive_badge') ? 2 : 1)} Old coin`
          : `Found treasure: ${getItemDisplayName(d.id)}!`,
        '#facc15'
      );
    } else if (d.kind === 'weapon') {
      if (!this.save.ownedWeapons.includes(d.id)) {
        this.save.ownedWeapons.push(d.id);
        sfx.chime();
        this.callbacks.onToast(`Found weapon: ${getItemDisplayName(d.id)}!`, '#38bdf8');
      }
    } else if (d.kind === 'powerup') {
      const pDef = POWERUP_MAP.get(d.id as PowerUpId);
      if (d.id === 'heart') {
        this.healPlayer(1);
        sfx.heal();
      } else if (pDef) {
        this.activeBuffs[d.id as PowerUpId] = pDef.durationSec;
        sfx.chime();
        this.callbacks.onToast(`${pDef.name}: ${pDef.description}!`, pDef.color);
      }
    }
    this.callbacks.onHudDirty();
  }

  private updatePointerArrow(): void {
    // Priority 1: Dropped Bag in current world
    const bag = this.save.droppedBag;
    let target: { x: number; z: number; color: number } | null = null;
    if (
      bag &&
      this.save.currentLocation === 'world' &&
      bag.worldUid === this.save.activeWorldUid &&
      (!bag.floor || bag.floor === this.worldGen.currentFloor)
    ) {
      target = { x: bag.x, z: bag.z, color: 0xf97316 };
    } else if (
      this.save.currentLocation === 'world' &&
      (this.save.ownedGear.includes('treasure_finder') || (this.activeBuffs.treasure_scan ?? 0) > 0)
    ) {
      // Nearest unopened chest or undug glint in active square!
      const diff = this.getActiveDiff();
      const isFin = this.worldGen.kind === 'skyscraper';
      const sq = this.worldGen.getSquare(isFin ? 0 : Math.floor(this.px / 64), isFin ? 0 : Math.floor(this.pz / 64), diff);
      let bestD = 999;
      for (const prop of sq.props.values()) {
        if (prop.kind === 'chest' && !diff.openedChests.includes(prop.key)) {
          const d = Math.hypot(prop.tx - this.px, prop.tz - this.pz);
          if (d < bestD) {
            bestD = d;
            target = { x: prop.tx, z: prop.tz, color: 0x22d3ee };
          }
        } else if (prop.kind === 'glint' && !diff.dugGlints.includes(`${prop.tx},${prop.tz}`)) {
          const d = Math.hypot(prop.tx - this.px, prop.tz - this.pz);
          if (d < bestD) {
            bestD = d;
            target = { x: prop.tx, z: prop.tz, color: 0xfacc15 };
          }
        }
      }
    }

    if (target && Math.hypot(target.x - this.px, target.z - this.pz) > 1.4) {
      const ang = Math.atan2(target.x - this.px, target.z - this.pz);
      this.pointerArrow.visible = true;
      this.pointerArrow.position.set(this.px + Math.sin(ang) * 1.25, this.py + 0.6, this.pz + Math.cos(ang) * 1.25);
      this.pointerArrow.rotation.set(Math.PI / 2, 0, -ang);
      (this.pointerArrow.material as THREE.MeshBasicMaterial).color.setHex(target.color);
    } else {
      this.pointerArrow.visible = false;
    }
  }

  private updateCamera(dt: number): void {
    // At viewQuarter = 0, North (-Z) is straight UP on screen!
    // Camera placed slightly tilted on the South (+Z) side with a subtle isometric angle (0.36 rad) so North stays at the top of the screen while 3D step sides remain rich and readable!
    const targetAngle = this.viewQuarter * (Math.PI / 2) + 0.22;
    const diff = Math.atan2(Math.sin(targetAngle - this.currentCamAngle), Math.cos(targetAngle - this.currentCamAngle));
    this.currentCamAngle += diff * Math.min(1, dt * 10);

    const dist = 26;
    const height = 24;
    this.camera.position.set(
      this.px + Math.sin(this.currentCamAngle) * dist,
      this.py + height,
      this.pz + Math.cos(this.currentCamAngle) * dist
    );
    this.camera.lookAt(this.px, this.py + 0.55, this.pz);

    // Keep shadow map centered around Morgan
    this.sunLight.position.set(this.px + 14, this.py + 26, this.pz + 12);
    this.sunLight.target.position.set(this.px, this.py, this.pz);
    this.sunLight.target.updateMatrixWorld();
  }
}
