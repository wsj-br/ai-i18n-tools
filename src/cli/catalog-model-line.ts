/** Shared `check-models` / `list-models` row. Prices and the index are right-aligned. */

const BENCHMARK_INDEX_WIDTH = 5;

/** `95.9`, or an em dash when this id has no printed index. */
export function formatBenchmarkIndex(index: number | undefined): string {
  if (index === undefined || !Number.isFinite(index)) {
    return "—";
  }
  return index.toFixed(1);
}

export function formatCatalogModelLine(parts: {
  id: string;
  idWidth: number;
  indexLabel: string;
  /** Display name, including its leading space when present. */
  name: string;
  rates?: { input: string; output: string };
  trailing?: string;
}): string {
  const index = `index: ${parts.indexLabel.padStart(BENCHMARK_INDEX_WIDTH)}`;
  const tail = `${index}  ${parts.name}${parts.trailing ?? ""}`;
  if (parts.rates) {
    return `  ${parts.id.padEnd(parts.idWidth)}   input: ${parts.rates.input.padStart(8)}   output: ${parts.rates.output.padStart(8)}   ${tail}`;
  }
  return `  ${parts.id.padEnd(parts.idWidth)}   ${tail}`;
}
