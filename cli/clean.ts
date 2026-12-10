import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { type Opts, HOME, accent, bold, capture, confirm, dim, emit, fail, info, pad, run, which } from "./lib.ts";

interface Target {
  id: string;
  label: string;
  paths: string[];
  commands: string[][];
}

const LIB = join(HOME, "Library");
const TELEGRAM = join(LIB, "Group Containers/6N38VWS5BX.ru.keepcoder.Telegram/stable");
const CHROME = join(LIB, "Application Support/Google/Chrome");
const NOTION = join(LIB, "Application Support/Notion/Partitions/notion");

function children(dir: string, pick: (name: string) => boolean): string[] {
  try {
    return readdirSync(dir).filter(pick).map((n) => join(dir, n));
  } catch {
    return [];
  }
}

function targets(): Target[] {
  const chromeProfiles = children(CHROME, (n) => n === "Default" || n.startsWith("Profile "));
  return [
    { id: "caches", label: "user caches", paths: children(join(LIB, "Caches"), () => true), commands: [] },
    { id: "chrome", label: "chrome caches", paths: chromeProfiles.flatMap((p) => ["Cache", "Code Cache", "GPUCache", "DawnWebGPUCache", "DawnGraphiteCache", "Service Worker/CacheStorage"].map((c) => join(p, c))), commands: [] },
    { id: "notion", label: "notion caches", paths: ["Cache", "Code Cache", "GPUCache", "Service Worker"].map((c) => join(NOTION, c)), commands: [] },
    { id: "telegram", label: "telegram temp and media", paths: [join(TELEGRAM, "temp"), ...children(TELEGRAM, (n) => n.startsWith("account-")).map((a) => join(a, "postbox/media"))], commands: [] },
    {
      id: "podman",
      label: "podman vm cache, stopped containers, unused images, networks and build cache",
      paths: [join(HOME, ".local/share/containers/podman/machine/applehv/cache")],
      commands: which("podman") ? [["podman", "system", "prune", "--all", "--force", "--build"], ["podman", "image", "prune", "--all", "--force", "--build-cache"]] : [],
    },
  ];
}

async function sizeKb(paths: string[]): Promise<number> {
  const existing = paths.filter((p) => existsSync(p));
  if (!existing.length) return 0;
  const r = await capture("du", ["-sk", ...existing]);
  return r.stdout.split("\n").reduce((n, l) => n + (Number(l.split("\t")[0]) || 0), 0);
}

function human(kb: number): string {
  if (kb >= 1024 * 1024) return `${(kb / 1024 / 1024).toFixed(1)} GB`;
  if (kb >= 1024) return `${Math.round(kb / 1024)} MB`;
  return `${kb} KB`;
}

export interface CleanArgs {
  only: string[];
}

export async function clean(opts: Opts, args: CleanArgs): Promise<number> {
  const all = targets();
  const unknown = args.only.filter((o) => !all.some((t) => t.id === o));
  if (unknown.length) fail(`unknown target ${unknown.join(", ")}, pick from ${all.map((t) => t.id).join(", ")}`, 2);
  const picked = all.filter((t) => !args.only.length || args.only.includes(t.id));
  const sizes = await Promise.all(picked.map((t) => sizeKb(t.paths)));
  const total = sizes.reduce((a, b) => a + b, 0);
  const plan = picked.map((t, i) => ({ id: t.id, label: t.label, size_kb: sizes[i], paths: t.paths.filter((p) => existsSync(p)), commands: t.commands }));

  if (!opts.json) {
    info("");
    for (const p of plan) info(`  ${pad(bold(p.id), 10)}${pad(p.size_kb ? human(p.size_kb) : dim("empty"), 10)}${dim(p.label)}`);
    info(`  ${pad("", 10)}${bold(human(total))}${dim("  podman prune is not counted")}`);
    info("");
  }
  if (opts.dryRun) {
    if (opts.json) emit({ ok: true, dry_run: true, total_kb: total, plan });
    return 0;
  }
  await confirm(`delete these${plan.some((p) => p.commands.length) ? " and prune podman" : ""}?`, opts);

  let code = 0;
  const skipped: string[] = [];
  for (const p of plan) {
    for (const path of p.paths) {
      try {
        rmSync(path, { recursive: true, force: true });
      } catch {
        skipped.push(path);
      }
    }
    if (p.paths.length) info(dim(`→ cleared ${p.id}`));
    for (const cmd of p.commands) {
      const rc = run(cmd, opts);
      if (rc !== 0) {
        info(accent(`  ${cmd[0]} failed, is the podman machine running?`));
        code = rc;
      }
    }
  }
  if (skipped.length && !opts.json) info(dim(`  skipped ${skipped.length} protected item${skipped.length === 1 ? "" : "s"}: ${skipped.map((p) => p.replace(HOME, "~")).slice(0, 3).join(", ")}`));
  if (opts.json) emit({ ok: code === 0, dry_run: false, freed_kb_estimate: total, skipped, plan });
  else info(`${accent("✓")} freed about ${human(total)}`);
  return code;
}
