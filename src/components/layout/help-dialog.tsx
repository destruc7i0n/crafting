import { Dialog } from "@/components/dialog/dialog";
import { ResourceIcon } from "@/components/item/resource-icon";
import { RecipeType } from "@/data/types";
import { useI18n } from "@/hooks/use-i18n";
import { useIsTouchDevice } from "@/hooks/use-is-touch-device";
import { getRecipeTypeIconItemId } from "@/recipes/definitions";

type HelpDialogProps = {
  open: boolean;
  onClose: () => void;
};

export const HelpDialog = ({ open, onClose }: HelpDialogProps) => {
  const { t } = useI18n();
  const isTouchDevice = useIsTouchDevice();
  const desktopSteps = [
    { title: t("help.dragTitle"), body: t("help.dragBody") },
    { title: t("help.doubleClickTitle"), body: t("help.doubleClickBody") },
    { title: t("help.dragOutTitle"), body: t("help.dragOutBody") },
  ];
  const touchSteps = [
    { title: t("help.browseTitle"), body: t("help.browseBody") },
    { title: t("help.tapPlaceTitle"), body: t("help.tapPlaceBody") },
    { title: t("help.recipeListTitle"), body: t("help.recipeListBody") },
  ];
  const deviceSteps = isTouchDevice ? touchSteps : desktopSteps;
  const desktopNotes = [
    t("help.noteMultiple"),
    t("help.noteTabs"),
    t("help.noteCount"),
    t("help.noteUnsupported"),
  ];
  const mobileNotes = [t("help.noteTouchCount"), t("help.noteTabs"), t("help.noteUnsupported")];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size={isTouchDevice ? "md" : "lg"}
      overlayClassName={isTouchDevice ? "items-center" : undefined}
      className={isTouchDevice ? "max-w-[min(32rem,calc(100vw-1.5rem))]" : undefined}
      icon={
        <div
          className={
            isTouchDevice
              ? "border-border bg-accent/40 flex h-10 w-10 items-center justify-center rounded-md border"
              : "border-border bg-accent/40 flex h-12 w-12 items-center justify-center rounded-md border"
          }
        >
          <ResourceIcon
            itemId={getRecipeTypeIconItemId(RecipeType.Crafting)}
            alt={t("app.crafting")}
            className={
              isTouchDevice
                ? "h-7 w-7 [image-rendering:crisp-edges] [image-rendering:pixelated]"
                : "h-8 w-8 [image-rendering:crisp-edges] [image-rendering:pixelated]"
            }
            draggable={false}
          />
        </div>
      }
      title={t("app.title")}
      description={t("app.description")}
      titleClassName={isTouchDevice ? undefined : "text-2xl leading-tight"}
      descriptionClassName={isTouchDevice ? "max-w-[16rem] text-sm leading-6" : "text-sm leading-6"}
      bodyClassName={isTouchDevice ? "py-4" : "py-5"}
    >
      <div className="space-y-4">
        {isTouchDevice ? (
          <div className="space-y-5">
            <ul className="space-y-4">
              {deviceSteps.map((step) => (
                <li key={step.title} className="border-primary/50 space-y-0.5 border-l-2 pl-3">
                  <h4 className="text-sm font-medium">{step.title}</h4>
                  <p className="text-muted-foreground text-sm leading-6">{step.body}</p>
                </li>
              ))}
            </ul>

            <ul className="text-muted-foreground border-border/70 list-disc space-y-2 border-t pt-4 pl-5 text-sm leading-6">
              {mobileNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="grid gap-4">
            <ul className="grid gap-3 md:grid-cols-3">
              {deviceSteps.map((step) => (
                <li
                  key={step.title}
                  className="bg-muted/40 border-border/60 space-y-1 rounded-lg border p-4"
                >
                  <h4 className="text-sm font-medium">{step.title}</h4>
                  <p className="text-muted-foreground text-sm leading-6">{step.body}</p>
                </li>
              ))}
            </ul>

            <ul className="text-muted-foreground border-border/70 grid list-disc grid-cols-2 gap-x-8 gap-y-2 border-t pt-4 pl-5 text-sm leading-6">
              {desktopNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Dialog>
  );
};
