// Cosmetic outfit catalog. Purely cosmetic - no gameplay stats attached.
// pattern controls how the client renders the avatar: solid | ring | split | dotted | spike
export const SKINS = [
  { id: 'default', name: 'Recruit Fatigues', rarity: 'Common', price: 0, primary: '#7f8c8d', secondary: '#95a5a6', pattern: 'solid' },
  { id: 'slate-runner', name: 'Slate Runner', rarity: 'Common', price: 150, primary: '#5d6d7e', secondary: '#aeb6bf', pattern: 'ring' },
  { id: 'copper-scout', name: 'Copper Scout', rarity: 'Common', price: 150, primary: '#b5651d', secondary: '#e59866', pattern: 'solid' },
  { id: 'moss-wander', name: 'Moss Wanderer', rarity: 'Common', price: 150, primary: '#4e7a3a', secondary: '#7fb069', pattern: 'dotted' },
  { id: 'sable-hunter', name: 'Sable Hunter', rarity: 'Uncommon', price: 300, primary: '#2c3e50', secondary: '#34495e', pattern: 'split' },
  { id: 'crimson-vane', name: 'Crimson Vane', rarity: 'Uncommon', price: 300, primary: '#a93226', secondary: '#e74c3c', pattern: 'ring' },
  { id: 'azure-drift', name: 'Azure Drift', rarity: 'Uncommon', price: 300, primary: '#2471a3', secondary: '#5dade2', pattern: 'ring' },
  { id: 'sunflare-jack', name: 'Sunflare Jack', rarity: 'Uncommon', price: 300, primary: '#d4ac0d', secondary: '#f7dc6f', pattern: 'dotted' },
  { id: 'violet-marsh', name: 'Violet Marsh', rarity: 'Rare', price: 600, primary: '#6c3483', secondary: '#a569bd', pattern: 'spike' },
  { id: 'ember-knight', name: 'Ember Knight', rarity: 'Rare', price: 600, primary: '#c0392b', secondary: '#f39c12', pattern: 'split' },
  { id: 'glacier-ronin', name: 'Glacier Ronin', rarity: 'Rare', price: 600, primary: '#1b4f72', secondary: '#85c1e9', pattern: 'spike' },
  { id: 'toxic-howl', name: 'Toxic Howler', rarity: 'Rare', price: 600, primary: '#186a3b', secondary: '#58d68d', pattern: 'spike' },
  { id: 'obsidian-fang', name: 'Obsidian Fang', rarity: 'Epic', price: 1200, primary: '#17202a', secondary: '#8e44ad', pattern: 'spike' },
  { id: 'phantom-tide', name: 'Phantom Tide', rarity: 'Epic', price: 1200, primary: '#0b3d5c', secondary: '#00d2ff', pattern: 'ring' },
  { id: 'wildfire-baron', name: 'Wildfire Baron', rarity: 'Epic', price: 1200, primary: '#7b241c', secondary: '#ff8c00', pattern: 'split' },
  { id: 'neon-vandal', name: 'Neon Vandal', rarity: 'Epic', price: 1200, primary: '#1c1c1c', secondary: '#39ff14', pattern: 'dotted' },
  { id: 'aurora-warden', name: 'Aurora Warden', rarity: 'Mythic', price: 2200, primary: '#4a148c', secondary: '#00e5ff', pattern: 'spike' },
  { id: 'solstice-reaver', name: 'Solstice Reaver', rarity: 'Mythic', price: 2200, primary: '#b71c1c', secondary: '#ffd700', pattern: 'spike' },
  { id: 'voidglass', name: 'Voidglass', rarity: 'Mythic', price: 2200, primary: '#000000', secondary: '#e0e0e0', pattern: 'ring' },
  { id: 'starforged', name: 'Starforged', rarity: 'Mythic', price: 2200, primary: '#0d1b2a', secondary: '#fca311', pattern: 'split' },
  { id: 'rose-vigil', name: 'Rose Vigil', rarity: 'Rare', price: 600, primary: '#ad1457', secondary: '#f48fb1', pattern: 'dotted' },
  { id: 'jade-cipher', name: 'Jade Cipher', rarity: 'Epic', price: 1200, primary: '#004d40', secondary: '#1de9b6', pattern: 'ring' },
  { id: 'ashen-relic', name: 'Ashen Relic', rarity: 'Uncommon', price: 300, primary: '#3e3e3e', secondary: '#9e9e9e', pattern: 'split' },
  { id: 'crown-eclipse', name: 'Crown Eclipse', rarity: 'Mythic', price: 2200, primary: '#1a0033', secondary: '#ff00ff', pattern: 'spike' },
];

export const RARITY_COLOR = {
  Common: '#9e9e9e',
  Uncommon: '#2ecc71',
  Rare: '#3498db',
  Epic: '#9b59b6',
  Mythic: '#f1c40f',
};

export function getSkin(id) {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}
