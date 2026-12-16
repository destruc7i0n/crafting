import { describe, expect, it } from "vitest";

import { MinecraftVersion, RecipeType } from "@/data/types";
import { resolveRecipeNames } from "@/recipes/naming";
import { createEmptySlotContext } from "@/stores/recipe/slot-value";
import { itemSlot, makeRecipe } from "@/test/recipe-fixtures";

import { buildSidebarRecipeRows } from "./sidebar-utilities";

const slotContext = createEmptySlotContext(MinecraftVersion.V121);

describe("buildSidebarRecipeRows", () => {
  it("keeps unsupported recipes and invalid recipes distinguishable", () => {
    const supportedRecipe = makeRecipe({
      id: "supported",
      recipeType: RecipeType.Crafting,
    });
    const invalidRecipe = makeRecipe({
      id: "invalid",
      recipeType: RecipeType.Crafting,
    });
    const unsupportedRecipe = makeRecipe({
      id: "unsupported",
      recipeType: RecipeType.SmithingTransform,
    });

    const resolvedNamesById = resolveRecipeNames(
      [supportedRecipe, invalidRecipe, unsupportedRecipe],
      { bedrockNamespace: "crafting" },
      slotContext,
    ).byId;

    const rows = buildSidebarRecipeRows({
      recipes: [supportedRecipe, invalidRecipe, unsupportedRecipe],
      selectedRecipeId: "invalid",
      resolvedNamesById,
      version: MinecraftVersion.V121,
      supportedRecipeTypes: [RecipeType.Crafting],
      invalidRecipesById: new Map([["invalid", ["Add a file name"]]]),
    });

    expect(rows[0]).toMatchObject({
      recipe: supportedRecipe,
      isSelected: false,
      isSupported: true,
      hasWarning: false,
      errors: undefined,
    });
    expect(rows[1]).toMatchObject({
      recipe: invalidRecipe,
      isSelected: true,
      isSupported: true,
      hasWarning: true,
      errors: ["Add a file name"],
    });
    expect(rows[2]).toMatchObject({
      recipe: unsupportedRecipe,
      isSelected: false,
      isSupported: false,
      hasWarning: true,
      errors: undefined,
    });
  });

  it.each([
    [MinecraftVersion.V121, "stone_button.json", "stone_button.json"],
    [MinecraftVersion.Bedrock, "crafting:stone_button", "crafting:stone_button"],
  ])("names the export target for %s", (version, detail, downloadTarget) => {
    const recipe = makeRecipe({
      id: "button",
      recipeType: RecipeType.Crafting,
      slots: {
        "crafting.1": itemSlot({ namespace: "minecraft", id: "stone" }),
        "crafting.result": itemSlot({ namespace: "minecraft", id: "stone_button" }),
      },
    });
    const resolvedNamesById = resolveRecipeNames(
      [recipe],
      { bedrockNamespace: "crafting" },
      createEmptySlotContext(version),
    ).byId;

    const [row] = buildSidebarRecipeRows({
      recipes: [recipe],
      selectedRecipeId: "button",
      resolvedNamesById,
      version,
      supportedRecipeTypes: [RecipeType.Crafting],
      invalidRecipesById: new Map(),
    });

    expect(row).toMatchObject({ title: "stone_button", detail, downloadTarget });
  });
});
