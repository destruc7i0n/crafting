export const createPreviewImageBlob = async (
  element: HTMLElement,
  hideSingleItemCount: boolean,
): Promise<Blob> => {
  const scale = 2;
  const { domToBlob } = await import("modern-screenshot");

  return domToBlob(element, {
    backgroundColor: null,
    fetch: {
      bypassingCache: true,
    },
    filter: hideSingleItemCount
      ? (node) => !(node instanceof HTMLElement && node.dataset.previewOutputCount === "1")
      : undefined,
    height: element.offsetHeight * scale,
    style: {
      height: `${element.offsetHeight}px`,
      transform: `scale(${scale})`,
      transformOrigin: "top left",
      width: `${element.offsetWidth}px`,
    },
    width: element.offsetWidth * scale,
  });
};
