// What a new diary starts with: no habits and nothing switched on that was not chosen.

export const VERSION = '1.1.0';

// Times of the day a habit can belong to, in the order they come
export const GROUPS = [
  { id: 'am', name: 'Morning' },
  { id: 'noon', name: 'Afternoon' },
  { id: 'pm', name: 'Evening' },
  { id: 'all', name: 'Any time' },
];

// Things that can be tracked next to habits. Each one adds its own screens and daily goals.
export const PARTS = [
  { id: 'activity', name: 'Steps and activity', text: 'Steps and active calories', icon: 'footprints', color: 'green' },
  { id: 'sleep', name: 'Sleep', text: 'When you go to bed and get up', icon: 'moon-stars', color: 'indigo' },
  { id: 'body', name: 'Weight and body', text: 'Weigh-ins, tape measures and a goal', icon: 'scales', color: 'purple' },
  { id: 'food', name: 'Food', text: 'Calories, protein and meal photos', icon: 'fork-knife', color: 'orange' },
  { id: 'training', name: 'Workouts', text: 'Your programme, weights and best lifts', icon: 'barbell', color: 'cyan' },
];

export const SETTINGS = {
  parts: { activity: false, sleep: false, body: false, food: false, training: false },
  units: 'metric',      // how numbers are shown; they are always stored in kg and cm
  sex: null,            // 'm' or 'f', only for the body fat formula
  height: null,         // cm
  goalWeight: null,
  goalWaist: null,
  goalBF: null,         // percent
  steps: 8000,
  move: 400,            // active kcal, counts when the steps goal is missed
  sleep: 7,
  workouts: 3,          // sessions a week
  kcalLow: 2000,
  kcalHigh: 2400,
  protein: 100,
  planStart: null,
  planWeight: null,
  planRate: 0.5,        // kg a week, towards the goal
  internStart: null,    // first and last day of the internship
  internEnd: null,
  dayStart: 3,          // the day changes at 03:00
  evening: null,        // 'HH:MM' of the evening reminder
  health: false,        // read from Apple Health
  lock: false,          // Face ID
  haptics: true,
  past: [],             // earlier targets: { until, ...targets }, each valid before its "until" day
};
// What a file may set, the same limits as in Settings
export const LIMITS = { height: [100, 230], goalWeight: [35, 300], goalWaist: [40, 200], goalBF: [6, 50], steps: [500, 1e5], move: [50, 5000], sleep: [4, 12],
  workouts: [1, 7], kcalLow: [1200, 6000], kcalHigh: [1200, 7000], protein: [20, 400], planWeight: [30, 300], planRate: [0, 1], dayStart: [0, 6] };
export const TARGETS = ['steps', 'move', 'sleep', 'kcalLow', 'kcalHigh', 'protein'];

// Ideas to start from. goal + unit: counted · weekly: a number of times a week · days: 0 is Monday
export const LIBRARY = [
  { name: 'Health', list: [
    { name: 'Drink water', icon: 'drop', color: 'blue', goal: 8, unit: 'glasses', group: 'all' },
    { name: 'Eat fruit or vegetables', icon: 'carrot', color: 'orange', goal: 5, unit: 'portions', group: 'all' },
    { name: 'Take vitamins', icon: 'pill', color: 'yellow', group: 'am' },
    { name: 'No sugary drinks', icon: 'pint-glass', color: 'red', group: 'all' },
    { name: 'In bed on time', icon: 'bed', color: 'indigo', group: 'pm' },
    { name: 'Sunscreen', icon: 'sun', color: 'yellow', group: 'am' },
  ] },
  { name: 'Movement', list: [
    { name: 'Work out', icon: 'barbell', color: 'cyan', weekly: true, perWeek: 3, group: 'all', auto: 'workout' },
    { name: 'Go for a walk', icon: 'person-simple-walk', color: 'green', goal: 30, unit: 'min', step: 5, group: 'all' },
    { name: 'Run', icon: 'person-simple-run', color: 'lime', weekly: true, perWeek: 2, group: 'all' },
    { name: 'Stretch', icon: 'person-simple-tai-chi', color: 'mint', goal: 10, unit: 'min', step: 5, group: 'am' },
    { name: 'Push-ups', icon: 'pushup', color: 'pink', goal: 20, unit: 'reps', sets: 2, grow: { by: 2, to: 60 }, group: 'all' },
    { name: 'Take the stairs', icon: 'stairs', color: 'teal', group: 'all' },
  ] },
  { name: 'Mind', list: [
    { name: 'Read', icon: 'book-open', color: 'orange', goal: 10, unit: 'pages', step: 5, group: 'pm' },
    { name: 'Meditate', icon: 'flower-lotus', color: 'purple', goal: 10, unit: 'min', step: 5, group: 'am' },
    { name: 'Write in a journal', icon: 'pencil-line', color: 'teal', group: 'pm' },
    { name: 'Learn a language', icon: 'translate', color: 'blue', goal: 15, unit: 'min', step: 5, group: 'all' },
    { name: 'Three good things', icon: 'sparkle', color: 'yellow', group: 'pm' },
    { name: 'Play music', icon: 'music-note', color: 'pink', goal: 20, unit: 'min', step: 5, group: 'all' },
  ] },
  { name: 'Home and focus', list: [
    { name: 'Make the bed', icon: 'bed', color: 'mint', group: 'am' },
    { name: 'Tidy up', icon: 'broom', color: 'teal', goal: 10, unit: 'min', step: 5, group: 'pm' },
    { name: 'Plan tomorrow', icon: 'list-checks', color: 'blue', group: 'pm' },
    { name: 'Focused work', icon: 'target', color: 'red', goal: 60, unit: 'min', step: 15, group: 'all', days: [0, 1, 2, 3, 4] },
    { name: 'Call someone', icon: 'phone', color: 'green', weekly: true, perWeek: 1, group: 'all' },
    { name: 'Save money', icon: 'piggy-bank', color: 'pink', weekly: true, perWeek: 1, group: 'all' },
  ] },
  { name: 'Cut down', list: [
    { name: 'No smoking', icon: 'cigarette-slash', color: 'red', group: 'all' },
    { name: 'No alcohol', icon: 'wine', color: 'purple', group: 'all' },
    { name: 'No phone in bed', icon: 'device-mobile-slash', color: 'indigo', group: 'pm' },
    { name: 'No junk food', icon: 'hamburger', color: 'orange', group: 'all' },
    { name: 'No snooze', icon: 'alarm', color: 'cyan', group: 'am' },
    { name: 'Less social media', icon: 'chat-slash', color: 'blue', group: 'all' },
  ] },
  { name: 'Body care', list: [
    { name: 'Brush teeth', icon: 'tooth', color: 'cyan', goal: 2, unit: 'times', group: 'all' },
    { name: 'Floss', icon: 'smiley', color: 'mint', group: 'pm' },
    { name: 'Skincare', icon: 'drop-half-bottom', color: 'pink', group: 'pm' },
    { name: 'Cold shower', icon: 'shower', color: 'blue', group: 'am' },
  ] },
];

export const HABIT_ICONS = ['check-circle', 'drop', 'carrot', 'orange-slice', 'pill', 'pint-glass', 'coffee', 'bowl-food', 'egg', 'cookie', 'hamburger', 'wine', 'bed', 'moon-stars', 'sun', 'sun-horizon', 'alarm', 'clock',
  'barbell', 'pushup', 'person-simple-run', 'person-simple-walk', 'person-simple-tai-chi', 'person-simple-swim', 'person-simple-hike', 'bicycle', 'stairs', 'sneaker-move', 'footprints', 'tennis-ball', 'soccer-ball', 'basketball', 'hand-fist', 'heartbeat', 'heart-half',
  'flower-lotus', 'hands-praying', 'brain', 'wind', 'smiley', 'sparkle', 'book-open', 'pencil-line', 'translate', 'graduation-cap', 'laptop', 'code', 'music-note', 'guitar', 'paint-brush', 'camera',
  'broom', 'plant', 'house', 'shopping-cart', 'piggy-bank', 'wallet', 'phone', 'users', 'hand-heart', 'paw-print', 'dog', 'recycle',
  'tooth', 'hand-soap', 'shower', 'bathtub', 'drop-half-bottom', 'eyedropper', 'bandaids', 'eye', 'scissors',
  'prohibit', 'cigarette-slash', 'device-mobile-slash', 'chat-slash', 'television', 'game-controller', 'shield-check', 'target', 'list-checks', 'star', 'fire', 'lightning', 'trophy', 'flag'];
export const COLORS = ['red', 'orange', 'yellow', 'lime', 'green', 'mint', 'teal', 'cyan', 'blue', 'indigo', 'purple', 'pink', 'white'];

// Everyday foods for one-tap logging: kcal and protein in g, rounded from USDA FoodData Central
export const FOODS = [
  { id: 'eggs2', name: '2 boiled eggs', kcal: 155, protein: 13 },
  { id: 'oats', name: 'Oats, 50 g dry', kcal: 190, protein: 7 },
  { id: 'yoghurt', name: 'Greek yoghurt, 170 g', kcal: 100, protein: 17 },
  { id: 'chicken', name: 'Chicken breast, 150 g', kcal: 250, protein: 46 },
  { id: 'rice', name: 'Cooked rice, 1 cup', kcal: 205, protein: 4 },
  { id: 'bread', name: 'Bread, 1 slice', kcal: 80, protein: 3 },
  { id: 'banana', name: 'Banana', kcal: 105, protein: 1 },
  { id: 'apple', name: 'Apple', kcal: 95, protein: 0 },
  { id: 'cappuccino', name: 'Cappuccino', kcal: 120, protein: 6 },
];

// Programmes to start from. Weights are kept in kg whatever unit is shown.
const x = (name, target, unit = 'kg') => ({ name, target, unit });
export const PROGRAMS = [
  { id: 'full', name: 'Full body', text: 'Three days a week in the gym', days: [
    ['Day A', 0, [x('Squat', '3 × 8'), x('Bench press', '3 × 8'), x('Seated row', '3 × 10'), x('Shoulder press', '3 × 10'), x('Plank', '3 × 30', 's')]],
    ['Day B', 2, [x('Deadlift', '3 × 6'), x('Lat pulldown', '3 × 10'), x('Incline press', '3 × 10'), x('Leg curl', '3 × 12'), x('Biceps curl', '2 × 12')]],
    ['Day C', 4, [x('Leg press', '3 × 10'), x('Dumbbell press', '3 × 10'), x('One-arm row', '3 × 10'), x('Lateral raise', '3 × 15'), x('Triceps pushdown', '2 × 12')]]] },
  { id: 'split', name: 'Upper and lower', text: 'Four days a week in the gym', days: [
    ['Upper 1', 0, [x('Bench press', '3 × 8'), x('Seated row', '3 × 8'), x('Shoulder press', '3 × 10'), x('Lat pulldown', '3 × 10'), x('Biceps curl', '3 × 12')]],
    ['Lower 1', 1, [x('Squat', '3 × 8'), x('Leg curl', '3 × 10'), x('Leg extension', '3 × 12'), x('Calf raise', '3 × 15')]],
    ['Upper 2', 3, [x('Incline press', '3 × 10'), x('One-arm row', '3 × 10'), x('Lateral raise', '3 × 15'), x('Face pull', '3 × 15'), x('Triceps pushdown', '3 × 12')]],
    ['Lower 2', 4, [x('Deadlift', '3 × 6'), x('Split squat', '3 × 8'), x('Hip thrust', '3 × 10'), x('Calf raise', '3 × 15')]]] },
  { id: 'home', name: 'At home', text: 'No equipment, three days a week', days: [
    ['Day A', 0, [x('Push-ups', '3 × 10', 'reps'), x('Bodyweight squat', '3 × 15', 'reps'), x('Plank', '3 × 30', 's'), x('Glute bridge', '3 × 15', 'reps')]],
    ['Day B', 2, [x('Lunge', '3 × 10', 'reps'), x('Pike push-up', '3 × 8', 'reps'), x('Superman', '3 × 12', 'reps'), x('Side plank', '3 × 20', 's')]],
    ['Day C', 4, [x('Push-ups', '3 × 10', 'reps'), x('Step-up', '3 × 12', 'reps'), x('Mountain climber', '3 × 30', 's'), x('Dead bug', '3 × 10', 'reps')]]] },
];

// Tape measurements, with how to take each one
export const TAPE = [
  { id: 'waist', name: 'Waist', how: 'Navel height, relaxed, after a normal breath out' },
  { id: 'neck', name: 'Neck', how: 'Just below the larynx, tape level' },
  { id: 'chest', name: 'Chest', how: 'Nipple line, arms down, normal breath' },
  { id: 'shoulders', name: 'Shoulders', how: 'Widest point, arms relaxed at your sides' },
  { id: 'arm', name: 'Arm', how: 'Middle of the upper arm, relaxed, same arm every time' },
  { id: 'hips', name: 'Hips', how: 'Widest point of the glutes, feet together' },
  { id: 'thigh', name: 'Thigh', how: 'Halfway from hip to knee, same leg every time' },
  { id: 'calf', name: 'Calf', how: 'Widest point, standing' },
];
