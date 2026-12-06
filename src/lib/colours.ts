/** Display colours for named colourways. Used only to draw a swatch when no photograph exists yet; never a claim about the product's exact shade. */
const MAP: Record<string, string> = {
  black: "#0b0b0b", "royal black": "#0b0b0b", obsidian: "#0b0b0c", "obsidian black": "#0b0b0c",
  white: "#f4f1ea", "pristine white": "#f4f1ea", ivory: "#efe8d8", cream: "#e8dfc8", "cream gold": "#d9c79a",
  grey: "#8b8d8f", gray: "#8b8d8f", charcoal: "#3a3b3d", "charcoal grey": "#3a3b3d",
  taupe: "#a8977f", "desert taupe": "#a8977f", navy: "#1b2a4a", "royal navy": "#1b2a4a",
  green: "#1f4d3a", "deep emerald": "#0f5b4a", emerald: "#0f5b4a", burgundy: "#5a1a26", brown: "#5b4331",
};
export const colourHex = (name: string | undefined | null): string | undefined => (name ? MAP[name.trim().toLowerCase()] : undefined);
