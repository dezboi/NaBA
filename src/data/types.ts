export type WorldKind =
  | 'plain'
  | 'mountains'
  | 'desert'
  | 'volcanic'
  | 'moon'
  | 'alien_caps'
  | 'alien_spires'
  | 'alien_machines'
  | 'city'
  | 'suburbs'
  | 'moonbase'
  | 'skyscraper'
  | 'saturn'
  | 'home'
  | 'secret_store';

export type PortalBagCategory =
  | 'plain'
  | 'mountains'
  | 'desert'
  | 'volcanic'
  | 'moon'
  | 'alien'
  | 'city'
  | 'suburbs'
  | 'moonbase'
  | 'skyscraper';

export type RecipeWorldReq =
  | 'any'
  | 'start'
  | 'found'
  | 'plain'
  | 'mountains'
  | 'desert'
  | 'volcanic'
  | 'moon'
  | 'alien'
  | 'city'
  | 'suburbs'
  | 'moonbase'
  | 'skyscraper';

export interface Ingredient {
  id: string;
  count: number;
}

export interface ResourceDef {
  id: string;
  name: string;
  world: RecipeWorldReq;
  isOre?: boolean;
  isGem?: boolean;
  sellPriceEach?: number; // 3 for gems/heart_quartz/golden_scale; 0 for saturn_shard; undefined -> 5 for 1 coin
  unsellable?: boolean;
  color: string;
  icon: string;
  source: string;
}

export interface FoodDef {
  id: string;
  name: string;
  hearts: number;
  source: string;
  cooksInto?: string;
  cooksPairInto?: string; // needs 2 of same item (fruit or veg skewer)
  isFish?: boolean;
  color: string;
  icon: string;
}

export interface TreasureDef {
  id: string;
  name: string;
  world: RecipeWorldReq | 'every';
  worth: number;
  color: string;
  icon: string;
}

export type PowerUpId =
  | 'heart'
  | 'swift_feather'
  | 'mighty_berry'
  | 'guard_stone'
  | 'lucky_wish'
  | 'friendly_dog'
  | 'treasure_scan'
  | 'glowing_weapon'
  | 'sunshine'
  | 'bouncy_feet'
  | 'hidden';

export interface PowerUpDef {
  id: PowerUpId;
  name: string;
  description: string;
  durationSec: number; // 0 for instant
  color: string;
  icon: string;
}

export interface WeaponDef {
  id: string;
  name: string;
  world: RecipeWorldReq[];
  damage: number;
  reach: number;
  dps: number;
  cooldownSec: number;
  arcDeg: number; // width for melee
  knockback: number;
  isRanged?: boolean;
  isAxe?: boolean;
  treeChops?: number; // for axes
  scrapsNeeded?: number; // for ranged weapons
  scrapPool?: 'city' | 'moonbase' | 'suburbs' | 'volcanic_moon';
  recipe?: Ingredient[];
  foundOnly?: boolean;
  starter?: boolean;
  special?: 'slow' | 'burn' | 'bolt' | 'splash' | 'beam' | 'chain' | 'scatter' | 'flamer' | 'comet';
  notes: string;
  color: string;
  bladeColor?: string;
}

export interface WeaponGemDef {
  id: string; // matches resource id of the gem
  name: string;
  effect: string;
  color: string;
}

export interface WeaponUpgradeDef {
  id: string;
  name: string;
  forRanged: boolean;
  description: string;
  worlds: RecipeWorldReq[];
  recipe: Ingredient[];
  color: string;
}

export interface DigToolDef {
  id: string;
  name: string;
  world: RecipeWorldReq;
  strikes: number;
  findChance: number; // 0..1
  gemBonus: number;
  doubleBonus: number;
  breaksRocksInstant?: boolean;
  starter?: boolean;
  recipe?: Ingredient[];
  color: string;
}

export interface UtilityGearDef {
  id: 'rope' | 'pcad' | 'pickaxe' | 'fishing_rod' | 'fishing_tackle';
  name: string;
  category: 'climbing' | 'utility';
  description: string;
  howToUse: string;
  recipe: Ingredient[];
  color: string;
}

export interface AlwaysOnGearDef {
  id: string;
  name: string;
  world: RecipeWorldReq;
  description: string;
  recipe: Ingredient[];
  color: string;
}

export interface PotionDef {
  id: string;
  name: string;
  world: RecipeWorldReq;
  knownAtStart?: boolean;
  description: string;
  recipe: Ingredient[];
  color: string;
}

export interface AbilityDef {
  id: string;
  name: string;
  description: string;
  price: number;
  source: 'city_book' | 'school' | 'hologram' | 'desert_ruin';
  color: string;
}

export type ClothingSlot = 'hat' | 'glasses' | 'scarf' | 'top' | 'bottom' | 'shoes';

export interface ClothingDef {
  id: string;
  name: string;
  slot: ClothingSlot;
  cost: number;
  spaceSuit?: boolean;
  color: string;
  accentColor?: string;
}

export interface HomeFurnitureDef {
  id: string;
  name: string;
  cost: number;
  description: string;
  color: string;
}

export interface DeliveryDef {
  id: string;
  itemId: string;
  itemKind: 'food' | 'resource';
  name: string;
  count: number;
  cost: number;
  worldReq: RecipeWorldReq;
}

export type FightStyle = 'hopper' | 'lurker' | 'charger' | 'flier' | 'heavy' | 'security_robot' | 'tough_wild';

export interface MonsterDrop {
  id: string;
  chance: number; // 0..1
  min?: number;
  max?: number;
}

export interface MonsterDef {
  id: string;
  name: string;
  world: WorldKind | 'alien';
  description: string;
  style: FightStyle;
  hp: number;
  damage: number;
  isFire?: boolean;
  isTough?: boolean;
  indoorOnly?: boolean;
  outdoorAllowedInBase?: boolean;
  slowsOnHit?: boolean;
  drops: MonsterDrop[];
  fixedCoins?: number;
  fixedGem?: string;
  color: string;
  accentColor: string;
  scale?: number;
}

export interface AnimalDef {
  id: string;
  name: string;
  worlds: (WorldKind | 'alien')[];
  description: string;
  behavior: 'hop' | 'walk' | 'fly' | 'swim' | 'float' | 'slow' | 'fast';
  color: string;
  accentColor: string;
  scale?: number;
}

export interface MorganAppearance {
  body: 'slim' | 'broad';
  skinColor: string;
  hairStyle: 'short' | 'bob' | 'curly' | 'ponytail' | 'spiky' | 'braids' | 'bun' | 'shaved';
  hairColor: string;
  eyeColor: string;
  facialHair: 'none' | 'stubble' | 'mustache' | 'beard' | 'goatee';
  plainTopColor: string;
  plainBottomColor: string;
  plainShoeColor: string;
  equippedClothes: Partial<Record<ClothingSlot, string>>;
}

export interface PackSlot {
  id: string; // resource, food, potion, upgrade, scrap_type, scroll
  kind: 'resource' | 'food' | 'potion';
  count: number;
}

export interface WeaponSocketState {
  gemId?: string;
  upgradeId?: string;
}

export interface PlacedFurniture {
  uid: string;
  defId: string;
  x: number;
  z: number;
  rot: number; // 0..3
  floor: 'main' | 'upstairs' | 'basement' | 'garden';
}

export interface SavedWorldDiff {
  dugTiles: string[]; // "tx,tz"
  openedChests: string[]; // "cx,cz,id"
  dugGlints: string[]; // "tx,tz"
  litFires: string[]; // "cx,cz"
  usedProps: Record<string, number>; // key -> timestamp / 1
  felledTrees: Record<string, number>; // key -> playTimeSec felled
  pickedPlants: Record<string, number>; // key -> playTimeSec picked
  brokenRocks: string[];
}

export interface KeptWorldState {
  uid: string;
  kind: WorldKind;
  seed: number;
  floorOrder?: string[]; // for skyscraper floors 2..39
  currentFloor?: number; // 1..40 for skyscraper
  playerPos: { x: number; y: number; z: number };
  safePos: { x: number; y: number; z: number; floor?: number };
  diff: SavedWorldDiff;
}

export interface DroppedBag {
  worldUid: string;
  x: number;
  y: number;
  z: number;
  floor?: number;
  items: { id: string; count: number }[];
}

export interface SaveGameData {
  version: 1;
  createdAt: number;
  playTimeSec: number;
  stepsWalked: number;
  monstersBeaten: number;
  kaiwanBeatenCount: number;
  appearance: MorganAppearance;
  maxHearts: number; // 5..10
  hearts: number;
  coins: number;
  pack: PackSlot[]; // max 60 slots, 99 each
  storageChest: Record<string, number>; // resources & potions, unlimited
  pantry: Record<string, number>; // food at home
  treasuresOwned: Record<string, number>;
  treasuresFoundEver: string[]; // out of 64
  ownedWeapons: string[];
  equippedWeapon: string;
  weaponSockets: Record<string, WeaponSocketState>;
  ownedUpgrades: Record<string, number>; // unequipped spare weapon upgrades
  ownedDigTools: string[];
  equippedDigTool: string;
  ownedUtility: string[]; // rope, pcad, pickaxe, fishing_rod, fishing_tackle
  ownedGear: string[]; // 17 always-on gear
  learnedAbilities: string[];
  equippedAbility?: string;
  learnedPotions: string[];
  scrapsByWeapon: Record<string, number>; // bolt_thrower: 0..3, etc.
  hasStrangeCandle: boolean;
  hasLitCandle: boolean;
  ownedClothes: string[];
  ownedFurniture: Record<string, number>; // unplaced count
  placedFurniture: PlacedFurniture[];
  pendingDeliveries: { itemId: string; itemKind: 'food' | 'resource'; count: number }[];
  hasLeftHomeSinceOrder: boolean;
  homeVegPickedAt: Record<string, number>; // plot key -> playTimeSec
  visitedWorlds: WorldKind[];
  portalDeck: PortalBagCategory[]; // remaining worlds in current shuffle cycle
  currentLocation: 'world' | 'home' | 'saturn' | 'secret_store';
  returnToWorldPos?: { x: number; y: number; z: number; floor?: number; fromSecretStore?: boolean };
  activeWorldUid: string;
  otherWorldUid?: string;
  keptWorlds: Record<string, KeptWorldState>;
  droppedBag?: DroppedBag;
  zoom: number;
}
