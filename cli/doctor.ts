import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { type Opts, FAIL, HOME, LIVE_CONFIG, OK, WARN, linked, accent, bold, capture, dim, emit, env, pad, readEntries, red, show, which } from "./lib.ts";
import { runningCaskApps, staleCaskApps } from "./apps.ts";
import { restartArgv, runningServices, staleServices } from "./services.ts";
import { snapshot } from "./status.ts";

interface Check {
  name: string;
  status: "ok" | "warn" | "fail";
  detail: string;
  fix?: string;
}

export async function doctor(opts: Opts): Promise<number> {
  const checks: Check[] = [];
  const add = (name: string, status: Check["status"], detail: string, fix?: string) => checks.push({ name, status, detail, fix });

  const [clt, miseDoctor, leaves, shellPath, snap, agentState, brewServices, caskApps] = await Promise.all([
    capture("xcode-select", ["-p"]),
    capture("mise", ["-C", HOME, "doctor", "--json"]),
    capture("brew", ["leaves"]),
    capture("/bin/zsh", ["-lc", "print -r -- $PATH"]),
    snapshot(true).catch((e: Error) => e),
    capture("launchctl", ["print", `gui/${process.getuid?.() ?? 501}/local.spicetify-reapply`]),
    runningServices(),
    runningCaskApps(),
  ]);

  add("xcode tools", clt.code === 0 ? "ok" : "fail", clt.code === 0 ? clt.stdout.trim() : "missing", "xcode-select --install");
  add("homebrew", which("brew") ? "ok" : "fail", which("brew") ?? "missing", "mac apply");
  add("mise", which("mise") ? "ok" : "fail", which("mise") ?? "missing", "mac apply");

  const linkOk = linked();
  add("config link", linkOk ? "ok" : "fail", linkOk ? `${LIVE_CONFIG.replace(HOME, "~")} → repo` : "mise config is not a link to the repo copy", "mac apply");

  add("github token", env().GITHUB_TOKEN ? "ok" : "warn", env().GITHUB_TOKEN ? "passed to mise from gh" : "none, mise hits the 60/hour API limit on taps", "gh auth login");

  if (miseDoctor.code === 0 || miseDoctor.stdout.trim().startsWith("{")) {
    const d = JSON.parse(miseDoctor.stdout) as { warnings?: string[] | null; errors?: string[] | null; problems?: string[] | null };
    const problems = [...(d.errors ?? []), ...(d.problems ?? [])];
    const warnings = d.warnings ?? [];
    if (problems.length) add("mise doctor", "fail", problems[0].split("\n")[0], "mise doctor");
    else if (warnings.length) add("mise doctor", "warn", `${warnings.length} warning${warnings.length === 1 ? "" : "s"}: ${warnings[0].split("\n")[0].slice(0, 120)}`, "mise doctor");
    else add("mise doctor", "ok", "no problems");
  } else add("mise doctor", "fail", miseDoctor.stderr.trim().split("\n")[0] ?? "failed", "mise doctor");

  const path = shellPath.stdout.trim().split(":");
  const brewIdx = path.indexOf("/opt/homebrew/bin");
  const usrIdx = path.indexOf("/usr/bin");
  const shims = path.some((p) => p.endsWith("/mise/shims"));
  if (brewIdx < 0 || (usrIdx >= 0 && brewIdx > usrIdx)) add("login PATH", "fail", "homebrew is missing or after /usr/bin", "check ~/.profile");
  else if (!shims) add("login PATH", "warn", "mise shims are not on the login PATH", "check ~/.profile");
  else add("login PATH", "ok", "homebrew first, mise shims present");

  if (snap instanceof Error) add("bootstrap state", "fail", snap.message, "mise bootstrap status");
  else {
    const issues = snap.sections.flatMap((s) => s.issues);
    add("bootstrap state", issues.length ? "warn" : "ok", issues.length ? `${issues.length} part${issues.length === 1 ? "" : "s"} differ: ${issues.slice(0, 3).map((i) => i.name).join(", ")}` : "everything matches the config", "mac apply");
    const r = snap.repo;
    const dirty = r.changed.length + r.ahead + r.behind;
    add("config repo", dirty ? "warn" : "ok", dirty ? [r.changed.length && `${r.changed.length} uncommitted`, r.ahead && `${r.ahead} unpushed`, r.behind && `${r.behind} behind`].filter(Boolean).join(", ") : `${r.branch}, clean and pushed`, "git -C ~/System/config status");
  }

  const declared = new Set(readEntries().filter((e) => e.kind === "brew").map((e) => e.key.replace(/^brew:/, "")));
  const stray = leaves.stdout.split("\n").map((l) => l.trim()).filter((l) => l && !declared.has(l) && !declared.has(l.split("/").pop() ?? l));
  add("undeclared formulae", stray.length ? "warn" : "ok", stray.length ? stray.join(", ") : "none", "mac prune");

  const agentsDir = join(HOME, "Library/LaunchAgents");
  const nixAgents = existsSync(agentsDir) ? readdirSync(agentsDir).filter((f) => f.endsWith(".plist") && readFileSync(join(agentsDir, f), "utf8").match(/(^|[:>"\s])\/nix\/|\/run\/current-system|\.nix-profile|\/etc\/profiles\/per-user/m) !== null) : [];
  const nixPaths = ["/nix", join(HOME, ".nix-profile"), join(HOME, ".local/state/nix")].filter((p) => existsSync(p));
  const synthetic = existsSync("/etc/synthetic.conf") && readFileSync("/etc/synthetic.conf", "utf8").includes("nix");
  const nix = [...nixPaths, ...nixAgents.map((a) => `${a} has /nix paths`), ...(synthetic ? ["/etc/synthetic.conf"] : [])];
  add("nix leftovers", nix.length ? "warn" : "ok", nix.length ? nix.join(", ") : "none", nixAgents.includes("com.t3tools.t3code.service.plist") ? "t3 service uninstall && t3 service install, from Terminal.app" : undefined);

  add("spicetify job", agentState.code === 0 ? "ok" : "warn", agentState.code === 0 ? "loaded" : "not loaded", "mac apply --only dotfiles");

  const [stale, staleApps] = await Promise.all([staleServices(brewServices), staleCaskApps(caskApps)]);
  add(
    "brew services",
    stale.length ? "warn" : "ok",
    stale.length
      ? stale.map((s) => `${s.name} (${s.runningVersion ? `${s.runningVersion} → ${s.installedVersion}` : `started before ${s.installedVersion}`})`).join(", ")
      : brewServices.length
        ? `${brewServices.length} running, all current`
        : "none running",
    stale.length ? stale.map((s) => show(restartArgv(s))).join(" && ") : undefined,
  );
  add(
    "cask apps",
    staleApps.length ? "warn" : "ok",
    staleApps.length
      ? staleApps.map((a) => `${a.name} (${a.version ? `running older than ${a.version}` : "updated on disk"})`).join(", ")
      : caskApps.length
        ? `${caskApps.length} running, all current`
        : "none running",
    staleApps.length ? `quit and reopen ${staleApps.map((a) => a.name).join(", ")}` : undefined,
  );

  const t3Plist = join(agentsDir, "com.t3tools.t3code.service.plist");
  const t3Cache = join(HOME, ".t3/userdata/shell-environment-cache.json");
  if (existsSync(t3Plist)) {
    const plistPath = (await capture("plutil", ["-extract", "EnvironmentVariables.PATH", "raw", "-o", "-", t3Plist])).stdout.trim();
    let cachePath = "";
    try {
      cachePath = (JSON.parse(readFileSync(t3Cache, "utf8")) as { environment?: { PATH?: string | null } | null }).environment?.PATH ?? "";
    } catch {}
    const dirs = [...plistPath.split(":"), ...cachePath.split(":")].filter((d) => d.startsWith(HOME));
    const stale = [...new Set(dirs.filter((d) => !existsSync(d)))];
    const effective = new Set([...plistPath.split(":"), ...cachePath.split(":")]);
    const missing = ["System/config/bin", ".local/share/mise/shims"].map((d) => join(HOME, d)).filter((d) => !effective.has(d));
    const problems = [...stale.map((d) => `${d.replace(HOME, "~")} is gone`), ...missing.map((d) => `${d.replace(HOME, "~")} is missing`)];
    add(
      "agent PATH",
      problems.length ? "warn" : "ok",
      problems.length ? `T3 agents run with a stale PATH: ${problems.slice(0, 3).join(", ")}${problems.length > 3 ? `, +${problems.length - 3} more` : ""}` : "T3 service PATH is current",
      `from Terminal.app: rm ${t3Cache.replace(HOME, "~")}; env -i HOME="$HOME" USER="$USER" SHELL=/bin/zsh /bin/zsh -lc 't3 service uninstall && t3 service install'`,
    );
  }

  const failed = checks.filter((c) => c.status === "fail").length;
  const warned = checks.filter((c) => c.status === "warn").length;
  if (opts.json) {
    emit({ ok: failed === 0, failed, warned, checks });
    return failed ? 1 : 0;
  }
  const out = [""];
  for (const c of checks) {
    const mark = c.status === "ok" ? dim(OK) : c.status === "warn" ? accent(WARN) : red(FAIL);
    out.push(`  ${mark} ${pad(c.name, 21)}${c.status === "ok" ? dim(c.detail) : c.detail}`);
    if (c.status !== "ok" && c.fix) out.push(`  ${" ".repeat(23)}${dim("fix:")} ${accent(c.fix)}`);
  }
  out.push("");
  out.push(`  ${failed ? red(`${failed} failing`) : bold("healthy")}${warned ? dim(`, ${warned} warning${warned === 1 ? "" : "s"}`) : ""}`);
  out.push("");
  process.stdout.write(out.join("\n") + "\n");
  return failed ? 1 : 0;
}
