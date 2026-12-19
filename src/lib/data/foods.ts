/**
 * Reference food table. Values are per 100 g (with an optional household unit via `unit`/`unitGrams`)
 * and are rounded approximations based on USDA FoodData Central entries. `aliases` holds extra search
 * terms (regional Spanish names, synonyms and the English name). Users can edit any logged value.
 */
export type FoodRef = {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  unit?: string;
  unitGrams?: number;
  aliases?: string[];
  /** Where the numbers come from. Local table entries are "usda"; Open Food Facts results are "off". */
  origin?: "usda" | "off" | "recent";
  brand?: string;
};

type Row = [name: string, kcal: number, protein: number, carbs: number, fat: number, fiber: number, aliases: string, unit?: string, unitGrams?: number];

// prettier-ignore
const ROWS: Row[] = [
  // Meat, fish & eggs
  ["Pechuga de pollo, cocinada", 165, 31, 0, 3.6, 0, "pechuga de pollo, pollo a la plancha, chicken breast cooked"],
  ["Muslo de pollo, cocinado", 209, 26, 0, 10.9, 0, "muslo de pollo, contramuslo, chicken thigh cooked"],
  ["Pollo asado, con piel", 223, 25, 0, 13, 0, "pollo asado, pollo rostizado, rotisserie chicken with skin"],
  ["Pechuga de pavo, cocinada", 135, 30, 0, 1, 0, "pechuga de pavo, turkey breast cooked"],
  ["Pavo en lonchas (fiambre)", 104, 17, 3.5, 2, 0, "pavo en lonchas, fiambre de pavo, turkey deli slices"],
  ["Carne picada de ternera magra (90 %), cocinada", 217, 26, 0, 11.7, 0, "carne molida, carne picada de ternera, lean ground beef (90%) cooked"],
  ["Filete de solomillo de ternera, cocinado", 206, 29, 0, 9, 0, "filete de res, solomillo, bistec, carne asada, beef sirloin steak cooked"],
  ["Lomo de cerdo, cocinado", 196, 27, 0, 9, 0, "lomo de cerdo, cerdo, pork loin cooked"],
  ["Beicon, cocinado", 541, 37, 1.4, 42, 0, "tocino, panceta, beicon, bacon cooked", "loncha", 8],
  ["Jamón cocido", 145, 21, 1.5, 6, 0, "jamon cocido, jamon york, ham cooked"],
  ["Jamón serrano", 241, 31, 0.5, 13, 0, "jamon serrano, jamon iberico, cured ham (serrano)"],
  ["Chorizo", 455, 24, 2, 38, 0, "chorizo"],
  ["Salmón, cocinado", 206, 22, 0, 12.4, 0, "salmon, salmon cooked"],
  ["Atún al natural (lata)", 116, 26, 0, 0.8, 0, "atun en agua, atun en lata, tuna canned in water"],
  ["Atún en aceite, escurrido", 198, 29, 0, 8.2, 0, "atun en aceite, tuna canned in oil drained"],
  ["Sardinas en aceite (lata)", 208, 25, 0, 11.5, 0, "sardinas, sardines canned in oil"],
  ["Gambas, cocidas", 99, 24, 0.2, 0.3, 0, "camarones, gambas, langostinos, shrimp cooked"],
  ["Bacalao, cocinado", 105, 23, 0, 0.9, 0, "bacalao, cod cooked"],
  ["Tilapia, cocinada", 128, 26, 0, 2.7, 0, "tilapia, pescado blanco, tilapia cooked"],
  ["Huevo entero", 143, 12.6, 0.7, 9.5, 0, "huevo, huevos, huevo cocido, huevo frito, egg whole", "huevo", 50],
  ["Claras de huevo", 52, 10.9, 0.7, 0.2, 0, "claras de huevo, egg whites"],
  // Dairy
  ["Yogur griego natural desnatado", 59, 10.3, 3.6, 0.4, 0, "yogur griego desnatado, greek yogurt plain nonfat"],
  ["Yogur griego natural", 97, 9, 4, 5, 0, "yogur griego natural, greek yogurt plain whole"],
  ["Yogur natural entero", 61, 3.5, 4.7, 3.3, 0, "yogur natural, yogurt plain whole milk"],
  ["Queso cottage bajo en grasa", 72, 12.4, 2.7, 1, 0, "requeson, queso cottage, cottage cheese low fat"],
  ["Leche entera", 61, 3.2, 4.8, 3.3, 0, "leche entera, milk whole", "taza", 244],
  ["Leche semidesnatada", 50, 3.3, 4.8, 2, 0, "leche semidesnatada, milk 2%", "taza", 244],
  ["Leche desnatada", 34, 3.4, 5, 0.1, 0, "leche desnatada, milk skim", "taza", 245],
  ["Queso cheddar", 403, 25, 1.3, 33, 0, "queso cheddar, queso amarillo, cheddar cheese"],
  ["Mozzarella semidesnatada", 254, 24, 2.8, 16, 0, "queso mozzarella, mozzarella part-skim"],
  ["Queso fresco", 299, 18, 3, 24, 0, "queso fresco, queso blanco, queso de burgos, fresh white cheese (queso fresco)"],
  ["Queso parmesano", 392, 36, 3.2, 26, 0, "queso parmesano, parmesan cheese"],
  ["Proteína whey en polvo", 400, 80, 8, 6, 0, "proteina en polvo, batido de proteina, whey, whey protein powder", "cacito", 30],
  // Plant protein & legumes
  ["Tofu firme", 144, 17.3, 2.8, 8.7, 2.3, "tofu, tofu firm"],
  ["Lentejas, cocidas", 116, 9, 20, 0.4, 7.9, "lentejas, lentils cooked"],
  ["Alubias negras, cocidas", 132, 8.9, 23.7, 0.5, 8.7, "frijoles negros, caraotas, porotos negros, alubias negras, black beans cooked"],
  ["Alubias rojas, cocidas", 127, 8.7, 22.8, 0.5, 6.4, "frijoles rojos, judias rojas, alubias, red kidney beans cooked"],
  ["Frijoles refritos", 91, 5.4, 15, 1.2, 5.2, "frijoles refritos, refried beans"],
  ["Garbanzos, cocidos", 164, 8.9, 27.4, 2.6, 7.6, "garbanzos, chickpeas cooked"],
  ["Edamame", 121, 11.9, 8.9, 5.2, 5.2, "edamame, soja verde"],
  // Grains & starches
  ["Arroz blanco, cocido", 130, 2.7, 28.2, 0.3, 0.4, "arroz blanco, arroz, white rice cooked", "taza", 158],
  ["Arroz integral, cocido", 123, 2.7, 25.6, 1, 1.6, "arroz integral, brown rice cooked", "taza", 195],
  ["Pasta, cocida", 158, 5.8, 30.9, 0.9, 1.8, "pasta, espaguetis, macarrones, fideos, pasta cooked", "taza", 140],
  ["Quinoa, cocida", 120, 4.4, 21.3, 1.9, 2.8, "quinoa, quinoa cooked"],
  ["Cuscús, cocido", 112, 3.8, 23.2, 0.2, 1.4, "cuscus, couscous cooked"],
  ["Copos de avena (en seco)", 379, 13.2, 67.7, 6.5, 10.1, "avena, copos de avena, oats dry"],
  ["Granola", 471, 10, 64, 20, 7, "granola, muesli"],
  ["Copos de maíz (cereal)", 357, 7.5, 84, 0.4, 3.3, "cereal, copos de maiz, corn flakes cereal"],
  ["Pan integral", 247, 13, 41, 3.4, 7, "pan integral, whole wheat bread", "loncha", 32],
  ["Pan blanco de molde", 265, 9, 49, 3.2, 2.7, "pan blanco, pan de molde, white bread", "loncha", 28],
  ["Barra de pan", 274, 10.7, 52, 2.4, 2.3, "pan, barra de pan, baguette, baguette"],
  ["Bagel natural", 257, 10, 50, 1.6, 2.3, "bagel, bagel plain", "bagel", 105],
  ["Tortilla de trigo", 304, 8, 50, 7.6, 3.5, "tortilla de harina, tortilla de trigo, tortilla flour", "tortilla", 45],
  ["Tortilla de maíz", 218, 5.7, 44.6, 2.9, 6.3, "tortilla de maiz, tortilla corn", "tortilla", 26],
  ["Arepa de maíz blanco", 219, 4.6, 43, 3, 3, "arepa, arepa white corn", "arepa", 100],
  ["Patata asada", 93, 2.5, 21, 0.1, 2.2, "patata, papa, papa cocida, patata cocida, potato baked"],
  ["Puré de patatas", 113, 1.9, 16.9, 4.2, 1.5, "pure de papa, pure de patatas, mashed potatoes"],
  ["Boniato asado", 90, 2, 20.7, 0.2, 3.3, "batata, boniato, camote, sweet potato baked"],
  ["Yuca, cocida", 160, 1.4, 38, 0.3, 1.8, "yuca, mandioca, cassava (yuca) boiled"],
  ["Plátano macho maduro frito", 236, 1.5, 40, 9, 2.3, "platano maduro frito, maduros, plantain fried (sweet)"],
  ["Plátano macho cocido", 116, 0.8, 31, 0.2, 2.3, "platano macho cocido, platano verde, plantain boiled"],
  ["Maíz dulce, cocido", 96, 3.4, 21, 1.5, 2.4, "maiz, elote, choclo, corn sweet cooked"],
  // Fruit
  ["Plátano", 89, 1.1, 22.8, 0.3, 2.6, "platano, banano, cambur, banana", "plátano", 118],
  ["Manzana", 52, 0.3, 13.8, 0.2, 2.4, "manzana, apple", "manzana", 182],
  ["Naranja", 47, 0.9, 11.8, 0.1, 2.4, "naranja, orange", "naranja", 131],
  ["Pera", 57, 0.4, 15.2, 0.1, 3.1, "pera, pear", "pera", 178],
  ["Uvas", 69, 0.7, 18.1, 0.2, 0.9, "uvas, grapes"],
  ["Mango", 60, 0.8, 15, 0.4, 1.6, "mango"],
  ["Piña", 50, 0.5, 13.1, 0.1, 1.4, "pina, anana, pineapple"],
  ["Papaya", 43, 0.5, 10.8, 0.3, 1.7, "papaya, lechosa"],
  ["Sandía", 30, 0.6, 7.6, 0.2, 0.4, "sandia, patilla, watermelon"],
  ["Kiwi", 61, 1.1, 14.7, 0.5, 3, "kiwi", "kiwi", 69],
  ["Arándanos", 57, 0.7, 14.5, 0.3, 2.4, "arandanos, blueberries"],
  ["Fresas", 32, 0.7, 7.7, 0.3, 2, "fresas, frutillas, strawberries"],
  ["Dátiles Medjool", 277, 1.8, 75, 0.2, 6.7, "datiles, dates medjool", "dátil", 24],
  ["Pasas", 299, 3.1, 79, 0.5, 3.7, "pasas, uvas pasas, raisins"],
  // Vegetables
  ["Brócoli, cocido", 35, 2.4, 7.2, 0.4, 3.3, "brocoli, broccoli cooked"],
  ["Espinacas, crudas", 23, 2.9, 3.6, 0.4, 2.2, "espinacas, spinach raw"],
  ["Ensalada de hojas variadas", 17, 1.3, 3.3, 0.2, 2, "ensalada, lechuga, verdes, mixed salad greens"],
  ["Tomate", 18, 0.9, 3.9, 0.2, 1.2, "tomate, jitomate, tomato"],
  ["Zanahoria", 41, 0.9, 9.6, 0.2, 2.8, "zanahoria, carrot"],
  ["Pepino", 15, 0.7, 3.6, 0.1, 0.5, "pepino, cucumber"],
  ["Cebolla", 40, 1.1, 9.3, 0.1, 1.7, "cebolla, onion"],
  ["Pimiento", 26, 1, 6, 0.3, 2.1, "pimiento, pimenton, chile morron, bell pepper"],
  ["Calabacín, cocinado", 17, 1.2, 3.1, 0.3, 1, "calabacin, zucchini, zucchini cooked"],
  ["Judías verdes, cocidas", 35, 1.9, 7.9, 0.3, 3.2, "judias verdes, ejotes, vainitas, green beans cooked"],
  ["Champiñones, cocinados", 28, 2.2, 5.3, 0.5, 2.2, "champinones, hongos, setas, mushrooms cooked"],
  ["Aguacate", 160, 2, 8.5, 14.7, 6.7, "aguacate, palta, avocado"],
  ["Guacamole", 155, 2, 8.6, 14, 6, "guacamole"],
  // Fats, nuts, extras
  ["Aceite de oliva", 884, 0, 0, 100, 0, "aceite de oliva, aceite, olive oil", "cda", 13.5],
  ["Mantequilla", 717, 0.9, 0.1, 81, 0, "mantequilla, butter", "cda", 14],
  ["Mayonesa", 680, 1, 0.6, 75, 0, "mayonesa, mayonnaise", "cda", 14],
  ["Kétchup", 101, 1, 27, 0.1, 0.3, "ketchup, salsa de tomate, ketchup", "cda", 17],
  ["Crema de cacahuete", 588, 25, 20, 50, 6, "mantequilla de mani, crema de cacahuete, peanut butter", "cda", 16],
  ["Almendras", 579, 21, 21.6, 49.9, 12.5, "almendras, almonds"],
  ["Cacahuetes tostados", 585, 24, 21.5, 49.7, 8, "mani, cacahuetes, peanuts roasted"],
  ["Nueces", 654, 15.2, 13.7, 65.2, 6.7, "nueces, walnuts"],
  ["Chocolate negro (70–85 %)", 598, 7.8, 45.9, 42.6, 10.9, "chocolate negro, chocolate amargo, dark chocolate (70–85%)"],
  ["Miel", 304, 0.3, 82.4, 0, 0.2, "miel, honey", "cda", 21],
  ["Azúcar", 387, 0, 100, 0, 0, "azucar, sugar", "cdta", 4],
  ["Hummus", 166, 7.9, 14.3, 9.6, 6, "hummus"],
  // Prepared dishes & fast food
  ["Pizza de queso", 266, 11, 33, 10, 2.3, "pizza, pizza cheese", "loncha", 107],
  ["Hamburguesa con pan", 254, 13, 25, 11, 1.4, "hamburguesa, hamburger with bun"],
  ["Patatas fritas", 312, 3.4, 41, 15, 3.8, "papas fritas, patatas fritas, french fries"],
  ["Tortilla de patatas", 150, 6, 12, 9, 1, "tortilla espanola, tortilla de patatas, spanish omelette (tortilla de patatas)"],
  ["Empanada de carne", 290, 9, 28, 16, 1.5, "empanada, beef empanada", "empanada", 120],
  ["Burrito de carne y alubias", 196, 8.6, 25, 7, 3, "burrito, burrito beef & bean"],
  ["Paella mixta", 160, 8, 20, 5, 1, "paella, arroz con pollo, paella mixed"],
  ["Lasaña de carne", 165, 9, 15, 7.5, 1.3, "lasana, lasagna meat"],
  ["Sushi, maki de salmón", 150, 6, 22, 4, 1, "sushi, sushi salmon roll", "pieza", 30],
  // Drinks
  ["Zumo de naranja", 45, 0.7, 10.4, 0.2, 0.2, "jugo de naranja, zumo de naranja, orange juice", "vaso", 250],
  ["Refresco de cola", 42, 0, 10.6, 0, 0, "refresco, gaseosa, coca cola, cola soft drink", "lata", 355],
  ["Cerveza", 43, 0.5, 3.6, 0, 0, "cerveza, beer", "lata", 355],
  ["Café con leche", 54, 3.4, 5.4, 2, 0, "cafe con leche, latte, coffee with milk (latte)", "taza", 240],
];

export const FOODS: FoodRef[] = ROWS.map(([name, kcal, protein, carbs, fat, fiber, aliases, unit, unitGrams]) => ({
  name, kcal, protein, carbs, fat, fiber, unit, unitGrams, aliases: aliases.split(",").map((a) => a.trim()).filter(Boolean), origin: "usda",
}));

/** Lowercase and strip accents so "plátano" matches "platano". */
export function normalize(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

const INDEX = FOODS.map((f) => ({ f, name: normalize(f.name), terms: [f.name, ...(f.aliases ?? [])].map(normalize) }));

/** Accent-insensitive search over Spanish names and aliases (English names are kept as aliases), best matches first. */
export function searchFoods(q: string, limit = 12): FoodRef[] {
  const s = normalize(q);
  if (!s) return FOODS.slice(0, limit);
  const words = s.split(/\s+/);
  const scored: { f: FoodRef; score: number }[] = [];
  for (const { f, name, terms } of INDEX) {
    const hit = terms.find((t) => words.every((w) => t.includes(w)));
    if (!hit) continue;
    let score = 0;
    if (terms.some((t) => t === s)) score += 100;
    if (terms.some((t) => t.startsWith(s))) score += 40;
    if (terms.some((t) => t.split(/[\s,()]+/).includes(words[0]))) score += 20;
    if (hit === name) score += 5;
    score -= name.length / 100;
    scored.push({ f, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.f);
}

export function scaleFood(food: Pick<FoodRef, "kcal" | "protein" | "carbs" | "fat" | "fiber">, grams: number) {
  const k = grams / 100;
  const r = (n: number) => Math.round(n * k * 10) / 10;
  return { calories: Math.round(food.kcal * k), protein: r(food.protein), carbs: r(food.carbs), fat: r(food.fat), fiber: r(food.fiber) };
}

/** Spanish plural for household units ("loncha" → "lonchas", "dátil" → "dátiles"); abbreviations stay. */
function pluralEs(unit: string): string {
  if (["cda", "cdta"].includes(unit) || /s$/.test(unit)) return unit;
  if (/[aeiouáéó]$/.test(unit)) return `${unit}s`;
  return `${unit.normalize("NFD").replace(/[\u0300-\u036f]/g, "")}es`;
}

/** Human-readable portion for a gram amount ("2 huevos", "1,5 tazas", "150 g"). */
export function portionLabel(food: Pick<FoodRef, "unit" | "unitGrams">, grams: number): string {
  if (food.unit && food.unitGrams) {
    const n = grams / food.unitGrams;
    if (Math.abs(n * 4 - Math.round(n * 4)) < 0.01 && n > 0) {
      const v = Math.round(n * 4) / 4;
      return `${String(v).replace(".", ",")} ${v === 1 ? food.unit : pluralEs(food.unit)} (${Math.round(grams)} g)`;
    }
  }
  return `${Math.round(grams)} g`;
}
