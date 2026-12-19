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
    slug: "barbell-bench-press", name: "Press de banca con barra", category: "strength",
    primary: ["chest"], secondary: ["triceps", "shoulders"], equipment: "barbell", difficulty: "intermediate",
    instructions: [
      "Túmbate en el banco con los ojos bajo la barra, los pies bien apoyados y las escápulas retraídas y deprimidas.",
      "Agarra un poco más ancho que los hombros, desengancha y sostén la barra sobre los hombros.",
      "Baja controlando hasta la mitad del pecho, con los codos a unos 45–70° del torso.",
      "Empuja hacia arriba y ligeramente atrás hasta bloquear, manteniendo la espalda alta firme.",
    ],
    mistakes: ["Rebotar la barra en el pecho", "Abrir los codos a 90°", "Levantar la cadera del banco"],
    alternatives: ["dumbbell-bench-press", "machine-chest-press", "push-up"],
  },
  {
    slug: "incline-dumbbell-press", name: "Press inclinado con mancuernas", category: "strength",
    primary: ["chest"], secondary: ["shoulders", "triceps"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Pon el banco a 30–45°. Siéntate con las mancuernas en los muslos y súbelas con un impulso de rodillas al tumbarte.",
      "Empieza con las mancuernas sobre la parte alta del pecho, palmas al frente o algo anguladas.",
      "Baja hasta notar estiramiento en la parte alta del pecho.",
      "Empuja hacia arriba juntándolas un poco, sin chocar las mancuernas.",
    ],
    mistakes: ["Banco demasiado inclinado (se convierte en press de hombro)", "Acortar el recorrido"],
    alternatives: ["barbell-bench-press", "machine-chest-press", "cable-fly"],
  },
  {
    slug: "dumbbell-bench-press", name: "Press de banca con mancuernas", category: "strength",
    primary: ["chest"], secondary: ["triceps", "shoulders"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Túmbate en plano con las mancuernas sobre el pecho y las escápulas retraídas.",
      "Baja las mancuernas a los lados del pecho con un ritmo controlado.",
      "Vuelve a empujar y termina con las mancuernas sobre los hombros.",
    ],
    mistakes: ["Dejar que las mancuernas se vayan hacia la cara", "Perder la posición de las escápulas abajo"],
    alternatives: ["barbell-bench-press", "push-up", "machine-chest-press"],
  },
  {
    slug: "machine-chest-press", name: "Press de pecho en máquina", category: "strength",
    primary: ["chest"], secondary: ["triceps", "shoulders"], equipment: "machine", difficulty: "beginner",
    instructions: [
      "Ajusta el asiento para que los agarres queden a la altura de la mitad del pecho.",
      "Empuja los agarres al frente hasta tener los brazos casi rectos.",
      "Vuelve despacio hasta notar estiramiento en el pecho.",
    ],
    mistakes: ["Asiento demasiado bajo o alto", "Dejar que las placas golpeen"],
    alternatives: ["dumbbell-bench-press", "push-up"],
  },
  {
    slug: "cable-fly", name: "Aperturas en polea", category: "strength",
    primary: ["chest"], secondary: ["shoulders"], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Pon las poleas a la altura de los hombros y colócate en el centro con un pie adelantado.",
      "Con los codos ligeramente flexionados, junta los agarres en un arco amplio.",
      "Aprieta el pecho y vuelve despacio hasta un estiramiento cómodo.",
    ],
    mistakes: ["Convertirlo en un press doblando mucho los codos", "Usar demasiado peso y perder el control"],
    alternatives: ["incline-dumbbell-press", "push-up"],
  },
  {
    slug: "push-up", name: "Flexiones", category: "strength", bodyweight: true,
    primary: ["chest"], secondary: ["triceps", "shoulders", "abs"], equipment: "bodyweight", difficulty: "beginner",
    instructions: [
      "Manos un poco más abiertas que los hombros, cuerpo en línea recta de la cabeza a los talones.",
      "Baja el pecho hacia el suelo con los codos a unos 45° del cuerpo.",
      "Empuja hasta estirar los brazos sin dejar caer la cadera.",
    ],
    mistakes: ["Cadera hundida", "Medias repeticiones", "Adelantar la cabeza"],
    alternatives: ["dumbbell-bench-press", "dips"],
  },
  {
    slug: "dips", name: "Fondos en paralelas", category: "strength", bodyweight: true,
    primary: ["chest", "triceps"], secondary: ["shoulders"], equipment: "bodyweight", difficulty: "intermediate",
    instructions: [
      "Apóyate en las paralelas con los brazos bloqueados.",
      "Inclínate un poco hacia delante y baja hasta que los hombros queden justo por debajo de los codos, o hasta donde estés cómodo.",
      "Empuja hasta bloquear de nuevo.",
    ],
    mistakes: ["Bajar demasiado con dolor de hombro", "Balancear las piernas"],
    alternatives: ["push-up", "close-grip-bench-press"],
  },
  // ── Back ──
  {
    slug: "pull-up", name: "Dominadas", category: "strength", bodyweight: true,
    primary: ["back"], secondary: ["biceps", "forearms"], equipment: "pullup_bar", difficulty: "intermediate",
    instructions: [
      "Cuélgate de la barra con agarre prono algo más ancho que los hombros.",
      "Lleva el pecho hacia la barra bajando los codos hacia los costados.",
      "Baja controlando hasta quedar colgado por completo.",
    ],
    mistakes: ["Hacer kipping o balancearse", "Repeticiones parciales sin extensión completa"],
    alternatives: ["lat-pulldown", "inverted-row"],
  },
  {
    slug: "lat-pulldown", name: "Jalón al pecho", category: "strength",
    primary: ["back"], secondary: ["biceps"], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Fija los muslos bajo el rodillo y agarra la barra algo más ancha que los hombros.",
      "Tira de la barra hasta la parte alta del pecho, guiando con los codos.",
      "Deja subir la barra despacio hasta estirar los brazos.",
    ],
    mistakes: ["Echarse muy atrás para usar inercia", "Tirar por detrás de la nuca"],
    alternatives: ["pull-up", "seated-cable-row"],
  },
  {
    slug: "barbell-row", name: "Remo inclinado con barra", category: "strength",
    primary: ["back"], secondary: ["biceps", "hamstrings", "forearms"], equipment: "barbell", difficulty: "intermediate",
    instructions: [
      "Bisagra de cadera con la espalda recta, torso a unos 30–45° del suelo.",
      "Tira de la barra hacia las costillas bajas apretando las escápulas.",
      "Baja hasta estirar los brazos sin redondear la espalda.",
    ],
    mistakes: ["Redondear la zona lumbar", "Incorporarse al remar", "Dar tirones"],
    alternatives: ["dumbbell-row", "seated-cable-row"],
  },
  {
    slug: "dumbbell-row", name: "Remo a una mano con mancuerna", category: "strength",
    primary: ["back"], secondary: ["biceps"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Apoya una mano y una rodilla en un banco, con la espalda recta.",
      "Rema la mancuerna hacia la cadera con el codo pegado.",
      "Baja hasta un estiramiento completo.",
    ],
    mistakes: ["Rotar el torso", "Encoger el hombro"],
    alternatives: ["barbell-row", "seated-cable-row"],
  },
  {
    slug: "seated-cable-row", name: "Remo sentado en polea", category: "strength",
    primary: ["back"], secondary: ["biceps", "forearms"], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Siéntate erguido con los pies en la plataforma y las rodillas algo flexionadas.",
      "Tira del agarre hacia el abdomen juntando las escápulas.",
      "Estira los brazos al frente con control, dejando que los hombros avancen un poco.",
    ],
    mistakes: ["Balancear el torso", "Redondear la espalda"],
    alternatives: ["dumbbell-row", "barbell-row"],
  },
  {
    slug: "inverted-row", name: "Remo invertido", category: "strength", bodyweight: true,
    primary: ["back"], secondary: ["biceps"], equipment: "bodyweight", difficulty: "beginner",
    instructions: [
      "Túmbate bajo una barra a la altura de la cadera, agárrala y mantén el cuerpo recto.",
      "Lleva el pecho a la barra.",
      "Baja hasta estirar los brazos.",
    ],
    mistakes: ["Cadera hundida", "No llegar a la extensión completa"],
    alternatives: ["pull-up", "dumbbell-row"],
  },
  {
    slug: "deadlift", name: "Peso muerto convencional", category: "strength",
    primary: ["back", "hamstrings", "glutes"], secondary: ["forearms", "quads"], equipment: "barbell", difficulty: "advanced",
    instructions: [
      "Colócate con la mitad del pie bajo la barra y agarra justo por fuera de las piernas.",
      "Activa el core, endereza la espalda y tensa la barra.",
      "Empuja el suelo y ponte de pie manteniendo la barra pegada a las piernas.",
      "Baja la barra llevando primero la cadera atrás y luego flexionando las rodillas.",
    ],
    mistakes: ["Redondear la zona lumbar", "Separar la barra del cuerpo", "Hiperextender al bloquear"],
    alternatives: ["romanian-deadlift", "hip-thrust"],
  },
  // ── Shoulders ──
  {
    slug: "overhead-press", name: "Press militar de pie", category: "strength",
    primary: ["shoulders"], secondary: ["triceps", "abs"], equipment: "barbell", difficulty: "intermediate",
    instructions: [
      "Sostén la barra a la altura de las clavículas con un agarre justo por fuera de los hombros.",
      "Aprieta glúteos y core y empuja la barra en vertical, apartando ligeramente la cabeza.",
      "Termina con la barra sobre la mitad del pie y baja con control.",
    ],
    mistakes: ["Arquear en exceso la zona lumbar", "Empujar la barra hacia delante en lugar de hacia arriba"],
    alternatives: ["dumbbell-shoulder-press", "lateral-raise"],
  },
  {
    slug: "dumbbell-shoulder-press", name: "Press de hombro sentado con mancuernas", category: "strength",
    primary: ["shoulders"], secondary: ["triceps"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Siéntate en un banco vertical con las mancuernas a la altura de los hombros.",
      "Empuja por encima de la cabeza hasta tener los brazos casi rectos.",
      "Baja con control hasta la altura de las orejas.",
    ],
    mistakes: ["Despegar la espalda del banco arqueándola", "Bajar demasiado rápido"],
    alternatives: ["overhead-press", "lateral-raise"],
  },
  {
    slug: "lateral-raise", name: "Elevaciones laterales con mancuernas", category: "strength",
    primary: ["shoulders"], secondary: [], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "De pie, sostén mancuernas ligeras a los lados con los codos algo flexionados.",
      "Eleva los brazos hacia los lados hasta la altura de los hombros.",
      "Baja despacio.",
    ],
    mistakes: ["Balancearse con el torso", "Encoger los trapecios"],
    alternatives: ["cable-lateral-raise", "dumbbell-shoulder-press"],
  },
  {
    slug: "cable-lateral-raise", name: "Elevación lateral en polea", category: "strength",
    primary: ["shoulders"], secondary: [], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Ponte de lado a una polea baja y sujeta el agarre con la mano más alejada.",
      "Eleva el brazo hasta la altura del hombro.",
      "Baja con control manteniendo la tensión.",
    ],
    mistakes: ["Inclinarse durante el movimiento", "Usar inercia"],
    alternatives: ["lateral-raise"],
  },
  {
    slug: "face-pull", name: "Face pull", category: "strength",
    primary: ["shoulders"], secondary: ["back"], equipment: "cable", difficulty: "beginner",
    instructions: [
      "Coloca una cuerda a la altura de la parte alta del pecho.",
      "Tira hacia la cara separando los extremos de la cuerda y rotando las manos hacia atrás.",
      "Vuelve despacio.",
    ],
    mistakes: ["Usar demasiado peso y echarse atrás", "Tirar hacia el pecho en lugar de hacia la cara"],
    alternatives: ["reverse-fly"],
  },
  {
    slug: "reverse-fly", name: "Pájaros con mancuernas", category: "strength",
    primary: ["shoulders"], secondary: ["back"], equipment: "dumbbell", difficulty: "beginner",
    instructions: [
      "Inclínate desde la cadera con la espalda recta sujetando mancuernas ligeras.",
      "Eleva los brazos hacia los lados apretando los deltoides posteriores.",
      "Baja despacio.",
    ],
    mistakes: ["Usar la zona lumbar", "Doblar demasiado los codos"],
    alternatives: ["face-pull"],
  },
  // ── Arms ──
  {
    slug: "barbell-curl", name: "Curl con barra", category: "strength",
    primary: ["biceps"], secondary: ["forearms"], equipment: "barbell", difficulty: "beginner",
    instructions: ["De pie, sujeta la barra con agarre supino al ancho de los hombros.", "Sube la barra manteniendo los codos pegados al cuerpo.", "Baja hasta la extensión completa."],
    mistakes: ["Balancear el torso", "Adelantar los codos"],
    alternatives: ["dumbbell-curl", "hammer-curl"],
  },
  {
    slug: "dumbbell-curl", name: "Curl con mancuernas", category: "strength",
    primary: ["biceps"], secondary: ["forearms"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Sujeta las mancuernas a los lados, palmas al frente.", "Sube las mancuernas sin mover los codos.", "Baja despacio."],
    mistakes: ["Bajar con prisa", "Usar inercia"],
    alternatives: ["barbell-curl", "hammer-curl"],
  },
  {
    slug: "hammer-curl", name: "Curl martillo", category: "strength",
    primary: ["biceps", "forearms"], secondary: [], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Sujeta las mancuernas con las palmas enfrentadas.", "Sube manteniendo el agarre neutro.", "Baja con control."],
    mistakes: ["Balancearse", "Recorrido corto"],
    alternatives: ["dumbbell-curl"],
  },
  {
    slug: "triceps-pushdown", name: "Extensión de tríceps en polea", category: "strength",
    primary: ["triceps"], secondary: [], equipment: "cable", difficulty: "beginner",
    instructions: ["Agarra una barra o cuerda en polea alta, con los codos pegados.", "Empuja hacia abajo hasta estirar los brazos.", "Vuelve hasta que los antebrazos queden justo por encima de la horizontal."],
    mistakes: ["Abrir o adelantar los codos", "Echarse encima del peso"],
    alternatives: ["overhead-triceps-extension", "close-grip-bench-press"],
  },
  {
    slug: "overhead-triceps-extension", name: "Extensión de tríceps por encima de la cabeza", category: "strength",
    primary: ["triceps"], secondary: [], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Sujeta una mancuerna por encima de la cabeza con ambas manos.", "Bájala por detrás de la cabeza flexionando los codos.", "Vuelve a extender hasta arriba."],
    mistakes: ["Abrir mucho los codos", "Arquear la espalda"],
    alternatives: ["triceps-pushdown"],
  },
  {
    slug: "close-grip-bench-press", name: "Press de banca con agarre cerrado", category: "strength",
    primary: ["triceps"], secondary: ["chest", "shoulders"], equipment: "barbell", difficulty: "intermediate",
    instructions: ["Agarra la barra más o menos al ancho de los hombros.", "Baja a la parte baja del pecho con los codos pegados.", "Empuja hasta bloquear."],
    mistakes: ["Agarre demasiado cerrado (sobrecarga de muñeca)", "Abrir los codos"],
    alternatives: ["dips", "triceps-pushdown"],
  },
  {
    slug: "wrist-curl", name: "Curl de muñeca con mancuerna", category: "strength",
    primary: ["forearms"], secondary: [], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Apoya los antebrazos en los muslos, palmas arriba y muñecas por delante de las rodillas.", "Sube las mancuernas usando solo las muñecas.", "Baja despacio."],
    mistakes: ["Mover los antebrazos", "Usar demasiado peso"],
    alternatives: ["farmers-carry", "hammer-curl"],
  },
  {
    slug: "farmers-carry", name: "Paseo del granjero", category: "strength",
    primary: ["forearms"], secondary: ["abs", "back"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Coge mancuernas o kettlebells pesadas.", "Camina erguido y con el core activo durante una distancia o tiempo fijados.", "Deja los pesos en el suelo con una bisagra de cadera."],
    mistakes: ["Inclinarse hacia un lado", "Encorvar los hombros"],
    alternatives: ["wrist-curl"],
  },
  // ── Legs ──
  {
    slug: "back-squat", name: "Sentadilla trasera con barra", category: "strength",
    primary: ["quads", "glutes"], secondary: ["hamstrings", "abs"], equipment: "barbell", difficulty: "intermediate",
    instructions: [
      "Barra en la parte alta de la espalda, pies al ancho de los hombros y puntas algo abiertas.",
      "Activa el core y baja entre las caderas, con las rodillas en la línea de los pies.",
      "Baja al menos hasta la paralela si tu movilidad lo permite.",
      "Sube empujando con todo el pie y el pecho alto.",
    ],
    mistakes: ["Rodillas hacia dentro", "Levantar los talones", "Perder la columna neutra abajo"],
    alternatives: ["goblet-squat", "leg-press", "bulgarian-split-squat"],
  },
  {
    slug: "goblet-squat", name: "Sentadilla goblet", category: "strength",
    primary: ["quads", "glutes"], secondary: ["abs"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Sujeta una mancuerna en vertical a la altura del pecho.", "Baja en sentadilla con los codos por dentro de las rodillas.", "Vuelve a ponerte de pie."],
    mistakes: ["Redondear la espalda alta", "Levantar los talones"],
    alternatives: ["back-squat", "leg-press"],
  },
  {
    slug: "leg-press", name: "Prensa de piernas", category: "strength",
    primary: ["quads", "glutes"], secondary: ["hamstrings"], equipment: "machine", difficulty: "beginner",
    instructions: ["Pies al ancho de los hombros en la plataforma.", "Baja hasta que las rodillas lleguen a unos 90° sin despegar la zona lumbar.", "Empuja de vuelta sin bloquear las rodillas de golpe."],
    mistakes: ["Despegar la zona lumbar del respaldo", "Bloquear las rodillas bruscamente"],
    alternatives: ["back-squat", "goblet-squat"],
  },
  {
    slug: "bulgarian-split-squat", name: "Sentadilla búlgara", category: "strength",
    primary: ["quads", "glutes"], secondary: ["hamstrings"], equipment: "dumbbell", difficulty: "intermediate",
    instructions: ["Apoya el pie de atrás en un banco detrás de ti.", "Baja hasta que el muslo delantero quede más o menos paralelo.", "Sube empujando con el pie delantero."],
    mistakes: ["Pie delantero demasiado cerca del banco", "Rodilla delantera hacia dentro"],
    alternatives: ["walking-lunge", "goblet-squat"],
  },
  {
    slug: "walking-lunge", name: "Zancadas caminando", category: "strength",
    primary: ["quads", "glutes"], secondary: ["hamstrings", "calves"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Da un paso al frente y baja hasta que ambas rodillas estén cerca de 90°.", "Empuja con el talón delantero y pasa a la siguiente zancada.", "Mantén el torso erguido."],
    mistakes: ["Pasos cortos", "Golpear el suelo con la rodilla"],
    alternatives: ["bulgarian-split-squat"],
  },
  {
    slug: "leg-extension", name: "Extensión de cuádriceps", category: "strength",
    primary: ["quads"], secondary: [], equipment: "machine", difficulty: "beginner",
    instructions: ["Ajusta el rodillo justo por encima de los tobillos.", "Extiende las rodillas hasta estirar las piernas.", "Baja despacio."],
    mistakes: ["Balancear el peso", "Levantar la cadera del asiento"],
    alternatives: ["goblet-squat"],
  },
  {
    slug: "romanian-deadlift", name: "Peso muerto rumano", category: "strength",
    primary: ["hamstrings", "glutes"], secondary: ["back", "forearms"], equipment: "barbell", difficulty: "intermediate",
    instructions: ["De pie, sujeta la barra a la altura de la cadera.", "Lleva la cadera atrás con las rodillas algo flexionadas, deslizando la barra por los muslos.", "Para al notar un buen estiramiento de isquios y lleva la cadera adelante para subir."],
    mistakes: ["Redondear la espalda", "Convertirlo en una sentadilla"],
    alternatives: ["dumbbell-romanian-deadlift", "leg-curl"],
  },
  {
    slug: "dumbbell-romanian-deadlift", name: "Peso muerto rumano con mancuernas", category: "strength",
    primary: ["hamstrings", "glutes"], secondary: ["back"], equipment: "dumbbell", difficulty: "beginner",
    instructions: ["Sujeta las mancuernas delante de los muslos.", "Haz la bisagra de cadera con la espalda recta.", "Vuelve a subir apretando los glúteos."],
    mistakes: ["Doblar demasiado las rodillas", "Mirar arriba forzando el cuello"],
    alternatives: ["romanian-deadlift", "leg-curl"],
  },
  {
    slug: "leg-curl", name: "Curl femoral tumbado", category: "strength",
    primary: ["hamstrings"], secondary: ["calves"], equipment: "machine", difficulty: "beginner",
    instructions: ["Túmbate boca abajo con el rodillo justo por encima de los talones.", "Lleva los talones hacia los glúteos.", "Baja con control."],
    mistakes: ["Levantar la cadera del banco", "Repeticiones parciales"],
    alternatives: ["romanian-deadlift"],
  },
  {
    slug: "hip-thrust", name: "Hip thrust con barra", category: "strength",
    primary: ["glutes"], secondary: ["hamstrings"], equipment: "barbell", difficulty: "intermediate",
    instructions: ["Espalda alta apoyada en un banco y barra sobre la cadera (usa una almohadilla).", "Empuja con los talones para subir la cadera hasta que el torso quede horizontal.", "Pausa y aprieta, luego baja."],
    mistakes: ["Arquear demasiado la zona lumbar arriba", "Pies demasiado lejos"],
    alternatives: ["glute-bridge", "romanian-deadlift"],
  },
  {
    slug: "glute-bridge", name: "Puente de glúteos", category: "strength", bodyweight: true,
    primary: ["glutes"], secondary: ["hamstrings"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Túmbate boca arriba con las rodillas flexionadas y los pies apoyados.", "Sube la cadera apretando los glúteos.", "Baja despacio."],
    mistakes: ["Empujar con las puntas", "Arquear la zona lumbar"],
    alternatives: ["hip-thrust"],
  },
  {
    slug: "standing-calf-raise", name: "Elevación de gemelos de pie", category: "strength",
    primary: ["calves"], secondary: [], equipment: "machine", difficulty: "beginner",
    instructions: ["Ponte en el borde de la plataforma con los talones colgando.", "Sube sobre las puntas tan alto como puedas.", "Baja hasta un estiramiento profundo."],
    mistakes: ["Rebotar", "Doblar las rodillas para hacer trampa"],
    alternatives: ["seated-calf-raise"],
  },
  {
    slug: "seated-calf-raise", name: "Elevación de gemelos sentado", category: "strength",
    primary: ["calves"], secondary: [], equipment: "machine", difficulty: "beginner",
    instructions: ["Siéntate con el rodillo sobre la parte baja de los muslos y las puntas de los pies en la plataforma.", "Sube los talones tan alto como puedas.", "Baja despacio hasta estirar."],
    mistakes: ["Recorrido corto", "Hacer las repeticiones con prisa"],
    alternatives: ["standing-calf-raise"],
  },
  // ── Core ──
  {
    slug: "plank", name: "Plancha", category: "strength", bodyweight: true,
    primary: ["abs"], secondary: ["shoulders"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Antebrazos en el suelo bajo los hombros.", "Mantén una línea recta de la cabeza a los talones, con los glúteos apretados.", "Respira con calma. Registra los segundos aguantados como repeticiones."],
    mistakes: ["Cadera hundida o demasiado alta", "Aguantar la respiración"],
    alternatives: ["dead-bug", "hanging-leg-raise"],
  },
  {
    slug: "hanging-leg-raise", name: "Elevación de piernas colgado", category: "strength", bodyweight: true,
    primary: ["abs"], secondary: ["forearms"], equipment: "pullup_bar", difficulty: "intermediate",
    instructions: ["Cuélgate de una barra con los brazos rectos.", "Sube las piernas enrollando la pelvis hacia arriba.", "Baja sin balancearte."],
    mistakes: ["Balancearse", "Subir solo las piernas sin bascular la pelvis"],
    alternatives: ["cable-crunch", "plank"],
  },
  {
    slug: "cable-crunch", name: "Crunch en polea", category: "strength",
    primary: ["abs"], secondary: [], equipment: "cable", difficulty: "beginner",
    instructions: ["Arrodíllate frente a una polea alta sujetando una cuerda junto a la cabeza.", "Flexiona la columna hacia abajo llevando los codos hacia los muslos.", "Vuelve despacio."],
    mistakes: ["Tirar con los brazos", "Sentarse sobre los talones"],
    alternatives: ["hanging-leg-raise", "dead-bug"],
  },
  {
    slug: "dead-bug", name: "Dead bug", category: "strength", bodyweight: true,
    primary: ["abs"], secondary: [], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Túmbate boca arriba, brazos arriba y rodillas sobre la cadera.", "Extiende el brazo y la pierna contrarios manteniendo la zona lumbar pegada al suelo.", "Vuelve y cambia de lado."],
    mistakes: ["Despegar la zona lumbar del suelo", "Moverse demasiado rápido"],
    alternatives: ["plank"],
  },
  // ── Cardio ──
  {
    slug: "treadmill-run", name: "Correr (cinta o exterior)", category: "cardio",
    primary: [], secondary: ["quads", "calves", "hamstrings"], equipment: "cardio_machine", difficulty: "beginner",
    instructions: ["Calienta con 5 minutos de caminata rápida.", "Para trabajo continuo, corre a un ritmo en el que aún puedas hablar con frases cortas.", "Vuelve a la calma con 3–5 minutos caminando."],
    mistakes: ["Aumentar la distancia semanal demasiado rápido", "Zancada demasiado larga"],
    alternatives: ["brisk-walk", "stationary-bike", "rowing-machine"],
  },
  {
    slug: "brisk-walk", name: "Caminata rápida / en pendiente", category: "cardio",
    primary: [], secondary: ["calves", "glutes"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Camina a un ritmo que te acelere la respiración.", "Usa pendiente para más dificultad.", "Mantén una postura erguida y un braceo natural."],
    mistakes: ["Agarrarse a la cinta en pendiente"],
    alternatives: ["treadmill-run", "stationary-bike"],
  },
  {
    slug: "stationary-bike", name: "Ciclismo (estática o exterior)", category: "cardio",
    primary: [], secondary: ["quads", "calves"], equipment: "cardio_machine", difficulty: "beginner",
    instructions: ["Ajusta el sillín para que la rodilla quede ligeramente flexionada abajo del todo.", "Pedalea a una cadencia constante.", "Usa intervalos cuando tengas una buena base."],
    mistakes: ["Sillín demasiado bajo", "Rebotar en el sillín"],
    alternatives: ["treadmill-run", "rowing-machine"],
  },
  {
    slug: "rowing-machine", name: "Remo ergómetro", category: "cardio",
    primary: [], secondary: ["back", "quads"], equipment: "cardio_machine", difficulty: "beginner",
    instructions: ["Empuja primero con las piernas, luego inclínate un poco atrás y tira del agarre hacia las costillas.", "Vuelve en orden inverso: brazos, tronco, piernas."],
    mistakes: ["Tirar primero con los brazos", "Redondear la espalda"],
    alternatives: ["stationary-bike"],
  },
  {
    slug: "jump-rope", name: "Comba", category: "cardio",
    primary: [], secondary: ["calves", "shoulders"], equipment: "bodyweight", difficulty: "intermediate",
    instructions: ["Gira la comba con las muñecas y los codos pegados al cuerpo.", "Salta solo lo justo para pasar la comba.", "Aterriza suave sobre las puntas de los pies."],
    mistakes: ["Saltar demasiado alto", "Usar todo el brazo para girar"],
    alternatives: ["treadmill-run"],
  },
  // ── Mobility ──
  {
    slug: "hip-flexor-stretch", name: "Estiramiento de flexores de cadera en semiarrodillado", category: "mobility",
    primary: [], secondary: ["quads", "glutes"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Apoya una rodilla en el suelo con el otro pie delante.", "Bascula la pelvis y aprieta el glúteo de la pierna apoyada.", "Desplázate suavemente adelante hasta notar el estiramiento. Aguanta 30–45 s por lado."],
    mistakes: ["Arquear la zona lumbar en lugar de bascular la pelvis"],
    alternatives: ["worlds-greatest-stretch"],
  },
  {
    slug: "worlds-greatest-stretch", name: "El mejor estiramiento del mundo", category: "mobility",
    primary: [], secondary: ["hamstrings", "glutes", "back"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Da una zancada profunda y apoya ambas manos por dentro del pie delantero.", "Gira el brazo interior hacia el techo.", "Vuelve y estira la pierna delantera para estirar los isquios. Alterna lados."],
    mistakes: ["Pasar por las posiciones con prisa"],
    alternatives: ["hip-flexor-stretch", "cat-cow"],
  },
  {
    slug: "cat-cow", name: "Gato-vaca", category: "mobility",
    primary: [], secondary: ["back", "abs"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["A cuatro patas, redondea la columna hacia el techo.", "Después deja caer el abdomen y eleva el pecho.", "Muévete despacio siguiendo la respiración."],
    mistakes: ["Mover solo el cuello"],
    alternatives: ["thoracic-rotation"],
  },
  {
    slug: "thoracic-rotation", name: "Rotación torácica en libro abierto", category: "mobility",
    primary: [], secondary: ["back", "shoulders"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Túmbate de lado con las rodillas flexionadas y los brazos juntos al frente.", "Abre el brazo de arriba cruzando el cuerpo hacia el suelo de detrás.", "Sigue la mano con la mirada y vuelve."],
    mistakes: ["Despegar las rodillas del suelo"],
    alternatives: ["cat-cow"],
  },
  {
    slug: "hamstring-stretch", name: "Estiramiento de isquios de pie", category: "mobility",
    primary: [], secondary: ["hamstrings", "calves"], equipment: "bodyweight", difficulty: "beginner",
    instructions: ["Apoya el talón en un escalón bajo con la pierna recta.", "Inclínate desde la cadera con la espalda recta.", "Aguanta 30–45 s por lado."],
    mistakes: ["Redondear la espalda para llegar más lejos"],
    alternatives: ["worlds-greatest-stretch"],
  },
  {
    slug: "shoulder-dislocates", name: "Dislocaciones de hombro con banda", category: "mobility",
    primary: [], secondary: ["shoulders", "chest"], equipment: "bands", difficulty: "beginner",
    instructions: ["Sujeta una banda o palo con agarre ancho delante de la cadera.", "Pásalo por encima de la cabeza hacia atrás con los brazos rectos.", "Vuelve. Cierra el agarre solo cuando la movilidad lo permita."],
    mistakes: ["Agarre demasiado cerrado", "Doblar los codos"],
    alternatives: ["thoracic-rotation"],
  },
];
