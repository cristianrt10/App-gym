/**
 * Reference food table. Values are per 100 g (or per unit where `unitGrams` is set) and are
 * rounded approximations based on USDA FoodData Central entries. Users can edit any logged value.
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
};

export const FOODS: FoodRef[] = [
  { name: "Chicken breast, cooked", kcal: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 },
  { name: "Chicken thigh, cooked", kcal: 209, protein: 26, carbs: 0, fat: 10.9, fiber: 0 },
  { name: "Turkey breast, cooked", kcal: 135, protein: 30, carbs: 0, fat: 1, fiber: 0 },
  { name: "Lean ground beef (90%), cooked", kcal: 217, protein: 26, carbs: 0, fat: 11.7, fiber: 0 },
  { name: "Beef sirloin steak, cooked", kcal: 206, protein: 29, carbs: 0, fat: 9, fiber: 0 },
  { name: "Pork loin, cooked", kcal: 196, protein: 27, carbs: 0, fat: 9, fiber: 0 },
  { name: "Salmon, cooked", kcal: 206, protein: 22, carbs: 0, fat: 12.4, fiber: 0 },
  { name: "Tuna, canned in water", kcal: 116, protein: 26, carbs: 0, fat: 0.8, fiber: 0 },
  { name: "Shrimp, cooked", kcal: 99, protein: 24, carbs: 0.2, fat: 0.3, fiber: 0 },
  { name: "Cod, cooked", kcal: 105, protein: 23, carbs: 0, fat: 0.9, fiber: 0 },
  { name: "Egg, whole", kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5, fiber: 0, unit: "egg", unitGrams: 50 },
  { name: "Egg whites", kcal: 52, protein: 10.9, carbs: 0.7, fat: 0.2, fiber: 0 },
  { name: "Greek yogurt, plain nonfat", kcal: 59, protein: 10.3, carbs: 3.6, fat: 0.4, fiber: 0 },
  { name: "Cottage cheese, low fat", kcal: 72, protein: 12.4, carbs: 2.7, fat: 1, fiber: 0 },
  { name: "Milk, 2%", kcal: 50, protein: 3.3, carbs: 4.8, fat: 2, fiber: 0 },
  { name: "Cheddar cheese", kcal: 403, protein: 25, carbs: 1.3, fat: 33, fiber: 0 },
  { name: "Mozzarella, part-skim", kcal: 254, protein: 24, carbs: 2.8, fat: 16, fiber: 0 },
  { name: "Whey protein powder", kcal: 400, protein: 80, carbs: 8, fat: 6, fiber: 0, unit: "scoop", unitGrams: 30 },
  { name: "Tofu, firm", kcal: 144, protein: 17.3, carbs: 2.8, fat: 8.7, fiber: 2.3 },
  { name: "Lentils, cooked", kcal: 116, protein: 9, carbs: 20, fat: 0.4, fiber: 7.9 },
  { name: "Black beans, cooked", kcal: 132, protein: 8.9, carbs: 23.7, fat: 0.5, fiber: 8.7 },
  { name: "Chickpeas, cooked", kcal: 164, protein: 8.9, carbs: 27.4, fat: 2.6, fiber: 7.6 },
  { name: "White rice, cooked", kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4 },
  { name: "Brown rice, cooked", kcal: 123, protein: 2.7, carbs: 25.6, fat: 1, fiber: 1.6 },
  { name: "Pasta, cooked", kcal: 158, protein: 5.8, carbs: 30.9, fat: 0.9, fiber: 1.8 },
  { name: "Quinoa, cooked", kcal: 120, protein: 4.4, carbs: 21.3, fat: 1.9, fiber: 2.8 },
  { name: "Oats, dry", kcal: 379, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1 },
  { name: "Whole wheat bread", kcal: 247, protein: 13, carbs: 41, fat: 3.4, fiber: 7, unit: "slice", unitGrams: 32 },
  { name: "White bread", kcal: 265, protein: 9, carbs: 49, fat: 3.2, fiber: 2.7, unit: "slice", unitGrams: 28 },
  { name: "Tortilla, flour", kcal: 304, protein: 8, carbs: 50, fat: 7.6, fiber: 3.5, unit: "tortilla", unitGrams: 45 },
  { name: "Potato, baked", kcal: 93, protein: 2.5, carbs: 21, fat: 0.1, fiber: 2.2 },
  { name: "Sweet potato, baked", kcal: 90, protein: 2, carbs: 20.7, fat: 0.2, fiber: 3.3 },
  { name: "Banana", kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6, unit: "banana", unitGrams: 118 },
  { name: "Apple", kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fiber: 2.4, unit: "apple", unitGrams: 182 },
  { name: "Orange", kcal: 47, protein: 0.9, carbs: 11.8, fat: 0.1, fiber: 2.4, unit: "orange", unitGrams: 131 },
  { name: "Blueberries", kcal: 57, protein: 0.7, carbs: 14.5, fat: 0.3, fiber: 2.4 },
  { name: "Strawberries", kcal: 32, protein: 0.7, carbs: 7.7, fat: 0.3, fiber: 2 },
  { name: "Broccoli, cooked", kcal: 35, protein: 2.4, carbs: 7.2, fat: 0.4, fiber: 3.3 },
  { name: "Spinach, raw", kcal: 23, protein: 2.9, carbs: 3.6, fat: 0.4, fiber: 2.2 },
  { name: "Mixed salad greens", kcal: 17, protein: 1.3, carbs: 3.3, fat: 0.2, fiber: 2 },
  { name: "Tomato", kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2 },
  { name: "Carrot", kcal: 41, protein: 0.9, carbs: 9.6, fat: 0.2, fiber: 2.8 },
  { name: "Avocado", kcal: 160, protein: 2, carbs: 8.5, fat: 14.7, fiber: 6.7 },
  { name: "Olive oil", kcal: 884, protein: 0, carbs: 0, fat: 100, fiber: 0, unit: "tbsp", unitGrams: 13.5 },
  { name: "Butter", kcal: 717, protein: 0.9, carbs: 0.1, fat: 81, fiber: 0, unit: "tbsp", unitGrams: 14 },
  { name: "Peanut butter", kcal: 588, protein: 25, carbs: 20, fat: 50, fiber: 6, unit: "tbsp", unitGrams: 16 },
  { name: "Almonds", kcal: 579, protein: 21, carbs: 21.6, fat: 49.9, fiber: 12.5 },
  { name: "Walnuts", kcal: 654, protein: 15.2, carbs: 13.7, fat: 65.2, fiber: 6.7 },
  { name: "Dark chocolate (70–85%)", kcal: 598, protein: 7.8, carbs: 45.9, fat: 42.6, fiber: 10.9 },
  { name: "Honey", kcal: 304, protein: 0.3, carbs: 82.4, fat: 0, fiber: 0.2, unit: "tbsp", unitGrams: 21 },
  { name: "Hummus", kcal: 166, protein: 7.9, carbs: 14.3, fat: 9.6, fiber: 6 },
  { name: "Pizza, cheese", kcal: 266, protein: 11, carbs: 33, fat: 10, fiber: 2.3, unit: "slice", unitGrams: 107 },
  { name: "Hamburger with bun", kcal: 254, protein: 13, carbs: 25, fat: 11, fiber: 1.4 },
  { name: "French fries", kcal: 312, protein: 3.4, carbs: 41, fat: 15, fiber: 3.8 },
  { name: "Orange juice", kcal: 45, protein: 0.7, carbs: 10.4, fat: 0.2, fiber: 0.2 },
];

export function searchFoods(q: string, limit = 12): FoodRef[] {
  const s = q.trim().toLowerCase();
  if (!s) return FOODS.slice(0, limit);
  const words = s.split(/\s+/);
  return FOODS.filter((f) => words.every((w) => f.name.toLowerCase().includes(w))).slice(0, limit);
}

export function scaleFood(food: FoodRef, grams: number) {
  const k = grams / 100;
  const r = (n: number) => Math.round(n * k * 10) / 10;
  return { calories: Math.round(food.kcal * k), protein: r(food.protein), carbs: r(food.carbs), fat: r(food.fat), fiber: r(food.fiber) };
}
