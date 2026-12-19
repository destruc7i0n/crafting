import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent as ReactDragEvent } from "react";

import { AlertCircleIcon, CheckCircle2Icon, UploadIcon } from "lucide-react";

import { Dialog } from "@/components/dialog/dialog";
import { MinecraftVersion } from "@/data/types";
import { useI18n } from "@/hooks/use-i18n";
import {
  mergeDatapackImportResults,
  parseJavaDatapackZip,
  type DatapackImportResult,
} from "@/lib/import/datapack";
import { useRecipeStore } from "@/stores/recipe";
import { useSettingsStore } from "@/stores/settings";
import { selectMinecraftVersion } from "@/stores/settings/selectors";
import { useTagStore } from "@/stores/tag";
import { useUIStore } from "@/stores/ui";
import { cn } from "@/lib/utils";

type PendingImport = {
  fileNames: string[];
  result: DatapackImportResult;
};

const formatPackFormat = (packFormat: DatapackImportResult["packFormat"]) => {
  if (packFormat === undefined) {
    return "unknown";
  }

  return Array.isArray(packFormat) ? packFormat.join(", ") : String(packFormat);
};

export const DatapackImportButton = () => {
  const { t } = useI18n();
  const minecraftVersion = useSettingsStore(selectMinecraftVersion);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [pendingImport, setPendingImport] = useState<PendingImport | undefined>();

  const isBedrock = minecraftVersion === MinecraftVersion.Bedrock;

  const resetDialog = () => {
    setOpen(false);
    setIsLoading(false);
    setError(undefined);
    setPendingImport(undefined);
    setIsDragActive(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) {
      return;
    }

    setError(undefined);
    setPendingImport(undefined);
    setIsLoading(true);

    try {
      const sources = [];
      const parseErrors: string[] = [];

      for (const file of files) {
        try {
          const data = new Uint8Array(await file.arrayBuffer());
          sources.push({ fileName: file.name, result: parseJavaDatapackZip(data) });
        } catch (caught) {
          parseErrors.push(
            `${file.name}: ${caught instanceof Error ? caught.message : t("import.readError")}`,
          );
        }
      }

      const result = mergeDatapackImportResults(sources);
      result.warnings.unshift(...parseErrors);

      if (result.recipes.length === 0) {
        setError(result.warnings.join("\n") || t("import.noRecipes"));
      } else {
        setPendingImport({ fileNames: files.map((file) => file.name), result });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("import.readError"));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

    const handleWindowDragOver = (event: DragEvent) => {
      if (!event.dataTransfer || !hasFiles(event)) {
        return;
      }

      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    };

    const handleWindowDrop = (event: DragEvent) => {
      if (!event.dataTransfer || !hasFiles(event)) {
        return;
      }

      event.preventDefault();
      if (isBedrock) {
        return;
      }

      const files = Array.from(event.dataTransfer.files);
      if (files.length === 0) {
        return;
      }

      setOpen(true);
      void handleFiles(files);
    };

    window.addEventListener("dragover", handleWindowDragOver);
    window.addEventListener("drop", handleWindowDrop);

    return () => {
      window.removeEventListener("dragover", handleWindowDragOver);
      window.removeEventListener("drop", handleWindowDrop);
    };
  }, [handleFiles, isBedrock]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length > 0) {
      void handleFiles(files);
    }
  };

  const handleDrop = (event: ReactDragEvent<HTMLLabelElement>) => {
    if (!event.dataTransfer?.types.includes("Files")) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);

    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) {
      void handleFiles(files);
    }
  };

  const handleDragOver = (event: ReactDragEvent<HTMLLabelElement>) => {
    if (!event.dataTransfer?.types.includes("Files")) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
    setIsDragActive(true);
  };

  const handleDragLeave = (event: ReactDragEvent<HTMLLabelElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragActive(false);
    }
  };

  const handleImport = () => {
    if (!pendingImport) {
      return;
    }

    useRecipeStore.getState().replaceRecipes(pendingImport.result.recipes);
    useTagStore.getState().replaceTags(pendingImport.result.tags);
    useUIStore.getState().clearInteractionState();
    resetDialog();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={isBedrock}
        className="border-header-foreground/20 hover:bg-header-foreground/10 active:bg-header-foreground/15 inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        title={isBedrock ? t("import.switchJava") : t("action.importDatapack")}
      >
        <UploadIcon size={16} />
        <span className="hidden sm:inline">{t("action.importDatapack")}</span>
      </button>

      <Dialog
        open={open}
        onClose={resetDialog}
        title={t("import.title")}
        description={t("import.description")}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetDialog}
              className="border-border hover:bg-accent cursor-pointer rounded-md border px-3 py-2 text-sm font-medium transition-colors"
            >
              {t("action.cancel")}
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={!pendingImport || isLoading}
              className="bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer rounded-md px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("action.importRecipes", {
                count: pendingImport ? pendingImport.result.recipes.length : "",
              })}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <label
            className={cn(
              "border-border bg-card flex cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed px-4 py-6 text-center transition-colors",
              isDragActive ? "border-primary bg-primary/10" : "hover:bg-accent/40",
            )}
            onDragEnter={handleDragOver}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <UploadIcon size={22} />
            <span className="text-sm font-medium">
              {isDragActive ? t("import.dropHere") : t("import.chooseOrDrop")}
            </span>
            <span className="text-muted-foreground text-xs">
              {t("import.zipHint")}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".zip,application/zip,application/x-zip-compressed"
              className="sr-only"
              onChange={handleFileChange}
            />
          </label>

          {isLoading ? <p className="text-muted-foreground text-sm">{t("status.readingDatapack")}</p> : null}

          {error ? (
            <div className="border-destructive/40 bg-destructive/10 text-destructive flex items-start gap-2 rounded-md border px-3 py-2 text-sm">
              <AlertCircleIcon size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          {pendingImport ? (
            <div className="border-primary/30 bg-primary/10 rounded-md border px-3 py-3 text-sm">
              <div className="flex items-start gap-2">
                <CheckCircle2Icon size={16} className="text-primary mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium break-words">
                    {pendingImport.fileNames.length === 1
                      ? pendingImport.fileNames[0]
                      : t("import.selectedFiles", { count: pendingImport.fileNames.length })}
                  </p>
                  {pendingImport.fileNames.length > 1 ? (
                    <p className="text-muted-foreground mt-1 break-words text-xs">
                      {pendingImport.fileNames.join(", ")}
                    </p>
                  ) : null}
                  <p className="text-muted-foreground mt-1">
                    {pendingImport.result.recipes.length} recipes · {pendingImport.result.tags.length} tags · {t("import.packFormat", { format: formatPackFormat(pendingImport.result.packFormat) })}
                  </p>
                </div>
              </div>

              {pendingImport.result.warnings.length > 0 ? (
                <ul className="text-muted-foreground mt-3 list-inside list-disc space-y-1 text-xs">
                  {pendingImport.result.warnings.slice(0, 6).map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                  {pendingImport.result.warnings.length > 6 ? <li>{t("status.moreWarnings")}</li> : null}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </Dialog>
    </>
  );
};
