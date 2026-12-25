import { unzipSync } from "fflate";

import { parseStringToMinecraftIdentifier } from "@/data/models/identifier/utilities";
import { Tag, TagValue } from "@/data/models/types";
import { RecipeType } from "@/data/types";
import { generateUid } from "@/lib/utils";
import { SLOTS } from "@/recipes/slots";
import { Recipe, RecipeSlotValue } from "@/stores/recipe/types";

type JsonRecord = Record<string, unknown>;

export interface DatapackImportResult {
  recipes: Recipe[];
  tags: Tag[];
  skippedFiles: string[];
  warnings: string[];
  packFormat?: number | [number, number];
}

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isString = (value: unknown): value is string => typeof value === "string";

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const normalizeZipPath = (path: string) => path.replaceAll("\\", "/").replace(/^\/+/, "");

const normalizeDatapackEntryPath = (path: string) => {
  const normalized = normalizeZipPath(path);
  const dataIndex = normalized.indexOf("data/");

  return dataIndex >= 0 ? normalized.slice(dataIndex) : normalized;
};

const getZipText = (data: Uint8Array) => new TextDecoder().decode(data);

const parseJson = (path: string, data: Uint8Array): unknown => {
  try {
    return JSON.parse(getZipText(data)) as unknown;
  } catch (error) {
    throw new Error(
      `${path}: ${error instanceof Error ? error.message : "invalid JSON"}`,
    );
  }
};

const getNamespacedId = (raw: string) => {
  const trimmed = raw.trim();
  return trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
};

const toIdentifier = (raw: string, data?: unknown) => {
  const identifier = parseStringToMinecraftIdentifier(getNamespacedId(raw));

  if (identifier.data === undefined && isFiniteNumber(data)) {
    return { ...identifier, data };
  }

  return identifier;
};

const getRawReference = (value: unknown): string | undefined => {
  if (isString(value) && value.trim()) {
    return value.trim();
  }

  if (!isRecord(value)) {
    return undefined;
  }

  for (const key of ["item", "id", "tag"]) {
    if (isString(value[key]) && value[key].trim()) {
      return key === "tag" ? `#${value[key].trim()}` : value[key].trim();
    }
  }

  return undefined;
};

const getReferenceList = (value: unknown): string[] => {
  if (!isRecord(value)) {
    const reference = getRawReference(value);
    return reference ? [reference] : [];
  }

  const references: string[] = [];
  const add = (candidate: unknown, asTag = false) => {
    if (!isString(candidate) || !candidate.trim()) {
      return;
    }

    const reference = candidate.trim();
    references.push(asTag || reference.startsWith("#") ? `#${getNamespacedId(reference)}` : reference);
  };

  for (const candidate of value.items instanceof Array ? value.items : []) {
    add(candidate);
  }
  for (const candidate of value.tags instanceof Array ? value.tags : []) {
    add(candidate, true);
  }

  if (references.length > 0) {
    return references;
  }

  const reference = getRawReference(value);
  return reference ? [reference] : [];
};

const getCount = (value: unknown) =>
  isRecord(value) && isFiniteNumber(value.count) && value.count > 0 ? value.count : undefined;

const toTagValue = (raw: string): TagValue => {
  const isTag = raw.startsWith("#");
  return isTag
    ? { type: "tag", id: toIdentifier(raw.slice(1)) }
    : { type: "item", id: toIdentifier(raw) };
};

const getRecipeName = (namespace: string, path: string) => {
  const normalized = `${namespace}_${path}`
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  return normalized || "imported_recipe";
};

const getRecipeType = (value: unknown) => {
  if (!isString(value)) {
    return undefined;
  }

  return value.replace(/^minecraft:/, "");
};

type ImportContext = {
  tags: Tag[];
  tagUidById: Map<string, string>;
  alternativeTagIndex: number;
  warnings: string[];
};

const createImportContext = (): ImportContext => ({
  tags: [],
  tagUidById: new Map(),
  alternativeTagIndex: 1,
  warnings: [],
});

const getTagKey = (rawId: string) => {
  const identifier = toIdentifier(rawId);
  return `${identifier.namespace}:${identifier.id}`;
};

const ensureImportedTag = (context: ImportContext, rawId: string, values: TagValue[] = []) => {
  const key = getTagKey(rawId);
  const existingUid = context.tagUidById.get(key);
  if (existingUid) {
    const existing = context.tags.find((tag) => tag.uid === existingUid);
    if (existing && values.length > 0) {
      existing.values = values;
    }
    return existingUid;
  }

  const tag: Tag = {
    uid: generateUid("imported-tag"),
    id: key,
    values,
  };
  context.tags.push(tag);
  context.tagUidById.set(key, tag.uid);
  return tag.uid;
};

const createAlternativeTag = (context: ImportContext, references: string[]) => {
  const values = references.map(toTagValue);
  let rawId = `crafting:imported_ingredient_${context.alternativeTagIndex}`;
  context.alternativeTagIndex += 1;

  while (context.tagUidById.has(getTagKey(rawId))) {
    rawId = `crafting:imported_ingredient_${context.alternativeTagIndex}`;
    context.alternativeTagIndex += 1;
  }

  return { uid: ensureImportedTag(context, rawId, values), rawId };
};

const parseSlotValue = (raw: unknown, context: ImportContext): RecipeSlotValue | undefined => {
  const references = getReferenceList(raw);
  if (references.length === 0) {
    return undefined;
  }

  if (references.length > 1) {
    return { kind: "custom_tag", uid: createAlternativeTag(context, references).uid };
  }

  const reference = references[0]!;
  const count = getCount(raw);

  if (reference.startsWith("#")) {
    const rawTagId = reference.slice(1);
    const importedUid = context.tagUidById.get(getTagKey(rawTagId));
    return importedUid
      ? { kind: "custom_tag", uid: importedUid }
      : { kind: "vanilla_tag", id: toIdentifier(rawTagId) };
  }

  return {
    kind: "item",
    id: toIdentifier(reference, isRecord(raw) ? raw.data : undefined),
    ...(count !== undefined ? { count } : {}),
  };
};

const parseResultValue = (raw: unknown): RecipeSlotValue | undefined => {
  const reference = getRawReference(raw);
  if (!reference || reference.startsWith("#")) {
    return undefined;
  }

  const count = getCount(raw);
  return {
    kind: "item",
    id: toIdentifier(reference, isRecord(raw) ? raw.data : undefined),
    ...(count !== undefined ? { count } : {}),
  };
};

const setCommonFields = (recipe: Recipe, data: JsonRecord) => {
  recipe.group = isString(data.group) ? data.group : "";
  recipe.category = isString(data.category) ? data.category : "";
  recipe.showNotification = data.show_notification !== false;
};

const parseCraftingRecipe = ({
  recipe,
  data,
  context,
  shaped,
}: {
  recipe: Recipe;
  data: JsonRecord;
  context: ImportContext;
  shaped: boolean;
}) => {
  recipe.crafting.shapeless = !shaped;
  recipe.crafting.keepWhitespace = false;
  recipe.crafting.twoByTwo = false;

  if (shaped) {
    const pattern = Array.isArray(data.pattern) ? data.pattern.filter(isString) : [];
    const key = isRecord(data.key) ? data.key : {};
    const keyValues = new Map<string, RecipeSlotValue>();

    for (const [keyName, rawIngredient] of Object.entries(key)) {
      const value = parseSlotValue(rawIngredient, context);
      if (value) {
        keyValues.set(keyName, value);
      }
    }

    for (let row = 0; row < Math.min(3, pattern.length); row += 1) {
      const patternRow = pattern[row] ?? "";
      for (let column = 0; column < Math.min(3, patternRow.length); column += 1) {
        const keyName = patternRow[column];
        if (!keyName || keyName === " ") {
          continue;
        }

        const value = keyValues.get(keyName);
        if (value) {
          recipe.slots[SLOTS.crafting[`slot${row * 3 + column + 1}` as "slot1"]] = value;
        } else {
          context.warnings.push(`A shaped recipe uses an unknown key "${keyName}".`);
        }
      }
    }

    let maxOccupiedRow = -1;
    let maxOccupiedColumn = -1;
    pattern.forEach((row, rowIndex) => {
      for (let column = 0; column < row.length; column += 1) {
        if (row[column] !== " ") {
          maxOccupiedRow = Math.max(maxOccupiedRow, rowIndex);
          maxOccupiedColumn = Math.max(maxOccupiedColumn, column);
        }
      }
    });

    recipe.crafting.twoByTwo = maxOccupiedRow >= 0 && maxOccupiedRow < 2 && maxOccupiedColumn < 2;
    recipe.crafting.keepWhitespace = pattern.length === 3 && pattern.every((row) => row.length === 3);
  } else {
    const ingredients = Array.isArray(data.ingredients) ? data.ingredients : [];
    if (ingredients.length > 9) {
      context.warnings.push("A shapeless recipe has more than nine ingredients; extra ingredients were ignored.");
    }

    ingredients.slice(0, 9).forEach((rawIngredient, index) => {
      const value = parseSlotValue(rawIngredient, context);
      if (value) {
        recipe.slots[SLOTS.crafting[`slot${index + 1}` as "slot1"]] = value;
      }
    });
  }

  const result = parseResultValue(data.result);
  if (result) {
    recipe.slots[SLOTS.crafting.result] = result;
  }
};

const cookingTypes: Record<string, RecipeType> = {
  smelting: RecipeType.Smelting,
  blasting: RecipeType.Blasting,
  campfire_cooking: RecipeType.CampfireCooking,
  smoking: RecipeType.Smoking,
};

const parseRecipe = ({
  namespace,
  path,
  data,
  context,
}: {
  namespace: string;
  path: string;
  data: JsonRecord;
  context: ImportContext;
}): Recipe | undefined => {
  const type = getRecipeType(data.type);
  let recipeType: RecipeType | undefined;
  if (type === "crafting_shaped" || type === "crafting_shapeless") {
    recipeType = RecipeType.Crafting;
  } else {
    recipeType = cookingTypes[type ?? ""];
  }

  const recipe: Recipe = {
    id: generateUid("imported-recipe"),
    nameMode: "manual" as const,
    name: getRecipeName(namespace, path),
    recipeType: recipeType ?? RecipeType.Crafting,
    group: "",
    category: "",
    showNotification: true,
    smithing: { trimPattern: "" },
    slots: {},
    crafting: { shapeless: false, keepWhitespace: false, twoByTwo: false },
    cooking: { time: null, experience: 0 },
    bedrock: { identifierMode: "auto" as const, identifierName: "", priority: 0 },
  };

  setCommonFields(recipe, data);

  switch (type) {
    case "crafting_shaped":
      parseCraftingRecipe({ recipe, data, context, shaped: true });
      break;
    case "crafting_shapeless":
      parseCraftingRecipe({ recipe, data, context, shaped: false });
      break;
    case "smelting":
    case "blasting":
    case "campfire_cooking":
    case "smoking": {
      recipe.recipeType = cookingTypes[type];
      recipe.slots[SLOTS.cooking.ingredient] = parseSlotValue(data.ingredient, context);
      recipe.slots[SLOTS.cooking.result] = parseResultValue(data.result);
      recipe.cooking.time = isFiniteNumber(data.cookingtime) ? data.cookingtime : null;
      recipe.cooking.experience = isFiniteNumber(data.experience) ? data.experience : 0;
      break;
    }
    case "stonecutting":
      recipe.recipeType = RecipeType.Stonecutter;
      recipe.slots[SLOTS.stonecutter.ingredient] = parseSlotValue(data.ingredient, context);
      recipe.slots[SLOTS.stonecutter.result] = parseResultValue(data.result);
      if (isString(data.result) && isFiniteNumber(data.count)) {
        const result = recipe.slots[SLOTS.stonecutter.result];
        if (result?.kind === "item") {
          result.count = data.count;
        }
      }
      break;
    case "smithing":
      recipe.recipeType = RecipeType.Smithing;
      recipe.slots[SLOTS.smithing.base] = parseSlotValue(data.base, context);
      recipe.slots[SLOTS.smithing.addition] = parseSlotValue(data.addition, context);
      recipe.slots[SLOTS.smithing.result] = parseResultValue(data.result);
      break;
    case "smithing_trim":
      recipe.recipeType = RecipeType.SmithingTrim;
      recipe.slots[SLOTS.smithing.template] = parseSlotValue(data.template, context);
      recipe.slots[SLOTS.smithing.base] = parseSlotValue(data.base, context);
      recipe.slots[SLOTS.smithing.addition] = parseSlotValue(data.addition, context);
      recipe.smithing.trimPattern = isString(data.pattern) ? data.pattern : "";
      break;
    case "smithing_transform":
      recipe.recipeType = RecipeType.SmithingTransform;
      recipe.slots[SLOTS.smithing.template] = parseSlotValue(data.template, context);
      recipe.slots[SLOTS.smithing.base] = parseSlotValue(data.base, context);
      recipe.slots[SLOTS.smithing.addition] = parseSlotValue(data.addition, context);
      recipe.slots[SLOTS.smithing.result] = parseResultValue(data.result);
      break;
    case "crafting_transmute":
      recipe.recipeType = RecipeType.CraftingTransmute;
      recipe.slots[SLOTS.crafting.slot1] = parseSlotValue(data.input, context);
      recipe.slots[SLOTS.crafting.slot2] = parseSlotValue(data.material, context);
      recipe.slots[SLOTS.crafting.result] = parseResultValue(data.result);
      break;
    default:
      return undefined;
  }

  return recipe;
};

const parsePackFormat = (value: unknown): number | [number, number] | undefined => {
  if (isFiniteNumber(value)) {
    return value;
  }

  if (Array.isArray(value) && value.length === 2 && value.every(isFiniteNumber)) {
    return [value[0]!, value[1]!];
  }

  return undefined;
};

const parseTagFile = (rawId: string, data: JsonRecord, context: ImportContext) => {
  const rawValues = Array.isArray(data.values) ? data.values : [];
  const values = rawValues.flatMap((value) => {
    let reference = "";
    if (isString(value)) {
      reference = value.trim();
    } else if (isRecord(value) && isString(value.id)) {
      reference = value.id.trim();
    }

    return reference ? [toTagValue(reference)] : [];
  });

  ensureImportedTag(context, rawId, values);
};

const findPackFile = (files: Record<string, Uint8Array>, suffix: string) =>
  Object.entries(files).find(([path]) => {
    const normalized = normalizeZipPath(path);
    return normalized === suffix || normalized.endsWith(`/${suffix}`);
  });

export const parseDatapackFiles = (
  inputFiles: Record<string, Uint8Array>,
): DatapackImportResult => {
  const files = Object.fromEntries(
    Object.entries(inputFiles).map(([path, data]) => [normalizeDatapackEntryPath(path), data]),
  );
  const context = createImportContext();
  const recipes: Recipe[] = [];
  const skippedFiles: string[] = [];

  const packFile = findPackFile(files, "pack.mcmeta");
  let packFormat: number | [number, number] | undefined;
  if (packFile) {
    const packData = parseJson(packFile[0], packFile[1]);
    if (isRecord(packData) && isRecord(packData.pack)) {
      packFormat = parsePackFormat(packData.pack.pack_format);
      if (!packFormat) {
        const minFormat = parsePackFormat(packData.pack.min_format);
        const maxFormat = parsePackFormat(packData.pack.max_format);
        if (minFormat && maxFormat && typeof minFormat === "number" && typeof maxFormat === "number") {
          packFormat = [minFormat, maxFormat];
        }
      }
    }
  }

  for (const [path, data] of Object.entries(files)) {
    const tagMatch = path.match(/^data\/([^/]+)\/tags\/items?\/(.+)\.json$/);
    if (!tagMatch) {
      continue;
    }

    const parsed = parseJson(path, data);
    if (isRecord(parsed)) {
      parseTagFile(`${tagMatch[1]}:${tagMatch[2]}`, parsed, context);
    } else {
      context.warnings.push(`${path}: tag file must contain a JSON object.`);
    }
  }

  for (const [path, data] of Object.entries(files)) {
    const recipeMatch = path.match(/^data\/([^/]+)\/recipes?\/(.+)\.json$/);
    if (!recipeMatch) {
      continue;
    }

    const parsed = parseJson(path, data);
    if (!isRecord(parsed)) {
      context.warnings.push(`${path}: recipe file must contain a JSON object.`);
      skippedFiles.push(path);
      continue;
    }

    const recipe = parseRecipe({
      namespace: recipeMatch[1]!,
      path: recipeMatch[2]!,
      data: parsed,
      context,
    });
    if (!recipe) {
      const type = isString(parsed.type) ? parsed.type : "unknown";
      context.warnings.push(`${path}: unsupported recipe type "${type}"; file was skipped.`);
      skippedFiles.push(path);
      continue;
    }

    recipes.push(recipe);
  }

  if (recipes.length === 0) {
    context.warnings.push("No supported Java recipe files were found in the datapack.");
  }

  return {
    recipes,
    tags: context.tags,
    skippedFiles,
    warnings: context.warnings,
    ...(packFormat !== undefined ? { packFormat } : {}),
  };
};

export const parseJavaDatapackZip = (data: Uint8Array): DatapackImportResult =>
  parseDatapackFiles(unzipSync(data));

export type DatapackImportSource = {
  fileName: string;
  result: DatapackImportResult;
};

const isGeneratedImportTag = (id: string) => /^crafting:imported_ingredient_\d+$/.test(id);

const getTagValueKey = (value: TagValue) => JSON.stringify(value);

const mergeTagValues = (current: TagValue[], incoming: TagValue[]) => {
  const values = [...current];
  const existing = new Set(values.map(getTagValueKey));

  for (const value of incoming) {
    const key = getTagValueKey(value);
    if (!existing.has(key)) {
      values.push(value);
      existing.add(key);
    }
  }

  return values;
};

const remapRecipeTags = (recipe: Recipe, tagUidMap: Map<string, string>): Recipe => ({
  ...recipe,
  slots: Object.fromEntries(
    Object.entries(recipe.slots).map(([slot, value]) => {
      if (value?.kind !== "custom_tag") {
        return [slot, value];
      }

      const uid = tagUidMap.get(value.uid);
      return [slot, uid && uid !== value.uid ? { ...value, uid } : value];
    }),
  ) as Recipe["slots"],
});

export const mergeDatapackImportResults = (
  sources: DatapackImportSource[],
): DatapackImportResult => {
  const recipes: Recipe[] = [];
  const tags: Tag[] = [];
  const tagById = new Map<string, Tag>();
  const warnings: string[] = [];
  const skippedFiles: string[] = [];

  for (const source of sources) {
    const { result } = source;
    warnings.push(...result.warnings.map((warning) => `${source.fileName}: ${warning}`));
    skippedFiles.push(...result.skippedFiles.map((file) => `${source.fileName}: ${file}`));

    const tagUidMap = new Map<string, string>();
    for (const sourceTag of result.tags) {
      let targetTag = tagById.get(sourceTag.id);

      if (targetTag && isGeneratedImportTag(sourceTag.id)) {
        let suffix = 2;
        let uniqueId = `${sourceTag.id}_${suffix}`;
        while (tagById.has(uniqueId)) {
          suffix += 1;
          uniqueId = `${sourceTag.id}_${suffix}`;
        }

        targetTag = undefined;
        const uniqueTag = { ...sourceTag, id: uniqueId, values: [...sourceTag.values] };
        tags.push(uniqueTag);
        tagById.set(uniqueId, uniqueTag);
        targetTag = uniqueTag;
      }

      if (!targetTag) {
        targetTag = { ...sourceTag, values: [...sourceTag.values] };
        tags.push(targetTag);
        tagById.set(targetTag.id, targetTag);
      } else if (targetTag.uid !== sourceTag.uid) {
        targetTag.values = mergeTagValues(targetTag.values, sourceTag.values);
      }

      tagUidMap.set(sourceTag.uid, targetTag.uid);
    }

    recipes.push(...result.recipes.map((recipe) => remapRecipeTags(recipe, tagUidMap)));
  }

  const packFormats = sources
    .map((source) => source.result.packFormat)
    .filter((format): format is number | [number, number] => format !== undefined);
  const firstPackFormat = packFormats[0];
  const hasOnePackFormat = packFormats.every(
    (format) => JSON.stringify(format) === JSON.stringify(firstPackFormat),
  );
  if (packFormats.length > 1 && !hasOnePackFormat) {
    warnings.push("Imported datapacks use different pack formats.");
  }

  return {
    recipes,
    tags,
    skippedFiles,
    warnings,
    ...(firstPackFormat !== undefined && hasOnePackFormat ? { packFormat: firstPackFormat } : {}),
  };
};
