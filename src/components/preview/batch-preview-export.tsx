import { useRef, useState, type RefObject } from "react";

import { ImageDownIcon } from "lucide-react";
import { zipSync } from "fflate";

import { downloadBlob } from "@/data/datapack";
import { RecipeType } from "@/data/types";
import { useI18n } from "@/hooks/use-i18n";
import { useSlotContext } from "@/hooks/use-slot-context";
import { createPreviewImageBlob } from "@/lib/preview-image";
import { getPreviewBaseName, resolveRecipeNames, toPreviewFileName } from "@/recipes/naming";
import { getRecipeDefinition } from "@/recipes/definitions";
import { isResultSlot } from "@/recipes/slots/utils";
import { type RecipeSlot } from "@/recipes/slots";
import { useRecipeStore } from "@/stores/recipe";
import { useSettingsStore } from "@/stores/settings";
import { selectBedrockNamespace, selectMinecraftVersion } from "@/stores/settings/selectors";
import { useUIStore } from "@/stores/ui";
import { LARGE_SLOT_SIZE, Slot, SLOT_SIZE } from "@/components/slot/slot";
import { ItemCount } from "@/components/item/item-count";
import { RecipeSlotItem } from "@/components/item/recipe-slot-item";

import {
  BrewingPreviewSurface,
  CraftingPreviewSurface,
  FurnacePreviewSurface,
  SmithingPreviewSurface,
  StonecutterPreviewSurface,
  type PreviewSlotRenderOptions,
} from "./recipe-preview-surface";

import type { Recipe, RecipeSlotValue } from "@/stores/recipe/types";

const waitForPaint = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

const waitForImages = async (element: HTMLElement) => {
  const images = Array.from(element.querySelectorAll("img"));
  await Promise.all(
    images.map(
      (image) =>
        image.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              image.addEventListener("load", () => resolve(), { once: true });
              image.addEventListener("error", () => resolve(), { once: true });
            }),
    ),
  );
};

const getStaticSlotSize = (options?: PreviewSlotRenderOptions) =>
  options?.compact === false ? LARGE_SLOT_SIZE : SLOT_SIZE;

const renderStaticPreviewSlot = (
  slot: RecipeSlot,
  value: RecipeSlotValue | undefined,
  options?: PreviewSlotRenderOptions,
) => {
  const size = getStaticSlotSize(options);
  const showResultCount =
    !options?.staticSlot &&
    isResultSlot(slot) &&
    value !== undefined &&
    (value.kind === "item" || value.kind === "custom_item");
  const count = showResultCount && value ? (value.count ?? 1) : undefined;

  return (
    <Slot inert width={size} height={size} transparent={options?.transparent} className="relative">
      {value ? <RecipeSlotItem slot={slot} value={value} canDrag={false} showCount={false} /> : null}
      {count !== undefined ? (
        <span data-preview-output-count={count} className="absolute right-0 bottom-0 z-10">
          <ItemCount count={count} compact={options?.compact !== false} />
        </span>
      ) : null}
    </Slot>
  );
};

const getPreviewKind = (recipe: Recipe) => {
  const definition = getRecipeDefinition(recipe.recipeType);
  if (definition.previewKind) {
    return definition.previewKind;
  }

  return recipe.recipeType === RecipeType.CraftingTransmute ? "crafting" : undefined;
};

export const BatchRecipePreview = ({ recipe }: { recipe: Recipe }) => {
  const previewKind = getPreviewKind(recipe);
  const slots = recipe.slots;

  switch (previewKind) {
    case "crafting":
      return (
        <CraftingPreviewSurface
          slots={slots}
          twoByTwo={recipe.crafting.twoByTwo}
          renderSlot={renderStaticPreviewSlot}
        />
      );
    case "furnace":
      return (
        <FurnacePreviewSurface
          slots={slots}
          fuelDisabled
          renderSlot={renderStaticPreviewSlot}
        />
      );
    case "stonecutter":
      return <StonecutterPreviewSurface slots={slots} renderSlot={renderStaticPreviewSlot} />;
    case "smithing":
      return <SmithingPreviewSurface slots={slots} renderSlot={renderStaticPreviewSlot} />;
    case "brewing":
      return <BrewingPreviewSurface slots={slots} renderSlot={renderStaticPreviewSlot} />;
    default:
      return null;
  }
};

type BatchPreviewCaptureProps = {
  recipe: Recipe | undefined;
  previewRef: RefObject<HTMLDivElement | null>;
};

const BatchPreviewCapture = ({ recipe, previewRef }: BatchPreviewCaptureProps) =>
  recipe ? (
    <div
      ref={previewRef}
      aria-hidden="true"
      className="minecraft-preview-slots pointer-events-none absolute -left-[10000px] top-0"
    >
      <BatchRecipePreview recipe={recipe} />
    </div>
  ) : null;

type BatchPreviewDownloadButtonProps = {
  className?: string;
  labelClassName?: string;
};

export const BatchPreviewDownloadButton = ({
  className = "border-header-foreground/20 hover:bg-header-foreground/10 active:bg-header-foreground/15 inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
  labelClassName = "hidden sm:inline",
}: BatchPreviewDownloadButtonProps = {}) => {
  const { t } = useI18n();
  const recipes = useRecipeStore((state) => state.recipes);
  const minecraftVersion = useSettingsStore(selectMinecraftVersion);
  const bedrockNamespace = useSettingsStore(selectBedrockNamespace);
  const slotContext = useSlotContext();
  const previewExportOptions = useUIStore((state) => state.previewExportOptions);
  const previewRef = useRef<HTMLDivElement>(null);
  const [captureIndex, setCaptureIndex] = useState<number | undefined>();
  const [isExporting, setIsExporting] = useState(false);

  const handleDownload = async () => {
    if (isExporting || recipes.length === 0) {
      return;
    }

    setIsExporting(true);
    const files: Record<string, Uint8Array> = {};
    const names = resolveRecipeNames(
      recipes,
      { bedrockNamespace },
      slotContext,
    ).byId;

    try {
      const exportableRecipes = recipes.filter((recipe) => getPreviewKind(recipe) !== undefined);

      for (const [index, recipe] of exportableRecipes.entries()) {
        setCaptureIndex(recipes.indexOf(recipe));
        await waitForPaint();

        const element = previewRef.current;
        if (!element) {
          throw new Error("Preview renderer is not ready.");
        }

        await waitForImages(element);
        const blob = await createPreviewImageBlob(
          element,
          previewExportOptions.hideSingleItemCount,
        );
        const naming = names[recipe.id];
        const previewBaseName = naming
          ? getPreviewBaseName(
              {
                autoName: naming.javaName ?? `recipe_${index + 1}`,
                autoBedrockName: naming.bedrockName ?? `recipe_${index + 1}`,
                resolvedJavaName: naming.javaName,
                resolvedBedrockName: naming.bedrockName,
                resolvedBedrockIdentifier: naming.bedrockIdentifier,
              },
              minecraftVersion,
            )
          : `recipe_${index + 1}`;

        files[toPreviewFileName(previewBaseName)] = new Uint8Array(await blob.arrayBuffer());
      }

      if (Object.keys(files).length === 0) {
        throw new Error(t("action.downloadImages"));
      }

      const zip = zipSync(files);
      downloadBlob(new Blob([zip.buffer as ArrayBuffer], { type: "application/zip" }), "recipe-images.zip");
    } catch (error) {
      console.error("Batch image generation error", error);
      window.alert(error instanceof Error ? error.message : t("action.downloadImages"));
    } finally {
      setCaptureIndex(undefined);
      setIsExporting(false);
    }
  };

  const captureRecipe = captureIndex === undefined ? undefined : recipes[captureIndex];

  return (
    <>
      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={isExporting || recipes.length === 0}
        className={className}
        title={t("action.downloadImages")}
      >
        <ImageDownIcon size={16} />
        <span className={labelClassName}>
          {isExporting ? "Exporting..." : t("action.downloadImages")}
        </span>
      </button>
      <BatchPreviewCapture recipe={captureRecipe} previewRef={previewRef} />
    </>
  );
};
