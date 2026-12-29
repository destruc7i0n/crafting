import { memo, useLayoutEffect, useRef, useState } from "react";

import { useVirtualizer } from "@tanstack/react-virtual";

import { getRawId, identifierUniqueKey } from "@/data/models/identifier/utilities";
import { Item as ItemType } from "@/data/models/types";
import { useFuzzySearch } from "@/hooks/use-fuzzy-search";
import { useIsTouchDevice } from "@/hooks/use-is-touch-device";
import { useCustomItemStore } from "@/stores/custom-item";

import { Item } from "../../item/item";
import { Slot } from "../../slot/slot";
import { InventoryGridContainer } from "../inventory-grid-container";
import { AddItemForm } from "./add-item-form";
import { CustomItemEditor } from "./custom-item-editor";
import { useItemTexturePreload } from "./use-item-texture-preload";

const SLOT_SIZE = 36;
const itemGridOverscanRows = (isTouchDevice: boolean) => (isTouchDevice ? 2 : 3);

const getGridContentWidth = (element: HTMLDivElement) => {
  const styles = getComputedStyle(element);
  const horizontalPadding =
    (Number.parseFloat(styles.paddingLeft) || 0) + (Number.parseFloat(styles.paddingRight) || 0);

  return element.clientWidth - horizontalPadding;
};

interface ItemsSectionProps {
  items: ItemType[];
  search: string;
  showAddItemForm: boolean;
  onCloseAddItemForm: () => void;
}

const InventoryRow = memo(function InventoryRow({
  items,
  itemsPerRow,
  index,
  top,
}: {
  items: ItemType[];
  itemsPerRow: number;
  index: number;
  top: number;
}) {
  const start = index * itemsPerRow;
  return (
    <div className="absolute left-0 flex w-full" style={{ top, height: SLOT_SIZE }}>
      {items.slice(start, start + itemsPerRow).map((item) => (
        <Slot key={identifierUniqueKey(item.id)}>
          <Item item={item} />
        </Slot>
      ))}
    </div>
  );
});

const VirtualizedItemGrid = ({ items }: { items: ItemType[] }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const isTouchDevice = useIsTouchDevice();

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    setContainerWidth(getGridContentWidth(el));

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setContainerWidth(entry.contentRect.width);
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const hasMeasuredWidth = containerWidth > 0;
  const itemsPerRow = hasMeasuredWidth ? Math.max(1, Math.floor(containerWidth / SLOT_SIZE)) : 1;
  const rowCount = hasMeasuredWidth ? Math.ceil(items.length / itemsPerRow) : 0;

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => SLOT_SIZE,
    overscan: itemGridOverscanRows(isTouchDevice),
  });

  const rows = virtualizer.getVirtualItems();
  useItemTexturePreload({
    items,
    itemsPerRow,
    rows,
    direction: virtualizer.scrollDirection,
    isTouchDevice,
  });

  return (
    <InventoryGridContainer ref={scrollRef}>
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {rows.map((row) => (
          <InventoryRow
            key={row.index}
            items={items}
            itemsPerRow={itemsPerRow}
            index={row.index}
            top={row.start}
          />
        ))}
      </div>
    </InventoryGridContainer>
  );
};

export const ItemsSection = ({
  items,
  search,
  showAddItemForm,
  onCloseAddItemForm,
}: ItemsSectionProps) => {
  const customItems = useCustomItemStore((state) => state.customItems);
  const [expandedItemUid, setExpandedItemUid] = useState<string | null>(null);

  const filteredCustomItems = useFuzzySearch(customItems, search, (item) => [
    item.displayName,
    getRawId(item.id),
  ]);

  if (showAddItemForm) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <AddItemForm onClose={onCloseAddItemForm} />
      </div>
    );
  }

  if (expandedItemUid) {
    const expandedItem = customItems.find((item) => item.uid === expandedItemUid);
    if (expandedItem) {
      return (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <CustomItemEditor
            key={expandedItem.uid}
            item={expandedItem}
            isExpanded
            onToggle={() => setExpandedItemUid(null)}
          />
        </div>
      );
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {filteredCustomItems.length > 0 && (
        <span className="text-muted-foreground hidden text-xs font-medium lg:block">
          Custom Items
        </span>
      )}

      {filteredCustomItems.length > 0 && (
        <div className="scrollbar-app flex max-w-full shrink-0 gap-2 overflow-x-auto pr-2 pb-1 contain-[layout_paint_style]">
          {filteredCustomItems.map((item) => (
            <CustomItemEditor
              key={item.uid}
              item={item}
              isExpanded={false}
              onToggle={() => setExpandedItemUid(item.uid)}
              className="w-max min-w-[180px] shrink-0"
            />
          ))}
        </div>
      )}

      {filteredCustomItems.length > 0 && (
        <span className="text-muted-foreground hidden text-xs font-medium lg:block">
          Vanilla Items
        </span>
      )}

      <VirtualizedItemGrid items={items} />
    </div>
  );
};
