import { createInterface } from "node:readline/promises";
import { type Entry, type Opts, HOME, accent, bold, capture, confirm, dim, emit, fail, info, isSelfUpdating, match, mise, readEntries, removeLine, run, shortName, show } from "./lib.ts";
import { type RunningCaskApp, readBundle, runningCaskApps, terminateApp } from "./apps.ts";
import { type BrewService, linkedVersion, restartArgv, runningServices } from "./services.ts";

type Source = "mise" | "brew" | "cask";

export interface AddArgs {
  source: Source | null;
  noInstall: boolean;
}

interface Candidate {
  source: Source;
  entry: string;
  version: string;
  desc: string;
  homepage: string;
}

interface Resolution {
  query: string;
  chosen: Candidate | null;
  alternatives: Candidate[];
  declared?: string;
  error?: string;
}

const MISE_BACKENDS = /^(aqua|asdf|cargo|conda|core|dotnet|forgejo|gem|github|gitlab|go|http|npm|packslip|pipx|pypi|s3|spinel|spm|ubi|uv|vfox):/;

interface BrewInfo {
  formulae?: { name: string; full_name: string; desc?: string | null; homepage?: string | null }[] | null;
  casks?: { token: string; full_token: string; desc?: string | null; name?: string[] | null; homepage?: string | null }[] | null;
}

async function brewLookup(name: string, kind: "formula" | "cask"): Promise<Candidate | null> {
  const r = await capture("brew", ["info", "--json=v2", `--${kind}`, name]);
  if (r.code !== 0) return null;
  const data = JSON.parse(r.stdout) as BrewInfo;
  const f = (data.formulae ?? [])[0];
  if (kind === "formula" && f) {
    return { source: "brew", entry: `brew:${name.includes("/") ? f.full_name : f.name}`, version: "latest", desc: f.desc ?? "", homepage: f.homepage ?? "" };
  }
  const c = (data.casks ?? [])[0];
  if (kind === "cask" && c) {
    return { source: "cask", entry: `brew-cask:${name.includes("/") ? c.full_token : c.token}`, version: "latest", desc: c.desc ?? (c.name ?? [])[0] ?? "", homepage: c.homepage ?? "" };
  }
  return null;
}

async function miseLookup(name: string, version: string): Promise<Candidate | null> {
  const bare = name.replace(/@.*$/, "");
  if (MISE_BACKENDS.test(bare)) return { source: "mise", entry: bare, version, desc: "", homepage: "" };
  const r = await capture("mise", ["registry", bare]);
  if (r.code !== 0) return null;
  return { source: "mise", entry: bare, version, desc: `mise registry: ${r.stdout.trim()}`, homepage: "" };
}

async function resolve(query: string, args: AddArgs, entries: Entry[]): Promise<Resolution> {
  let source = args.source;
  let name = query;
  const prefix = query.match(/^(brew-cask|cask|brew):(.+)$/);
  if (prefix) {
    source = prefix[1] === "brew" ? "brew" : "cask";
    name = prefix[2];
  } else if (MISE_BACKENDS.test(query)) source = "mise";

  const atVersion = name.match(/^([^@]+)@(.+)$/);
  const already = match(prefix ? query : name, entries, false).concat(atVersion ? match(atVersion[1], entries, false) : []);
  const pinChange = already.length > 0 && already.every((e) => e.kind === "tool") && atVersion !== null;
  if (already.length && !pinChange && !args.source) {
    return { query, chosen: null, alternatives: [], declared: already[0].key };
  }
  const miseVersion = atVersion ? atVersion[2] : "latest";
  const brewName = name;

  const lookups: Promise<Candidate | null>[] = [
    source === null || source === "mise" ? miseLookup(name, miseVersion) : Promise.resolve(null),
    source === null || source === "brew" ? brewLookup(brewName, "formula") : Promise.resolve(null),
    source === null || source === "cask" ? brewLookup(brewName, "cask") : Promise.resolve(null),
  ];
  const found = (await Promise.all(lookups)).filter((c): c is Candidate => c !== null);
  if (!found.length) return { query, chosen: null, alternatives: [], error: `nothing named ${brewName} in ${source ?? "mise, brew or casks"}` };
  const [chosen, ...alternatives] = found;
  const sameKind = (e: Entry) => (chosen.source === "mise" ? e.kind === "tool" : e.kind !== "tool");
  const existing = entries.find((e) => sameKind(e) && (e.key === chosen.entry || e.key.replace(/^brew(-cask)?:/, "") === chosen.entry.replace(/^brew(-cask)?:/, "")));
  return { query, chosen, alternatives, declared: existing?.key };
}

export async function add(names: string[], opts: Opts, args: AddArgs): Promise<number> {
  if (!names.length) fail("usage: mac add <name[@version]>... [--mise|--brew|--cask]", 2);
  const entries = readEntries();
  const resolved = await Promise.all(names.map((n) => resolve(n, args, entries)));
  const results: (Resolution & { code?: number })[] = [];
  let code = 0;
  for (const r of resolved) {
    if (r.declared && !r.chosen) {
      if (!opts.json) info(`${dim("=")} ${r.query} ${dim(`already declared as ${r.declared}`)}`);
      results.push({ ...r, code: 0 });
      continue;
    }
    if (r.error || !r.chosen) {
      if (!opts.json) info(`${accent("✗")} ${r.query}: ${r.error}`);
      results.push({ ...r });
      code = 1;
      continue;
    }
    const c = r.chosen;
    if (!opts.json) {
      info(`${accent("+")} ${bold(c.entry)} ${dim(c.version)}${c.desc ? dim(`  ${c.desc}`) : ""}`);
      for (const a of r.alternatives) info(dim(`  also available as ${a.entry}, pass --${a.source} to pick it`));
    }
    if (r.declared && c.source !== "mise") {
      if (!opts.json) info(dim(`  already declared, skipping`));
      results.push({ ...r, code: 0 });
      continue;
    }
    const argv = c.source === "mise"
      ? mise("use", "-g", ...(opts.dryRun ? ["--dry-run"] : []), `${c.entry}@${c.version}`)
      : mise("bootstrap", "packages", "use", "-g", "--yes", ...(opts.dryRun ? ["--dry-run"] : []), ...(args.noInstall ? ["--no-install"] : []), c.entry);
    if (c.source === "mise" && args.noInstall) {
      if (!opts.json) info(dim(`  --no-install is ignored for mise tools, mise use always installs`));
    }
    const rc = run(argv, opts);
    results.push({ ...r, code: rc });
    if (rc !== 0) code = rc;
  }
  if (opts.json) emit({ ok: code === 0, dry_run: opts.dryRun, results });
  return code;
}

export interface RmArgs {
  keep: boolean;
  zap: boolean;
}

function pick(query: string, entries: Entry[]): Entry | string {
  const hits = match(query, entries, false);
  if (!hits.length) {
    const near = match(query, entries);
    return near.length ? `${query} is not declared, did you mean ${near.map((h) => h.key).join(", ")}?` : `${query} is not declared`;
  }
  if (hits.length > 1) return `${query} matches ${hits.map((h) => h.key).join(", ")}, be more specific`;
  return hits[0];
}

function brewUninstall(t: Entry, args: RmArgs): string[] {
  return ["brew", "uninstall", t.kind === "cask" ? "--cask" : "--formula", ...(args.zap && t.kind === "cask" ? ["--zap"] : []), shortName(t.key)];
}

export function checkOnly(only: string[], allowed: string[]): void {
  const bad = only.filter((o) => !allowed.includes(o));
  if (bad.length) fail(`unknown --only value ${bad.join(", ")}, pick from ${allowed.join(", ")}`, 2);
}

export async function rm(names: string[], opts: Opts, args: RmArgs): Promise<number> {
  if (!names.length) fail("usage: mac rm <name>... [--keep] [--zap]", 2);
  const entries = readEntries();
  const picked = names.map((n) => ({ query: n, hit: pick(n, entries) }));
  const errors = picked.filter((p) => typeof p.hit === "string");
  if (errors.length) {
    if (opts.json) emit({ ok: false, errors: errors.map((e) => ({ query: e.query, error: e.hit })) });
    else for (const e of errors) info(`${accent("✗")} ${e.hit}`);
    return 1;
  }
  const targets = picked.map((p) => p.hit as Entry).filter((t, i, all) => all.findIndex((o) => o.key === t.key) === i);
  if (targets.some((t) => t.key === "brew:mise")) fail("refusing to remove mise, it runs this whole setup", 2);

  const plan = targets.map((t) => {
    const uninstall = t.kind === "tool"
      ? mise("unuse", "-g", ...(args.keep ? ["--no-prune"] : []), t.key)
      : args.keep
        ? null
        : brewUninstall(t, args);
    return { entry: t.key, kind: t.kind, config: "remove from config", uninstall };
  });

  if (!opts.json || opts.dryRun) {
    for (const p of plan) {
      const how = args.keep ? "keep installed" : p.kind === "tool" ? "prune unused versions" : "uninstall";
      if (!opts.json) info(`${accent("−")} ${bold(p.entry)} ${dim(`remove from config, ${how}`)}`);
    }
  }
  if (opts.dryRun) {
    if (opts.json) emit({ ok: true, dry_run: true, plan });
    else for (const p of plan) if (p.uninstall) info(dim(`· would run ${p.uninstall.join(" ")}`));
    return 0;
  }
  await confirm(`remove ${plan.length === 1 ? plan[0].entry : `${plan.length} entries`}?`, opts);

  let code = 0;
  const results: { entry: string; code: number }[] = [];
  for (const t of targets) {
    let rc = 0;
    if (t.kind === "tool") {
      rc = run(mise("unuse", "-g", ...(args.keep ? ["--no-prune"] : []), t.key), opts);
    } else {
      if (!args.keep) rc = run(brewUninstall(t, args), opts);
      if (rc === 0) {
        const fresh = readEntries().find((e) => e.key === t.key);
        if (fresh) removeLine(fresh.line);
        info(dim(`→ removed ${t.key} from config`));
      } else info(accent(`  uninstall failed, ${t.key} stays in the config`));
    }
    results.push({ entry: t.key, code: rc });
    if (rc !== 0) code = rc;
  }
  if (opts.json) emit({ ok: code === 0, dry_run: false, results });
  return code;
}

export interface UpArgs {
  only: string[];
}

async function askYes(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  const answer = await rl.question(`${accent("?")} ${question} ${dim("[Y/n]")} `);
  rl.close();
  const trimmed = answer.trim();
  return trimmed === "" || /^y(es)?$/i.test(trimmed);
}

export async function up(names: string[], opts: Opts, args: UpArgs): Promise<number> {
  checkOnly(args.only, ["brew", "cask", "tools"]);
  const dry = opts.dryRun ? ["--dry-run"] : [];
  const steps: { target: string; argv: string[] }[] = [];
  const want = (k: string) => !args.only.length || args.only.includes(k);
  const entries = readEntries();
  const formulae: string[] = [];
  const casks: string[] = [];
  const tools: string[] = [];

  if (!names.length) {
    if (want("brew")) formulae.push("");
    if (want("cask")) casks.push(...entries.filter((e) => e.kind === "cask").map((e) => e.key));
    if (want("tools")) tools.push("");
  } else {
    for (const n of names) {
      const exact = match(n, entries, false);
      if (exact.length > 1) fail(`${n} matches ${exact.map((h) => h.key).join(", ")}, be more specific`, 2);
      const pickEntry = (h: Entry) => {
        const kind = h.kind === "tool" ? "tools" : h.kind;
        if (!want(kind)) fail(`${h.key} is a ${kind} entry, outside --only ${args.only.join(",")}`, 2);
        (h.kind === "tool" ? tools : h.kind === "cask" ? casks : formulae).push(h.key);
      };
      if (exact.length === 1) {
        pickEntry(exact[0]);
        continue;
      }
      const brewList = await capture("brew", ["list", "--versions", n]);
      if (brewList.code === 0 && brewList.stdout.trim()) {
        if (isSelfUpdating(n)) {
          if (!opts.json) info(dim(`· skipping self-updating ${shortName(n)}`));
          continue;
        }
        steps.push({ target: n, argv: ["brew", "upgrade", ...dry, n] });
        continue;
      }
      const miseLs = await capture("mise", ["-C", HOME, "ls", "--installed", "--json", n]);
      if (miseLs.code === 0 && miseLs.stdout.trim() !== "[]") {
        tools.push(n);
        continue;
      }
      const fuzzy = match(n, entries);
      if (fuzzy.length === 1) {
        if (!opts.json) info(dim(`· ${n} is not installed by that name, using ${fuzzy[0].key}`));
        pickEntry(fuzzy[0]);
        continue;
      }
      if (fuzzy.length > 1) fail(`${n} matches ${fuzzy.map((h) => h.key).join(", ")}, be more specific`, 2);
      fail(`${n} is neither declared nor installed through brew or mise`);
    }
  }
  const named = (list: string[]) => list.filter(Boolean);
  if (formulae.length) steps.unshift({ target: "formulae", argv: mise("bootstrap", "packages", "upgrade", "--yes", "--manager", "brew", ...dry, ...named(formulae)) });
  if (casks.length) {
    const pinned = new Set((await capture("brew", ["list", "--pinned", "--cask"])).stdout.split("\n").map((l) => l.trim()).filter(Boolean));
    const tokens = [...new Set(casks.map(shortName))];
    const skippedSelf = tokens.filter(isSelfUpdating);
    const skippedPinned = tokens.filter((t) => !isSelfUpdating(t) && pinned.has(t));
    if (skippedSelf.length && !opts.json) info(dim(`· skipping self-updating ${skippedSelf.join(", ")}`));
    if (skippedPinned.length && !opts.json) info(dim(`· skipping pinned ${skippedPinned.join(", ")}`));
    const rest = tokens.filter((t) => !isSelfUpdating(t) && !pinned.has(t));
    if (rest.length) steps.push({ target: "casks", argv: ["brew", "upgrade", "--cask", ...dry, ...rest] });
  }
  if (tools.length) steps.push({ target: "tools", argv: named(tools).length ? mise("upgrade", ...dry, ...named(tools)) : mise("upgrade", "--global", ...dry) });

  const upgradesFormulae = !opts.dryRun && steps.some((s) => s.target === "formulae" || (s.argv[0] === "brew" && !s.argv.includes("--cask")));
  const upgradesCasks = !opts.dryRun && steps.some((s) => s.target === "casks" || s.argv[0] === "brew");
  const [beforeServices, beforeApps] = await Promise.all([
    upgradesFormulae ? runningServices() : (async (): Promise<BrewService[]> => [])(),
    upgradesCasks ? runningCaskApps() : (async (): Promise<RunningCaskApp[]> => [])(),
  ]);

  const results: { target: string; argv: string[]; code: number }[] = [];
  let code = 0;
  for (const s of steps) {
    const rc = run(s.argv, opts);
    results.push({ ...s, code: rc });
    if (rc !== 0) code = rc;
  }

  for (const svc of beforeServices) {
    const after = linkedVersion(svc.optPath);
    if (!after || after === svc.installedVersion) continue;
    const argv = restartArgv(svc);
    if (svc.scope === "user") {
      if (!opts.json) info(dim(`· restarting ${svc.name} (${svc.installedVersion} → ${after})`));
      const rc = run(argv, opts);
      results.push({ target: `service:${svc.name}`, argv, code: rc });
      if (rc !== 0) code = rc;
      continue;
    }
    const canSudoNoPrompt = (await capture("sudo", ["-n", "true"])).code === 0;
    if (!process.stdin.isTTY && !canSudoNoPrompt) {
      if (!opts.json) info(dim(`· restart ${svc.name} (${svc.installedVersion} → ${after}): ${show(argv)}`));
      continue;
    }
    const shouldRestart = opts.yes || canSudoNoPrompt || (await askYes(`restart root service ${svc.name} (${svc.installedVersion} → ${after}) with sudo?`));
    if (!shouldRestart) {
      if (!opts.json) info(dim(`· skipped ${svc.name}, run: ${show(argv)}`));
      continue;
    }
    const rc = run(argv, opts);
    results.push({ target: `service:${svc.name}`, argv, code: rc });
    if (rc !== 0) code = rc;
  }

  for (const app of beforeApps) {
    const after = await readBundle(app.appPath);
    if (!after || (after.ino === app.ino && after.version === app.version)) continue;
    const change = app.version && after.version && app.version !== after.version ? ` (${app.version} → ${after.version})` : "";
    if (!app.background) {
      if (!opts.json) info(dim(`· restart ${app.name}${change} when ready`));
      continue;
    }
    if (!opts.json) info(dim(`· restarting ${app.name}${change}`));
    const stopped = await terminateApp(app.pids);
    if (!stopped) {
      if (!opts.json) info(accent(`  ${app.name} did not exit cleanly, restart it manually`));
      results.push({ target: `app:${app.token}`, argv: ["open", "-ga", app.appPath], code: 1 });
      code = 1;
      continue;
    }
    const argv = ["open", "-ga", app.appPath];
    const rc = run(argv, opts);
    results.push({ target: `app:${app.token}`, argv, code: rc });
    if (rc !== 0) code = rc;
  }

  if (opts.json) emit({ ok: code === 0, dry_run: opts.dryRun, results });
  return code;
}

export interface PruneArgs {
  only: string[];
  force: boolean;
  zap: boolean;
}

function parseRemovals(text: string): string[] {
  return text.split("\n").map((l) => l.trim().match(/^remove (\S+)/)).filter((m): m is RegExpMatchArray => m !== null).map((m) => m[1]);
}

export async function prune(opts: Opts, args: PruneArgs): Promise<number> {
  checkOnly(args.only, ["brew", "cask", "tools"]);
  const want = (k: string) => !args.only.length || args.only.includes(k);
  const caskFlags = [...(args.force ? ["--force"] : []), ...(args.zap ? ["--zap"] : [])];
  const [brew, cask, tools] = await Promise.all([
    want("brew") ? capture("mise", ["-C", HOME, "bootstrap", "packages", "prune", "-m", "brew", "--dry-run"]) : null,
    want("cask") ? capture("mise", ["-C", HOME, "bootstrap", "packages", "prune", "-m", "brew-cask", "--dry-run", ...caskFlags]) : null,
    want("tools") ? capture("mise", ["-C", HOME, "prune", "--dry-run"]) : null,
  ]);
  for (const r of [brew, cask, tools]) {
    if (r && r.code !== 0) fail(`preview failed: ${(r.stderr.trim().split("\n").find((l) => l.includes("ERROR")) ?? r.stderr.trim()).slice(0, 300)}`);
  }
  const toolLines = tools
    ? (tools.stdout + tools.stderr).split("\n").map((l) => l.match(/^(?:mise\s+)?(\S+@\S+) \[dryrun\]/)).filter((m): m is RegExpMatchArray => m !== null).map((m) => m[1])
    : [];
  const plan = {
    brew: brew ? parseRemovals(brew.stdout + brew.stderr) : [],
    cask: cask ? parseRemovals(cask.stdout + cask.stderr) : [],
    tools: toolLines,
  };
  const total = plan.brew.length + plan.cask.length + plan.tools.length;

  if (!opts.json) {
    if (!total) info(dim("nothing to prune, everything installed is declared"));
    for (const p of [...plan.brew, ...plan.cask]) info(`${accent("−")} ${p}`);
    for (const t of plan.tools) info(`${accent("−")} ${t}`);
  }
  if (!total || opts.dryRun) {
    if (opts.json) emit({ ok: true, dry_run: opts.dryRun, plan, total });
    return 0;
  }
  await confirm(`uninstall ${total} undeclared item${total === 1 ? "" : "s"}?`, opts);

  const codes: number[] = [];
  if (plan.brew.length) codes.push(run(mise("bootstrap", "packages", "prune", "-m", "brew", "--yes"), opts));
  if (plan.cask.length) codes.push(run(mise("bootstrap", "packages", "prune", "-m", "brew-cask", "--yes", ...caskFlags), opts));
  if (plan.tools.length) codes.push(run(mise("prune", "--yes"), opts));
  const code = codes.find((c) => c !== 0) ?? 0;
  if (opts.json) emit({ dry_run: false, plan, total, ok: code === 0 });
  return code;
}
