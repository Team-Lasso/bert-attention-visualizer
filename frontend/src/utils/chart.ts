import * as d3 from "d3";

const DARK_TEXT = "#1e293b";

/** Dark or white text, whichever is easier to read on the given background */
export const readableTextColor = (background: string): string => {
  const { r, g, b } = d3.rgb(background);
  const [red, green, blue] = [r, g, b].map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.25 ? DARK_TEXT : "white";
};
