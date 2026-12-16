import { describe, expect, it } from "vitest";

import { MinecraftVersion, RecipeType } from "@/data/types";

import {
  coerceRecipeTypeForVersion,
  getRecipeDefinition,
  getSupportedRecipeTypesForVersion,
  isRecipeTypeSupported,
} from ".";

describe("recipe definitions", () => {
  it("keeps disabled recipe types out of supported lists", () => {
    expect(getSupportedRecipeTypesForVersion(MinecraftVersion.V12111)).not.toContain(
      RecipeType.CraftingTransmute,
    );
    expect(getSupportedRecipeTypesForVersion(MinecraftVersion.V12111)).not.toContain(
      RecipeType.BrewingContainer,
    );
    expect(getSupportedRecipeTypesForVersion(MinecraftVersion.V12111)).not.toContain(
      RecipeType.BrewingMix,
    );
    expect(getSupportedRecipeTypesForVersion(MinecraftVersion.Bedrock)).not.toContain(
      RecipeType.BrewingContainer,
    );
    expect(getSupportedRecipeTypesForVersion(MinecraftVersion.Bedrock)).not.toContain(
      RecipeType.BrewingMix,
    );
  });

  it("derives Bedrock support from recipe handlers", () => {
    expect(
      isRecipeTypeSupported(getRecipeDefinition(RecipeType.Smithing), MinecraftVersion.Bedrock),
    ).toBe(false);
    expect(
      isRecipeTypeSupported(getRecipeDefinition(RecipeType.Crafting), MinecraftVersion.Bedrock),
    ).toBe(true);
  });

  it("returns the same type when the version supports it", () => {
    expect(coerceRecipeTypeForVersion(RecipeType.Smelting, MinecraftVersion.V114)).toBe(
      RecipeType.Smelting,
    );
  });

  it("falls back to the first supported type when the requested one is unsupported", () => {
    expect(coerceRecipeTypeForVersion(RecipeType.Smelting, MinecraftVersion.V112)).toBe(
      RecipeType.Crafting,
    );
  });

  it("falls back to the first supported type when the requested one is undefined", () => {
    expect(coerceRecipeTypeForVersion(undefined, MinecraftVersion.V121)).toBe(RecipeType.Crafting);
  });
});
