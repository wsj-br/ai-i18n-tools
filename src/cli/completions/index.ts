export { buildCompletionSpec } from "./spec.js";
export { generateCompletionScript, isCompletionShell } from "./scripts.js";
export {
  maybeRefreshCompletionsOnStartup,
  runCompletionsInstall,
  runCompletionsPrint,
  runCompletionsRefresh,
} from "./run.js";
export { refreshInstalledCompletions, installCompletionScript } from "./refresh.js";
export { COMPLETION_SHELLS, type CompletionShell, type CompletionSpec } from "./types.js";
