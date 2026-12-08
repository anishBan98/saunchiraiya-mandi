// Static game content for Saunchiraiya Mandi (rulebook v2.0). Prototype values.

export const COMMS = {
  tomato:   { name: 'Tomato',   hi: 'Tamatar', cat: 'sabzi', base: 100, sens: 'H', shelf: 2, w: 0.15 },
  onion:    { name: 'Onion',    hi: 'Pyaaz',   cat: 'sabzi', base: 80,  sens: 'M', shelf: 5, w: 0.14 },
  potato:   { name: 'Potato',   hi: 'Aloo',    cat: 'sabzi', base: 60,  sens: 'M', shelf: 6, w: 0.13 },
  mango:    { name: 'Mango',    hi: 'Aam',     cat: 'phal',  base: 180, sens: 'H', shelf: 2, w: 0.10 },
  banana:   { name: 'Banana',   hi: 'Kela',    cat: 'phal',  base: 90,  sens: 'M', shelf: 3, w: 0.12 },
  milk:     { name: 'Milk',     hi: 'Doodh',   cat: 'doodh', base: 60,  sens: 'H', shelf: 1, w: 0.14 },
  paneer:   { name: 'Paneer',   hi: 'Paneer',  cat: 'doodh', base: 200, sens: 'H', shelf: 2, w: 0.09 },
  marigold: { name: 'Marigold', hi: 'Genda',   cat: 'phool', base: 100, sens: 'H', shelf: 1, w: 0.13 },
};
export const COMM_IDS = Object.keys(COMMS);

export const GRADES = ['C', 'B', 'A'];
export const MULT = { A: 1.2, B: 1.0, C: 0.8 };
export const PCOST = { A: 0.70, B: 0.55, C: 0.40 };
export const BAND = [0.60, 1.25];
export const FEES = { L: 0.04, S: 0.06, H: 0.08 };
export const FOOTFALL = { L: 1.2, S: 1.0, H: 0.8 };

export const ROLE_TABLE = {
  4: ['K', 'D', 'G', 'M'],
  5: ['K', 'D', 'D', 'G', 'M'],
  6: ['K', 'K', 'D', 'D', 'G', 'M'],
};

export const ROLE_INFO = {
  K: { key: 'K', name: 'Kisan', en: 'Supplier', road: 'Khet ki Pagdandi', colour: '#3f7a35', emblem: 'sheaf', start: 20000 },
  D: { key: 'D', name: 'Dukaandaar', en: 'Retailer', road: 'Bazaar ki Gali', colour: '#23418f', emblem: 'awning', start: 35000 },
  G: { key: 'G', name: 'Grahak', en: 'Customer', road: 'Ghar ka Raasta', colour: '#d9771a', emblem: 'bag', start: 20000 },
  M: { key: 'M', name: 'Mandi Maalik', en: 'Market operator', road: 'Kacheri Marg', colour: '#7a1f2b', emblem: 'scale', start: 15000 },
};

// Portfolio cards. Pairs (0,1) share exactly two commodities for 6-player games.
export const PORTFOLIOS = [
  ['tomato', 'onion', 'milk', 'marigold'],
  ['tomato', 'onion', 'mango', 'paneer'],
  ['potato', 'banana', 'milk', 'marigold'],
  ['onion', 'mango', 'paneer', 'marigold'],
  ['potato', 'tomato', 'banana', 'paneer'],
];

export const SCENARIO = {
  season: 'Monsoon',
  inSeason: ['onion', 'banana', 'marigold'],
  outSeason: ['mango'],
  occasion: 'Shaadi season',
};

// Event pool: 2 positive, 2 negative, 2 mixed are drawn per match.
export const EVENTS = {
  positive: [
    { id: 'clear', title: 'Saaf aasmaan', line: 'Clear skies on the highway. Tempos run on time.', reader: 'Dhapu Bua', fx: { transport: 0.5 } },
    { id: 'goodharvest', title: 'Khet se khushkhabri', line: 'Good news from the fields: NPC farmers bring 40% more.', reader: 'Iqbal', fx: { npc: 1.4 } },
    { id: 'school', title: 'School khul gaye', line: 'Schools reopen. Milk and banana demand up 40%.', reader: 'Iqbal', fx: { demand: { milk: 1.4, banana: 1.4 } } },
  ],
  negative: [
    { id: 'aandhi', title: 'Aandhi', line: 'Sandstorm on the highway. Transport costs double today.', reader: 'Dhapu Bua', fx: { transport: 2 } },
    { id: 'diesel', title: 'Diesel mehenga', line: 'Diesel up again. NPC vegetable supply down 40%.', reader: 'Iqbal', fx: { npcCat: { sabzi: 0.6 } } },
    { id: 'heat', title: 'Loo chal rahi hai', line: 'Hot winds. Fewer shoppers in the lanes: walk-ins down 15%.', reader: 'Dhapu Bua', fx: { walkin: 0.85 } },
  ],
  mixed: [
    { id: 'harvestmela', title: 'Genda ki bahaar', line: 'Marigold demand up 50% for the processions; paneer down 20%.', reader: 'Dhapu Bua', fx: { demand: { marigold: 1.5, paneer: 0.8 } } },
    { id: 'indore', title: 'Indore ke vyapari', line: 'Wholesalers from Indore buy up onions: onion demand +40%, NPC onions gone.', reader: 'Iqbal', fx: { demand: { onion: 1.4 }, npcComm: { onion: 0 } } },
    { id: 'tourists', title: 'Sailaani aaye', line: 'A tourist bus stops. Mango demand +50%, potato −20%.', reader: 'Iqbal', fx: { demand: { mango: 1.5, potato: 0.8 } } },
  ],
};

// Roads: entry, fork (L/R branches of 3), final.
export const ROADS = {
  K: {
    entry: { id: 'seed', name: 'Seed contract', cost: 3000, fx: 'All production costs −5 percentage points' },
    branches: {
      L: { name: 'Quality', spaces: [
        { id: 'inputs', name: 'Better inputs', cost: 3000, fx: 'Grade A production cost 60% of base' },
        { id: 'certified', name: 'Certified farm', cost: 2000, fx: 'Your lots carry the Saunchiraiya seal; you can no longer misdeclare' },
        { id: 'shade', name: 'Shade nets', cost: 4000, fx: 'Your goods stay Fresh one day longer' },
      ] },
      R: { name: 'Scale', spaces: [
        { id: 'plot', name: 'Extra plot', cost: 3000, fx: 'Capacity +25 units per day' },
        { id: 'truck', name: 'Own truck', cost: 2500, fx: 'Transport ₹1 per unit' },
        { id: 'yard', name: 'Bigger yard', cost: 2000, fx: 'Yard capacity 60' },
      ] },
    },
    final: { id: 'portfolio2', name: 'Second portfolio', cost: 4000, fx: 'Add 2 commodities to your Portfolio card' },
  },
  D: {
    entry: { id: 'pass', name: 'Market pass', cost: 2000, fx: 'Transport ₹1 per unit' },
    branches: {
      L: { name: 'Cold chain', spaces: [
        { id: 'cold1', name: 'Cold room', cost: 6000, fx: '30 of your storage units become cold' },
        { id: 'cold2', name: 'Second cold room', cost: 5000, fx: '30 more cold units (adds to capacity)' },
        { id: 'freshg', name: 'Fresh guarantee', cost: 3000, fx: 'Your Grade A stock counts double in the walk-in split' },
      ] },
      R: { name: 'Volume', spaces: [
        { id: 'shed1', name: 'Storage shed', cost: 4000, fx: 'Storage +25' },
        { id: 'shed2', name: 'Second shed', cost: 3500, fx: 'Storage +25' },
        { id: 'stall2', name: 'Second stall', cost: 3000, fx: 'All your stock counts ×1.5 in the walk-in split' },
      ] },
    },
    final: { id: 'loyalty', name: 'Loyalty board', cost: 2000, fx: 'You win ties on the wanted list' },
  },
  G: {
    entry: { id: 'ration', name: 'Ration card', cost: 800, fx: 'Daily buying limit 40 units' },
    branches: {
      L: { name: 'Planner', spaces: [
        { id: 'fridge', name: 'Fridge', cost: 1000, fx: 'Your purchases stay Fresh one day longer' },
        { id: 'weekly', name: 'Weekly list', cost: 1000, fx: 'Lines may be marked for tomorrow too (prototype: coming soon)' },
        { id: 'family', name: 'Family network', cost: 1000, fx: 'One essential a day met by a same-category commodity' },
      ] },
      R: { name: 'Bargain hunter', spaces: [
        { id: 'watcher', name: 'Price watcher', cost: 800, fx: "See yesterday's lowest filled ask per commodity" },
        { id: 'round2', name: 'Second round', cost: 1000, fx: 'Re-post unfilled lines later (prototype: coming soon)' },
        { id: 'tester', name: 'Trusted tester', cost: 1200, fx: 'Learn the true grade of one ask a day (prototype: coming soon)' },
      ] },
    },
    final: { id: 'festival', name: 'Festival savings', cost: 800, fx: 'Optionals bought on Mela day count double' },
  },
  M: {
    entry: { id: 'vigil', name: 'Vigilance cell', cost: 2000, fx: '+1 jaanch per day' },
    branches: {
      L: { name: 'Godown', spaces: [
        { id: 'gcold', name: 'Godown cold room', cost: 4000, fx: 'Godown stock ages one day slower' },
        { id: 'gext', name: 'Godown extension', cost: 4000, fx: 'Godown capacity +40' },
        { id: 'gcounter', name: 'Godown counter', cost: 3000, fx: 'The godown also sells to walk-ins' },
      ] },
      R: { name: 'Public works', spaces: [
        { id: 'roads', name: 'Roads', cost: 4000, fx: "All players' transport −₹1 per unit" },
        { id: 'sheds', name: 'Market sheds', cost: 3000, fx: 'Walk-in demand +10%' },
        { id: 'pcold', name: 'Public cold store', cost: 5000, fx: 'Rentable cold slots (prototype: coming soon)' },
      ] },
    },
    final: { id: 'lab', name: 'Testing lab', cost: 3000, fx: 'Each jaanch reveals every lot of that commodity' },
  },
};

export const BENCH = {
  K: { roc: { 4: 0.40, 5: 0.80, 6: 0.40 }, sell: 0.90, quality: 1.00, w: [40, 35, 25] },
  D: { roc: { 4: 0.10, 5: 0.08, 6: 0.08 }, inv: 0.90, cust: 0.60, w: [40, 35, 25] }, // [TUNE] from bot sims, see TUNING.md
  G: { basket: 0.60, vfm: 0.85, savings: 0.25, w: [40, 35, 25] },
  M: { rof: 0.10, thru: 0.80, trust: 0.95, w: [35, 35, 30] }, // [TUNE]
};

export const UPKEEP = 250; // [TUNE] was 500 in v2.0

export const PHASES = [
  { id: 'khabar', name: 'Khabar', en: 'News', secs: 60 },
  { id: 'taiyaari', name: 'Taiyaari', en: 'Plan', secs: 90 },
  { id: 'boli', name: 'Boli', en: 'Auction', secs: 90 },
  { id: 'bazaar', name: 'Bazaar', en: 'Trade', secs: 150 },
  { id: 'kaamkaaj', name: 'Kaam-kaaj', en: 'Upgrade', secs: 60 },
  { id: 'hisaab', name: 'Hisaab', en: 'Settle', secs: 30 },
];

export const CHAPTERS = {
  1: 'Pehli Ghanti',
  last: 'Aakhri Boli',
  peak: 'Shaadi season',
  eve: 'Mela ki shaam',
};

// Featured avatars (4 women, 4 men) + a wider pool for bots.
export const AVATARS = [
  { id: 'kesar', name: 'Kesar Bai', g: 'f', skin: '#a86a43', head: 'odhni', cloth: '#c0392b', accent: '#f2b632', age: 'old' },
  { id: 'bablu', name: 'Bablu', g: 'm', skin: '#8d5a3b', head: 'short', cloth: '#2e7d4f', accent: '#f4f1e8', age: 'young' },
  { id: 'murshid', name: 'Murshid Miya', g: 'm', skin: '#b07a52', head: 'topi', cloth: '#efe6d2', accent: '#6b4e2e', age: 'old', beard: true },
  { id: 'bulbul', name: 'Bulbul', g: 'f', skin: '#9c6644', head: 'bun', cloth: '#23418f', accent: '#e8891c', age: 'young' },
  { id: 'meenal', name: 'Meenal', g: 'f', skin: '#7d4e32', head: 'braid', cloth: '#d9771a', accent: '#7a1f2b', age: 'mid', glasses: true },
  { id: 'lallan', name: 'Lallan', g: 'm', skin: '#6e4129', head: 'gamchha', cloth: '#8e3b2a', accent: '#f2b632', age: 'mid', moustache: true },
  { id: 'daulat', name: 'Daulat Singh', g: 'm', skin: '#a26b45', head: 'safa', cloth: '#f4f1e8', accent: '#d9771a', age: 'old', moustache: true },
  { id: 'shabnam', name: 'Shabnam Mirza', g: 'f', skin: '#b98258', head: 'dupatta', cloth: '#5b2a6e', accent: '#e9d8b4', age: 'mid' },
];

export const BOT_NAMES = {
  f: ['Leela', 'Chanda', 'Guddi', 'Pema', 'Zubeida', 'Dhapu', 'Anjali', 'Revathi', 'Mitali', 'Sunaina'],
  m: ['Iqbal', 'Bhanwar', 'Moti', 'Ratan', 'Ummed', 'Nathu', 'Arjun', 'Tenzing', 'Joseph', 'Harish'],
};
