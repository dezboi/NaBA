import {
  ALWAYS_ON_GEAR,
  DIG_TOOLS,
  EYE_PALETTE,
  HAIR_PALETTE,
  PLAIN_CLOTHES_PALETTE,
  POTIONS,
  SKIN_PALETTE,
  UTILITY_GEAR,
  WEAPON_UPGRADES,
  WEAPONS
} from '../data/equipment';
import { FOOD_MAP, RESOURCE_MAP, TREASURE_MAP } from '../data/items';
import {
  Ingredient,
  KeptWorldState,
  MorganAppearance,
  PortalBagCategory,
  RecipeWorldReq,
  SaveGameData,
  SavedWorldDiff,
  WorldKind
} from '../data/types';
import { generateSkyscraperFloorOrder } from '../world/WorldGenerator';

const SAVE_KEY = 'naba_save_v1';
const ZOOM_KEY = 'naba_zoom_v1';

export const ALL_PORTAL_CATEGORIES: PortalBagCategory[] = [
  'plain',
  'mountains',
  'desert',
  'volcanic',
  'moon',
  'alien',
  'city',
  'suburbs',
  'moonbase',
  'skyscraper'
];

export function emptyWorldDiff(): SavedWorldDiff {
  return {
    dugTiles: [],
    openedChests: [],
    dugGlints: [],
    litFires: [],
    usedProps: {},
    felledTrees: {},
    pickedPlants: {},
    brokenRocks: []
  };
}

export function defaultAppearance(): MorganAppearance {
  return {
    body: 'slim',
    skinColor: SKIN_PALETTE[2],
    hairStyle: 'short',
    hairColor: HAIR_PALETTE[2],
    eyeColor: EYE_PALETTE[0],
    facialHair: 'none',
    plainTopColor: PLAIN_CLOTHES_PALETTE[0],
    plainBottomColor: '#334155',
    plainShoeColor: '#78350f',
    equippedClothes: {}
  };
}

export function worldToCategory(kind: WorldKind): PortalBagCategory | null {
  if (kind === 'alien_caps' || kind === 'alien_spires' || kind === 'alien_machines') return 'alien';
  if (
    kind === 'plain' ||
    kind === 'mountains' ||
    kind === 'desert' ||
    kind === 'volcanic' ||
    kind === 'moon' ||
    kind === 'city' ||
    kind === 'suburbs' ||
    kind === 'moonbase' ||
    kind === 'skyscraper'
  ) {
    return kind;
  }
  return null;
}

export function createNewSave(appearance?: MorganAppearance): SaveGameData {
  const seed = Math.floor(Math.random() * 0x7fffffff) || 424242;
  const uid = 'world_1';
  const startWorld: KeptWorldState = {
    uid,
    kind: 'plain',
    seed,
    floorOrder: generateSkyscraperFloorOrder(seed),
    currentFloor: 1,
    playerPos: { x: 0, y: 0.84, z: 0 },
    safePos: { x: 0, y: 0.84, z: 0, floor: 1 },
    diff: emptyWorldDiff()
  };

  let savedZoom = 1.0;
  try {
    const z = Number(localStorage.getItem(ZOOM_KEY));
    if (z >= 0.66 && z <= 2.05) savedZoom = z;
  } catch {
    // ignore
  }

  // Shuffle remaining 9 portal world categories so every world comes up once before repeating
  const deck = ALL_PORTAL_CATEGORIES.filter((c) => c !== 'plain').sort(() => Math.random() - 0.5);

  return {
    version: 1,
    createdAt: Date.now(),
    playTimeSec: 0,
    stepsWalked: 0,
    monstersBeaten: 0,
    kaiwanBeatenCount: 0,
    appearance: appearance ?? defaultAppearance(),
    maxHearts: 5,
    hearts: 5,
    coins: 0,
    pack: [
      { id: 'root_tonic', kind: 'potion', count: 2 },
      { id: 'apple', kind: 'food', count: 2 }
    ],
    storageChest: {},
    pantry: {},
    treasuresOwned: {},
    treasuresFoundEver: [],
    ownedWeapons: ['simple_sword'],
    equippedWeapon: 'simple_sword',
    weaponSockets: {},
    ownedUpgrades: {},
    ownedDigTools: ['shovel_pick'],
    equippedDigTool: 'shovel_pick',
    ownedUtility: [],
    ownedGear: [],
    learnedAbilities: [],
    equippedAbility: undefined,
    learnedPotions: POTIONS.filter((p) => p.knownAtStart).map((p) => p.id),
    scrapsByWeapon: {},
    hasStrangeCandle: false,
    hasLitCandle: false,
    ownedClothes: [],
    ownedFurniture: {},
    placedFurniture: [],
    pendingDeliveries: [],
    hasLeftHomeSinceOrder: false,
    homeVegPickedAt: {},
    visitedWorlds: ['plain'],
    portalDeck: deck,
    currentLocation: 'world',
    activeWorldUid: uid,
    otherWorldUid: undefined,
    keptWorlds: { [uid]: startWorld },
    zoom: savedZoom
  };
}

export function loadSavedGame(): SaveGameData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveGameData;
    if (parsed && parsed.version === 1 && parsed.keptWorlds && parsed.activeWorldUid) {
      return parsed;
    }
  } catch {
    // ignore corrupt save
  }
  return null;
}

export function saveGameToStorage(save: SaveGameData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    localStorage.setItem(ZOOM_KEY, save.zoom.toFixed(3));
  } catch {
    // ignore quota errors
  }
}

export function hasSavedGame(): boolean {
  return loadSavedGame() !== null;
}

export function exportSaveToFile(save: SaveGameData): void {
  const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nowhere-and-back-again-save-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ==================== INVENTORY & CRAFTING HELPERS ====================

export function hasVisitedReq(save: SaveGameData, req: RecipeWorldReq): boolean {
  if (req === 'any' || req === 'start') return true;
  if (req === 'found') return false;
  if (req === 'alien') {
    return save.visitedWorlds.some((w) => w === 'alien_caps' || w === 'alien_spires' || w === 'alien_machines');
  }
  return save.visitedWorlds.includes(req as WorldKind);
}

export function countPackSlotsUsed(save: SaveGameData): number {
  return save.pack.length;
}

export function addToPack(
  save: SaveGameData,
  id: string,
  kind: 'resource' | 'food' | 'potion',
  amount: number
): number {
  let remaining = amount;
  for (const slot of save.pack) {
    if (slot.id === id && slot.kind === kind && slot.count < 99) {
      const add = Math.min(99 - slot.count, remaining);
      slot.count += add;
      remaining -= add;
      if (remaining <= 0) return amount;
    }
  }
  while (remaining > 0 && save.pack.length < 60) {
    const add = Math.min(99, remaining);
    save.pack.push({ id, kind, count: add });
    remaining -= add;
  }
  return amount - remaining;
}

export function removeFromPack(save: SaveGameData, id: string, amount: number): boolean {
  let total = 0;
  for (const s of save.pack) if (s.id === id) total += s.count;
  if (total < amount) return false;
  let rem = amount;
  for (let i = save.pack.length - 1; i >= 0 && rem > 0; i--) {
    if (save.pack[i].id === id) {
      const take = Math.min(save.pack[i].count, rem);
      save.pack[i].count -= take;
      rem -= take;
      if (save.pack[i].count <= 0) save.pack.splice(i, 1);
    }
  }
  return true;
}

export function getCountInPack(save: SaveGameData, id: string): number {
  let sum = 0;
  for (const s of save.pack) if (s.id === id) sum += s.count;
  return sum;
}

export function getAvailableAtHome(save: SaveGameData, id: string): number {
  return getCountInPack(save, id) + (save.storageChest[id] ?? 0) + (save.pantry[id] ?? 0);
}

export function canAffordIngredientsAtHome(save: SaveGameData, recipe: Ingredient[]): boolean {
  return recipe.every((ing) => getAvailableAtHome(save, ing.id) >= ing.count);
}

export function spendIngredientsAtHome(save: SaveGameData, recipe: Ingredient[]): boolean {
  if (!canAffordIngredientsAtHome(save, recipe)) return false;
  for (const ing of recipe) {
    let rem = ing.count;
    // Take from pack first, then storageChest, then pantry
    for (let i = save.pack.length - 1; i >= 0 && rem > 0; i--) {
      if (save.pack[i].id === ing.id) {
        const take = Math.min(save.pack[i].count, rem);
        save.pack[i].count -= take;
        rem -= take;
        if (save.pack[i].count <= 0) save.pack.splice(i, 1);
      }
    }
    if (rem > 0 && (save.storageChest[ing.id] ?? 0) > 0) {
      const take = Math.min(save.storageChest[ing.id], rem);
      save.storageChest[ing.id] -= take;
      if (save.storageChest[ing.id] <= 0) delete save.storageChest[ing.id];
      rem -= take;
    }
    if (rem > 0 && (save.pantry[ing.id] ?? 0) > 0) {
      const take = Math.min(save.pantry[ing.id], rem);
      save.pantry[ing.id] -= take;
      if (save.pantry[ing.id] <= 0) delete save.pantry[ing.id];
      rem -= take;
    }
  }
  return true;
}

export function addTreasure(save: SaveGameData, treasureId: string, count = 1): void {
  if (!save.treasuresFoundEver.includes(treasureId)) {
    save.treasuresFoundEver.push(treasureId);
  }
  if (treasureId === 'old_coin') {
    const mult = save.ownedGear.includes('executive_badge') ? 2 : 1;
    save.coins += count * mult;
    return;
  }
  save.treasuresOwned[treasureId] = (save.treasuresOwned[treasureId] ?? 0) + count;
}

export function awardScrapOfPaper(save: SaveGameData, worldKind: WorldKind): string | null {
  // Order per guide:
  // City -> bolt_thrower first
  // Moon-base -> ray_gun first
  // Suburbs -> water_cannon then seed_scatterer
  // Volcanic & Moon -> storm_staff first, then flame_sprayer or comet_cannon
  const orderByWorld: Record<string, string[]> = {
    city: ['bolt_thrower', 'water_cannon', 'seed_scatterer', 'ray_gun', 'storm_staff', 'flame_sprayer', 'comet_cannon'],
    moonbase: ['ray_gun', 'comet_cannon', 'storm_staff', 'bolt_thrower', 'water_cannon', 'seed_scatterer', 'flame_sprayer'],
    suburbs: ['water_cannon', 'seed_scatterer', 'bolt_thrower', 'ray_gun', 'storm_staff', 'flame_sprayer', 'comet_cannon'],
    volcanic: ['storm_staff', 'flame_sprayer', 'comet_cannon', 'bolt_thrower', 'water_cannon', 'seed_scatterer', 'ray_gun'],
    moon: ['storm_staff', 'comet_cannon', 'flame_sprayer', 'ray_gun', 'bolt_thrower', 'water_cannon', 'seed_scatterer']
  };
  const order = orderByWorld[worldKind] ?? [
    'bolt_thrower',
    'water_cannon',
    'seed_scatterer',
    'ray_gun',
    'storm_staff',
    'flame_sprayer',
    'comet_cannon'
  ];

  for (const wid of order) {
    const w = WEAPONS.find((x) => x.id === wid);
    if (!w || !w.scrapsNeeded) continue;
    const cur = save.scrapsByWeapon[wid] ?? 0;
    if (cur < w.scrapsNeeded) {
      save.scrapsByWeapon[wid] = cur + 1;
      if (cur + 1 >= w.scrapsNeeded) {
        return `Completed recipe: ${w.name}! (${cur + 1}/${w.scrapsNeeded} scraps)`;
      }
      return `Scrap of paper for ${w.name} (${cur + 1}/${w.scrapsNeeded})`;
    }
  }
  save.coins += 5;
  return 'Scrap of paper (all shooting recipes known: +5 coins)';
}

export function awardPotionScroll(save: SaveGameData): string {
  const candidates = POTIONS.filter(
    (p) => !save.learnedPotions.includes(p.id) && hasVisitedReq(save, p.world)
  );
  if (candidates.length > 0) {
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    save.learnedPotions.push(pick.id);
    return `Learned potion recipe: ${pick.name}!`;
  }
  const anyLeft = POTIONS.filter((p) => !save.learnedPotions.includes(p.id));
  if (anyLeft.length > 0) {
    const pick = anyLeft[0];
    save.learnedPotions.push(pick.id);
    return `Learned potion recipe: ${pick.name}!`;
  }
  save.coins += 8;
  return 'Potion scroll (all potions known: +8 coins)';
}

export function getItemDisplayName(id: string): string {
  return (
    RESOURCE_MAP.get(id)?.name ??
    FOOD_MAP.get(id)?.name ??
    TREASURE_MAP.get(id)?.name ??
    POTIONS.find((p) => p.id === id)?.name ??
    WEAPONS.find((w) => w.id === id)?.name ??
    DIG_TOOLS.find((d) => d.id === id)?.name ??
    UTILITY_GEAR.find((u) => u.id === id)?.name ??
    ALWAYS_ON_GEAR.find((g) => g.id === id)?.name ??
    WEAPON_UPGRADES.find((u) => u.id === id)?.name ??
    id
  );
}

export function getRecipesUsingMaterial(matId: string): string[] {
  const uses: string[] = [];
  for (const w of WEAPONS) if (w.recipe?.some((i) => i.id === matId)) uses.push(w.name);
  for (const d of DIG_TOOLS) if (d.recipe?.some((i) => i.id === matId)) uses.push(d.name);
  for (const u of UTILITY_GEAR) if (u.recipe.some((i) => i.id === matId)) uses.push(u.name);
  for (const g of ALWAYS_ON_GEAR) if (g.recipe.some((i) => i.id === matId)) uses.push(g.name);
  for (const up of WEAPON_UPGRADES) if (up.recipe.some((i) => i.id === matId)) uses.push(up.name);
  for (const p of POTIONS) if (p.recipe.some((i) => i.id === matId)) uses.push(p.name);
  if (matId === 'saturn_shard') uses.push('Lit candle');
  return uses;
}
