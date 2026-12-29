import { useEffect, useRef } from "react";

import type { VirtualItem } from "@tanstack/react-virtual";

import type { Item } from "@/data/models/types";

type InventoryWindow = {
  rows: readonly Pick<VirtualItem, "index">[];
  itemsPerRow: number;
  direction: "forward" | "backward" | null;
  isTouchDevice: boolean;
};

// TanStack's mounted rows already include overscan. Only fetch textures beyond them.
export function getTexturePreloadRange(
  { rows, itemsPerRow, direction, isTouchDevice }: InventoryWindow,
  itemCount: number,
) {
  if (!rows.length) return { start: 0, end: 0 };

  const count = (isTouchDevice ? 8 : 16) * itemsPerRow;
  if (direction === "backward") {
    const end = rows[0].index * itemsPerRow;
    return { start: Math.max(0, end - count), end };
  }

  const start = Math.min((rows[rows.length - 1].index + 1) * itemsPerRow, itemCount);
  return { start, end: Math.min(start + count, itemCount) };
}

export function useItemTexturePreload(options: InventoryWindow & { items: readonly Item[] }) {
  const { items, direction } = options;
  const { start, end } = getTexturePreloadRange(options, items.length);
  const preloadedTextures = useRef(new Map<string, HTMLImageElement>());

  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (connection?.saveData || start === end) {
      preloadedTextures.current.clear();
      return;
    }

    const preload = () => {
      const next = new Map<string, HTMLImageElement>();
      for (const { texture } of items.slice(start, end)) {
        if (next.has(texture)) continue;
        let image = preloadedTextures.current.get(texture);
        if (!image) {
          image = new Image();
          image.fetchPriority = "low";
          image.src = texture;
        }
        next.set(texture, image);
      }
      preloadedTextures.current = next;
    };

    if (!direction && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(preload);
      return () => window.cancelIdleCallback(id);
    }
    preload();
  }, [direction, end, items, start]);
}
