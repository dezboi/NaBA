import {
  AbilityDef,
  AlwaysOnGearDef,
  ClothingDef,
  DeliveryDef,
  DigToolDef,
  HomeFurnitureDef,
  PotionDef,
  UtilityGearDef,
  WeaponDef,
  WeaponGemDef,
  WeaponUpgradeDef
} from './types';

export const WEAPONS: WeaponDef[] = [
  // Melee weapons
  {
    id: 'simple_sword',
    name: 'Simple sword',
    world: ['start'],
    damage: 1,
    reach: 1.25,
    dps: 2.9,
    cooldownSec: 1 / 2.9,
    arcDeg: 80,
    knockback: 1.2,
    starter: true,
    notes: 'You start with it',
    color: '#94a3b8',
    bladeColor: '#cbd5e1'
  },
  {
    id: 'flint_edged_sword',
    name: 'Flint-edged sword',
    world: ['any'],
    damage: 1.5,
    reach: 1.25,
    dps: 4.4,
    cooldownSec: 1.5 / 4.4,
    arcDeg: 82,
    knockback: 1.3,
    recipe: [
      { id: 'flint', count: 4 },
      { id: 'tough_root', count: 3 }
    ],
    notes: 'Sharp flint bound to rootwood',
    color: '#6b7280',
    bladeColor: '#9ca3af'
  },
  {
    id: 'copper_sword',
    name: 'Copper sword',
    world: ['any'],
    damage: 2,
    reach: 1.35,
    dps: 6.1,
    cooldownSec: 2 / 6.1,
    arcDeg: 85,
    knockback: 1.4,
    recipe: [
      { id: 'copper_nugget', count: 6 },
      { id: 'river_clay', count: 4 },
      { id: 'tough_root', count: 2 }
    ],
    notes: 'Cast copper blade',
    color: '#d97736',
    bladeColor: '#f59e0b'
  },
  {
    id: 'amber_blade',
    name: 'Amber blade',
    world: ['any'],
    damage: 3,
    reach: 1.5,
    dps: 10,
    cooldownSec: 0.3,
    arcDeg: 90,
    knockback: 1.6,
    recipe: [
      { id: 'amber', count: 3 },
      { id: 'copper_nugget', count: 8 },
      { id: 'wasp_stinger', count: 3 }
    ],
    notes: 'Best of the plain',
    color: '#f59e0b',
    bladeColor: '#fbbf24'
  },
  {
    id: 'old_spear',
    name: 'Old spear',
    world: ['found'],
    damage: 1.5,
    reach: 2.1,
    dps: 4.2,
    cooldownSec: 1.5 / 4.2,
    arcDeg: 42,
    knockback: 1.3,
    foundOnly: true,
    notes: 'Long and narrow; found in chests and glints',
    color: '#92400e',
    bladeColor: '#cbd5e1'
  },
  {
    id: 'stone_hammer',
    name: 'Stone hammer',
    world: ['found'],
    damage: 2.5,
    reach: 1.25,
    dps: 4.3,
    cooldownSec: 2.5 / 4.3,
    arcDeg: 118,
    knockback: 2.8,
    foundOnly: true,
    notes: 'Slow and wide; strong knock-back; found in chests',
    color: '#78716c',
    bladeColor: '#a8a29e'
  },
  {
    id: 'iron_sword',
    name: 'Iron sword',
    world: ['mountains'],
    damage: 2.5,
    reach: 1.4,
    dps: 7.8,
    cooldownSec: 2.5 / 7.8,
    arcDeg: 88,
    knockback: 1.5,
    recipe: [
      { id: 'iron_ore', count: 6 },
      { id: 'ice_fang', count: 2 },
      { id: 'tough_root', count: 2 }
    ],
    notes: 'Forged mountain iron',
    color: '#64748b',
    bladeColor: '#e2e8f0'
  },
  {
    id: 'frost_blade',
    name: 'Frost blade',
    world: ['mountains'],
    damage: 3.5,
    reach: 1.5,
    dps: 11.7,
    cooldownSec: 3.5 / 11.7,
    arcDeg: 92,
    knockback: 1.6,
    special: 'slow',
    recipe: [
      { id: 'ice_crystal', count: 3 },
      { id: 'iron_ore', count: 8 },
      { id: 'frost_gel', count: 4 }
    ],
    notes: 'Slows monsters to under half speed for 2.5 seconds',
    color: '#38bdf8',
    bladeColor: '#bae6fd'
  },
  {
    id: 'golden_spear',
    name: 'Golden spear',
    world: ['desert'],
    damage: 3,
    reach: 2.4,
    dps: 9.4,
    cooldownSec: 3 / 9.4,
    arcDeg: 48,
    knockback: 1.6,
    recipe: [
      { id: 'gold_nugget', count: 8 },
      { id: 'scorpion_sting', count: 2 },
      { id: 'cactus_spine', count: 4 },
      { id: 'turquoise', count: 1 }
    ],
    notes: 'Long reach',
    color: '#eab308',
    bladeColor: '#fde047'
  },
  {
    id: 'obsidian_axe',
    name: 'Obsidian axe',
    world: ['volcanic'],
    damage: 5,
    reach: 1.45,
    dps: 8.9,
    cooldownSec: 5 / 8.9,
    arcDeg: 115,
    knockback: 2.6,
    isAxe: true,
    treeChops: 2,
    recipe: [
      { id: 'obsidian', count: 8 },
      { id: 'cinder_plate', count: 3 },
      { id: 'tough_root', count: 3 }
    ],
    notes: 'Slow and wide; strong knock-back; also fells trees in 2 chops',
    color: '#312e81',
    bladeColor: '#4c1d95'
  },
  {
    id: 'flame_blade',
    name: 'Flame blade',
    world: ['volcanic'],
    damage: 3.5,
    reach: 1.5,
    dps: 11.7,
    cooldownSec: 3.5 / 11.7,
    arcDeg: 92,
    knockback: 1.6,
    special: 'burn',
    recipe: [
      { id: 'fire_gem', count: 3 },
      { id: 'obsidian', count: 6 },
      { id: 'living_ember', count: 4 }
    ],
    notes: 'Sets monsters alight for 3 more damage; fire monsters don’t burn',
    color: '#ef4444',
    bladeColor: '#fb923c'
  },
  {
    id: 'moon_blade',
    name: 'Moon blade',
    world: ['moon'],
    damage: 4,
    reach: 2,
    dps: 12.5,
    cooldownSec: 4 / 12.5,
    arcDeg: 108,
    knockback: 1.8,
    recipe: [
      { id: 'moonsilver', count: 8 },
      { id: 'starstone', count: 2 },
      { id: 'moon_crab_claw', count: 2 },
      { id: 'glimmer_wing', count: 3 }
    ],
    notes: 'Long and wide',
    color: '#cbd5e1',
    bladeColor: '#f8fafc'
  },
  {
    id: 'stop_sign',
    name: 'Stop sign',
    world: ['city'],
    damage: 5.5,
    reach: 1.6,
    dps: 9.2,
    cooldownSec: 5.5 / 9.2,
    arcDeg: 140,
    knockback: 3.4,
    recipe: [
      { id: 'city_steel', count: 8 },
      { id: 'nuts_and_bolts', count: 4 },
      { id: 'snapping_hinge', count: 2 },
      { id: 'ruby', count: 1 }
    ],
    notes: 'Widest swing and strongest knock-back; slow',
    color: '#dc2626',
    bladeColor: '#ef4444'
  },
  {
    id: 'garden_rake',
    name: 'Garden rake',
    world: ['suburbs'],
    damage: 3.5,
    reach: 2.75,
    dps: 9.7,
    cooldownSec: 3.5 / 9.7,
    arcDeg: 70,
    knockback: 1.7,
    recipe: [
      { id: 'brass_scrap', count: 8 },
      { id: 'mower_blade', count: 2 },
      { id: 'cats_eye_marble', count: 1 },
      { id: 'tough_root', count: 3 }
    ],
    notes: 'Longest reach of all melee weapons',
    color: '#ca8a04',
    bladeColor: '#22c55e'
  },
  {
    id: 'laser_lance',
    name: 'Laser lance',
    world: ['moonbase'],
    damage: 4.5,
    reach: 2.6,
    dps: 13.2,
    cooldownSec: 4.5 / 13.2,
    arcDeg: 58,
    knockback: 1.8,
    recipe: [
      { id: 'titanium', count: 8 },
      { id: 'bottled_spark', count: 3 },
      { id: 'spare_fuse', count: 3 },
      { id: 'earthlight_opal', count: 1 }
    ],
    notes: 'Long and strong',
    color: '#38bdf8',
    bladeColor: '#7dd3fc'
  },
  {
    id: 'golden_scissors',
    name: 'Golden scissors',
    world: ['skyscraper'],
    damage: 3.5,
    reach: 1.45,
    dps: 17.5,
    cooldownSec: 0.2,
    arcDeg: 76,
    knockback: 0.6,
    recipe: [
      { id: 'bright_chrome', count: 8 },
      { id: 'strip_of_staples', count: 3 },
      { id: 'sunset_topaz', count: 1 }
    ],
    notes: 'Quickest of all; little knock-back',
    color: '#facc15',
    bladeColor: '#fef08a'
  },
  {
    id: 'plasma_sword',
    name: 'Plasma sword',
    world: ['alien'],
    damage: 5,
    reach: 1.65,
    dps: 19.2,
    cooldownSec: 5 / 19.2,
    arcDeg: 98,
    knockback: 1.9,
    recipe: [
      { id: 'void_gem', count: 3 },
      { id: 'strange_alloy', count: 8 },
      { id: 'stalker_lens', count: 1 }
    ],
    notes: 'Most damage a second',
    color: '#a855f7',
    bladeColor: '#2dd4bf'
  },

  // Other 4 Axes
  {
    id: 'flint_axe',
    name: 'Flint axe',
    world: ['any'],
    damage: 2,
    reach: 1.25,
    dps: 3.7,
    cooldownSec: 2 / 3.7,
    arcDeg: 110,
    knockback: 2.3,
    isAxe: true,
    treeChops: 5,
    recipe: [
      { id: 'flint', count: 4 },
      { id: 'tough_root', count: 4 }
    ],
    notes: 'Fells a tree in 5 chops',
    color: '#6b7280',
    bladeColor: '#9ca3af'
  },
  {
    id: 'copper_axe',
    name: 'Copper axe',
    world: ['any'],
    damage: 3,
    reach: 1.3,
    dps: 5.6,
    cooldownSec: 3 / 5.6,
    arcDeg: 112,
    knockback: 2.4,
    isAxe: true,
    treeChops: 4,
    recipe: [
      { id: 'copper_nugget', count: 6 },
      { id: 'wood', count: 5 },
      { id: 'tough_root', count: 2 }
    ],
    notes: 'Fells a tree in 4 chops',
    color: '#d97736',
    bladeColor: '#f59e0b'
  },
  {
    id: 'iron_axe',
    name: 'Iron axe',
    world: ['mountains'],
    damage: 4,
    reach: 1.4,
    dps: 7.4,
    cooldownSec: 4 / 7.4,
    arcDeg: 114,
    knockback: 2.5,
    isAxe: true,
    treeChops: 3,
    recipe: [
      { id: 'iron_ore', count: 7 },
      { id: 'wood', count: 6 },
      { id: 'stone_heart', count: 1 }
    ],
    notes: 'Fells a tree in 3 chops',
    color: '#64748b',
    bladeColor: '#cbd5e1'
  },
  {
    id: 'plasma_axe',
    name: 'Plasma axe',
    world: ['alien'],
    damage: 7,
    reach: 1.6,
    dps: 13.5,
    cooldownSec: 7 / 13.5,
    arcDeg: 120,
    knockback: 2.9,
    isAxe: true,
    treeChops: 1,
    recipe: [
      { id: 'void_gem', count: 2 },
      { id: 'strange_alloy', count: 8 },
      { id: 'snapper_sap', count: 2 },
      { id: 'wood', count: 8 }
    ],
    notes: 'Fells a tree in a single chop',
    color: '#2dd4bf',
    bladeColor: '#c084fc'
  },

  // 7 Ranged weapons (unlocked by scraps of paper)
  {
    id: 'bolt_thrower',
    name: 'Bolt thrower',
    world: ['city'],
    damage: 3,
    reach: 8.5,
    dps: 6,
    cooldownSec: 0.5,
    arcDeg: 20,
    knockback: 1.1,
    isRanged: true,
    scrapsNeeded: 3,
    scrapPool: 'city',
    special: 'bolt',
    recipe: [
      { id: 'city_steel', count: 6 },
      { id: 'nuts_and_bolts', count: 5 },
      { id: 'wood', count: 3 },
      { id: 'snapping_hinge', count: 1 }
    ],
    notes: 'Shoots monsters from far away (3 scraps in city)',
    color: '#64748b',
    bladeColor: '#94a3b8'
  },
  {
    id: 'water_cannon',
    name: 'Water cannon',
    world: ['suburbs'],
    damage: 4.5,
    reach: 9,
    dps: 8.2,
    cooldownSec: 4.5 / 8.2,
    arcDeg: 25,
    knockback: 1.5,
    isRanged: true,
    scrapsNeeded: 4,
    scrapPool: 'suburbs',
    special: 'splash',
    recipe: [
      { id: 'brass_scrap', count: 8 },
      { id: 'endless_suds', count: 3 },
      { id: 'hose_coil', count: 2 },
      { id: 'cats_eye_marble', count: 1 }
    ],
    notes: 'Shoots from far away and splashes nearby monsters (4 scraps)',
    color: '#38bdf8',
    bladeColor: '#22c55e'
  },
  {
    id: 'ray_gun',
    name: 'Ray gun',
    world: ['moonbase'],
    damage: 5,
    reach: 10,
    dps: 8.3,
    cooldownSec: 5 / 8.3,
    arcDeg: 18,
    knockback: 1.0,
    isRanged: true,
    scrapsNeeded: 5,
    scrapPool: 'moonbase',
    special: 'beam',
    recipe: [
      { id: 'titanium', count: 10 },
      { id: 'spare_fuse', count: 5 },
      { id: 'bottled_spark', count: 3 },
      { id: 'earthlight_opal', count: 2 }
    ],
    notes: 'Beam goes through every monster in a line (5 scraps)',
    color: '#e2e8f0',
    bladeColor: '#38bdf8'
  },
  {
    id: 'storm_staff',
    name: 'Storm staff',
    world: ['volcanic', 'moon'],
    damage: 6,
    reach: 9.5,
    dps: 9.7,
    cooldownSec: 6 / 9.7,
    arcDeg: 24,
    knockback: 1.2,
    isRanged: true,
    scrapsNeeded: 5,
    scrapPool: 'volcanic_moon',
    special: 'chain',
    recipe: [
      { id: 'starstone', count: 2 },
      { id: 'moonsilver', count: 6 },
      { id: 'fire_gem', count: 2 },
      { id: 'wood', count: 6 }
    ],
    notes: 'Lightning leaps on to up to 3 more monsters close by (5 scraps)',
    color: '#fde047',
    bladeColor: '#60a5fa'
  },
  {
    id: 'seed_scatterer',
    name: 'Seed scatterer',
    world: ['suburbs'],
    damage: 1.2,
    reach: 4.6,
    dps: 9.6,
    cooldownSec: 0.75,
    arcDeg: 45,
    knockback: 1.3,
    isRanged: true,
    scrapsNeeded: 4,
    scrapPool: 'suburbs',
    special: 'scatter',
    recipe: [
      { id: 'packet_of_seeds', count: 8 },
      { id: 'gnome_hat', count: 3 },
      { id: 'mower_blade', count: 2 },
      { id: 'wood', count: 4 }
    ],
    notes: 'Fires six seeds at once, best up close (4 scraps)',
    color: '#84cc16',
    bladeColor: '#ef4444'
  },
  {
    id: 'flame_sprayer',
    name: 'Flame sprayer',
    world: ['volcanic'],
    damage: 0.9,
    reach: 3.8,
    dps: 5.6,
    cooldownSec: 0.16,
    arcDeg: 36,
    knockback: 0.3,
    isRanged: true,
    scrapsNeeded: 5,
    scrapPool: 'volcanic_moon',
    special: 'flamer',
    recipe: [
      { id: 'gold_nugget', count: 6 },
      { id: 'magma_gel', count: 4 },
      { id: 'living_ember', count: 3 },
      { id: 'sulphur', count: 4 }
    ],
    notes: 'Short stream of fire that passes through and burns monsters (5 scraps)',
    color: '#f97316',
    bladeColor: '#ef4444'
  },
  {
    id: 'comet_cannon',
    name: 'Comet cannon',
    world: ['moon'],
    damage: 9,
    reach: 10,
    dps: 8.2,
    cooldownSec: 9 / 8.2,
    arcDeg: 30,
    knockback: 2.4,
    isRanged: true,
    scrapsNeeded: 6,
    scrapPool: 'volcanic_moon',
    special: 'comet',
    recipe: [
      { id: 'moonsilver', count: 8 },
      { id: 'moon_ice', count: 6 },
      { id: 'stardust', count: 6 },
      { id: 'frost_gel', count: 4 }
    ],
    notes: 'Hardest single hit with huge icy burst that slows monsters (6 scraps)',
    color: '#bae6fd',
    bladeColor: '#fde047'
  }
];

export const WEAPON_GEMS: WeaponGemDef[] = [
  { id: 'amber', name: 'Amber', effect: 'About one hit in seven does triple damage', color: '#f59e0b' },
  { id: 'ice_crystal', name: 'Ice crystal', effect: 'Slows monsters down for 2.5 seconds', color: '#7dd3fc' },
  { id: 'turquoise', name: 'Turquoise', effect: 'Reaches a quarter further, and so do shots', color: '#14b8a6' },
  { id: 'fire_gem', name: 'Fire gem', effect: 'Sets monsters alight for 3 more damage', color: '#ef4444' },
  { id: 'ruby', name: 'Ruby', effect: 'Beating a monster gives back a quarter of a heart', color: '#e11d48' },
  { id: 'cats_eye_marble', name: 'Cat’s-eye marble', effect: 'The hit bounces on to a second monster close by, at half strength', color: '#22c55e' },
  { id: 'earthlight_opal', name: 'Earthlight opal', effect: 'Hits harder the fewer hearts you have left, up to 80% more', color: '#38bdf8' },
  { id: 'sunset_topaz', name: 'Sunset topaz', effect: 'Half of the monsters you beat drop an extra coin or two', color: '#fb923c' },
  { id: 'starstone', name: 'Starstone', effect: 'Hits burst into sparks that hurt other monsters close by', color: '#fef08a' },
  { id: 'void_gem', name: 'Void gem', effect: 'Pulls nearby monsters into the hit', color: '#a855f7' }
];

export const WEAPON_UPGRADES: WeaponUpgradeDef[] = [
  {
    id: 'seeking_scope',
    name: 'Seeking scope',
    forRanged: true,
    description: 'Shots curve toward monsters. Ray gun beam gets wider; storm staff jumps much further',
    worlds: ['desert', 'alien'],
    recipe: [
      { id: 'desert_glass', count: 3 },
      { id: 'vulture_plume', count: 2 },
      { id: 'stalker_lens', count: 1 }
    ],
    color: '#38bdf8'
  },
  {
    id: 'quick_loader',
    name: 'Quick loader',
    forRanged: true,
    description: 'Shoots faster, with 30% less time between shots',
    worlds: ['skyscraper', 'moonbase'],
    recipe: [
      { id: 'strip_of_staples', count: 2 },
      { id: 'giant_paperclip', count: 2 },
      { id: 'strong_little_motor', count: 1 },
      { id: 'squeaky_wheel', count: 1 },
      { id: 'hot_coffee_beans', count: 1 }
    ],
    color: '#facc15'
  },
  {
    id: 'barbed_tips',
    name: 'Barbed tips',
    forRanged: true,
    description: 'The wound keeps hurting for four seconds',
    worlds: ['desert', 'moon'],
    recipe: [
      { id: 'scorpion_sting', count: 2 },
      { id: 'wasp_stinger', count: 3 },
      { id: 'cactus_spine', count: 3 },
      { id: 'moon_crab_claw', count: 1 }
    ],
    color: '#ea580c'
  },
  {
    id: 'triple_nozzle',
    name: 'Triple nozzle',
    forRanged: true,
    description: 'Three shots in a fan, each a little weaker (Storm staff jumps to two more monsters)',
    worlds: ['city', 'moonbase'],
    recipe: [
      { id: 'cone_tip', count: 3 },
      { id: 'hydrant_valve', count: 1 },
      { id: 'air_filter', count: 1 }
    ],
    color: '#ef4444'
  },
  {
    id: 'sticky_shot',
    name: 'Sticky shot',
    forRanged: true,
    description: 'Glues monsters to the spot for 1.6 seconds (not tougher ones or Kaiwan)',
    worlds: ['city', 'moonbase', 'alien'],
    recipe: [
      { id: 'sludge_gel', count: 3 },
      { id: 'jar_of_lab_jelly', count: 2 },
      { id: 'three_eyed_goo', count: 2 }
    ],
    color: '#84cc16'
  },
  {
    id: 'power_coil',
    name: 'Power coil',
    forRanged: true,
    description: 'Bigger shots that do 40% more damage',
    worlds: ['city', 'volcanic', 'moon'],
    recipe: [
      { id: 'glowing_filament', count: 3 },
      { id: 'molten_core', count: 1 },
      { id: 'glimmer_wing', count: 2 }
    ],
    color: '#fb923c'
  },
  {
    id: 'heavy_grip',
    name: 'Heavy grip',
    forRanged: false,
    description: 'Knocks monsters much further',
    worlds: ['volcanic', 'desert'],
    recipe: [
      { id: 'cinder_plate', count: 2 },
      { id: 'sand_scale', count: 3 },
      { id: 'beetle_shell', count: 4 }
    ],
    color: '#78716c'
  },
  {
    id: 'silk_wrap',
    name: 'Silk wrap',
    forRanged: false,
    description: 'Swings faster, with a quarter less time between swings',
    worlds: ['moon', 'suburbs', 'skyscraper', 'moonbase'],
    recipe: [
      { id: 'worm_silk', count: 2 },
      { id: 'flying_newsprint', count: 3 },
      { id: 'crisp_paper', count: 2 },
      { id: 'wriggling_vine', count: 2 }
    ],
    color: '#fbcfe8'
  }
];

export const DIG_TOOLS: DigToolDef[] = [
  {
    id: 'shovel_pick',
    name: 'Shovel-pick',
    world: 'start',
    strikes: 3,
    findChance: 0.68,
    gemBonus: 0,
    doubleBonus: 0,
    starter: true,
    color: '#94a3b8'
  },
  {
    id: 'copper_shovel_pick',
    name: 'Copper shovel-pick',
    world: 'any',
    strikes: 2,
    findChance: 0.8,
    gemBonus: 0.04,
    doubleBonus: 0.1,
    recipe: [
      { id: 'copper_nugget', count: 4 },
      { id: 'tough_root', count: 4 }
    ],
    color: '#d97736'
  },
  {
    id: 'amber_shovel_pick',
    name: 'Amber shovel-pick',
    world: 'any',
    strikes: 1,
    findChance: 0.93,
    gemBonus: 0.08,
    doubleBonus: 0.2,
    recipe: [
      { id: 'amber', count: 2 },
      { id: 'copper_nugget', count: 6 },
      { id: 'bramble_thorn', count: 3 }
    ],
    color: '#f59e0b'
  },
  {
    id: 'iron_pick',
    name: 'Iron pick',
    world: 'mountains',
    strikes: 1,
    findChance: 1.0,
    gemBonus: 0.14,
    doubleBonus: 0.3,
    breaksRocksInstant: true,
    recipe: [
      { id: 'iron_ore', count: 5 },
      { id: 'stone_heart', count: 2 },
      { id: 'tough_root', count: 3 }
    ],
    color: '#cbd5e1'
  },
  {
    id: 'star_drill',
    name: 'Star drill',
    world: 'alien',
    strikes: 1,
    findChance: 1.0,
    gemBonus: 0.24,
    doubleBonus: 0.45,
    breaksRocksInstant: true,
    recipe: [
      { id: 'strange_alloy', count: 6 },
      { id: 'old_circuit', count: 5 },
      { id: 'snapper_sap', count: 2 }
    ],
    color: '#2dd4bf'
  }
];

export const UTILITY_GEAR: UtilityGearDef[] = [
  {
    id: 'rope',
    name: 'Rope',
    category: 'climbing',
    description: 'Climbs down any cliff, however deep',
    howToUse: 'Walk over the edge',
    recipe: [{ id: 'tough_root', count: 6 }],
    color: '#b45309'
  },
  {
    id: 'pcad',
    name: 'P-CAD',
    category: 'climbing',
    description: 'Shoots a piton to the top of any cliff and pulls you up, however high',
    howToUse: 'Face the cliff and press Climb',
    recipe: [
      { id: 'copper_nugget', count: 8 },
      { id: 'wood', count: 6 },
      { id: 'slime_gel', count: 4 },
      { id: 'flint', count: 4 }
    ],
    color: '#d97736'
  },
  {
    id: 'pickaxe',
    name: 'Pickaxe',
    category: 'utility',
    description: 'Breaks rocks and crystals for the minerals inside (4 blows)',
    howToUse: 'Stand beside a rock and hold Break',
    recipe: [
      { id: 'flint', count: 5 },
      { id: 'copper_nugget', count: 4 },
      { id: 'tough_root', count: 3 }
    ],
    color: '#94a3b8'
  },
  {
    id: 'fishing_rod',
    name: 'Fishing rod',
    category: 'utility',
    description: 'Catches fish in plain, mountains and desert ponds once you have tackle too',
    howToUse: 'Face deep water and press Fish, then Reel in when float dips',
    recipe: [
      { id: 'wood', count: 4 },
      { id: 'tough_root', count: 4 }
    ],
    color: '#a87042'
  },
  {
    id: 'fishing_tackle',
    name: 'Fishing tackle',
    category: 'utility',
    description: 'Hooks, line and a float; works with the fishing rod',
    howToUse: 'Works automatically with the rod',
    recipe: [
      { id: 'wasp_stinger', count: 2 },
      { id: 'copper_nugget', count: 2 },
      { id: 'tough_root', count: 2 }
    ],
    color: '#ef4444'
  }
];

export const ALWAYS_ON_GEAR: AlwaysOnGearDef[] = [
  {
    id: 'shell_vest',
    name: 'Shell vest',
    world: 'any',
    description: 'Hits hurt half as much',
    recipe: [
      { id: 'beetle_shell', count: 4 },
      { id: 'bramble_thorn', count: 3 },
      { id: 'tough_root', count: 3 }
    ],
    color: '#2563eb'
  },
  {
    id: 'iron_armour',
    name: 'Iron armour',
    world: 'mountains',
    description: 'Hits hurt a third as much',
    recipe: [
      { id: 'iron_ore', count: 8 },
      { id: 'shaggy_fur', count: 3 },
      { id: 'stone_heart', count: 1 }
    ],
    color: '#94a3b8'
  },
  {
    id: 'shield_belt',
    name: 'Shield belt',
    world: 'alien',
    description: 'Stops one hit every ten seconds',
    recipe: [
      { id: 'old_circuit', count: 4 },
      { id: 'three_eyed_goo', count: 4 },
      { id: 'void_gem', count: 1 }
    ],
    color: '#a855f7'
  },
  {
    id: 'ember_ward',
    name: 'Ember ward',
    world: 'volcanic',
    description: 'Lava and fire monsters can’t hurt you',
    recipe: [
      { id: 'molten_core', count: 1 },
      { id: 'magma_gel', count: 4 },
      { id: 'sulphur', count: 5 }
    ],
    color: '#f97316'
  },
  {
    id: 'sturdy_umbrella',
    name: 'Sturdy umbrella',
    world: 'city',
    description: 'Thrown and squirted things bounce off',
    recipe: [
      { id: 'cone_tip', count: 3 },
      { id: 'glowing_filament', count: 3 },
      { id: 'hydrant_valve', count: 1 }
    ],
    color: '#ef4444'
  },
  {
    id: 'medical_backpack',
    name: 'Medical backpack',
    world: 'moonbase',
    description: 'Gives back half a heart every 12 seconds',
    recipe: [
      { id: 'jar_of_lab_jelly', count: 4 },
      { id: 'air_filter', count: 1 },
      { id: 'spare_fuse', count: 3 },
      { id: 'earthlight_opal', count: 1 }
    ],
    color: '#f8fafc'
  },
  {
    id: 'hotel_slippers',
    name: 'Hotel slippers',
    world: 'skyscraper',
    description: 'Monsters notice you from 5 tiles, not 8.5',
    recipe: [
      { id: 'squeaky_wheel', count: 2 },
      { id: 'hot_coffee_beans', count: 1 },
      { id: 'bright_chrome', count: 3 },
      { id: 'pot_of_ink', count: 2 }
    ],
    color: '#e2e8f0'
  },
  {
    id: 'springy_boots',
    name: 'Springy boots',
    world: 'any',
    description: 'Walk 15% faster',
    recipe: [
      { id: 'slime_gel', count: 6 },
      { id: 'tough_root', count: 3 }
    ],
    color: '#4ade80'
  },
  {
    id: 'sand_striders',
    name: 'Sand striders',
    world: 'desert',
    description: 'Walk 28% faster',
    recipe: [
      { id: 'vulture_plume', count: 4 },
      { id: 'sand_scale', count: 2 },
      { id: 'desert_glass', count: 3 }
    ],
    color: '#f59e0b'
  },
  {
    id: 'roller_skates',
    name: 'Roller skates',
    world: 'city',
    description: 'Walk 40% faster',
    recipe: [
      { id: 'city_steel', count: 4 },
      { id: 'sludge_gel', count: 3 },
      { id: 'nuts_and_bolts', count: 3 }
    ],
    color: '#ec4899'
  },
  {
    id: 'yellow_wellies',
    name: 'Yellow wellies',
    world: 'suburbs',
    description: 'Water never slows you down',
    recipe: [
      { id: 'endless_suds', count: 4 },
      { id: 'hose_coil', count: 1 },
      { id: 'brass_scrap', count: 3 }
    ],
    color: '#facc15'
  },
  {
    id: 'moon_boots',
    name: 'Moon boots',
    world: 'moon',
    description: 'Jump onto ledges two steps high',
    recipe: [
      { id: 'worm_silk', count: 3 },
      { id: 'stardust', count: 5 },
      { id: 'moon_ice', count: 4 }
    ],
    color: '#c084fc'
  },
  {
    id: 'gliding_cloak',
    name: 'Gliding cloak',
    world: 'mountains',
    description: 'Float down from any height',
    recipe: [
      { id: 'shaggy_fur', count: 4 },
      { id: 'ice_fang', count: 3 },
      { id: 'ice_crystal', count: 1 }
    ],
    color: '#bae6fd'
  },
  {
    id: 'treasure_finder',
    name: 'Treasure finder',
    world: 'any',
    description: 'Points to the nearest chest or glint',
    recipe: [
      { id: 'amber', count: 1 },
      { id: 'copper_nugget', count: 3 },
      { id: 'river_clay', count: 3 }
    ],
    color: '#fbbf24'
  },
  {
    id: 'garden_gloves',
    name: 'Garden gloves',
    world: 'suburbs',
    description: 'Pick twice as much fruit and twice as many flowers',
    recipe: [
      { id: 'gnome_hat', count: 2 },
      { id: 'flying_newsprint', count: 3 },
      { id: 'packet_of_seeds', count: 4 }
    ],
    color: '#22c55e'
  },
  {
    id: 'pocket_magnet',
    name: 'Pocket magnet',
    world: 'moonbase',
    description: 'Finds fly to you from 4.4 tiles, not 1.9',
    recipe: [
      { id: 'titanium', count: 4 },
      { id: 'strong_little_motor', count: 2 },
      { id: 'wriggling_vine', count: 2 }
    ],
    color: '#ef4444'
  },
  {
    id: 'executive_badge',
    name: 'Executive badge',
    world: 'skyscraper',
    description: 'Every old coin you pick up counts as two',
    recipe: [
      { id: 'giant_paperclip', count: 4 },
      { id: 'pot_of_ink', count: 3 },
      { id: 'crisp_paper', count: 2 },
      { id: 'sunset_topaz', count: 1 }
    ],
    color: '#fb923c'
  }
];

export const POTIONS: PotionDef[] = [
  {
    id: 'root_tonic',
    name: 'Root tonic',
    world: 'any',
    knownAtStart: true,
    description: 'Heals three hearts',
    recipe: [
      { id: 'tough_root', count: 2 },
      { id: 'slime_gel', count: 1 }
    ],
    color: '#4ade80'
  },
  {
    id: 'petal_tea',
    name: 'Petal tea',
    world: 'any',
    knownAtStart: true,
    description: 'Heals five hearts',
    recipe: [
      { id: 'flower_petals', count: 5 },
      { id: 'tough_root', count: 1 }
    ],
    color: '#fb7185'
  },
  {
    id: 'heart_potion',
    name: 'Heart potion',
    world: 'any',
    description: 'One more heart for good, up to ten in all',
    recipe: [
      { id: 'heart_quartz', count: 1 },
      { id: 'golden_scale', count: 1 },
      { id: 'amber', count: 1 },
      { id: 'tough_root', count: 2 }
    ],
    color: '#ef4444'
  },
  {
    id: 'swift_potion',
    name: 'Swift potion',
    world: 'any',
    description: 'You walk faster for a minute',
    recipe: [
      { id: 'flower_petals', count: 3 },
      { id: 'wasp_stinger', count: 2 },
      { id: 'red_berries', count: 3 }
    ],
    color: '#38bdf8'
  },
  {
    id: 'lucky_potion',
    name: 'Lucky potion',
    world: 'any',
    description: 'Better finds for three minutes',
    recipe: [
      { id: 'golden_scale', count: 1 },
      { id: 'flower_petals', count: 4 },
      { id: 'slime_gel', count: 2 }
    ],
    color: '#facc15'
  },
  {
    id: 'mighty_potion',
    name: 'Mighty potion',
    world: 'any',
    description: 'Your hits do double damage for a minute',
    recipe: [
      { id: 'beetle_shell', count: 2 },
      { id: 'bramble_thorn', count: 2 },
      { id: 'heart_quartz', count: 1 }
    ],
    color: '#f43f5e'
  },
  {
    id: 'holly_potion',
    name: 'Holly potion',
    world: 'mountains',
    description: 'Nothing can hurt you for 20 seconds',
    recipe: [
      { id: 'holly_berries', count: 5 },
      { id: 'frost_gel', count: 2 },
      { id: 'amber', count: 1 }
    ],
    color: '#dc2626'
  },
  {
    id: 'sun_potion',
    name: 'Sun potion',
    world: 'desert',
    description: 'Hearts come back by themselves for two minutes',
    recipe: [
      { id: 'desert_blossom', count: 5 },
      { id: 'dates', count: 2 },
      { id: 'tough_root', count: 1 }
    ],
    color: '#fde047'
  },
  {
    id: 'ember_potion',
    name: 'Ember potion',
    world: 'volcanic',
    description: 'Your weapon hits harder and burns monsters for three minutes',
    recipe: [
      { id: 'ember_buds', count: 5 },
      { id: 'sulphur', count: 1 },
      { id: 'bramble_thorn', count: 1 }
    ],
    color: '#f97316'
  },
  {
    id: 'seeker_potion',
    name: 'Seeker potion',
    world: 'moon',
    description: 'Points to the nearest treasure for two minutes',
    recipe: [
      { id: 'moon_blossom', count: 5 },
      { id: 'lantern_fruit', count: 1 },
      { id: 'slime_gel', count: 1 }
    ],
    color: '#c084fc'
  },
  {
    id: 'bouncy_potion',
    name: 'Bouncy potion',
    world: 'alien',
    description: 'You jump much higher for a minute',
    recipe: [
      { id: 'coral_blossom', count: 5 },
      { id: 'sun_bubbles', count: 2 },
      { id: 'slime_gel', count: 1 }
    ],
    color: '#2dd4bf'
  },
  {
    id: 'hiding_potion',
    name: 'Hiding potion',
    world: 'moon',
    description: 'Monsters don’t notice you for a minute, unless you hit them',
    recipe: [
      { id: 'stardust', count: 4 },
      { id: 'glimmer_wing', count: 1 },
      { id: 'tough_root', count: 1 }
    ],
    color: '#94a3b8'
  },
  {
    id: 'freezing_potion',
    name: 'Freezing potion',
    world: 'moon',
    description: 'Freezes monsters around you for 6s (tougher ones 3s; Kaiwan immune)',
    recipe: [
      { id: 'moon_ice', count: 4 },
      { id: 'frost_gel', count: 1 },
      { id: 'slime_gel', count: 1 }
    ],
    color: '#67e8f9'
  }
];

export const ABILITIES: AbilityDef[] = [
  { id: 'open_palm', name: 'Open palm', description: 'Every hit up close throws monsters far back', price: 15, source: 'city_book', color: '#38bdf8' },
  { id: 'flying_kick', name: 'Flying kick', description: 'Jump, then attack in the air: you leap at the nearest monster', price: 25, source: 'city_book', color: '#f97316' },
  { id: 'iron_fists', name: 'Iron fists', description: 'You fight bare-handed and very fast. A stronger weapon still makes stronger fists', price: 25, source: 'city_book', color: '#cbd5e1' },
  { id: 'spin_strike', name: 'Spin strike', description: 'Hold the attack button to hit everything around you', price: 30, source: 'city_book', color: '#facc15' },
  { id: 'keen_edge', name: 'Keen edge', description: 'Every third hit with a weapon does double', price: 35, source: 'city_book', color: '#ef4444' },
  { id: 'ground_pound', name: 'Ground pound', description: 'Jump, then attack in the air: land with a thump that hurts and throws back everything around you', price: 25, source: 'school', color: '#22c55e' },
  { id: 'charged_shot', name: 'Charged shot', description: 'With a shooting weapon, hold attack until the light turns white, then release: 3.5× damage shot', price: 30, source: 'hologram', color: '#60a5fa' },
  { id: 'stone_skin', name: 'Stone skin', description: 'Hits hurt half as much. Works on top of armour', price: 0, source: 'desert_ruin', color: '#d97706' }
];

export const PLAIN_CLOTHES_PALETTE = [
  '#3b82f6', '#ef4444', '#22c55e', '#f59e0b',
  '#14b8a6', '#ec4899', '#6366f1', '#84cc16',
  '#f97316', '#64748b', '#1e293b', '#f8fafc'
];

export const SKIN_PALETTE = ['#fce7d6', '#f3cfb3', '#e0ac84', '#c6885c', '#9e623c', '#744226', '#4e2a17', '#d8c2b0'];
export const HAIR_PALETTE = ['#1c1917', '#44403c', '#78350f', '#b45309', '#eab308', '#dc2626', '#f8fafc', '#2563eb', '#14b8a6', '#ec4899'];
export const EYE_PALETTE = ['#3b82f6', '#22c55e', '#78350f', '#475569', '#d97706', '#0f172a'];

export const CLOTHES: ClothingDef[] = [
  // Hats
  { id: 'red_cap', name: 'Red cap', slot: 'hat', cost: 4, color: '#ef4444' },
  { id: 'bobble_hat', name: 'Bobble hat', slot: 'hat', cost: 5, color: '#38bdf8', accentColor: '#f8fafc' },
  { id: 'purple_beret', name: 'Purple beret', slot: 'hat', cost: 5, color: '#9333ea' },
  { id: 'crown_of_flowers', name: 'Crown of flowers', slot: 'hat', cost: 7, color: '#f472b6', accentColor: '#4ade80' },
  { id: 'cowboy_hat', name: 'Cowboy hat', slot: 'hat', cost: 8, color: '#92400e' },
  { id: 'top_hat', name: 'Top hat', slot: 'hat', cost: 12, color: '#1e293b', accentColor: '#dc2626' },

  // Glasses
  { id: 'round_glasses', name: 'Round glasses', slot: 'glasses', cost: 4, color: '#fbbf24' },
  { id: 'sunglasses', name: 'Sunglasses', slot: 'glasses', cost: 6, color: '#0f172a' },

  // Scarves and ties
  { id: 'blue_scarf', name: 'Blue scarf', slot: 'scarf', cost: 3, color: '#2563eb' },
  { id: 'stripy_scarf', name: 'Stripy scarf', slot: 'scarf', cost: 4, color: '#ef4444', accentColor: '#facc15' },
  { id: 'red_bow_tie', name: 'Red bow tie', slot: 'scarf', cost: 4, color: '#dc2626' },

  // Tops
  { id: 'stripy_jumper', name: 'Stripy jumper', slot: 'top', cost: 5, color: '#1d4ed8', accentColor: '#f8fafc' },
  { id: 'flowery_shirt', name: 'Flowery shirt', slot: 'top', cost: 6, color: '#14b8a6', accentColor: '#f472b6' },
  { id: 'yellow_raincoat', name: 'Yellow raincoat', slot: 'top', cost: 8, color: '#facc15' },
  { id: 'star_jacket', name: 'Star jacket', slot: 'top', cost: 12, color: '#312e81', accentColor: '#fde047' },
  { id: 'smart_jacket', name: 'Smart jacket', slot: 'top', cost: 14, color: '#1e293b', accentColor: '#f8fafc' },

  // Trousers and skirts
  { id: 'green_shorts', name: 'Green shorts', slot: 'bottom', cost: 4, color: '#16a34a' },
  { id: 'blue_jeans', name: 'Blue jeans', slot: 'bottom', cost: 5, color: '#1d4ed8' },
  { id: 'pink_skirt', name: 'Pink skirt', slot: 'bottom', cost: 6, color: '#ec4899' },
  { id: 'smart_trousers', name: 'Smart trousers', slot: 'bottom', cost: 7, color: '#334155' },

  // Shoes
  { id: 'sandals', name: 'Sandals', slot: 'shoes', cost: 4, color: '#b45309' },
  { id: 'red_sneakers', name: 'Red sneakers', slot: 'shoes', cost: 5, color: '#ef4444', accentColor: '#ffffff' },
  { id: 'smart_shoes', name: 'Smart shoes', slot: 'shoes', cost: 6, color: '#0f172a' },

  // Space suit (only moon-base racks)
  { id: 'space_boots', name: 'Space boots', slot: 'shoes', cost: 5, spaceSuit: true, color: '#e2e8f0', accentColor: '#38bdf8' },
  { id: 'space_trousers', name: 'Space trousers', slot: 'bottom', cost: 6, spaceSuit: true, color: '#f8fafc', accentColor: '#94a3b8' },
  { id: 'space_helmet', name: 'Space helmet', slot: 'hat', cost: 8, spaceSuit: true, color: '#f8fafc', accentColor: '#38bdf8' },
  { id: 'space_suit', name: 'Space suit', slot: 'top', cost: 12, spaceSuit: true, color: '#f8fafc', accentColor: '#ef4444' }
];

export const HOME_FURNITURE: HomeFurnitureDef[] = [
  { id: 'home_aquarium', name: 'Home aquarium', cost: 40, description: 'A tank of swimming fish, with plants and a castle', color: '#38bdf8' },
  { id: 'arcade_game', name: 'Arcade game', cost: 30, description: 'Straight from the arcade floor', color: '#ef4444' },
  { id: 'golden_knot', name: 'Golden knot', cost: 20, description: 'A piece of modern art', color: '#facc15' },
  { id: 'beanbag', name: 'Beanbag', cost: 10, description: 'Soft, round and red', color: '#dc2626' },
  { id: 'tall_lamp', name: 'Tall lamp', cost: 8, description: 'A warm pool of light', color: '#fde047' },
  { id: 'potted_palm', name: 'Potted palm', cost: 6, description: 'A little green for any room', color: '#22c55e' }
];

export const DELIVERIES: DeliveryDef[] = [
  { id: 'del_fresh_loaf', itemId: 'fresh_loaf', itemKind: 'food', name: 'Fresh loaf', count: 2, cost: 2, worldReq: 'any' },
  { id: 'del_wheel_of_cheese', itemId: 'wheel_of_cheese', itemKind: 'food', name: 'Wheel of cheese', count: 1, cost: 2, worldReq: 'any' },
  { id: 'del_hearty_stew', itemId: 'hearty_stew', itemKind: 'food', name: 'Hearty stew', count: 1, cost: 4, worldReq: 'any' },
  { id: 'del_fruit_pie', itemId: 'fruit_pie', itemKind: 'food', name: 'Fruit pie', count: 1, cost: 5, worldReq: 'any' },
  { id: 'del_wood', itemId: 'wood', itemKind: 'resource', name: 'Wood', count: 8, cost: 3, worldReq: 'any' },
  { id: 'del_tough_root', itemId: 'tough_root', itemKind: 'resource', name: 'Tough root', count: 8, cost: 3, worldReq: 'any' },
  { id: 'del_flint', itemId: 'flint', itemKind: 'resource', name: 'Flint', count: 8, cost: 3, worldReq: 'any' },
  { id: 'del_river_clay', itemId: 'river_clay', itemKind: 'resource', name: 'River clay', count: 8, cost: 3, worldReq: 'any' },
  { id: 'del_copper_nugget', itemId: 'copper_nugget', itemKind: 'resource', name: 'Copper nugget', count: 6, cost: 5, worldReq: 'any' },
  { id: 'del_amber', itemId: 'amber', itemKind: 'resource', name: 'Amber', count: 1, cost: 8, worldReq: 'any' },
  { id: 'del_iron_ore', itemId: 'iron_ore', itemKind: 'resource', name: 'Iron ore', count: 4, cost: 7, worldReq: 'mountains' },
  { id: 'del_ice_crystal', itemId: 'ice_crystal', itemKind: 'resource', name: 'Ice crystal', count: 1, cost: 11, worldReq: 'mountains' },
  { id: 'del_gold_nugget', itemId: 'gold_nugget', itemKind: 'resource', name: 'Gold nugget', count: 4, cost: 8, worldReq: 'desert' },
  { id: 'del_obsidian', itemId: 'obsidian', itemKind: 'resource', name: 'Obsidian', count: 4, cost: 8, worldReq: 'volcanic' },
  { id: 'del_city_steel', itemId: 'city_steel', itemKind: 'resource', name: 'City steel', count: 4, cost: 8, worldReq: 'city' },
  { id: 'del_brass_scrap', itemId: 'brass_scrap', itemKind: 'resource', name: 'Brass scrap', count: 4, cost: 8, worldReq: 'suburbs' },
  { id: 'del_titanium', itemId: 'titanium', itemKind: 'resource', name: 'Titanium', count: 4, cost: 9, worldReq: 'moonbase' },
  { id: 'del_bright_chrome', itemId: 'bright_chrome', itemKind: 'resource', name: 'Bright chrome', count: 4, cost: 9, worldReq: 'skyscraper' },
  { id: 'del_moonsilver', itemId: 'moonsilver', itemKind: 'resource', name: 'Moonsilver', count: 4, cost: 9, worldReq: 'moon' },
  { id: 'del_strange_alloy', itemId: 'strange_alloy', itemKind: 'resource', name: 'Strange alloy', count: 4, cost: 10, worldReq: 'alien' }
];

export const WEAPON_MAP = new Map(WEAPONS.map((w) => [w.id, w]));
export const DIG_TOOL_MAP = new Map(DIG_TOOLS.map((d) => [d.id, d]));
export const GEAR_MAP = new Map(ALWAYS_ON_GEAR.map((g) => [g.id, g]));
export const UTILITY_MAP = new Map(UTILITY_GEAR.map((u) => [u.id, u]));
export const POTION_MAP = new Map(POTIONS.map((p) => [p.id, p]));
export const ABILITY_MAP = new Map(ABILITIES.map((a) => [a.id, a]));
export const UPGRADE_MAP = new Map(WEAPON_UPGRADES.map((u) => [u.id, u]));
export const GEM_MAP = new Map(WEAPON_GEMS.map((g) => [g.id, g]));
export const CLOTHES_MAP = new Map(CLOTHES.map((c) => [c.id, c]));
export const FURNITURE_MAP = new Map(HOME_FURNITURE.map((f) => [f.id, f]));
