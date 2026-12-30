import { FoodDef, PowerUpDef, ResourceDef, TreasureDef } from './types';

export const RESOURCES: ResourceDef[] = [
  // Basics, first met on the plain
  { id: 'wood', name: 'Wood', world: 'plain', color: '#a87042', icon: '🪵', source: 'Trees felled with an axe' },
  { id: 'tough_root', name: 'Tough root', world: 'plain', color: '#8a5d3b', icon: '🫚', source: 'Dug up under trees; Brambles' },
  { id: 'river_clay', name: 'River clay', world: 'plain', color: '#9c7f6d', icon: '🧱', source: 'Dug up near water' },
  { id: 'flint', name: 'Flint', world: 'plain', color: '#6b7280', icon: '🪨', source: 'Dug up in wild worlds; Rocklings' },
  { id: 'copper_nugget', name: 'Copper nugget', world: 'plain', isOre: true, color: '#d97736', icon: '🟠', source: 'Dug up on high ground; chests' },
  { id: 'amber', name: 'Amber', world: 'plain', isGem: true, sellPriceEach: 3, color: '#f59e0b', icon: '🔶', source: 'Glinting ground on the plain' },
  { id: 'slime_gel', name: 'Slime gel', world: 'plain', color: '#4ade80', icon: '🟢', source: 'Slimes' },
  { id: 'bramble_thorn', name: 'Bramble thorn', world: 'plain', color: '#65a30d', icon: '🌵', source: 'Brambles' },
  { id: 'beetle_shell', name: 'Beetle shell', world: 'plain', color: '#2563eb', icon: '🪲', source: 'Horned beetles' },
  { id: 'wasp_stinger', name: 'Wasp stinger', world: 'plain', color: '#eab308', icon: '🐝', source: 'Wasps' },

  // From rocks, water and flowers
  { id: 'heart_quartz', name: 'Heart quartz', world: 'any', sellPriceEach: 3, color: '#f472b6', icon: '💗', source: 'Inside rocks you break' },
  { id: 'golden_scale', name: 'Golden scale', world: 'any', sellPriceEach: 3, color: '#fbbf24', icon: '✨', source: 'Fished up now and then' },
  { id: 'flower_petals', name: 'Flower petals', world: 'any', color: '#fb7185', icon: '🌸', source: 'Flowering trees, bushes and flower pots' },
  { id: 'holly_berries', name: 'Holly berries', world: 'mountains', color: '#dc2626', icon: '🍒', source: 'Holly in the mountains' },
  { id: 'desert_blossom', name: 'Desert blossom', world: 'desert', color: '#f43f5e', icon: '🌺', source: 'Cactus and flowering bushes in the desert' },
  { id: 'ember_buds', name: 'Ember buds', world: 'volcanic', color: '#f97316', icon: '🏵️', source: 'Ash trees and cinder bushes in volcanic lands' },
  { id: 'moon_blossom', name: 'Moon blossom', world: 'moon', color: '#c084fc', icon: '💮', source: 'Silver bushes and puffballs on the moon' },
  { id: 'coral_blossom', name: 'Coral blossom', world: 'alien', color: '#2dd4bf', icon: '🪸', source: 'Coral trees, bushes and spore pods in alien worlds' },

  // Mountains
  { id: 'iron_ore', name: 'Iron ore', world: 'mountains', isOre: true, color: '#94a3b8', icon: '⚙️', source: 'Dug up in mountains and volcanic lands; chests' },
  { id: 'ice_crystal', name: 'Ice crystal', world: 'mountains', isGem: true, sellPriceEach: 3, color: '#7dd3fc', icon: '❄️', source: 'Glinting ground in the mountains' },
  { id: 'frost_gel', name: 'Frost gel', world: 'mountains', color: '#93c5fd', icon: '🧊', source: 'Frost slimes' },
  { id: 'stone_heart', name: 'Stone heart', world: 'mountains', color: '#78716c', icon: '🪨', source: 'Rocklings' },
  { id: 'ice_fang', name: 'Ice fang', world: 'mountains', color: '#bae6fd', icon: '🦷', source: 'Ice bats' },
  { id: 'shaggy_fur', name: 'Shaggy fur', world: 'mountains', color: '#f1f5f9', icon: '🧶', source: 'Yetis' },

  // Desert
  { id: 'gold_nugget', name: 'Gold nugget', world: 'desert', isOre: true, color: '#facc15', icon: '🟡', source: 'Dug up in the desert; chests' },
  { id: 'turquoise', name: 'Turquoise', world: 'desert', isGem: true, sellPriceEach: 3, color: '#14b8a6', icon: '💠', source: 'Glinting ground in the desert' },
  { id: 'desert_glass', name: 'Desert glass', world: 'desert', color: '#fde68a', icon: '🪟', source: 'Dug up in the desert; chests' },
  { id: 'scorpion_sting', name: 'Scorpion sting', world: 'desert', color: '#ea580c', icon: '🦂', source: 'Scorpions' },
  { id: 'cactus_spine', name: 'Cactus spine', world: 'desert', color: '#84cc16', icon: '🌵', source: 'Cactlings' },
  { id: 'vulture_plume', name: 'Vulture plume', world: 'desert', color: '#57534e', icon: '🪶', source: 'Vultures' },
  { id: 'sand_scale', name: 'Sand scale', world: 'desert', color: '#d97706', icon: '🛡️', source: 'Sand spitters' },

  // Volcanic lands
  { id: 'obsidian', name: 'Obsidian', world: 'volcanic', isOre: true, color: '#312e81', icon: '🖤', source: 'Dug up in volcanic lands; chests; Cinderbacks' },
  { id: 'fire_gem', name: 'Fire gem', world: 'volcanic', isGem: true, sellPriceEach: 3, color: '#ef4444', icon: '🔥', source: 'Glinting ground in volcanic lands' },
  { id: 'sulphur', name: 'Sulphur', world: 'volcanic', color: '#eab308', icon: '🟨', source: 'Dug up in volcanic lands; chests' },
  { id: 'magma_gel', name: 'Magma gel', world: 'volcanic', color: '#fb923c', icon: '🟠', source: 'Magma slimes' },
  { id: 'cinder_plate', name: 'Cinder plate', world: 'volcanic', color: '#44403c', icon: '🛡️', source: 'Cinderbacks' },
  { id: 'living_ember', name: 'Living ember', world: 'volcanic', color: '#f97316', icon: '🔥', source: 'Emberlings' },
  { id: 'molten_core', name: 'Molten core', world: 'volcanic', color: '#dc2626', icon: '🌋', source: 'Lava golems' },

  // Moon
  { id: 'moonsilver', name: 'Moonsilver', world: 'moon', isOre: true, color: '#cbd5e1', icon: '⚪', source: 'Dug up on the moon; chests' },
  { id: 'starstone', name: 'Starstone', world: 'moon', isGem: true, sellPriceEach: 3, color: '#fef08a', icon: '⭐', source: 'Glinting ground on the moon' },
  { id: 'moon_ice', name: 'Moon ice', world: 'moon', color: '#a5f3fc', icon: '🧊', source: 'Dug up on the moon and moon-base; chests' },
  { id: 'stardust', name: 'Stardust', world: 'moon', color: '#fde047', icon: '✨', source: 'Dustlings' },
  { id: 'moon_crab_claw', name: 'Moon crab claw', world: 'moon', color: '#f472b6', icon: '🦀', source: 'Moon crabs' },
  { id: 'worm_silk', name: 'Worm silk', world: 'moon', color: '#fbcfe8', icon: '🧵', source: 'Crater worms' },
  { id: 'glimmer_wing', name: 'Glimmer wing', world: 'moon', color: '#e9d5ff', icon: '🦋', source: 'Star mites' },
  { id: 'saturn_shard', name: 'Shard of Saturn’s ring', world: 'moon', unsellable: true, color: '#fcd34d', icon: '🪐', source: 'Glinting ground on the moon (6%–9%)' },

  // Alien worlds
  { id: 'strange_alloy', name: 'Strange alloy', world: 'alien', isOre: true, color: '#2dd4bf', icon: '🔩', source: 'Dug up in alien worlds; chests' },
  { id: 'void_gem', name: 'Void gem', world: 'alien', isGem: true, sellPriceEach: 3, color: '#a855f7', icon: '🔮', source: 'Glinting ground in alien worlds' },
  { id: 'old_circuit', name: 'Old circuit', world: 'alien', color: '#10b981', icon: '📟', source: 'Dug up in alien worlds; chests; Drones' },
  { id: 'three_eyed_goo', name: 'Three-eyed goo', world: 'alien', color: '#84cc16', icon: '👁️', source: 'Blobs' },
  { id: 'snapper_sap', name: 'Snapper sap', world: 'alien', color: '#ec4899', icon: '💧', source: 'Snappers' },
  { id: 'stalker_lens', name: 'Stalker lens', world: 'alien', color: '#38bdf8', icon: '🔍', source: 'Stalkers' },

  // City
  { id: 'city_steel', name: 'City steel', world: 'city', isOre: true, color: '#64748b', icon: '🏗️', source: 'Dug up in city parks; chests' },
  { id: 'ruby', name: 'Ruby', world: 'city', isGem: true, sellPriceEach: 3, color: '#e11d48', icon: '♦️', source: 'Glinting ground in city parks' },
  { id: 'nuts_and_bolts', name: 'Nuts and bolts', world: 'city', color: '#94a3b8', icon: '🔩', source: 'Dug up in the city; chests; Snapbins' },
  { id: 'sludge_gel', name: 'Sludge gel', world: 'city', color: '#65a30d', icon: '🧪', source: 'Sludges' },
  { id: 'cone_tip', name: 'Cone tip', world: 'city', color: '#f97316', icon: '🚧', source: 'Coneheads' },
  { id: 'snapping_hinge', name: 'Snapping hinge', world: 'city', color: '#16a34a', icon: '📎', source: 'Snapbins' },
  { id: 'glowing_filament', name: 'Glowing filament', world: 'city', color: '#fde047', icon: '💡', source: 'Bulbugs' },
  { id: 'hydrant_valve', name: 'Hydrant valve', world: 'city', color: '#dc2626', icon: '🚒', source: 'Angry hydrants' },

  // Suburbs
  { id: 'brass_scrap', name: 'Brass scrap', world: 'suburbs', isOre: true, color: '#ca8a04', icon: '🎺', source: 'Dug up in the suburbs; chests' },
  { id: 'cats_eye_marble', name: 'Cat’s-eye marble', world: 'suburbs', isGem: true, sellPriceEach: 3, color: '#22c55e', icon: '🟢', source: 'Glinting ground in the suburbs' },
  { id: 'packet_of_seeds', name: 'Packet of seeds', world: 'suburbs', color: '#a3e635', icon: '🌱', source: 'Dug up in the suburbs; chests' },
  { id: 'endless_suds', name: 'Endless suds', world: 'suburbs', color: '#e0f2fe', icon: '🫧', source: 'Soaplings' },
  { id: 'gnome_hat', name: 'Gnome hat', world: 'suburbs', color: '#ef4444', icon: '🔺', source: 'Gnomes' },
  { id: 'mower_blade', name: 'Mower blade', world: 'suburbs', color: '#cbd5e1', icon: '🔪', source: 'Wild mowers' },
  { id: 'flying_newsprint', name: 'Flying newsprint', world: 'suburbs', color: '#e5e7eb', icon: '📰', source: 'Paper bats' },
  { id: 'hose_coil', name: 'Hose coil', world: 'suburbs', color: '#22c55e', icon: '➰', source: 'Hose snakes' },

  // Moon-base
  { id: 'titanium', name: 'Titanium', world: 'moonbase', isOre: true, color: '#e2e8f0', icon: '⬜', source: 'Dug up in moon-base yards and gardens; chests' },
  { id: 'earthlight_opal', name: 'Earthlight opal', world: 'moonbase', isGem: true, sellPriceEach: 3, color: '#38bdf8', icon: '🌐', source: 'Glinting ground in the moon-base' },
  { id: 'spare_fuse', name: 'Spare fuse', world: 'moonbase', color: '#fbbf24', icon: '🔋', source: 'Dug up in the moon-base; chests' },
  { id: 'jar_of_lab_jelly', name: 'Jar of lab jelly', world: 'moonbase', color: '#c084fc', icon: '🫙', source: 'Lab jellies' },
  { id: 'wriggling_vine', name: 'Wriggling vine', world: 'moonbase', color: '#4ade80', icon: '🌿', source: 'Sproutlings' },
  { id: 'strong_little_motor', name: 'Strong little motor', world: 'moonbase', color: '#facc15', icon: '⚙️', source: 'Loader robots' },
  { id: 'bottled_spark', name: 'Bottled spark', world: 'moonbase', color: '#60a5fa', icon: '⚡', source: 'Zap flies' },
  { id: 'air_filter', name: 'Air filter', world: 'moonbase', color: '#fb923c', icon: '🎛️', source: 'Vacuum robots' },

  // Skyscraper
  { id: 'bright_chrome', name: 'Bright chrome', world: 'skyscraper', isOre: true, color: '#f8fafc', icon: '🪞', source: 'Chests; dug up in skyscraper gardens' },
  { id: 'sunset_topaz', name: 'Sunset topaz', world: 'skyscraper', isGem: true, sellPriceEach: 3, color: '#fb923c', icon: '🔸', source: 'Glinting ground in skyscraper gardens; chests' },
  { id: 'giant_paperclip', name: 'Giant paperclip', world: 'skyscraper', color: '#94a3b8', icon: '📎', source: 'Chests; dug up in skyscraper gardens' },
  { id: 'pot_of_ink', name: 'Pot of ink', world: 'skyscraper', color: '#1d4ed8', icon: '🖋️', source: 'Inkblots' },
  { id: 'strip_of_staples', name: 'Strip of staples', world: 'skyscraper', color: '#ef4444', icon: '🖇️', source: 'Staplers' },
  { id: 'squeaky_wheel', name: 'Squeaky wheel', world: 'skyscraper', color: '#60a5fa', icon: '🛞', source: 'Tea trolleys' },
  { id: 'crisp_paper', name: 'Crisp paper', world: 'skyscraper', color: '#ffffff', icon: '📄', source: 'Paper planes' },
  { id: 'hot_coffee_beans', name: 'Hot coffee beans', world: 'skyscraper', color: '#78350f', icon: '☕', source: 'Coffee machines' }
];

export const FOODS: FoodDef[] = [
  { id: 'apple', name: 'Apple', hearts: 1, cooksPairInto: 'grilled_fruit_skewer', color: '#ef4444', icon: '🍎', source: 'Apple trees on the plain, city and suburban parks' },
  { id: 'red_berries', name: 'Red berries', hearts: 0.5, cooksPairInto: 'grilled_fruit_skewer', color: '#dc2626', icon: '🍓', source: 'Berry bushes on the plain, city and suburbs' },
  { id: 'rowan_berries', name: 'Rowan berries', hearts: 0.5, cooksPairInto: 'grilled_fruit_skewer', color: '#f97316', icon: '🍒', source: 'Rowan trees in the mountains' },
  { id: 'juniper_berries', name: 'Juniper berries', hearts: 0.5, cooksPairInto: 'grilled_fruit_skewer', color: '#3b82f6', icon: '🫐', source: 'Juniper bushes in the mountains' },
  { id: 'dates', name: 'Dates', hearts: 1, cooksPairInto: 'grilled_fruit_skewer', color: '#92400e', icon: '🌰', source: 'Date palms in the desert' },
  { id: 'prickly_pears', name: 'Prickly pears', hearts: 0.5, cooksPairInto: 'grilled_fruit_skewer', color: '#db2777', icon: '🌵', source: 'Prickly pear cactus in the desert' },
  { id: 'fire_peppers', name: 'Fire peppers', hearts: 1, cooksPairInto: 'grilled_vegetable_skewer', color: '#ef4444', icon: '🌶️', source: 'Ember bushes in volcanic lands' },
  { id: 'moon_melon', name: 'Moon melon', hearts: 2, cooksInto: 'roasted_moon_melon', color: '#a78bfa', icon: '🍈', source: 'Vines on the moon' },
  { id: 'bubble_fruit', name: 'Bubble fruit', hearts: 1, cooksPairInto: 'grilled_fruit_skewer', color: '#38bdf8', icon: '🫧', source: 'Bushes in the alien worlds' },
  { id: 'tomatoes', name: 'Tomatoes', hearts: 0.5, cooksPairInto: 'grilled_vegetable_skewer', color: '#ef4444', icon: '🍅', source: 'Pots in the city, and the vegetable patch at home' },
  { id: 'peach', name: 'Peach', hearts: 1, cooksPairInto: 'grilled_fruit_skewer', color: '#fb923c', icon: '🍑', source: 'Peach trees in suburbs, moon-base and skyscraper gardens' },
  { id: 'strawberries', name: 'Strawberries', hearts: 0.5, cooksPairInto: 'grilled_fruit_skewer', color: '#f43f5e', icon: '🍓', source: 'Kitchen gardens in suburbs, moon-base greenhouses' },
  { id: 'space_beans', name: 'Space beans', hearts: 1, cooksPairInto: 'grilled_vegetable_skewer', color: '#34d399', icon: '🫛', source: 'Racks in the moon-base' },
  { id: 'lemons', name: 'Lemons', hearts: 0.5, cooksPairInto: 'grilled_fruit_skewer', color: '#facc15', icon: '🍋', source: 'Potted trees in the skyscraper' },
  { id: 'pumpkin', name: 'Pumpkin', hearts: 1, cooksPairInto: 'grilled_vegetable_skewer', color: '#f97316', icon: '🎃', source: 'Kitchen gardens in suburbs, moon-base greenhouses' },
  { id: 'cabbage', name: 'Cabbage', hearts: 0.5, cooksPairInto: 'grilled_vegetable_skewer', color: '#4ade80', icon: '🥬', source: 'Kitchen gardens, greenhouses, and home vegetable patch' },
  { id: 'carrots', name: 'Carrots', hearts: 0.5, cooksPairInto: 'grilled_vegetable_skewer', color: '#fb923c', icon: '🥕', source: 'Kitchen gardens, greenhouses, and home vegetable patch' },
  { id: 'moon_lettuce', name: 'Moon lettuce', hearts: 1, cooksPairInto: 'grilled_vegetable_skewer', color: '#67e8f9', icon: '🥗', source: 'Growing trays in the moon-base' },
  { id: 'fresh_loaf', name: 'Fresh loaf', hearts: 1.5, cooksInto: 'hot_buttered_toast', color: '#d97706', icon: '🍞', source: 'Delivery to your home' },
  { id: 'wheel_of_cheese', name: 'Wheel of cheese', hearts: 2, color: '#facc15', icon: '🧀', source: 'Delivery to your home' },
  { id: 'hearty_stew', name: 'Hearty stew', hearts: 4, color: '#b45309', icon: '🍲', source: 'Delivery to your home' },
  { id: 'fruit_pie', name: 'Fruit pie', hearts: 5, color: '#f59e0b', icon: '🥧', source: 'Delivery to your home' },
  { id: 'candy_bar', name: 'Candy bar', hearts: 1, color: '#78350f', icon: '🍫', source: 'Skyscraper vending machines (1 coin)' },
  { id: 'bag_of_chips', name: 'Bag of chips', hearts: 1, color: '#fbbf24', icon: '🥔', source: 'Skyscraper vending machines (1 coin)' },
  { id: 'can_of_soda', name: 'Can of soda', hearts: 0.5, color: '#ef4444', icon: '🥤', source: 'Skyscraper vending machines (1 coin)' },
  { id: 'salted_peanuts', name: 'Salted peanuts', hearts: 0.5, color: '#d97706', icon: '🥜', source: 'Skyscraper vending machines (1 coin)' },
  { id: 'cupcake', name: 'Cupcake', hearts: 1.5, color: '#f472b6', icon: '🧁', source: 'Skyscraper vending machines (2 coins)' },
  { id: 'slice_of_pizza', name: 'Slice of pizza', hearts: 2, color: '#f97316', icon: '🍕', source: 'Pizza store (2 coins)' },
  { id: 'hot_dog', name: 'Hot dog', hearts: 1.5, cooksInto: 'grilled_hot_dog', color: '#ea580c', icon: '🌭', source: 'Hot dog cart (2 coins)' },
  { id: 'soft_pretzel', name: 'Soft pretzel', hearts: 1, color: '#b45309', icon: '🥨', source: 'Hot dog cart (1 coin)' },
  { id: 'croissant', name: 'Croissant', hearts: 1, color: '#f59e0b', icon: '🥐', source: 'Bakery and café (1 coin)' },
  { id: 'big_sandwich', name: 'Big sandwich', hearts: 3, cooksInto: 'toasted_sandwich', color: '#fcd34d', icon: '🥪', source: 'Café (3 coins)' },
  { id: 'cup_of_cocoa', name: 'Cup of cocoa', hearts: 1, color: '#78350f', icon: '☕', source: 'Café (1 coin)' },
  { id: 'swirly_lollipop', name: 'Swirly lollipop', hearts: 0.5, color: '#ec4899', icon: '🍭', source: 'Candy store and ice cream cart (2 for 1 coin)' },
  { id: 'bag_of_gumdrops', name: 'Bag of gumdrops', hearts: 1, color: '#a855f7', icon: '🍬', source: 'Candy store (1 coin)' },
  { id: 'ice_cream_cone', name: 'Ice cream cone', hearts: 1, color: '#fbcfe8', icon: '🍦', source: 'Ice cream store and cart (1 coin)' },
  { id: 'ice_cream_sundae', name: 'Ice cream sundae', hearts: 2.5, color: '#f43f5e', icon: '🍨', source: 'Ice cream store (3 coins)' },
  { id: 'cheeseburger', name: 'Cheeseburger', hearts: 3, color: '#d97706', icon: '🍔', source: 'Diner in the suburbs (3 coins)' },
  { id: 'stack_of_pancakes', name: 'Stack of pancakes', hearts: 2, color: '#f59e0b', icon: '🥞', source: 'Diner in the suburbs (2 coins)' },
  { id: 'milkshake', name: 'Milkshake', hearts: 1, color: '#f9a8d4', icon: '🥤', source: 'Diner in the suburbs (1 coin)' },
  { id: 'grilled_fruit_skewer', name: 'Grilled fruit skewer', hearts: 3, color: '#fb923c', icon: '🍡', source: 'Cooked from two of the same fruit' },
  { id: 'grilled_vegetable_skewer', name: 'Grilled vegetable skewer', hearts: 3, color: '#22c55e', icon: '🍢', source: 'Cooked from two of the same vegetable' },
  { id: 'hot_buttered_toast', name: 'Hot buttered toast', hearts: 2.5, color: '#fbbf24', icon: '🍞', source: 'Cooked from a fresh loaf' },
  { id: 'grilled_hot_dog', name: 'Grilled hot dog', hearts: 3, color: '#c2410c', icon: '🌭', source: 'Cooked from a hot dog' },
  { id: 'toasted_sandwich', name: 'Toasted sandwich', hearts: 4.5, color: '#eab308', icon: '🥪', source: 'Cooked from a big sandwich' },
  { id: 'tube_of_soup', name: 'Tube of soup', hearts: 1, color: '#fb923c', icon: '🧪', source: 'Moon-base food machines (1 coin)' },
  { id: 'astronaut_ice_cream', name: 'Astronaut ice cream', hearts: 1, color: '#fde68a', icon: '🍨', source: 'Moon-base food machines (1 coin)' },
  { id: 'pouch_of_fizz', name: 'Pouch of fizz', hearts: 0.5, color: '#38bdf8', icon: '🧃', source: 'Moon-base food machines (2 for 1 coin)' },
  { id: 'moon_cheese', name: 'Moon cheese', hearts: 1.5, color: '#fef08a', icon: '🧀', source: 'Moon-base food machines (2 coins)' },
  { id: 'cup_of_star_noodles', name: 'Cup of star noodles', hearts: 2, color: '#fde047', icon: '🍜', source: 'Moon-base food machines (2 coins)' },
  { id: 'coconut', name: 'Coconut', hearts: 1, cooksPairInto: 'grilled_fruit_skewer', color: '#78350f', icon: '🥥', source: 'Palms in the desert' },
  { id: 'lantern_fruit', name: 'Lantern fruit', hearts: 1, cooksPairInto: 'grilled_fruit_skewer', color: '#fde047', icon: '🏮', source: 'Lantern trees on the moon' },
  { id: 'sun_bubbles', name: 'Sun bubbles', hearts: 1, cooksPairInto: 'grilled_fruit_skewer', color: '#fbbf24', icon: '🟡', source: 'Bubble trees and tendrils in alien worlds' },
  { id: 'striped_perch', name: 'Striped perch', hearts: 0.5, isFish: true, cooksInto: 'grilled_fish', color: '#4ade80', icon: '🐟', source: 'Fished on the plain' },
  { id: 'mountain_trout', name: 'Mountain trout', hearts: 0.5, isFish: true, cooksInto: 'grilled_fish', color: '#60a5fa', icon: '🐟', source: 'Fished in the mountains' },
  { id: 'desert_sunfish', name: 'Desert sunfish', hearts: 0.5, isFish: true, cooksInto: 'grilled_fish', color: '#fbbf24', icon: '🐠', source: 'Fished in the desert' },
  { id: 'grilled_fish', name: 'Grilled fish', hearts: 3.5, color: '#ea580c', icon: '🎣', source: 'Cooked from any fish' },
  { id: 'roasted_moon_melon', name: 'Roasted moon melon', hearts: 4, color: '#c084fc', icon: '🍈', source: 'Cooked from a moon melon' }
];

export const TREASURES: TreasureDef[] = [
  // Plain (9)
  { id: 'pearl_comb', name: 'Pearl comb', world: 'plain', worth: 2, color: '#f8fafc', icon: '🪮' },
  { id: 'bronze_bell', name: 'Bronze bell', world: 'plain', worth: 2, color: '#b45309', icon: '🔔' },
  { id: 'silver_ring', name: 'Silver ring', world: 'plain', worth: 3, color: '#cbd5e1', icon: '💍' },
  { id: 'painted_egg', name: 'Painted egg', world: 'plain', worth: 3, color: '#f472b6', icon: '🥚' },
  { id: 'golden_cup', name: 'Golden cup', world: 'plain', worth: 4, color: '#fbbf24', icon: '🏆' },
  { id: 'ruby_brooch', name: 'Ruby brooch', world: 'plain', worth: 5, color: '#e11d48', icon: '🌺' },
  { id: 'stone_owl', name: 'Stone owl', world: 'plain', worth: 5, color: '#94a3b8', icon: '🦉' },
  { id: 'jade_mask', name: 'Jade mask', world: 'plain', worth: 8, color: '#10b981', icon: '🎭' },
  { id: 'lost_crown', name: 'Lost crown', world: 'plain', worth: 20, color: '#facc15', icon: '👑' },

  // Mountains (6)
  { id: 'silver_horn', name: 'Silver horn', world: 'mountains', worth: 3, color: '#e2e8f0', icon: '📯' },
  { id: 'carved_bear', name: 'Carved bear', world: 'mountains', worth: 3, color: '#92400e', icon: '🐻' },
  { id: 'snow_globe', name: 'Snow globe', world: 'mountains', worth: 4, color: '#bae6fd', icon: '🔮' },
  { id: 'ice_pearl', name: 'Ice pearl', world: 'mountains', worth: 5, color: '#e0f2fe', icon: '⚪' },
  { id: 'sapphire_necklace', name: 'Sapphire necklace', world: 'mountains', worth: 7, color: '#2563eb', icon: '📿' },
  { id: 'sun_disc', name: 'Sun disc', world: 'mountains', worth: 15, color: '#fbbf24', icon: '☀️' },

  // Desert (6)
  { id: 'golden_scarab', name: 'Golden scarab', world: 'desert', worth: 3, color: '#eab308', icon: '🪲' },
  { id: 'painted_urn', name: 'Painted urn', world: 'desert', worth: 3, color: '#d97706', icon: '🏺' },
  { id: 'brass_lamp', name: 'Brass lamp', world: 'desert', worth: 4, color: '#f59e0b', icon: '🪔' },
  { id: 'sandstone_cat', name: 'Sandstone cat', world: 'desert', worth: 5, color: '#fcd34d', icon: '🐈' },
  { id: 'turquoise_amulet', name: 'Turquoise amulet', world: 'desert', worth: 7, color: '#14b8a6', icon: '🧿' },
  { id: 'golden_mask', name: 'Golden mask', world: 'desert', worth: 16, color: '#facc15', icon: '🎭' },

  // Volcanic lands (6)
  { id: 'real_lava_lamp', name: 'Real lava lamp', world: 'volcanic', worth: 3, color: '#f97316', icon: '🏮' },
  { id: 'black_mirror', name: 'Black mirror', world: 'volcanic', worth: 4, color: '#334155', icon: '🪞' },
  { id: 'fire_idol', name: 'Fire idol', world: 'volcanic', worth: 5, color: '#ef4444', icon: '🗿' },
  { id: 'fire_opal_rose', name: 'Fire opal rose', world: 'volcanic', worth: 6, color: '#fb7185', icon: '🌹' },
  { id: 'dragon_egg', name: 'Dragon egg', world: 'volcanic', worth: 9, color: '#dc2626', icon: '🥚' },
  { id: 'phoenix_feather', name: 'Phoenix feather', world: 'volcanic', worth: 17, color: '#fb923c', icon: '🪶' },

  // Moon (6)
  { id: 'moon_lantern', name: 'Moon lantern', world: 'moon', worth: 3, color: '#fef08a', icon: '🏮' },
  { id: 'little_flag', name: 'Little flag', world: 'moon', worth: 3, color: '#f8fafc', icon: '🚩' },
  { id: 'tiny_meteor', name: 'Tiny meteor', world: 'moon', worth: 4, color: '#94a3b8', icon: '☄️' },
  { id: 'star_chart', name: 'Star chart', world: 'moon', worth: 5, color: '#60a5fa', icon: '🗺️' },
  { id: 'moon_pearl', name: 'Moon pearl', world: 'moon', worth: 8, color: '#e9d5ff', icon: '🔮' },
  { id: 'star_tiara', name: 'Star tiara', world: 'moon', worth: 17, color: '#fde047', icon: '👑' },

  // Alien worlds (6)
  { id: 'puzzle_cube', name: 'Puzzle cube', world: 'alien', worth: 3, color: '#2dd4bf', icon: '🧊' },
  { id: 'odd_key', name: 'Odd key', world: 'alien', worth: 4, color: '#c084fc', icon: '🗝️' },
  { id: 'singing_shell', name: 'Singing shell', world: 'alien', worth: 4, color: '#f472b6', icon: '🐚' },
  { id: 'tiny_hologram', name: 'Tiny hologram', world: 'alien', worth: 6, color: '#38bdf8', icon: '💠' },
  { id: 'third_eye', name: 'Third eye', world: 'alien', worth: 9, color: '#a855f7', icon: '👁️' },
  { id: 'star_engine', name: 'Star engine', world: 'alien', worth: 20, color: '#22d3ee', icon: '⚛️' },

  // City (6)
  { id: 'tram_token', name: 'Tram token', world: 'city', worth: 3, color: '#fbbf24', icon: '🪙' },
  { id: 'pocket_watch', name: 'Pocket watch', world: 'city', worth: 4, color: '#e2e8f0', icon: '⏱️' },
  { id: 'opera_glasses', name: 'Opera glasses', world: 'city', worth: 5, color: '#f59e0b', icon: '👓' },
  { id: 'golden_record', name: 'Golden record', world: 'city', worth: 6, color: '#facc15', icon: '💿' },
  { id: 'lost_trophy', name: 'Lost trophy', world: 'city', worth: 8, color: '#fbbf24', icon: '🏆' },
  { id: 'key_to_the_city', name: 'Key to the city', world: 'city', worth: 18, color: '#fde047', icon: '🔑' },

  // Suburbs (6)
  { id: 'rubber_duck', name: 'Rubber duck', world: 'suburbs', worth: 3, color: '#facc15', icon: '🦆' },
  { id: 'toy_robot', name: 'Toy robot', world: 'suburbs', worth: 4, color: '#ef4444', icon: '🤖' },
  { id: 'music_box', name: 'Music box', world: 'suburbs', worth: 5, color: '#f472b6', icon: '🎶' },
  { id: 'model_train', name: 'Model train', world: 'suburbs', worth: 6, color: '#22c55e', icon: '🚂' },
  { id: 'full_piggy_bank', name: 'Full piggy bank', world: 'suburbs', worth: 8, color: '#f9a8d4', icon: '🐷' },
  { id: 'golden_flamingo', name: 'Golden flamingo', world: 'suburbs', worth: 17, color: '#fb7185', icon: '🦩' },

  // Moon-base (6)
  { id: 'mission_patch', name: 'Mission patch', world: 'moonbase', worth: 3, color: '#3b82f6', icon: '🛡️' },
  { id: 'tin_rocket', name: 'Tin rocket', world: 'moonbase', worth: 4, color: '#cbd5e1', icon: '🚀' },
  { id: 'astronauts_watch', name: 'Astronaut’s watch', world: 'moonbase', worth: 5, color: '#94a3b8', icon: '⌚' },
  { id: 'golden_helmet', name: 'Golden helmet', world: 'moonbase', worth: 6, color: '#fbbf24', icon: '🪖' },
  { id: 'robots_heart', name: 'Robot’s heart', world: 'moonbase', worth: 8, color: '#f43f5e', icon: '❤️' },
  { id: 'golden_footprint', name: 'Golden footprint', world: 'moonbase', worth: 18, color: '#fde047', icon: '👣' },

  // Skyscraper (6)
  { id: 'glass_paperweight', name: 'Glass paperweight', world: 'skyscraper', worth: 3, color: '#7dd3fc', icon: '🔮' },
  { id: 'fountain_pen', name: 'Fountain pen', world: 'skyscraper', worth: 4, color: '#1e293b', icon: '🖋️' },
  { id: 'ivory_chess_knight', name: 'Ivory chess knight', world: 'skyscraper', worth: 5, color: '#f8fafc', icon: '♞' },
  { id: 'rare_perfume', name: 'Rare perfume', world: 'skyscraper', worth: 6, color: '#e879f9', icon: '🧴' },
  { id: 'golden_mug', name: 'Golden mug', world: 'skyscraper', worth: 8, color: '#facc15', icon: '☕' },
  { id: 'penthouse_key', name: 'Penthouse key', world: 'skyscraper', worth: 18, color: '#fbbf24', icon: '🗝️' },

  // 64th treasure: Old coins
  { id: 'old_coin', name: 'Old coin', world: 'every', worth: 1, color: '#fbbf24', icon: '🪙' }
];

export const POWER_UPS: PowerUpDef[] = [
  { id: 'heart', name: 'Heart', description: 'Gives back one heart', durationSec: 0, color: '#ef4444', icon: '❤️' },
  { id: 'swift_feather', name: 'Swift feather', description: 'You walk about a third faster', durationSec: 20, color: '#38bdf8', icon: '🪶' },
  { id: 'mighty_berry', name: 'Mighty berry', description: 'Your hits do double damage', durationSec: 20, color: '#f43f5e', icon: '🍒' },
  { id: 'guard_stone', name: 'Guard stone', description: 'Nothing can hurt you', durationSec: 12, color: '#cbd5e1', icon: '🛡️' },
  { id: 'lucky_wish', name: 'Lucky wish', description: 'Better finds from digging, searching, arcade and monsters', durationSec: 90, color: '#facc15', icon: '✨' },
  { id: 'friendly_dog', name: 'Friendly dog', description: 'Sniffs out buried things', durationSec: 180, color: '#d97706', icon: '🐕' },
  { id: 'treasure_scan', name: 'Treasure scan', description: 'Points to the nearest treasure', durationSec: 90, color: '#22d3ee', icon: '📡' },
  { id: 'glowing_weapon', name: 'Glowing weapon', description: 'Hits 1 point harder and sets monsters alight', durationSec: 180, color: '#f97316', icon: '🔥' },
  { id: 'sunshine', name: 'Sunshine', description: 'Gives back half a heart every 4 seconds', durationSec: 120, color: '#fde047', icon: '☀️' },
  { id: 'bouncy_feet', name: 'Bouncy feet', description: 'You jump much higher', durationSec: 60, color: '#a855f7', icon: '🦘' },
  { id: 'hidden', name: 'Hidden', description: 'Monsters don’t notice you unless you hit them', durationSec: 60, color: '#94a3b8', icon: '🌫️' }
];

export const RESOURCE_MAP = new Map(RESOURCES.map((r) => [r.id, r]));
export const FOOD_MAP = new Map(FOODS.map((f) => [f.id, f]));
export const TREASURE_MAP = new Map(TREASURES.map((t) => [t.id, t]));
export const POWERUP_MAP = new Map(POWER_UPS.map((p) => [p.id, p]));
