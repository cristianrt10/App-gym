import type { MuscleKey } from "@/lib/game/constants";

export type ExerciseSeed = {
  slug: string;
  name: string;
  category: "strength" | "cardio" | "mobility";
  primary: MuscleKey[];
  secondary: MuscleKey[];
  equipment: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  instructions: string[];
  mistakes: string[];
  alternatives: string[];
  bodyweight?: boolean;
};

/**
 * Built-in exercise library. `videoUrl` is intentionally absent: demonstration videos are only
 * attached once a verified source is linked (per-exercise in the app), never invented.
 */
export const EXERCISES: ExerciseSeed[] = [
  // ── Chest ──
  {
    slug: "barbell-bench-press", name: "Barbell Bench Press", category: "strength",
    primary: ["chest"], secondary: ["triceps", "shoulders"], equipment: "barbell", difficulty: "intermediate",
    instructions: [
      "Lie on the bench with eyes under the bar, feet planted and shoulder blades pulled back and down.",
      "Grip slightly wider than shoulder width, unrack and hold the bar over your shoulders.",
      "Lower under control to the mid-chest, elbows roughly 45–70° from your torso.",
      "Press up and slightly back to lockout while keeping your upper back tight.",
    ],
    mistakes: ["Bouncing the bar off the chest", "Flaring elbows to 90°", "Lifting hips off the bench"],
    alternatives: ["dumbbell-bench-press", "machine-chest-press", "push-up"],
  },
  {
    slug: "incline-dumbbell-press", name: "Incline Dumbbell Press", category: "strength",
    primary: ["chest"], secondary: ["shoulders", "triceps"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Set the bench to 30–45°. Sit back with dumbbells on your thighs and kick them up as you lie down.",
      "Start with the dumbbells over your upper chest, palms forward or slightly angled.",
      "Lower until you feel a stretch across the upper chest.",
      "Press up and slightly together without clanking the weights.",
    ],
    mistakes: ["Bench set too steep (turns into a shoulder press)", "Shortening the range of motion"],
    alternatives: ["barbell-bench-press", "machine-chest-press", "cable-fly"],
  },
  {
    slug: "dumbbell-bench-press", name: "Dumbbell Bench Press", category: "strength",
    primary: ["chest"], secondary: ["triceps", "shoulders"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Lie flat with dumbbells over the chest, shoulder blades retracted.",
      "Lower the weights to the sides of the chest with a controlled tempo.",
      "Press back up, finishing with the dumbbells over the shoulders.",
    ],
    mistakes: ["Letting the dumbbells drift toward the face", "Losing shoulder-blade position at the bottom"],
    alternatives: ["barbell-bench-press", "push-up", "machine-chest-press"],
  },
  {
    slug: "machine-chest-press", name: "Machine Chest Press", category: "strength",
    primary: ["chest"], secondary: ["triceps", "shoulders"], equipment: "machine", difficulty: "beginner",
    instructions: [
      "Adjust the seat so handles line up with mid-chest.",
      "Press the handles forward until arms are almost straight.",
      "Return slowly until you feel a stretch in the chest.",
    ],
    mistakes: ["Seat too low or high", "Letting the weight stack slam"],
    alternatives: ["dumbbell-bench-press", "push-up"],
  },
  {
    slug: "cable-fly", name: "Cable Fly", category: "strength",
    primary: ["chest"], secondary: ["shoulders"], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Set pulleys at shoulder height and take a staggered stance in the middle.",
      "With a slight bend in the elbows, bring the handles together in a wide arc.",
      "Squeeze the chest, then return slowly to a comfortable stretch.",
    ],
    mistakes: ["Turning it into a press by bending the elbows a lot", "Going too heavy and losing control"],
    alternatives: ["incline-dumbbell-press", "push-up"],
  },
  {
    slug: "push-up", name: "Push-Up", category: "strength", bodyweight: true,
    primary: ["chest"], secondary: ["triceps", "shoulders", "abs"], equipment: "bodyweight", difficulty: "beginner",
    instructions: [
      "Hands slightly wider than shoulders, body in a straight line from head to heels.",
      "Lower your chest toward the floor with elbows about 45° from your body.",
      "Push back up to straight arms without letting your hips sag.",
    ],
    mistakes: ["Sagging hips", "Half reps", "Head poking forward"],
    alternatives: ["dumbbell-bench-press", "dips"],
  },
  {
    slug: "dips", name: "Parallel Bar Dips", category: "strength", bodyweight: true,
    primary: ["chest", "triceps"], secondary: ["shoulders"], equipment: "bodyweight", difficulty: "intermediate",
    instructions: [
      "Support yourself on parallel bars with arms locked.",
      "Lean slightly forward and lower until shoulders are just below elbows, or as far as comfortable.",
      "Press back up to lockout.",
    ],
    mistakes: ["Dropping too deep with shoulder pain", "Swinging the legs"],
    alternatives: ["push-up", "close-grip-bench-press"],
  },
  // ── Back ──
  {
    slug: "pull-up", name: "Pull-Up", category: "strength", bodyweight: true,
    primary: ["back"], secondary: ["biceps", "forearms"], equipment: "pullup_bar", difficulty: "intermediate",
    instructions: [
      "Hang from the bar with an overhand grip slightly wider than shoulders.",
      "Pull your chest toward the bar by driving elbows down to your sides.",
      "Lower under control to a full hang.",
    ],
    mistakes: ["Kipping or swinging", "Partial reps without full extension"],
    alternatives: ["lat-pulldown", "inverted-row"],
  },
  {
    slug: "lat-pulldown", name: "Lat Pulldown", category: "strength",
    primary: ["back"], secondary: ["biceps"], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Secure your thighs under the pad and grip the bar slightly wider than shoulders.",
      "Pull the bar to your upper chest, leading with the elbows.",
      "Let the bar rise slowly until your arms are straight.",
    ],
    mistakes: ["Leaning far back to use momentum", "Pulling behind the neck"],
    alternatives: ["pull-up", "seated-cable-row"],
  },
  {
    slug: "barbell-row", name: "Barbell Bent-Over Row", category: "strength",
    primary: ["back"], secondary: ["biceps", "hamstrings", "forearms"], equipment: "barbell", difficulty: "intermediate",
    instructions: [
      "Hinge at the hips with a flat back, torso around 30–45° from the floor.",
      "Pull the bar to your lower ribs, squeezing your shoulder blades.",
      "Lower to full arm extension without rounding your back.",
    ],
    mistakes: ["Rounding the lower back", "Standing up as you row", "Jerking the weight"],
    alternatives: ["dumbbell-row", "seated-cable-row"],
  },
  {
    slug: "dumbbell-row", name: "One-Arm Dumbbell Row", category: "strength",
    primary: ["back"], secondary: ["biceps"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Place one hand and knee on a bench, back flat.",
      "Row the dumbbell toward your hip, keeping the elbow close.",
      "Lower to a full stretch.",
    ],
    mistakes: ["Rotating the torso", "Shrugging the shoulder"],
    alternatives: ["barbell-row", "seated-cable-row"],
  },
  {
    slug: "seated-cable-row", name: "Seated Cable Row", category: "strength",
    primary: ["back"], secondary: ["biceps", "forearms"], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Sit tall with feet on the platform and knees slightly bent.",
      "Pull the handle to your stomach, squeezing shoulder blades together.",
      "Extend arms forward with control, letting the shoulders reach slightly.",
    ],
    mistakes: ["Rocking the torso", "Rounding the back"],
    alternatives: ["dumbbell-row", "barbell-row"],
  },
  {
    slug: "inverted-row", name: "Inverted Row", category: "strength", bodyweight: true,
    primary: ["back"], secondary: ["biceps"], equipment: "bodyweight", difficulty: "beginner",
    instructions: [
      "Lie under a bar set at hip height, grip it and hold your body straight.",
      "Pull your chest to the bar.",
      "Lower to straight arms.",
    ],
    mistakes: ["Hips sagging", "Not reaching full extension"],
    alternatives: ["pull-up", "dumbbell-row"],
  },
  {
    slug: "deadlift", name: "Conventional Deadlift", category: "strength",
    primary: ["back", "hamstrings", "glutes"], secondary: ["forearms", "quads"], equipment: "barbell", difficulty: "advanced",
    instructions: [
      "Stand with mid-foot under the bar, grip just outside your legs.",
      "Brace your core, flatten your back and pull the slack out of the bar.",
      "Push the floor away and stand up, keeping the bar close to your legs.",
      "Return the bar by hinging at the hips first, then bending the knees.",
    ],
    mistakes: ["Rounding the lower back", "Bar drifting away from the body", "Hyperextending at lockout"],
    alternatives: ["romanian-deadlift", "hip-thrust"],
  },
  // ── Shoulders ──
  {
    slug: "overhead-press", name: "Standing Overhead Press", category: "strength",
    primary: ["shoulders"], secondary: ["triceps", "abs"], equipment: "barbell", difficulty: "intermediate",
    instructions: [
      "Hold the bar at your collarbones with a grip just outside your shoulders.",
      "Brace your glutes and core, then press the bar straight up, moving your head back slightly.",
      "Finish with the bar over mid-foot, then lower under control.",
    ],
    mistakes: ["Excessive lower-back arch", "Pressing the bar forward instead of up"],
    alternatives: ["dumbbell-shoulder-press", "lateral-raise"],
  },
  {
    slug: "dumbbell-shoulder-press", name: "Seated Dumbbell Shoulder Press", category: "strength",
    primary: ["shoulders"], secondary: ["triceps"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Sit on an upright bench with dumbbells at shoulder height.",
      "Press overhead until arms are nearly straight.",
      "Lower to ear level with control.",
    ],
    mistakes: ["Arching the back off the bench", "Lowering too fast"],
    alternatives: ["overhead-press", "lateral-raise"],
  },
  {
    slug: "lateral-raise", name: "Dumbbell Lateral Raise", category: "strength",
    primary: ["shoulders"], secondary: [], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Stand holding light dumbbells at your sides with a slight elbow bend.",
      "Raise the arms out to the sides to shoulder height.",
      "Lower slowly.",
    ],
    mistakes: ["Swinging with the torso", "Shrugging the traps"],
    alternatives: ["cable-lateral-raise", "dumbbell-shoulder-press"],
  },
  {
    slug: "cable-lateral-raise", name: "Cable Lateral Raise", category: "strength",
    primary: ["shoulders"], secondary: [], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Stand side-on to a low pulley holding the handle with the far hand.",
      "Raise the arm out to shoulder height.",
      "Lower under control, keeping tension.",
    ],
    mistakes: ["Leaning into the movement", "Using momentum"],
    alternatives: ["lateral-raise"],
  },
  {
    slug: "face-pull", name: "Face Pull", category: "strength",
    primary: ["shoulders"], secondary: ["back"], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Set a rope at upper-chest height.",
      "Pull toward your face, separating the rope ends and rotating your hands back.",
      "Return slowly.",
    ],
    mistakes: ["Going too heavy and leaning back", "Pulling to the chest instead of the face"],
    alternatives: ["reverse-fly"],
  },
  {
    slug: "reverse-fly", name: "Dumbbell Reverse Fly", category: "strength",
    primary: ["shoulders"], secondary: ["back"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Hinge forward with a flat back holding light dumbbells.",
      "Raise the arms out to the sides, squeezing the rear shoulders.",
      "Lower slowly.",
    ],
    mistakes: ["Using the lower back", "Bending the elbows too much"],
    alternatives: ["face-pull"],
  },
  // ── Arms ──
  {
    slug: "barbell-curl", name: "Barbell Curl", category: "strength",
    primary: ["biceps"], secondary: ["forearms"], equipment: "barbell", difficulty: "beginner",
    instructions: ["Stand holding the bar with a shoulder-width underhand grip.", "Curl the bar up keeping elbows by your sides.", "Lower to full extension."],
    mistakes: ["Swinging the torso", "Elbows drifting forward"],
    alternatives: ["dumbbell-curl", "hammer-curl"],
  },
  {
    slug: "dumbbell-curl", name: "Dumbbell Curl", category: "strength",
    primary: ["biceps"], secondary: ["forearms"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Hold dumbbells at your sides, palms forward.", "Curl up while keeping elbows still.", "Lower slowly."],
    mistakes: ["Rushing the lowering phase", "Using momentum"],
    alternatives: ["barbell-curl", "hammer-curl"],
  },
  {
    slug: "hammer-curl", name: "Hammer Curl", category: "strength",
    primary: ["biceps", "forearms"], secondary: [], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Hold dumbbells with palms facing each other.", "Curl up keeping the neutral grip.", "Lower with control."],
    mistakes: ["Swinging", "Shortened range"],
    alternatives: ["dumbbell-curl"],
  },
  {
    slug: "triceps-pushdown", name: "Cable Triceps Pushdown", category: "strength",
    primary: ["triceps"], secondary: [], equipment: "cable", difficulty: "beginner",
    instructions: ["Grip a bar or rope at a high pulley, elbows at your sides.", "Push down until arms are straight.", "Return until forearms are just above parallel."],
    mistakes: ["Elbows flaring or moving forward", "Leaning over the weight"],
    alternatives: ["overhead-triceps-extension", "close-grip-bench-press"],
  },
  {
    slug: "overhead-triceps-extension", name: "Overhead Triceps Extension", category: "strength",
    primary: ["triceps"], secondary: [], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Hold one dumbbell overhead with both hands.", "Lower it behind your head by bending the elbows.", "Extend back to the top."],
    mistakes: ["Elbows flaring wide", "Arching the back"],
    alternatives: ["triceps-pushdown"],
  },
  {
    slug: "close-grip-bench-press", name: "Close-Grip Bench Press", category: "strength",
    primary: ["triceps"], secondary: ["chest", "shoulders"], equipment: "barbell", difficulty: "intermediate",
    instructions: ["Grip the bar about shoulder width.", "Lower to the lower chest with elbows tucked.", "Press to lockout."],
    mistakes: ["Grip too narrow (wrist strain)", "Flaring elbows"],
    alternatives: ["dips", "triceps-pushdown"],
  },
  {
    slug: "wrist-curl", name: "Dumbbell Wrist Curl", category: "strength",
    primary: ["forearms"], secondary: [], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Rest forearms on your thighs, palms up, wrists past the knees.", "Curl the dumbbells up using only the wrists.", "Lower slowly."],
    mistakes: ["Moving the forearms", "Using too much weight"],
    alternatives: ["farmers-carry", "hammer-curl"],
  },
  {
    slug: "farmers-carry", name: "Farmer's Carry", category: "strength",
    primary: ["forearms"], secondary: ["abs", "back"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Pick up heavy dumbbells or kettlebells.", "Walk with tall posture and braced core for a set distance or time.", "Set the weights down with a hip hinge."],
    mistakes: ["Leaning to one side", "Rounding the shoulders"],
    alternatives: ["wrist-curl"],
  },
  // ── Legs ──
  {
    slug: "back-squat", name: "Barbell Back Squat", category: "strength",
    primary: ["quads", "glutes"], secondary: ["hamstrings", "abs"], equipment: "barbell", difficulty: "intermediate",
    instructions: [
      "Bar on your upper back, feet shoulder width, toes slightly out.",
      "Brace your core and sit down between your hips, knees tracking over toes.",
      "Descend to at least parallel if mobility allows.",
      "Drive up through the whole foot, keeping your chest up.",
    ],
    mistakes: ["Knees caving in", "Heels lifting", "Losing a neutral spine at the bottom"],
    alternatives: ["goblet-squat", "leg-press", "bulgarian-split-squat"],
  },
  {
    slug: "goblet-squat", name: "Goblet Squat", category: "strength",
    primary: ["quads", "glutes"], secondary: ["abs"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Hold a dumbbell vertically at your chest.", "Squat down keeping elbows inside your knees.", "Stand back up."],
    mistakes: ["Rounding the upper back", "Heels lifting"],
    alternatives: ["back-squat", "leg-press"],
  },
  {
    slug: "leg-press", name: "Leg Press", category: "strength",
    primary: ["quads", "glutes"], secondary: ["hamstrings"], equipment: "machine", difficulty: "beginner",
    instructions: ["Feet shoulder width on the platform.", "Lower until knees reach about 90° without your lower back lifting.", "Press back up without locking the knees hard."],
    mistakes: ["Lower back rounding off the pad", "Locking out the knees aggressively"],
    alternatives: ["back-squat", "goblet-squat"],
  },
  {
    slug: "bulgarian-split-squat", name: "Bulgarian Split Squat", category: "strength",
    primary: ["quads", "glutes"], secondary: ["hamstrings"], equipment: "dumbbell", difficulty: "intermediate",
    instructions: ["Place your rear foot on a bench behind you.", "Lower until the front thigh is about parallel.", "Drive up through the front foot."],
    mistakes: ["Front foot too close to the bench", "Front knee caving inward"],
    alternatives: ["walking-lunge", "goblet-squat"],
  },
  {
    slug: "walking-lunge", name: "Walking Lunge", category: "strength",
    primary: ["quads", "glutes"], secondary: ["hamstrings", "calves"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Step forward and lower until both knees are near 90°.", "Push through the front heel and step into the next lunge.", "Keep the torso upright."],
    mistakes: ["Short steps", "Knee slamming the floor"],
    alternatives: ["bulgarian-split-squat"],
  },
  {
    slug: "leg-extension", name: "Leg Extension", category: "strength",
    primary: ["quads"], secondary: [], equipment: "machine", difficulty: "beginner",
    instructions: ["Adjust the pad above your ankles.", "Extend your knees until legs are straight.", "Lower slowly."],
    mistakes: ["Swinging the weight", "Lifting hips off the seat"],
    alternatives: ["goblet-squat"],
  },
  {
    slug: "romanian-deadlift", name: "Romanian Deadlift", category: "strength",
    primary: ["hamstrings", "glutes"], secondary: ["back", "forearms"], equipment: "barbell", difficulty: "intermediate",
    instructions: ["Stand holding the bar at your hips.", "Push hips back with soft knees, sliding the bar down your thighs.", "Stop at a strong hamstring stretch, then drive hips forward to stand."],
    mistakes: ["Rounding the back", "Turning it into a squat"],
    alternatives: ["dumbbell-romanian-deadlift", "leg-curl"],
  },
  {
    slug: "dumbbell-romanian-deadlift", name: "Dumbbell Romanian Deadlift", category: "strength",
    primary: ["hamstrings", "glutes"], secondary: ["back"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Hold dumbbells in front of your thighs.", "Hinge at the hips keeping the back flat.", "Return to standing by squeezing the glutes."],
    mistakes: ["Bending the knees too much", "Looking up and straining the neck"],
    alternatives: ["romanian-deadlift", "leg-curl"],
  },
  {
    slug: "leg-curl", name: "Lying Leg Curl", category: "strength",
    primary: ["hamstrings"], secondary: ["calves"], equipment: "machine", difficulty: "beginner",
    instructions: ["Lie face down with the pad just above your heels.", "Curl your heels toward your glutes.", "Lower under control."],
    mistakes: ["Hips lifting off the pad", "Partial reps"],
    alternatives: ["romanian-deadlift"],
  },
  {
    slug: "hip-thrust", name: "Barbell Hip Thrust", category: "strength",
    primary: ["glutes"], secondary: ["hamstrings"], equipment: "barbell", difficulty: "intermediate",
    instructions: ["Upper back on a bench, bar across your hips (use a pad).", "Drive through the heels to lift your hips until your torso is level.", "Pause and squeeze, then lower."],
    mistakes: ["Overarching the lower back at the top", "Feet too far away"],
    alternatives: ["glute-bridge", "romanian-deadlift"],
  },
  {
    slug: "glute-bridge", name: "Glute Bridge", category: "strength", bodyweight: true,
    primary: ["glutes"], secondary: ["hamstrings"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Lie on your back, knees bent, feet flat.", "Lift your hips by squeezing the glutes.", "Lower slowly."],
    mistakes: ["Pushing through the toes", "Arching the lower back"],
    alternatives: ["hip-thrust"],
  },
  {
    slug: "standing-calf-raise", name: "Standing Calf Raise", category: "strength",
    primary: ["calves"], secondary: [], equipment: "machine", difficulty: "beginner",
    instructions: ["Stand on the platform edge with heels hanging.", "Rise onto the balls of your feet as high as possible.", "Lower to a deep stretch."],
    mistakes: ["Bouncing", "Bending the knees to cheat"],
    alternatives: ["seated-calf-raise"],
  },
  {
    slug: "seated-calf-raise", name: "Seated Calf Raise", category: "strength",
    primary: ["calves"], secondary: [], equipment: "machine", difficulty: "beginner",
    instructions: ["Sit with the pad on your lower thighs and balls of feet on the platform.", "Raise your heels as high as possible.", "Lower slowly to a stretch."],
    mistakes: ["Short range of motion", "Rushing the reps"],
    alternatives: ["standing-calf-raise"],
  },
  // ── Core ──
  {
    slug: "plank", name: "Plank", category: "strength", bodyweight: true,
    primary: ["abs"], secondary: ["shoulders"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Forearms on the floor under the shoulders.", "Hold a straight line from head to heels, glutes squeezed.", "Breathe steadily. Log seconds held as reps."],
    mistakes: ["Hips sagging or piking", "Holding the breath"],
    alternatives: ["dead-bug", "hanging-leg-raise"],
  },
  {
    slug: "hanging-leg-raise", name: "Hanging Leg Raise", category: "strength", bodyweight: true,
    primary: ["abs"], secondary: ["forearms"], equipment: "pullup_bar", difficulty: "intermediate",
    instructions: ["Hang from a bar with straight arms.", "Raise your legs by curling your pelvis up.", "Lower without swinging."],
    mistakes: ["Swinging", "Only lifting the legs without tilting the pelvis"],
    alternatives: ["cable-crunch", "plank"],
  },
  {
    slug: "cable-crunch", name: "Cable Crunch", category: "strength",
    primary: ["abs"], secondary: [], equipment: "cable", difficulty: "beginner",
    instructions: ["Kneel facing a high pulley holding a rope by your head.", "Crunch down by flexing the spine, bringing elbows toward thighs.", "Return slowly."],
    mistakes: ["Pulling with the arms", "Sitting back onto the heels"],
    alternatives: ["hanging-leg-raise", "dead-bug"],
  },
  {
    slug: "dead-bug", name: "Dead Bug", category: "strength", bodyweight: true,
    primary: ["abs"], secondary: [], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Lie on your back, arms up and knees over hips.", "Extend the opposite arm and leg while keeping your lower back on the floor.", "Return and switch sides."],
    mistakes: ["Lower back lifting off the floor", "Moving too fast"],
    alternatives: ["plank"],
  },
  // ── Cardio ──
  {
    slug: "treadmill-run", name: "Running (treadmill or outdoor)", category: "cardio",
    primary: [], secondary: ["quads", "calves", "hamstrings"], equipment: "cardio_machine", difficulty: "beginner",
    instructions: ["Warm up with 5 minutes of brisk walking.", "Run at a pace where you can still speak in short sentences for steady-state work.", "Cool down with 3–5 minutes of walking."],
    mistakes: ["Increasing weekly distance too quickly", "Overstriding"],
    alternatives: ["brisk-walk", "stationary-bike", "rowing-machine"],
  },
  {
    slug: "brisk-walk", name: "Brisk Walk / Incline Walk", category: "cardio",
    primary: [], secondary: ["calves", "glutes"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Walk at a pace that raises your breathing.", "Use an incline for more challenge.", "Keep a tall posture and natural arm swing."],
    mistakes: ["Holding the treadmill rails on incline"],
    alternatives: ["treadmill-run", "stationary-bike"],
  },
  {
    slug: "stationary-bike", name: "Cycling (stationary or outdoor)", category: "cardio",
    primary: [], secondary: ["quads", "calves"], equipment: "cardio_machine", difficulty: "beginner",
    instructions: ["Set the saddle so your knee is slightly bent at the bottom of the stroke.", "Pedal at a steady cadence.", "Use intervals once a base is built."],
    mistakes: ["Saddle too low", "Bouncing on the seat"],
    alternatives: ["treadmill-run", "rowing-machine"],
  },
  {
    slug: "rowing-machine", name: "Rowing Machine", category: "cardio",
    primary: [], secondary: ["back", "quads"], equipment: "cardio_machine", difficulty: "beginner",
    instructions: ["Drive with the legs first, then lean back slightly, then pull the handle to your ribs.", "Return in reverse order: arms, body, legs."],
    mistakes: ["Pulling with the arms first", "Rounding the back"],
    alternatives: ["stationary-bike"],
  },
  {
    slug: "jump-rope", name: "Jump Rope", category: "cardio",
    primary: [], secondary: ["calves", "shoulders"], equipment: "bodyweight", difficulty: "intermediate",
    instructions: ["Turn the rope with the wrists, elbows close to the body.", "Jump just high enough to clear the rope.", "Land softly on the balls of your feet."],
    mistakes: ["Jumping too high", "Using the whole arm to turn"],
    alternatives: ["treadmill-run"],
  },
  // ── Mobility ──
  {
    slug: "hip-flexor-stretch", name: "Half-Kneeling Hip Flexor Stretch", category: "mobility",
    primary: [], secondary: ["quads", "glutes"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Kneel on one knee, other foot in front.", "Tuck your pelvis and squeeze the glute of the kneeling leg.", "Shift forward gently until you feel a stretch. Hold 30–45 s each side."],
    mistakes: ["Arching the lower back instead of tucking the pelvis"],
    alternatives: ["worlds-greatest-stretch"],
  },
  {
    slug: "worlds-greatest-stretch", name: "World's Greatest Stretch", category: "mobility",
    primary: [], secondary: ["hamstrings", "glutes", "back"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Step into a deep lunge and place both hands inside the front foot.", "Rotate the inside arm toward the ceiling.", "Return and straighten the front leg for a hamstring stretch. Alternate sides."],
    mistakes: ["Rushing through positions"],
    alternatives: ["hip-flexor-stretch", "cat-cow"],
  },
  {
    slug: "cat-cow", name: "Cat-Cow", category: "mobility",
    primary: [], secondary: ["back", "abs"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["On hands and knees, round your spine toward the ceiling.", "Then let your belly drop and lift your chest.", "Move slowly with your breath."],
    mistakes: ["Moving only the neck"],
    alternatives: ["thoracic-rotation"],
  },
  {
    slug: "thoracic-rotation", name: "Open-Book Thoracic Rotation", category: "mobility",
    primary: [], secondary: ["back", "shoulders"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Lie on your side with knees bent and arms together in front.", "Open the top arm across your body toward the floor behind you.", "Follow your hand with your eyes, then return."],
    mistakes: ["Knees lifting off the floor"],
    alternatives: ["cat-cow"],
  },
  {
    slug: "hamstring-stretch", name: "Standing Hamstring Stretch", category: "mobility",
    primary: [], secondary: ["hamstrings", "calves"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Place your heel on a low step with the leg straight.", "Hinge forward from the hips with a flat back.", "Hold 30–45 s each side."],
    mistakes: ["Rounding the back to reach further"],
    alternatives: ["worlds-greatest-stretch"],
  },
  {
    slug: "shoulder-dislocates", name: "Band Shoulder Pass-Through", category: "mobility",
    primary: [], secondary: ["shoulders", "chest"], equipment: "bands", difficulty: "beginner",
    instructions: ["Hold a band or stick with a wide grip in front of your hips.", "Raise it overhead and behind you with straight arms.", "Return. Narrow your grip only as mobility allows."],
    mistakes: ["Grip too narrow", "Bending the elbows"],
    alternatives: ["thoracic-rotation"],
  },
];
