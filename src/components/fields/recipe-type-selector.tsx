import { useLayoutEffect, useRef } from "react";

import { ResourceIcon } from "@/components/item/resource-icon";
import { RecipeType } from "@/data/types";
import { trackRecipeTypeChange } from "@/lib/analytics";
import { useI18n } from "@/hooks/use-i18n";
import { cn } from "@/lib/utils";
import { recipeTypeTranslationKeys } from "@/lib/i18n/recipe-types";
import {
  getRecipeTypeIconItemId,
  getSupportedRecipeTypesForVersion,
} from "@/recipes/definitions";
import { useRecipeStore } from "@/stores/recipe";
import { selectCurrentRecipeType } from "@/stores/recipe/selectors";
import { useSettingsStore } from "@/stores/settings";
import { selectMinecraftVersion } from "@/stores/settings/selectors";

export const RecipeTypeSelector = () => {
  const { t } = useI18n();
  const minecraftVersion = useSettingsStore(selectMinecraftVersion);
  const recipeType = useRecipeStore(selectCurrentRecipeType);
  const setRecipeType = useRecipeStore((state) => state.setRecipeType);
  const scrollRef = useRef<HTMLDivElement>(null);

  const supportedRecipeTypes = getSupportedRecipeTypesForVersion(minecraftVersion);

  const handleRecipeTypeChange = (nextRecipeType: RecipeType) => {
    if (nextRecipeType === recipeType) {
      return;
    }

    const prevRecipeType = recipeType;
    setRecipeType(nextRecipeType);

    if (prevRecipeType) {
      trackRecipeTypeChange({
        prev_recipe_type: prevRecipeType,
        recipe_type: nextRecipeType,
        minecraft_version: minecraftVersion,
      });
    }
  };

  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const selected = container.querySelector("[data-selected]") as HTMLElement | null;
    selected?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [recipeType]);

  return (
    <div ref={scrollRef} className="scrollbar-app flex w-full gap-1.5 overflow-x-auto pb-2">
      {supportedRecipeTypes.map((type) => {
        const isSelected = recipeType === type;
        return (
          <button
            key={type}
            type="button"
            onClick={() => handleRecipeTypeChange(type)}
            {...(isSelected ? { "data-selected": true } : {})}
            className={cn(
              "flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 transition-colors duration-150",
              isSelected
                ? "border-primary bg-primary/10 text-foreground"
                : "hover:bg-accent active:bg-accent/80 border-transparent",
            )}
          >
            <ResourceIcon
              itemId={getRecipeTypeIconItemId(type)}
              alt=""
              aria-hidden="true"
              className="pointer-events-none h-6 w-6"
              draggable={false}
            />
            <span className="text-sm font-medium">{t(recipeTypeTranslationKeys[type])}</span>
          </button>
        );
      })}
    </div>
  );
};
