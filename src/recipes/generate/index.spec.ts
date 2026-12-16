import { MinecraftVersion, RecipeType } from "@/data/types";
import { recipeStateDefaults } from "@/stores/recipe/types";
import { itemSlot, makeRecipe } from "@/test/recipe-fixtures";

import { generate } from "./index";

describe("generate orchestrator", () => {
  it("generates java crafting output", () => {
    const state = makeRecipe({
      ...recipeStateDefaults,
      recipeType: RecipeType.Crafting,
      group: "",
      slots: {
        "crafting.1": {
          type: "default_item",
          id: { id: "stone", namespace: "minecraft" },
          displayName: "stone",
          texture: "",
          _version: MinecraftVersion.V121,
        },
        "crafting.result": {
          type: "default_item",
          id: {
            id: "stone_button",
            namespace: "minecraft",
          },
          displayName: "stone_button",
          texture: "",
          count: 1,
          _version: MinecraftVersion.V121,
        },
      },
      crafting: { ...recipeStateDefaults.crafting, shapeless: true, keepWhitespace: false },
      cooking: { time: 0, experience: 0 },
    });

    expect(generate({ state, version: MinecraftVersion.V121 })).toEqual({
      type: "minecraft:crafting_shapeless",
      ingredients: [{ item: "minecraft:stone" }],
      result: { id: "minecraft:stone_button", count: 1 },
    });
  });

  it("wraps bedrock furnace output", () => {
    const state = makeRecipe({
      ...recipeStateDefaults,
      recipeType: RecipeType.Smelting,
      group: "",
      slots: {
        "cooking.ingredient": {
          type: "default_item",
          id: { id: "sand", namespace: "minecraft" },
          displayName: "sand",
          texture: "",
          _version: MinecraftVersion.Bedrock,
        },
        "cooking.result": {
          type: "default_item",
          id: { id: "glass", namespace: "minecraft" },
          displayName: "glass",
          texture: "",
          count: 1,
          _version: MinecraftVersion.Bedrock,
        },
      },
      crafting: { ...recipeStateDefaults.crafting, shapeless: true, keepWhitespace: false },
      cooking: { time: 0, experience: 0 },
      bedrock: { identifierMode: "auto", identifierName: "", priority: 0 },
    });

    expect(
      generate({
        state,
        version: MinecraftVersion.Bedrock,
        options: { bedrockIdentifier: "crafting:test" },
      }),
    ).toEqual({
      format_version: "1.20.10",
      "minecraft:recipe_furnace": {
        description: { identifier: "crafting:test" },
        tags: ["furnace"],
        input: "minecraft:sand",
        output: "minecraft:glass",
      },
    });
  });

  it("uses smithing transform wrapper metadata for bedrock", () => {
    const state = makeRecipe({
      ...recipeStateDefaults,
      recipeType: RecipeType.SmithingTransform,
      group: "",
      slots: {
        "smithing.template": {
          type: "default_item",
          id: {
            id: "netherite_upgrade_smithing_template",
            namespace: "minecraft",
          },
          displayName: "template",
          texture: "",
          _version: MinecraftVersion.Bedrock,
        },
        "smithing.base": {
          type: "default_item",
          id: { id: "diamond_sword", namespace: "minecraft" },
          displayName: "base",
          texture: "",
          _version: MinecraftVersion.Bedrock,
        },
        "smithing.addition": {
          type: "default_item",
          id: { id: "netherite_ingot", namespace: "minecraft" },
          displayName: "addition",
          texture: "",
          _version: MinecraftVersion.Bedrock,
        },
        "smithing.result": {
          type: "default_item",
          id: { id: "netherite_sword", namespace: "minecraft" },
          displayName: "result",
          texture: "",
          _version: MinecraftVersion.Bedrock,
        },
      },
      crafting: { ...recipeStateDefaults.crafting, shapeless: false, keepWhitespace: false },
      cooking: { time: 0, experience: 0 },
      bedrock: { identifierMode: "auto", identifierName: "", priority: 2 },
    });

    expect(
      generate({
        state,
        version: MinecraftVersion.Bedrock,
        options: { bedrockIdentifier: "smithing:upgrade" },
      }),
    ).toEqual({
      format_version: "1.20.10",
      "minecraft:recipe_smithing_transform": {
        description: { identifier: "smithing:upgrade" },
        tags: ["smithing_table"],
        template: "minecraft:netherite_upgrade_smithing_template",
        base: "minecraft:diamond_sword",
        addition: "minecraft:netherite_ingot",
        result: "minecraft:netherite_sword",
      },
    });
  });

  it("keeps priority on bedrock stonecutter recipes", () => {
    const state = makeRecipe({
      ...recipeStateDefaults,
      recipeType: RecipeType.Stonecutter,
      slots: {
        "stonecutter.ingredient": {
          type: "default_item",
          id: { id: "stone", namespace: "minecraft" },
          displayName: "stone",
          texture: "",
          _version: MinecraftVersion.Bedrock,
        },
        "stonecutter.result": {
          type: "default_item",
          id: { id: "stone_bricks", namespace: "minecraft" },
          displayName: "stone_bricks",
          texture: "",
          _version: MinecraftVersion.Bedrock,
        },
      },
      bedrock: { identifierMode: "auto", identifierName: "", priority: 2 },
    });

    expect(
      generate({
        state,
        version: MinecraftVersion.Bedrock,
        options: { bedrockIdentifier: "stonecutting:test" },
      }),
    ).toMatchObject({
      "minecraft:recipe_shapeless": {
        unlock: { context: "AlwaysUnlocked" },
        priority: 2,
      },
    });
  });

  it("throws when bedrock recipe has no identifier", () => {
    const state = makeRecipe({
      ...recipeStateDefaults,
      recipeType: RecipeType.Crafting,
      group: "",
      slots: {},
      crafting: { ...recipeStateDefaults.crafting, shapeless: false, keepWhitespace: false },
      cooking: { time: 0, experience: 0 },
      bedrock: { identifierMode: "auto", identifierName: "", priority: 0 },
    });

    expect(() => generate({ state, version: MinecraftVersion.Bedrock })).toThrow(
      "Bedrock recipes must have an identifier",
    );
  });

  it("throws when bedrock recipe has whitespace-only identifier", () => {
    const state = makeRecipe({
      ...recipeStateDefaults,
      recipeType: RecipeType.Crafting,
      group: "",
      slots: {},
      crafting: { ...recipeStateDefaults.crafting, shapeless: false, keepWhitespace: false },
      cooking: { time: 0, experience: 0 },
      bedrock: { identifierMode: "auto", identifierName: "", priority: 0 },
    });

    expect(() =>
      generate({
        state,
        version: MinecraftVersion.Bedrock,
        options: { bedrockIdentifier: "   " },
      }),
    ).toThrow("Bedrock recipes must have an identifier");
  });

  it("throws when bedrock recipe has invalid identifier syntax", () => {
    const state = makeRecipe({
      ...recipeStateDefaults,
      recipeType: RecipeType.Crafting,
      group: "",
      slots: {},
      crafting: { ...recipeStateDefaults.crafting, shapeless: false, keepWhitespace: false },
      cooking: { time: 0, experience: 0 },
      bedrock: { identifierMode: "auto", identifierName: "", priority: 0 },
    });

    expect(() =>
      generate({
        state,
        version: MinecraftVersion.Bedrock,
        options: { bedrockIdentifier: "Crafting:Bad-Id" },
      }),
    ).toThrow("Bedrock recipes must use a valid identifier");
  });

  it('throws when recipe type "smithing_trim" is unavailable in Java 1.18.2', () => {
    const state = makeRecipe({
      ...recipeStateDefaults,
      recipeType: RecipeType.SmithingTrim,
      group: "",
      slots: {},
      crafting: { ...recipeStateDefaults.crafting, shapeless: false, keepWhitespace: false },
      cooking: { time: 0, experience: 0 },
    });

    expect(() => generate({ state, version: MinecraftVersion.V118 })).toThrow(
      'Recipe type "smithing_trim" is not available in Java 1.18.2',
    );
  });

  // 1.19.4 only uses the new smithing menu with the update_1_20 experiment on
  const legacySmithing = () =>
    makeRecipe({
      recipeType: RecipeType.Smithing,
      slots: {
        "smithing.base": itemSlot({ namespace: "minecraft", id: "diamond_axe" }),
        "smithing.addition": itemSlot({ namespace: "minecraft", id: "netherite_ingot" }),
        "smithing.result": itemSlot({ namespace: "minecraft", id: "netherite_axe" }),
      },
    });

  it('generates legacy "smithing" in Java 1.19.4', () => {
    expect(generate({ state: legacySmithing(), version: MinecraftVersion.V119 })).toEqual({
      type: "minecraft:smithing",
      result: { item: "minecraft:netherite_axe" },
      base: { item: "minecraft:diamond_axe" },
      addition: { item: "minecraft:netherite_ingot" },
    });
  });

  it('throws when recipe type "smithing" is unavailable in Java 1.20.6', () => {
    expect(() => generate({ state: legacySmithing(), version: MinecraftVersion.V120 })).toThrow(
      'Recipe type "smithing" is not available in Java 1.20.6',
    );
  });

  it('throws when recipe type "smithing" is unavailable in Bedrock', () => {
    const state = makeRecipe({
      ...recipeStateDefaults,
      recipeType: RecipeType.Smithing,
      group: "",
      slots: {},
      crafting: { ...recipeStateDefaults.crafting, shapeless: false, keepWhitespace: false },
      cooking: { time: 0, experience: 0 },
      bedrock: { identifierMode: "auto", identifierName: "", priority: 0 },
    });

    expect(() =>
      generate({
        state,
        version: MinecraftVersion.Bedrock,
        options: { bedrockIdentifier: "crafting:test" },
      }),
    ).toThrow('Recipe type "smithing" is not available in Bedrock');
  });
});

describe("bedrock crafting recipe loading", () => {
  it.each([false, true])(
    "unlocks crafting recipes and retains map data (shapeless: %s)",
    (shapeless) => {
      const state = makeRecipe({
        recipeType: RecipeType.Crafting,
        crafting: { shapeless },
        slots: {
          "crafting.1": { kind: "item", id: { namespace: "minecraft", id: "paper" } },
          "crafting.result": {
            kind: "item",
            id: { namespace: "minecraft", id: "filled_map", data: 3 },
          },
        },
      });
      const key = shapeless ? "minecraft:recipe_shapeless" : "minecraft:recipe_shaped";
      expect(
        generate({
          state,
          version: MinecraftVersion.Bedrock,
          options: { bedrockIdentifier: "crafting:map" },
        }),
      ).toMatchObject({
        format_version: "1.20.10",
        [key]: {
          unlock: { context: "AlwaysUnlocked" },
          result: { item: "minecraft:filled_map", data: 3 },
        },
      });
    },
  );
});

describe("version-gated fields", () => {
  const item = (id: string) => itemSlot({ namespace: "minecraft", id });

  const shaped = () =>
    makeRecipe({
      recipeType: RecipeType.Crafting,
      crafting: { shapeless: false },
      slots: { "crafting.1": item("stone"), "crafting.result": item("stone_button") },
    });
  const cooking = (recipeType: RecipeType) => () =>
    makeRecipe({
      recipeType,
      slots: { "cooking.ingredient": item("beef"), "cooking.result": item("cooked_beef") },
    });
  const stonecutter = () =>
    makeRecipe({
      recipeType: RecipeType.Stonecutter,
      slots: {
        "stonecutter.ingredient": item("stone"),
        "stonecutter.result": item("stone_bricks"),
      },
    });
  const smithing = (recipeType: RecipeType) => () =>
    makeRecipe({
      recipeType,
      smithing: { trimPattern: "minecraft:bolt" },
      slots: {
        "smithing.template": item("bolt_armor_trim_smithing_template"),
        "smithing.base": item("iron_chestplate"),
        "smithing.addition": item("copper_ingot"),
        "smithing.result": item("diamond_chestplate"),
      },
    });

  // `before` is the last version without the field, `from` the first with it
  const categoryFrom119 = {
    field: "category",
    before: MinecraftVersion.V118,
    from: MinecraftVersion.V119,
  };
  const notificationFrom261 = {
    field: "show_notification",
    before: MinecraftVersion.V12111,
    from: MinecraftVersion.V261,
  };

  it.each([
    { label: "shaped crafting category", makeState: shaped, ...categoryFrom119 },
    { label: "smelting category", makeState: cooking(RecipeType.Smelting), ...categoryFrom119 },
    {
      label: "shaped crafting show_notification",
      makeState: shaped,
      field: "show_notification",
      before: MinecraftVersion.V118,
      from: MinecraftVersion.V119,
    },
    ...[
      RecipeType.Smelting,
      RecipeType.Blasting,
      RecipeType.Smoking,
      RecipeType.CampfireCooking,
      RecipeType.SmithingTransform,
      RecipeType.SmithingTrim,
    ].map((type) => ({
      label: `${type} show_notification`,
      makeState: type.startsWith("smithing") ? smithing(type) : cooking(type),
      ...notificationFrom261,
    })),
    { label: "stonecutting show_notification", makeState: stonecutter, ...notificationFrom261 },
    {
      label: "smithing trim pattern",
      makeState: smithing(RecipeType.SmithingTrim),
      field: "pattern",
      before: MinecraftVersion.V1214,
      from: MinecraftVersion.V1215,
    },
  ])("$label starts at $from", ({ makeState, field, before, from }) => {
    const state = makeState();
    state.category = "misc";
    state.showNotification = false;

    expect(generate({ state, version: before })).not.toHaveProperty(field);
    expect(generate({ state, version: from })).toHaveProperty(field);
  });
});
