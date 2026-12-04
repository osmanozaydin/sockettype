import type { EdgeInsets } from "react-native-safe-area-context";

/** Visible glass dock height (icon row), excluding home-indicator padding. */
export const GLASS_TAB_DOCK = 52;

/** Actual rendered dock height (dock + inner padding). */
export const GLASS_TAB_HEIGHT = GLASS_TAB_DOCK + 8;

/** Horizontal inset of the floating dock from screen edges. */
export const GLASS_TAB_SIDE = 48;

/**
 * Bottom clearance so sheets / scroll content sit above the floating glass tab bar.
 */
export function glassTabClearance(insets: EdgeInsets, extra = 10) {
  return GLASS_TAB_HEIGHT + Math.max(insets.bottom, 8) + extra;
}
