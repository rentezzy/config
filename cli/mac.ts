import { apply } from "./apply.ts";
import { clean } from "./clean.ts";
import { doctor } from "./doctor.ts";
import { type Opts, accent, bold, dim, fail } from "./lib.ts";
import { add, prune, rm, up } from "./packages.ts";
import { status } from "./status.ts";

const VERSION = "1.0.0";

const HELP = `${bold("mac")} ${dim("manage this Mac from ~/config with mise")}

${bold("usage")}  mac [command] [flags]

${bold("commands")}
  ${accent("status")}    show what is installed, drifted or outdated ${dim("(default)")}
  ${accent("apply")}     set up a new Mac or converge this one to the config
  ${accent("add")}       declare and install a tool, formula or app ${dim("(mise, then brew, then cask)")}
  ${accent("rm")}        remove from the config and uninstall
  ${accent("up")}        upgrade everything, or only the names given
  ${accent("prune")}     uninstall everything the config does not declare
  ${accent("doctor")}    health check with fixes
  ${accent("clean")}     delete caches and prune podman

${bold("global flags")}
  -n, --dry-run   show what would happen, change nothing
  -y, --yes       skip confirmation prompts
      --json      machine-readable output on stdout, logs on stderr
  -v, --verbose   list every item
      --no-color  plain output (also NO_COLOR)

${bold("examples")}
  mac                               status
  mac add ripgrep                   mise tool, since mise wins over brew
  mac add slack                     cask, since nothing else has it
  mac add t3-code --channel nightly cask variant t3-code@nightly
  mac add node --version 24         pinned mise tool
  mac add jq --brew -n --json       preview as JSON, forcing brew
  mac rm aerospace --zap            uninstall the cask and its preferences
  mac up bun slack                  upgrade two things
  mac apply --only dotfiles,macos-defaults

Run ${accent("mac <command> --help")} for command flags.
`;

const COMMAND_HELP: Record<string, string> = {
  status: `${bold("mac status")} [--offline] [--json] [-v]
  --offline   skip the update check (faster, no network)`,
  apply: `${bold("mac apply")} [--only parts] [--skip parts] [--update] [--force-dotfiles] [-n] [-y] [--json]
  Runs first-time setup when mise or the config link is missing, then mise bootstrap,
  then reloads AeroSpace when it is running.
  --only, --skip      comma-separated bootstrap parts: packages, repos, dotfiles,
                      macos-defaults, macos-launchd-agents, tools, final-hook
  --update            pull repos and refresh package metadata first
  --force-dotfiles    overwrite files that conflict with dotfile links`,
  add: `${bold("mac add")} <name>... [--mise|--brew|--cask] [--channel c] [--version v] [--no-install] [-n] [--json]
  Looks the name up in mise, brew formulae and brew casks, and picks the first hit in
  that order. Tracks latest unless told otherwise.
  --mise, --brew, --cask   force a source
  --channel c              release channel: brew variants like @nightly, @snapshot, or
                           mise versions like lts, stable, nightly
  --version v              pin a mise tool version (brew always tracks latest)
  --no-install             only write the config (brew and casks)
  Prefixes work too: npm:prettier, github:owner/repo, brew:jq, cask:slack`,
  rm: `${bold("mac rm")} <name>... [--keep] [--zap] [-n] [-y] [--json]
  Matches declared entries by full key, short name or name without channel.
  --keep   remove from the config but leave it installed
  --zap    for casks, also trash the app's preferences and caches`,
  up: `${bold("mac up")} [name...] [--only brew,cask,tools] [-n] [--json]
  No names: upgrade every declared formula, cask and tool, keeping version pins.
  Pinned casks (brew pin) are skipped. Mise itself updates as the brew:mise formula.
  Names: upgrade matching declared entries, falling back to anything brew or mise has.`,
  prune: `${bold("mac prune")} [--only brew,cask,tools] [--force] [--zap] [-n] [-y] [--json]
  Previews undeclared formulae, casks and unused tool versions, then asks.
  --force  also remove self-updating casks mise cannot prove unchanged
  --zap    also trash pruned casks' preferences and caches`,
  doctor: `${bold("mac doctor")} [--json]
  Checks tooling, the config link, PATH, drift, the repo, stray formulae and nix leftovers.
  Exits 1 when a check fails.`,
  clean: `${bold("mac clean")} [--only caches,chrome,notion,telegram,podman] [-n] [-y] [--json]
  Shows sizes first, then deletes after a confirmation. Items macOS protects are skipped.
  podman runs system prune --all: stopped containers, unused images, networks, build cache.`,
};

const VALUE_FLAGS = new Set(["--only", "--skip", "--channel", "--version"]);
const BOOL_FLAGS: Record<string, string[]> = {
  status: ["--offline"],
  apply: ["--update", "--force-dotfiles"],
  add: ["--mise", "--brew", "--cask", "--no-install"],
  rm: ["--keep", "--zap"],
  up: [],
  prune: ["--force", "--zap"],
  doctor: [],
  clean: [],
};
const VALUE_ALLOWED: Record<string, string[]> = {
  apply: ["--only", "--skip"],
  add: ["--channel", "--version"],
  up: ["--only"],
  prune: ["--only"],
  clean: ["--only"],
};

interface Parsed {
  command: string;
  positional: string[];
  flags: Set<string>;
  values: Record<string, string>;
  opts: Opts;
  help: boolean;
}

function parse(argv: string[]): Parsed {
  const out: Parsed = { command: "status", positional: [], flags: new Set(), values: {}, opts: { json: false, dryRun: false, yes: false, verbose: false }, help: false };
  let commandSet = false;
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let inline: string | null = null;
    const eq = a.indexOf("=");
    if (a.startsWith("--") && eq > 0) {
      inline = a.slice(eq + 1);
      a = a.slice(0, eq);
    }
    if (inline !== null && !VALUE_FLAGS.has(a)) fail(`${a} takes no value`, 2);
    if (a === "--version" && !commandSet) {
      process.stdout.write(`mac ${VERSION}\n`);
      process.exit(0);
    }
    if (a === "-h" || a === "--help") out.help = true;
    else if (a === "--json") out.opts.json = true;
    else if (a === "-n" || a === "--dry-run") out.opts.dryRun = true;
    else if (a === "-y" || a === "--yes") out.opts.yes = true;
    else if (a === "-v" || a === "--verbose") out.opts.verbose = true;
    else if (a === "--no-color") continue;
    else if (VALUE_FLAGS.has(a)) {
      const v = inline ?? argv[++i];
      if (v === undefined || v === "" || v.startsWith("-")) fail(`${a} needs a value`, 2);
      out.values[a] = v;
    } else if (a.startsWith("-")) out.flags.add(a);
    else if (!commandSet && a in COMMAND_HELP) {
      out.command = a;
      commandSet = true;
    } else if (!commandSet) fail(`unknown command ${a}, run mac --help`, 2);
    else out.positional.push(a);
  }
  const allowedBool = BOOL_FLAGS[out.command] ?? [];
  for (const f of out.flags) if (!allowedBool.includes(f)) fail(`unknown flag ${f} for mac ${out.command}`, 2);
  const allowedValue = VALUE_ALLOWED[out.command] ?? [];
  for (const f of Object.keys(out.values)) if (!allowedValue.includes(f)) fail(`unknown flag ${f} for mac ${out.command}`, 2);
  if (out.positional.length && !["add", "rm", "up"].includes(out.command)) fail(`mac ${out.command} takes no arguments`, 2);
  return out;
}

function list(v: string | undefined): string[] {
  return v ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

async function main(): Promise<number> {
  const p = parse(process.argv.slice(2));
  if (p.help) {
    process.stdout.write(p.command === "status" && !process.argv.includes("status") ? HELP : `${COMMAND_HELP[p.command]}\n\nGlobal flags: -n/--dry-run, -y/--yes, --json, -v/--verbose, --no-color\n`);
    return 0;
  }
  const f = (name: string) => p.flags.has(name);
  switch (p.command) {
    case "status":
      return status(p.opts, { offline: f("--offline") });
    case "apply":
      return apply(p.opts, { only: list(p.values["--only"]), skip: list(p.values["--skip"]), update: f("--update"), forceDotfiles: f("--force-dotfiles") });
    case "add": {
      const sources = (["mise", "brew", "cask"] as const).filter((s) => f(`--${s}`));
      if (sources.length > 1) fail("pick one of --mise, --brew, --cask", 2);
      return add(p.positional, p.opts, { source: sources[0] ?? null, channel: p.values["--channel"] ?? null, version: p.values["--version"] ?? null, noInstall: f("--no-install") });
    }
    case "rm":
      return rm(p.positional, p.opts, { keep: f("--keep"), zap: f("--zap") });
    case "up":
      return up(p.positional, p.opts, { only: list(p.values["--only"]) });
    case "prune":
      return prune(p.opts, { only: list(p.values["--only"]), force: f("--force"), zap: f("--zap") });
    case "doctor":
      return doctor(p.opts);
    case "clean":
      return clean(p.opts, { only: list(p.values["--only"]) });
  }
  return 2;
}

main().then(
  (code) => process.exit(code),
  (e: Error) => fail(e.message),
);
