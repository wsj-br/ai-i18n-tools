import type { Argument, Command, Option } from "commander";
import { classifyArgumentValue, classifyOptionValue, optionLongName } from "./values.js";
import type {
  CompletionArgumentSpec,
  CompletionCommandSpec,
  CompletionOptionSpec,
  CompletionSpec,
} from "./types.js";

function commandHidden(cmd: Command): boolean {
  return Boolean((cmd as Command & { _hidden?: boolean })._hidden);
}

function optionNames(option: Option): string[] {
  const names: string[] = [];
  if (option.short) {
    names.push(option.short);
  }
  if (option.long) {
    names.push(option.long);
  }
  return names;
}

function walkOption(option: Option): CompletionOptionSpec | null {
  if (option.hidden) {
    return null;
  }
  const names = optionNames(option);
  if (names.length === 0) {
    return null;
  }
  const takesValue = option.required || option.optional;
  const classified = classifyOptionValue(optionLongName(option.flags), takesValue);
  return {
    names,
    takesValue,
    optionalValue: option.optional,
    valueKind: classified.valueKind,
    choices: classified.choices,
  };
}

function walkArgument(commandName: string, argument: Argument): CompletionArgumentSpec {
  const classified = classifyArgumentValue(commandName, argument.name());
  return {
    name: argument.name(),
    variadic: argument.variadic,
    valueKind: classified.valueKind,
    choices: classified.choices,
  };
}

function walkCommand(cmd: Command): CompletionCommandSpec | null {
  if (commandHidden(cmd)) {
    return null;
  }
  const options = cmd.options
    .map((option) => walkOption(option))
    .filter((option): option is CompletionOptionSpec => option !== null);
  const subcommands = cmd.commands
    .map((child) => walkCommand(child))
    .filter((child): child is CompletionCommandSpec => child !== null);
  return {
    name: cmd.name(),
    aliases: cmd.aliases(),
    options,
    args: cmd.registeredArguments.map((argument) => walkArgument(cmd.name(), argument)),
    subcommands,
  };
}

function helpCommandSpec(program: Command): CompletionCommandSpec {
  const names = program.commands
    .filter((cmd) => !commandHidden(cmd))
    .flatMap((cmd) => [cmd.name(), ...cmd.aliases()]);
  return {
    name: "help",
    aliases: [],
    options: [],
    args: [{ name: "command", variadic: false, valueKind: "choices", choices: names.sort() }],
    subcommands: [],
  };
}

/** Walk a Commander program into a static completion spec. */
export function buildCompletionSpec(program: Command, version: string): CompletionSpec {
  const globalOptions = program.options
    .map((option) => walkOption(option))
    .filter((option): option is CompletionOptionSpec => option !== null);
  const commands = program.commands
    .map((cmd) => walkCommand(cmd))
    .filter((cmd): cmd is CompletionCommandSpec => cmd !== null);
  if (!commands.some((cmd) => cmd.name === "help")) {
    commands.push(helpCommandSpec(program));
  } else {
    const help = commands.find((cmd) => cmd.name === "help");
    if (help && help.args[0] && help.args[0].choices.length === 0) {
      help.args[0].choices = commands
        .filter((cmd) => cmd.name !== "help")
        .flatMap((cmd) => [cmd.name, ...cmd.aliases])
        .sort();
    }
  }
  commands.sort((a, b) => a.name.localeCompare(b.name));
  return {
    version,
    program: program.name() || "ai-i18n-tools",
    globalOptions,
    commands,
  };
}

export function commandNames(spec: CompletionSpec): string[] {
  return spec.commands.flatMap((cmd) => [cmd.name, ...cmd.aliases]);
}

export function findCommand(spec: CompletionSpec, name: string): CompletionCommandSpec | undefined {
  return spec.commands.find((cmd) => cmd.name === name || cmd.aliases.includes(name));
}

export function valueTakingFlags(options: CompletionOptionSpec[]): string[] {
  return options.filter((option) => option.takesValue).flatMap((option) => option.names);
}
