import { strToU8, zipSync } from "fflate";

import { RecipeType } from "@/data/types";
import { mergeDatapackImportResults, parseJavaDatapackZip } from "@/lib/import/datapack";
import { SLOTS } from "@/recipes/slots";

const json = (value: unknown) => strToU8(JSON.stringify(value));

describe("parseJavaDatapackZip", () => {
  it("imports supported recipes, item tags, and pack metadata", () => {
    const zip = zipSync({
      "DemoPack/pack.mcmeta": json({ pack: { pack_format: 48 } }),
      "DemoPack/data/demo/tags/item/gems.json": json({
        values: ["minecraft:diamond", { id: "minecraft:emerald", required: false }],
      }),
      "DemoPack/data/demo/recipe/gem_block.json": json({
        type: "minecraft:crafting_shaped",
        category: "building",
        group: "gems",
        pattern: ["###", "###", "###"],
        key: { "#": { tag: "demo:gems" } },
        result: { item: "demo:gem_block", count: 2 },
      }),
      "DemoPack/data/demo/recipes/cooked_gem.json": json({
        type: "smelting",
        ingredient: { item: "demo:raw_gem" },
        result: "demo:gem",
        cookingtime: 100,
        experience: 0.5,
      }),
      "DemoPack/data/demo/recipes/unknown.json": json({
        type: "minecraft:unknown_recipe",
      }),
    });

    const result = parseJavaDatapackZip(zip);

    expect(result.packFormat).toBe(48);
    expect(result.recipes).toHaveLength(2);
    expect(result.tags).toHaveLength(1);
    expect(result.skippedFiles).toEqual(["data/demo/recipes/unknown.json"]);

    const shaped = result.recipes.find((recipe) => recipe.name === "demo_gem_block");
    expect(shaped?.recipeType).toBe(RecipeType.Crafting);
    expect(shaped?.slots[SLOTS.crafting.slot1]).toEqual({
      kind: "custom_tag",
      uid: result.tags[0]?.uid,
    });
    expect(shaped?.slots[SLOTS.crafting.result]).toEqual({
      kind: "item",
      id: { namespace: "demo", id: "gem_block" },
      count: 2,
    });

    const cooking = result.recipes.find((recipe) => recipe.name === "demo_cooked_gem");
    expect(cooking?.recipeType).toBe(RecipeType.Smelting);
    expect(cooking?.cooking.time).toBe(100);
    expect(cooking?.cooking.experience).toBe(0.5);
    expect(cooking?.slots[SLOTS.cooking.result]).toEqual({
      kind: "item",
      id: { namespace: "demo", id: "gem" },
    });
  });

  it("turns alternative ingredients into editable custom tags", () => {
    const zip = zipSync({
      "pack.mcmeta": json({ pack: { pack_format: 15 } }),
      "data/demo/recipes/alternative.json": json({
        type: "minecraft:crafting_shapeless",
        ingredients: [{ items: ["minecraft:stone", "minecraft:cobblestone"] }],
        result: { id: "demo:polished", count: 1 },
      }),
    });

    const result = parseJavaDatapackZip(zip);
    const recipe = result.recipes[0]!;
    const ingredient = recipe.slots[SLOTS.crafting.slot1];

    expect(ingredient?.kind).toBe("custom_tag");
    expect(result.tags).toHaveLength(1);
    expect(result.tags[0]?.values).toEqual([
      { type: "item", id: { namespace: "minecraft", id: "stone" } },
      { type: "item", id: { namespace: "minecraft", id: "cobblestone" } },
    ]);
  });

  it("restores 2x2 mode when a shaped pattern has a padded 3x3 layout", () => {
    const zip = zipSync({
      "pack.mcmeta": json({ pack: { pack_format: 48 } }),
      "data/demo/recipes/padded.json": json({
        type: "minecraft:crafting_shaped",
        pattern: ["o# ", "#o ", "   "],
        key: { o: "minecraft:smooth_quartz", "#": "minecraft:cobblestone" },
        result: { id: "minecraft:calcite", count: 2 },
      }),
    });

    const result = parseJavaDatapackZip(zip);

    expect(result.recipes[0]?.crafting.twoByTwo).toBe(true);
  });

  it("merges multiple datapacks and remaps shared tags", () => {
    const createPack = (recipeName: string, resultItem: string) =>
      zipSync({
        "pack.mcmeta": json({ pack: { pack_format: 48 } }),
        "data/shared/tags/items/gems.json": json({ values: ["minecraft:diamond"] }),
        [`data/shared/recipes/${recipeName}.json`]: json({
          type: "minecraft:crafting_shaped",
          pattern: ["#"],
          key: { "#": { tag: "shared:gems" } },
          result: { item: resultItem },
        }),
      });

    const first = parseJavaDatapackZip(createPack("first", "shared:first"));
    const second = parseJavaDatapackZip(createPack("second", "shared:second"));
    const merged = mergeDatapackImportResults([
      { fileName: "first.zip", result: first },
      { fileName: "second.zip", result: second },
    ]);

    expect(merged.recipes).toHaveLength(2);
    expect(merged.tags).toHaveLength(1);
    expect(merged.recipes[0]?.crafting.twoByTwo).toBe(true);
    expect(merged.recipes[0]?.slots[SLOTS.crafting.slot1]).toEqual({
      kind: "custom_tag",
      uid: merged.tags[0]?.uid,
    });
    expect(merged.recipes[1]?.slots[SLOTS.crafting.slot1]).toEqual({
      kind: "custom_tag",
      uid: merged.tags[0]?.uid,
    });
  });
});
