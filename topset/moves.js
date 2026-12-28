// The exercise library and the starter plans.
// id | name | gear | main muscle | also works | pattern | other names, with commas
// gear: bar, db (dumbbells), machine, cable, body, hold (timed). Pattern decides what can stand in for what.
const TABLE = `
bench|Bench press|bar|chest|triceps,front delts|press|flat bench,flat barbell bench
incline-bench|Incline bench press|bar|chest|front delts,triceps|incline|incline barbell press
db-bench|Dumbbell bench press|db|chest|triceps,front delts|press|flat dumbbell press,dumbbell press
incline-db|Incline dumbbell press|db|chest|front delts,triceps|incline|incline bench press dumbbell,incline press
chest-press|Machine chest press|machine|chest|triceps,front delts|press|chest press,seated chest press,hammer chest press
incline-machine|Incline machine press|machine|chest|front delts,triceps|incline|incline chest press,incline hammer press
smith-bench|Smith machine bench press|bar|chest|triceps,front delts|press|
push-up|Push-up|body|chest|triceps,front delts|press|press up
dip|Dip|body|chest|triceps,front delts|press|chest dip
pec-deck|Pec deck|machine|chest||fly|chest fly machine,butterfly,machine fly
cable-fly|Cable fly|cable|chest||fly|cable crossover,crossover
db-fly|Dumbbell fly|db|chest||fly|chest fly
ohp|Overhead press|bar|front delts|triceps,side delts|overhead|military press,barbell shoulder press,shoulder press barbell
db-shoulder|Dumbbell shoulder press|db|front delts|triceps,side delts|overhead|shoulder press,seated dumbbell shoulder press,seated shoulder press
machine-shoulder|Machine shoulder press|machine|front delts|triceps,side delts|overhead|shoulder press machine
arnold|Arnold press|db|front delts|triceps,side delts|overhead|
lateral|Dumbbell lateral raise|db|side delts||lateral|lateral raise,side raise,laterals
cable-lateral|Cable lateral raise|cable|side delts||lateral|cable side raise
machine-lateral|Machine lateral raise|machine|side delts||lateral|
rear-fly|Rear delt fly|machine|rear delts|upper back|rear|reverse pec deck,reverse fly,rear delt
db-rear-fly|Dumbbell rear delt fly|db|rear delts|upper back|rear|bent over fly,reverse fly dumbbell
face-pull|Face pull|cable|rear delts|upper back|rear|
row|Barbell row|bar|upper back|lats,biceps|row|bent over row
pendlay|Pendlay row|bar|upper back|lats,biceps|row|
db-row|Dumbbell row|db|lats|upper back,biceps|row|one arm row,single arm row
cable-row|Seated cable row|cable|upper back|lats,biceps|row|cable row,low row,seated row
machine-row|Machine row|machine|upper back|lats,biceps|row|rowing machine,super rowing machine,seated row machine,hammer row
chest-row|Chest-supported row|db|upper back|lats,biceps|row|incline row,chest supported dumbbell row
tbar|T-bar row|bar|upper back|lats,biceps|row|t bar
pull-up|Pull-up|body|lats|biceps,upper back|pulldown|
chin-up|Chin-up|body|lats|biceps,upper back|pulldown|
pulldown|Lat pulldown|cable|lats|biceps,upper back|pulldown|pulldown,lat pull down,pull down
close-pulldown|Close-grip pulldown|cable|lats|biceps,upper back|pulldown|neutral grip pulldown,close grip lat pulldown
straight-arm|Straight-arm pulldown|cable|lats||pullover|pullover,cable pullover
squat|Back squat|bar|quads|glutes,lower back|squat|squat,barbell squat
front-squat|Front squat|bar|quads|glutes|squat|
hack|Hack squat|machine|quads|glutes|squat|
leg-press|Leg press|machine|quads|glutes|squat|
goblet|Goblet squat|db|quads|glutes|squat|
smith-squat|Smith machine squat|bar|quads|glutes|squat|
split-squat|Bulgarian split squat|db|quads|glutes|lunge|split squat
lunge|Dumbbell lunge|db|quads|glutes|lunge|lunge,walking lunge
step-up|Step-up|db|quads|glutes|lunge|
leg-ext|Leg extension|machine|quads||knee extension|quad extension
single-ext|Single-leg extension|machine|quads||knee extension|
deadlift|Deadlift|bar|hamstrings|glutes,lower back,upper back|hinge|conventional deadlift
sumo|Sumo deadlift|bar|glutes|hamstrings,quads,lower back|hinge|
trap-deadlift|Trap bar deadlift|bar|quads|glutes,hamstrings,lower back|hinge|hex bar deadlift
rdl|Romanian deadlift|bar|hamstrings|glutes,lower back|hinge|rdl,romanian deadlift
db-rdl|Dumbbell Romanian deadlift|db|hamstrings|glutes,lower back|hinge|
good-morning|Good morning|bar|hamstrings|glutes,lower back|hinge|
back-ext|Back extension|body|lower back|glutes,hamstrings|hinge|hyperextension
hip-thrust|Hip thrust|bar|glutes|hamstrings|thrust|
machine-thrust|Machine hip thrust|machine|glutes|hamstrings|thrust|glute drive
kickback|Cable kickback|cable|glutes||thrust|glute kickback
abductor|Hip abduction|machine|glutes||abduction|abductor
adductor|Hip adduction|machine|adductors||adduction|adductor
leg-curl|Seated leg curl|machine|hamstrings||knee flexion|leg curl,hamstring curl
lying-curl|Lying leg curl|machine|hamstrings||knee flexion|prone leg curl
calf-stand|Standing calf raise|machine|calves||calf|calf raise,standing calf
calf-seat|Seated calf raise|machine|calves||calf|seated calf
calf-press|Calf press|machine|calves||calf|leg press calf raise,calf extension
curl|Barbell curl|bar|biceps|forearms|curl|ez curl,ez bar curl,bicep curl barbell
db-curl|Dumbbell curl|db|biceps|forearms|curl|biceps curl
incline-curl|Incline dumbbell curl|db|biceps|forearms|curl|
hammer|Hammer curl|db|biceps|forearms|curl|
preacher|Preacher curl|machine|biceps|forearms|curl|
cable-curl|Cable curl|cable|biceps|forearms|curl|
pushdown|Triceps pushdown|cable|triceps||triceps|rope pushdown,triceps extension
overhead-ext|Overhead triceps extension|cable|triceps||triceps|overhead extension,overhead triceps
skull|Skull crusher|bar|triceps||triceps|lying triceps extension,skullcrusher
close-bench|Close-grip bench press|bar|triceps|chest,front delts|triceps|
wrist-curl|Wrist curl|db|forearms||wrist|
reverse-curl|Reverse curl|bar|forearms|biceps|wrist|
shrug|Dumbbell shrug|db|upper back|forearms|shrug|shrug,trap shrug
crunch|Cable crunch|cable|abs||abs|
machine-crunch|Machine crunch|machine|abs||abs|ab machine
leg-raise|Hanging leg raise|body|abs|forearms|abs|knee raise,leg raise
ab-wheel|Ab wheel|body|abs||abs|ab rollout,rollout
woodchop|Cable woodchop|cable|abs||abs|pallof
plank|Plank|hold|abs||brace|front plank
side-plank|Side plank|hold|abs||brace|
hang|Dead hang|hold|forearms|lats|grip|bar hang
wall-sit|Wall sit|hold|quads||static|
farmer|Farmer hold|hold|forearms|upper back|grip|farmers carry,farmers walk
`;

export const MOVES = Object.fromEntries(TABLE.trim().split('\n').map(line => {
  const [id, name, gear, main, also, pattern, aka] = line.split('|');
  return [id, { id, name, gear, main, also: also ? also.split(',') : [], pattern, aka: aka ? aka.split(',') : [] }];
}));

export const MUSCLES = ['chest', 'front delts', 'side delts', 'rear delts', 'upper back', 'lats', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'adductors', 'calves', 'abs', 'lower back'];
export const GEAR = { bar: 'Barbell', db: 'Dumbbells', machine: 'Machine', cable: 'Cable', body: 'Bodyweight', hold: 'Timed hold' };
export const COLOURS = ['red', 'blue', 'yellow', 'green', 'black'];

// "bench 3 6-8" is three sets of six to eight
const day = (id, name, colour, text) => ({
  id, name, colour,
  ex: text.split(',').map(t => { const [move, sets, range] = t.trim().split(' '), [lo, hi] = range.split('-').map(Number); return { id: move, sets: +sets, lo, hi: hi ?? lo }; }),
});
const week = t => t.split(' ');

export const STARTERS = [
  { key: 'full', name: 'Full body', per: '3 days a week', why: 'Every muscle three times a week. The best start if you’re new or short on days.',
    week: week('a - b - c - -'), days: [
      day('a', 'Full body A', 'red', 'squat 3 6-8, bench 3 6-8, cable-row 3 8-12, lateral 2 12-15, plank 2 30-60'),
      day('b', 'Full body B', 'blue', 'rdl 3 8-10, db-shoulder 3 8-10, pulldown 3 8-12, leg-ext 2 10-15, db-curl 2 10-12'),
      day('c', 'Full body C', 'yellow', 'leg-press 3 10-12, incline-db 3 8-10, machine-row 3 8-12, leg-curl 2 10-15, pushdown 2 10-15')] },
  { key: 'ul', name: 'Upper and lower', per: '4 days a week', why: 'Each muscle twice a week with room for more sets. Suits most people after the first months.',
    week: week('a b - c d - -'), days: [
      day('a', 'Upper A', 'red', 'bench 3 6-8, cable-row 3 8-10, db-shoulder 3 8-10, pulldown 3 8-12, lateral 3 12-15, pushdown 2 10-15'),
      day('b', 'Lower A', 'blue', 'squat 3 6-8, rdl 3 8-10, leg-ext 3 10-15, leg-curl 3 10-15, calf-stand 3 10-15'),
      day('c', 'Upper B', 'yellow', 'incline-db 3 8-10, pull-up 3 5-10, chest-press 3 8-12, machine-row 3 8-12, face-pull 3 12-15, db-curl 3 10-12'),
      day('d', 'Lower B', 'green', 'deadlift 3 4-6, leg-press 3 10-12, split-squat 2 8-12, lying-curl 3 10-15, calf-seat 3 12-15, crunch 3 10-15')] },
  { key: 'ppl', name: 'Push, pull, legs', per: '3 to 6 days a week', why: 'One job a day. Run it once a week, or twice if you have six days.',
    week: week('a b c a b c -'), days: [
      day('a', 'Push', 'red', 'bench 4 6-8, db-shoulder 3 8-10, incline-db 3 8-12, lateral 4 12-15, pushdown 3 10-12'),
      day('b', 'Pull', 'blue', 'row 4 6-8, pulldown 3 8-12, cable-row 3 10-12, face-pull 3 12-15, db-curl 3 10-12'),
      day('c', 'Legs', 'yellow', 'squat 4 6-8, rdl 3 8-10, leg-press 3 10-12, leg-curl 3 10-15, calf-stand 4 10-15')] },
  { key: 'home', name: 'Dumbbells only', per: '3 days a week', why: 'For a home gym or a crowded one. Needs dumbbells and a bench.',
    week: week('a - b - c - -'), days: [
      day('a', 'Dumbbells A', 'red', 'goblet 3 8-12, db-bench 3 8-12, db-row 3 8-12, lateral 3 12-15, plank 2 30-60'),
      day('b', 'Dumbbells B', 'blue', 'db-rdl 3 8-12, db-shoulder 3 8-10, chest-row 3 8-12, db-curl 3 10-12, side-plank 2 20-45'),
      day('c', 'Dumbbells C', 'green', 'split-squat 3 8-12, incline-db 3 8-12, db-row 3 10-12, db-rear-fly 3 12-15, hammer 3 10-12')] },
];
