import { hostname } from "node:os";
import { type Opts, HOME, OK, REPO, WARN, accent, bold, capture, dim, emit, isSelfUpdating, pad, readEntries } from "./lib.ts";

interface PkgState {
  package: string;
  desired_state?: string | null;
  state: string;
  reason?: string | null;
}

interface BootstrapStatus {
  packages?: Record<string, { packages?: PkgState[] | null }> | null;
  tools?: { tool: string; requested_version?: string | null; state: string }[] | null;
  dotfiles?: { files?: { target: string; state: string }[] | null } | null;
  macos_defaults?: { entries?: { domain: string; key: string; state: string; current?: string | null }[] | null } | null;
  repos?: { path_raw: string; state: string; reason?: string | null }[] | null;
  last_applied?: { applied_at?: string | null } | null;
}

interface BrewOutdated {
  formulae?: { name: string; installed_versions?: string[] | null; current_version?: string | null; pinned?: boolean | null }[] | null;
  casks?: { name: string; installed_versions?: string[] | null; current_version?: string | null; pinned?: boolean | null }[] | null;
}

interface MiseOutdated {
  name: string;
  current?: string | null;
  latest?: string | null;
}

interface Outdated {
  name: string;
  current: string;
  latest: string;
}

export interface Issue {
  section: string;
  name: string;
  state: string;
  detail: string;
}

export interface Section {
  name: string;
  total: number;
  ok: number;
  label: string;
  issues: Issue[];
  updates: Outdated[];
}

export interface Snapshot {
  host: string;
  macos: string;
  mise: string;
  last_applied: string | null;
  sections: Section[];
  repo: { branch: string; ahead: number; behind: number; changed: string[] };
  updates: number;
  clean: boolean;
}

const OK_STATES = new Set(["installed", "applied", "set", "current", "tracked", "ok"]);

function healthy(state: string, desired?: string): boolean {
  if (desired === "absent") return state !== "installed";
  return OK_STATES.has(state);
}

function parseJson<T>(text: string, fallback: T): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export async function snapshot(offline: boolean): Promise<Snapshot> {
  const [bs, git, sw, ver, cn, mo, bo] = await Promise.all([
    capture("mise", ["-C", HOME, "bootstrap", "status", "--json"]),
    capture("git", ["-C", REPO, "status", "--porcelain=v2", "--branch"]),
    capture("sw_vers", ["-productVersion"]),
    capture("mise", ["--version"]),
    capture("scutil", ["--get", "ComputerName"]),
    offline ? Promise.resolve(null) : capture("mise", ["-C", HOME, "outdated", "--json"]),
    offline ? Promise.resolve(null) : capture("brew", ["outdated", "--json=v2"]),
  ]);
  if (bs.code !== 0) throw new Error(`mise bootstrap status failed: ${bs.stderr.trim().split("\n").pop() ?? ""}`);
  const s = JSON.parse(bs.stdout) as BootstrapStatus;

  const entries = readEntries();
  const declared = new Set(entries.filter((e) => e.kind !== "tool").map((e) => e.name.toLowerCase()));

  const pkgs: PkgState[] = [];
  for (const [manager, group] of Object.entries(s.packages ?? {})) {
    for (const p of group.packages ?? []) pkgs.push({ package: `${manager}:${p.package}`, desired_state: p.desired_state, state: p.state, reason: p.reason });
  }
  const brewOut = bo && bo.code === 0 ? parseJson<BrewOutdated>(bo.stdout, {}) : {};
  const pkgUpdates: Outdated[] = [
    ...(brewOut.formulae ?? []).filter((o) => !o.pinned),
    ...(brewOut.casks ?? []).filter((o) => !o.pinned && !isSelfUpdating(o.name)),
  ]
    .filter((o) => declared.has((o.name.split("/").pop() ?? o.name).toLowerCase()))
    .map((o) => {
      const installed = o.installed_versions ?? [];
      return { name: o.name.split("/").pop() ?? o.name, current: installed[installed.length - 1] ?? "?", latest: o.current_version ?? "?" };
    });

  const toolOut = mo && mo.code === 0 ? parseJson<Record<string, MiseOutdated>>(mo.stdout, {}) : {};
  const toolUpdates: Outdated[] = Object.values(toolOut).map((o) => ({ name: o.name, current: o.current ?? "?", latest: o.latest ?? "?" }));

  const build = <T,>(name: string, label: string, rows: T[], ok: (r: T) => boolean, issue: (r: T) => Issue, updates: Outdated[] = []): Section => {
    const bad = rows.filter((r) => !ok(r));
    return { name, total: rows.length, ok: rows.length - bad.length, label, issues: bad.map(issue), updates };
  };
  const sections: Section[] = [
    build("packages", "installed", pkgs, (p) => healthy(p.state, p.desired_state ?? undefined), (p) => ({ section: "packages", name: p.package, state: p.state, detail: p.reason ?? "" }), pkgUpdates),
    build("tools", "installed", s.tools ?? [], (t) => healthy(t.state), (t) => ({ section: "tools", name: `${t.tool}@${t.requested_version ?? "?"}`, state: t.state, detail: "" }), toolUpdates),
    build("dotfiles", "linked", s.dotfiles?.files ?? [], (f) => healthy(f.state), (f) => ({ section: "dotfiles", name: f.target, state: f.state, detail: "" })),
    build("defaults", "set", s.macos_defaults?.entries ?? [], (d) => healthy(d.state), (d) => ({ section: "defaults", name: `${d.domain} ${d.key}`, state: d.state, detail: d.current ?? "" })),
    build("repos", "current", s.repos ?? [], (r) => healthy(r.state), (r) => ({ section: "repos", name: r.path_raw, state: r.state, detail: r.reason ?? "" })),
  ];

  const repo = { branch: "?", ahead: 0, behind: 0, changed: [] as string[] };
  for (const line of git.stdout.split("\n")) {
    if (line.startsWith("# branch.head ")) repo.branch = line.slice(14);
    else if (line.startsWith("# branch.ab ")) {
      const m = line.match(/\+(\d+) -(\d+)/);
      if (m) {
        repo.ahead = Number(m[1]);
        repo.behind = Number(m[2]);
      }
    } else if (line && !line.startsWith("#")) repo.changed.push(line.split(" ").pop() ?? line);
  }

  const updates = sections.reduce((n, sec) => n + sec.updates.length, 0);
  return {
    host: cn.stdout.trim() || hostname().replace(/\.(local|lan)$/, ""),
    macos: sw.stdout.trim(),
    mise: (ver.stdout.trim().split(" ")[0] ?? "?"),
    last_applied: s.last_applied?.applied_at ?? null,
    sections,
    repo,
    updates,
    clean: sections.every((sec) => sec.issues.length === 0) && repo.changed.length === 0 && repo.ahead === 0 && repo.behind === 0,
  };
}

function ago(iso: string | null): string {
  if (!iso) return "never";
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 48) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

function wrap(items: string[], indent: number): string[] {
  const width = Math.min(process.stdout.columns || 100, 100) - indent;
  const lines: string[] = [];
  let cur = "";
  for (const it of items) {
    const len = cur.replace(/\x1b\[[0-9;]*m/g, "").length + it.replace(/\x1b\[[0-9;]*m/g, "").length + 5;
    if (cur && len > width) {
      lines.push(cur);
      cur = it;
    } else cur = cur ? `${cur}${dim("  ·  ")}${it}` : it;
  }
  if (cur) lines.push(cur);
  return lines.map((l) => " ".repeat(indent) + l);
}

export async function status(opts: Opts, args: { offline: boolean }): Promise<number> {
  const snap = await snapshot(args.offline);
  if (opts.json) {
    emit(snap);
    return 0;
  }
  const out: string[] = [];
  out.push("");
  out.push(`  ${bold(accent("mac"))}  ${dim("·")}  ${snap.host}  ${dim(`macOS ${snap.macos}  ·  mise ${snap.mise}  ·  applied ${ago(snap.last_applied)}`)}`);
  out.push("");
  for (const sec of snap.sections) {
    if (sec.total === 0) continue;
    const bad = sec.issues.length;
    const mark = bad ? accent(WARN) : dim(OK);
    const state = bad ? accent(`${bad} need attention`) : dim(`all ${sec.label}`);
    const upd = sec.updates.length ? `${bold(String(sec.updates.length))} ${dim(sec.updates.length === 1 ? "update" : "updates")}` : "";
    out.push(`  ${mark} ${pad(sec.name, 10)}${pad(bold(String(sec.total)), 5)}${pad(state, 26)}${upd}`);
  }
  const r = snap.repo;
  const repoBits: string[] = [];
  if (r.changed.length) repoBits.push(accent(`${r.changed.length} uncommitted`));
  if (r.ahead) repoBits.push(accent(`${r.ahead} unpushed`));
  if (r.behind) repoBits.push(accent(`${r.behind} behind`));
  const repoMark = repoBits.length ? accent(WARN) : dim(OK);
  out.push(`  ${repoMark} ${pad("config", 10)}${pad(bold(r.branch), 5)}${repoBits.length ? repoBits.join(dim(", ")) : dim("clean and pushed")}`);

  const issues = snap.sections.flatMap((s) => s.issues);
  if (issues.length) {
    out.push("");
    out.push(`  ${bold("needs attention")}`);
    for (const i of issues.slice(0, opts.verbose ? issues.length : 12)) {
      out.push(`    ${accent(WARN)} ${pad(i.name, 34)} ${dim(i.state)}${i.detail && opts.verbose ? dim(`  ${i.detail.split("\n")[0]}`) : ""}`);
    }
    if (!opts.verbose && issues.length > 12) out.push(dim(`    +${issues.length - 12} more, run mac -v`));
  }
  if (r.changed.length && opts.verbose) {
    out.push("");
    out.push(`  ${bold("uncommitted")}`);
    for (const f of r.changed) out.push(`    ${dim(f)}`);
  }
  const updates = snap.sections.flatMap((s) => s.updates);
  if (updates.length) {
    out.push("");
    out.push(`  ${bold("updates")}`);
    for (const sec of snap.sections.filter((s) => s.updates.length)) {
      const items = sec.updates.map((u) => {
        const name = u.name.replace(/^[\w-]+:/, "").replace(/^@[\w-]+\//, "");
        return opts.verbose ? `${name} ${dim(`${u.current} → ${u.latest}`)}` : name;
      });
      const lines = wrap(items, 14);
      lines[0] = `    ${pad(dim(sec.name), 10)}${lines[0].slice(14)}`;
      out.push(...lines);
    }
  }

  const hints: string[] = [];
  if (issues.length) hints.push(`${accent("mac apply")} ${dim("to converge")}`);
  if (updates.length) hints.push(`${accent("mac up")} ${dim("to update")}`);
  if (args.offline) hints.push(dim("update check skipped"));
  out.push("");
  if (hints.length) out.push(`  ${hints.join(dim("   ·   "))}`);
  else out.push(`  ${dim("everything is in sync")}`);
  out.push("");
  process.stdout.write(out.join("\n") + "\n");
  return 0;
}
