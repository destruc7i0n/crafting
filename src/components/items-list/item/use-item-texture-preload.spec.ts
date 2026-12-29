import { describe, expect, it } from "vitest";

import { getTexturePreloadRange } from "./use-item-texture-preload";

const grid = {
  rows: [{ index: 20 }, { index: 21 }, { index: 22 }],
  itemsPerRow: 4,
  isTouchDevice: false,
};

describe("getTexturePreloadRange", () => {
  it.each([null, "forward"] as const)("starts after the last mounted row when %s", (direction) => {
    expect(getTexturePreloadRange({ ...grid, direction }, 200)).toEqual({ start: 92, end: 156 });
  });

  it("preloads eight rows on touch devices", () => {
    expect(
      getTexturePreloadRange({ ...grid, direction: "forward", isTouchDevice: true }, 200),
    ).toEqual({ start: 92, end: 124 });
  });

  it("ends before the first mounted row when scrolling back", () => {
    expect(getTexturePreloadRange({ ...grid, direction: "backward" }, 200)).toEqual({
      start: 16,
      end: 80,
    });
  });

  it("stops at the beginning of the inventory", () => {
    expect(
      getTexturePreloadRange({ ...grid, direction: "backward", rows: [{ index: 2 }] }, 200),
    ).toEqual({ start: 0, end: 8 });
  });

  it("includes a partial last row and stops once it is mounted", () => {
    expect(getTexturePreloadRange({ ...grid, direction: "forward" }, 95)).toEqual({
      start: 92,
      end: 95,
    });
    expect(getTexturePreloadRange({ ...grid, direction: "forward" }, 91)).toEqual({
      start: 91,
      end: 91,
    });
  });

  it("waits for the grid to mount rows", () => {
    expect(getTexturePreloadRange({ ...grid, direction: null, rows: [] }, 200)).toEqual({
      start: 0,
      end: 0,
    });
  });
});
