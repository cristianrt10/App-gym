import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, portionLabel, scaleFood, searchFoods } from "@/lib/data/foods";
import { mapProduct } from "@/lib/nutrition/openfoodfacts";
import { estimateTargets } from "@/lib/nutrition/targets";

test("food search is accent-insensitive and matches Spanish aliases", () => {
  assert.equal(normalize("Plátano"), "platano");
  assert.ok(searchFoods("plátano").some((f) => f.name === "Plátano"));
  assert.equal(searchFoods("arroz")[0].name, "Arroz blanco, cocido");
  assert.equal(searchFoods("pechuga pollo")[0].name, "Pechuga de pollo, cocinada");
  assert.equal(searchFoods("huevo")[0].name, "Huevo entero");
  assert.deepEqual(searchFoods("zzzz"), []);
});

test("scaling and portion labels", () => {
  const egg = searchFoods("egg")[0];
  assert.deepEqual(scaleFood(egg, 100), { calories: 143, protein: 12.6, carbs: 0.7, fat: 9.5, fiber: 0 });
  assert.equal(portionLabel(egg, 100), "2 huevos (100 g)");
  assert.equal(portionLabel(egg, 73), "73 g");
});

test("Open Food Facts products map to per-100 g values", () => {
  const m = mapProduct({ code: "123", product_name: "Yogur", brands: "Marca, Otra", serving_quantity: "125", nutriments: { "energy-kcal_100g": 60, proteins_100g: 4.2, carbohydrates_100g: "5.5", fat_100g: 2.1 } });
  assert.ok(m);
  assert.equal(m.kcal, 60);
  assert.equal(m.carbs, 5.5);
  assert.equal(m.brand, "Marca");
  assert.equal(m.unitGrams, 125);
  // kJ only → converted to kcal
  assert.equal(mapProduct({ product_name: "X", nutriments: { energy_100g: 418.4 } })?.kcal, 100);
  // no energy data → skipped
  assert.equal(mapProduct({ product_name: "X", nutriments: {} }), null);
});

test("targets never go below safe calorie floors", () => {
  const t = estimateTargets({ age: 60, sex: "female", heightCm: 150, weightKg: 45, goal: "fat_loss", activityLevel: "sedentary" });
  assert.ok(t && t.calories >= 1200);
});
