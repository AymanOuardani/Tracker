// What a new tracker starts with. Importing an Excel tracker or a backup replaces it.

export const VERSION = '1.2.0';

// Groups of the daily checklist, in the order of the day
export const GROUPS = [
  { id: 'am', name: 'Morning' },
  { id: 'noon', name: 'Midday' },
  { id: 'pm', name: 'Evening' },
  { id: 'all', name: 'All day' },
  { id: 'train', name: 'Training' },
];

export const SETTINGS = {
  height: 180,
  start: null,          // first Monday of the programme
  weeks: 16,
  goalWeight: null,
  goalWaist: null,
  goalBF: null,         // percent
  steps: 12500,
  move: 500,
  sleep: 7,
  lifts: 2,             // sessions a week
  tennis: 2,
  kcalLow: 1900,
  kcalHigh: 2200,
  protein: 100,
  planStart: null,
  planWeight: null,
  planRate: 0.5,        // kg a week
  dayStart: 4,          // the day changes at 04:00
  past: [],             // earlier targets: { until, ...targets }, each valid before its "until" day
};
// What a file may set, the same limits as in Settings
export const LIMITS = { height: [120, 230], weeks: [1, 104], goalWeight: [40, 250], goalWaist: [40, 200], goalBF: [6, 50], steps: [500, 1e5], move: [50, 5000], sleep: [4, 12],
  lifts: [1, 7], tennis: [1, 7], kcalLow: [1500, 6000], kcalHigh: [1500, 7000], protein: [20, 400], planWeight: [30, 300], planRate: [0, 1], dayStart: [0, 6] };
export const TARGETS = ['steps', 'move', 'sleep', 'lifts', 'tennis', 'kcalLow', 'kcalHigh', 'protein'];

// score: counts in the daily score · alt: every other night · weekly: counted by the week
export const HABITS = [
  { id: 'gelAM', name: 'Foaming gel', icon: 'hand-soap', color: 'cyan', group: 'am', score: true },
  { id: 'spf', name: 'SPF 50', icon: 'sun', color: 'yellow', group: 'am', score: true },
  { id: 'brushAM', name: 'Brush teeth', icon: 'tooth', color: 'white', group: 'am' },
  { id: 'brushNoon', name: 'Brush teeth', icon: 'tooth', color: 'white', group: 'noon' },
  { id: 'gelPM', name: 'Foaming gel', icon: 'hand-soap', color: 'cyan', group: 'pm', score: true },
  { id: 'blemish', name: 'Blemish gel', icon: 'eyedropper', color: 'pink', group: 'pm', alt: true },
  { id: 'moist', name: 'Moisturiser', icon: 'drop-half-bottom', color: 'teal', group: 'pm' },
  { id: 'brushPM', name: 'Brush teeth', icon: 'tooth', color: 'white', group: 'pm' },
  { id: 'mag', name: 'Magnesium', sub: 'Before bed', icon: 'pill', color: 'indigo', group: 'pm' },
  { id: 'water', name: 'Water', sub: '2 L or more', icon: 'drop', color: 'blue', group: 'all', score: true },
  { id: 'soda', name: 'No sugary drinks', icon: 'pint-glass', color: 'red', group: 'all', score: true },
  { id: 'sweet', name: 'One sweet at most', icon: 'cookie', color: 'orange', group: 'all', score: true },
  { id: 'push', name: 'Push-ups', icon: 'pushup', color: 'green', group: 'train', score: true },
  { id: 'apt', name: 'APT routine', icon: 'person-simple-tai-chi', color: 'mint', group: 'train', score: true },
  { id: 'lift', name: 'Lifting', icon: 'barbell', color: 'lime', group: 'train', weekly: true },
  { id: 'tennis', name: 'Tennis', icon: 'tennis-ball', color: 'lime', group: 'train', weekly: true },
];

export const HABIT_ICONS = ['check-circle', 'hand-soap', 'sun', 'tooth', 'eyedropper', 'drop-half-bottom', 'pill', 'drop',
  'pint-glass', 'cookie', 'shield-check', 'pushup', 'person-simple-tai-chi', 'barbell', 'tennis-ball', 'person-simple-run',
  'person-simple-walk', 'bicycle', 'sneaker-move', 'footprints', 'moon-stars', 'bed', 'coffee', 'egg', 'carrot', 'cake',
  'prohibit', 'heart-half', 'heartbeat', 'brain', 'book-open', 'music-note', 'eye', 'wind', 'bandaids', 'sparkle', 'star',
  'fire', 'lightning', 'target', 'clock', 'hand-fist'];
export const COLORS = ['green', 'mint', 'teal', 'cyan', 'blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'lime', 'white'];

// Everyday foods for one-tap logging (kcal, protein g), on the high side of realistic
export const FOODS = [
  { id: 'cappuccino', name: 'Cappuccino', kcal: 130, protein: 6 },
  { id: 'sandwich-cheese', name: 'Chicken sandwich, cheese', kcal: 960, protein: 52 },
  { id: 'sandwich', name: 'Chicken sandwich', kcal: 900, protein: 48 },
  { id: 'shakshuka', name: 'Tuna shakshuka, 3 eggs', kcal: 545, protein: 45 },
  { id: 'eggs2', name: '2 boiled eggs', kcal: 150, protein: 13 },
  { id: 'harsha', name: 'Harsha with cachir', kcal: 650, protein: 18 },
  { id: 'whey', name: 'Whey shake with milk', kcal: 280, protein: 33 },
  { id: 'atay', name: 'Mint tea, sweet', kcal: 100, protein: 0 },
];

export const PROGRAM = [
  { id: 'd1', name: 'Day 1', weekday: 0, ex: [
    { id: 'd1-goblet-squat', name: 'Goblet squat', target: '3 × 8', unit: 'kg' },
    { id: 'd1-bench-press', name: 'Bench press', target: '3 × 8', unit: 'kg' },
    { id: 'd1-pec-deck', name: 'Pec deck', target: '3 × 10', unit: 'kg' },
    { id: 'd1-shoulder-press', name: 'DB shoulder press', target: '3 × 10', unit: 'kg' },
    { id: 'd1-lateral-raise', name: 'Lateral raise', target: '3 × 12–15', unit: 'kg' },
  ] },
  { id: 'd2', name: 'Day 2', weekday: 2, ex: [
    { id: 'd2-leg-curl', name: 'Leg curl', target: '3 × 8', unit: 'kg' },
    { id: 'd2-lat-pulldown', name: 'Lat pulldown', target: '3 × 8–10', unit: 'kg' },
    { id: 'd2-incline-press', name: 'Incline DB press', target: '3 × 10', unit: 'kg' },
    { id: 'd2-face-pulls', name: 'Face pulls', target: '3 × 15', unit: 'kg' },
    { id: 'd2-db-curl', name: 'DB curl', target: '2 × 12', unit: 'kg' },
  ] },
  { id: 'd3', name: 'Day 3', weekday: 4, ex: [
    { id: 'd3-split-squat', name: 'DB split squat', target: '2 × 8 / leg', unit: 'kg' },
    { id: 'd3-row', name: 'One-arm DB row', target: '3 × 10 / side', unit: 'kg' },
    { id: 'd3-pulldown', name: 'Lat pulldown, close grip', target: '3 × 8–10', unit: 'kg' },
    { id: 'd3-lateral-raise', name: 'Lateral raise', target: '3 × 15', unit: 'kg' },
    { id: 'd3-leg-curl', name: 'Seated leg curl', target: '3 × 12', unit: 'kg' },
  ] },
];

// Push-ups a day, one entry a week; the last one stays
export const PUSH = {
  start: null,
  weeks: [[3, 10], [3, 11], [3, 12], [3, 13], [3, 14], [3, 15], [4, 12], [4, 13], [4, 14], [4, 15], [3, 20]],
};

// Monday tape measurements, with how to take each one
export const TAPE = [
  { id: 'waist', name: 'Waist', how: 'Navel height, relaxed, after a normal breath out' },
  { id: 'neck', name: 'Neck', how: 'Just below the Adam’s apple, tape level' },
  { id: 'chest', name: 'Chest', how: 'Nipple line, arms down, normal breath' },
  { id: 'shoulders', name: 'Shoulders', how: 'Widest point, arms relaxed at your sides' },
  { id: 'arm', name: 'Arm', how: 'Mid-bicep, relaxed, same arm every time' },
  { id: 'hips', name: 'Hips', how: 'Widest point of the glutes, feet together' },
  { id: 'thigh', name: 'Thigh', how: 'Halfway from hip to knee, same leg every time' },
  { id: 'calf', name: 'Calf', how: 'Widest point, standing' },
];
