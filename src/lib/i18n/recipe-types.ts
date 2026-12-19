import { RecipeType } from "@/data/types";

import type { TranslationKey } from "./messages";

export const recipeTypeTranslationKeys = {
  [RecipeType.Crafting]: "recipeType.crafting",
  [RecipeType.CraftingTransmute]: "recipeType.craftingTransmute",
  [RecipeType.Smelting]: "recipeType.smelting",
  [RecipeType.CampfireCooking]: "recipeType.campfireCooking",
  [RecipeType.Blasting]: "recipeType.blasting",
  [RecipeType.Smoking]: "recipeType.smoking",
  [RecipeType.Stonecutter]: "recipeType.stonecutter",
  [RecipeType.Smithing]: "recipeType.smithing",
  [RecipeType.SmithingTrim]: "recipeType.smithingTrim",
  [RecipeType.SmithingTransform]: "recipeType.smithingTransform",
  [RecipeType.BrewingContainer]: "recipeType.brewingContainer",
  [RecipeType.BrewingMix]: "recipeType.brewingMix",
} satisfies Record<RecipeType, TranslationKey>;
