import { SearchIcon } from "lucide-react";

import { Select } from "@/components/ui/select";
import { RecipeType } from "@/data/types";
import { useI18n } from "@/hooks/use-i18n";
import { recipeTypeTranslationKeys } from "@/lib/i18n/recipe-types";

import type { MinecraftVersion } from "@/data/types";
import type { RecipesSearch } from "@/recipes/catalog/routing";

type CatalogControlsProps = {
  version: MinecraftVersion;
  search: RecipesSearch;
  searchInput: string;
  recipeTypeOptions: readonly RecipeType[];
  onSearchInputChange: (value: string) => void;
  onSearchChange: (nextSearch: Partial<RecipesSearch>) => void;
};

export function CatalogControls({
  version,
  search,
  searchInput,
  recipeTypeOptions,
  onSearchInputChange,
  onSearchChange,
}: CatalogControlsProps) {
  const { t } = useI18n();
  return (
    <section className="border-border bg-card sticky top-0 z-30 border-b">
      <div className="mx-auto flex w-full max-w-(--app-max-width) flex-col gap-2 p-2 sm:gap-3 md:p-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-normal sm:text-2xl">
              {t("catalog.versionTitle", { version })}
            </h1>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2 sm:grid-cols-[minmax(220px,1fr)_180px] md:w-[500px]">
            <label className="min-w-0">
              <span className="text-muted-foreground mb-1 hidden text-xs font-medium sm:block">
                {t("catalog.search")}
              </span>
              <span className="relative block">
                <SearchIcon
                  size={16}
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                />
                <input
                  aria-label={t("catalog.searchRecipes")}
                  value={searchInput}
                  onChange={(event) => onSearchInputChange(event.target.value)}
                  placeholder={t("catalog.search")}
                  className="border-input bg-background focus-visible:ring-ring h-10 w-full rounded-md border pr-3 pl-9 text-base outline-none focus-visible:ring-2 sm:text-sm"
                />
              </span>
            </label>

            <label>
              <span className="text-muted-foreground mb-1 hidden text-xs font-medium sm:block">
                {t("catalog.type")}
              </span>
              <Select
                aria-label={t("catalog.recipeType")}
                value={search.recipeType}
                onChange={(event) =>
                  onSearchChange({
                    recipeType:
                      event.target.value === "all" ? "all" : (event.target.value as RecipeType),
                  })
                }
                wrapperClassName="w-full"
                className="h-10 text-base sm:text-sm"
              >
                <option value="all">{t("catalog.allTypes")}</option>
                {recipeTypeOptions.map((recipeType) => (
                  <option key={recipeType} value={recipeType}>
                    {t(recipeTypeTranslationKeys[recipeType])}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
