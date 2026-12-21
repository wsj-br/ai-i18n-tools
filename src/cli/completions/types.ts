/** How a flag or positional argument should be completed. */
export type CompletionValueKind =
  | "none"
  | "file"
  | "directory"
  | "path"
  | "choices"
  | "locale"
  | "ui-lang"
  | "provider"
  | "template";

export interface CompletionOptionSpec {
  names: string[];
  takesValue: boolean;
  optionalValue: boolean;
  valueKind: CompletionValueKind;
  choices: string[];
}

export interface CompletionArgumentSpec {
  name: string;
  variadic: boolean;
  valueKind: CompletionValueKind;
  choices: string[];
}

export interface CompletionCommandSpec {
  name: string;
  aliases: string[];
  options: CompletionOptionSpec[];
  args: CompletionArgumentSpec[];
  subcommands: CompletionCommandSpec[];
}

export interface CompletionSpec {
  version: string;
  program: string;
  globalOptions: CompletionOptionSpec[];
  commands: CompletionCommandSpec[];
}

export const COMPLETION_SHELLS = ["bash", "zsh", "fish", "tcsh", "ksh", "powershell"] as const;

export type CompletionShell = (typeof COMPLETION_SHELLS)[number];

export const COMPLETION_MARKER_PREFIX = "ai-i18n-tools completion";
