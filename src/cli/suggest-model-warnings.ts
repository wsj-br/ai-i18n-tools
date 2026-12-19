import { t } from "../i18n/index.js";

/** Shown when a catalog id cannot be checked for a serving provider during ranking. */
export function rankingProviderCheckWarning(count: number): string {
  return t("Could not check serving providers for {{count}} models; they stay in the ranking.", {
    plurals: true,
    count,
  });
}
