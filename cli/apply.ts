import { spawnSync } from "node:child_process";
import { lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type Opts, LIVE_CONFIG, REPO_CONFIG, accent, dim, emit, fail, info, linked, mise, run, which } from "./lib.ts";

export interface ApplyArgs {
  only: string[];
  skip: string[];
  forceDotfiles: boolean;
  update: boolean;
}

interface Step {
  step: string;
  argv: string[];
  done: boolean;
  code?: number;
}

export async function apply(opts: Opts, args: ApplyArgs): Promise<number> {
  const steps: Step[] = [];
  const needsCLT = spawnSync("xcode-select", ["-p"], { stdio: "ignore" }).status !== 0;
  const needsMise = !which("mise");
  const needsLink = !linked();
  const mode = needsCLT || needsMise || needsLink ? "init" : "apply";

  if (needsCLT) {
    if (!opts.dryRun) run(["xcode-select", "--install"], opts);
    const msg = "Xcode Command Line Tools are missing. Finish the installer window, then rerun mac apply.";
    if (opts.json) emit({ ok: false, mode, dry_run: opts.dryRun, blocked: msg, steps });
    else info(accent(msg));
    return opts.dryRun ? 0 : 1;
  }

  if (needsMise) steps.push({ step: "install mise", argv: ["sh", "-c", "curl -fsSL https://mise.run | sh"], done: false });
  if (needsLink) {
    if (lstatSync(LIVE_CONFIG, { throwIfNoEntry: false })) {
      steps.push({ step: "back up existing mise config", argv: ["mv", LIVE_CONFIG, `${LIVE_CONFIG}.bak`], done: false });
    }
    steps.push({ step: "link mise config", argv: ["ln", "-s", REPO_CONFIG, LIVE_CONFIG], done: false });
  }

  const bootstrap = mise("bootstrap");
  if (opts.dryRun) bootstrap.push("--dry-run");
  if (opts.yes) bootstrap.push("--yes");
  if (args.only.length) bootstrap.push("--only", args.only.join(","));
  if (args.skip.length) bootstrap.push("--skip", args.skip.join(","));
  if (args.forceDotfiles) bootstrap.push("--force-dotfiles");
  if (args.update) bootstrap.push("--update");
  steps.push({ step: "bootstrap", argv: bootstrap, done: false });

  const aerospace = which("aerospace") && spawnSync("pgrep", ["-x", "AeroSpace"], { stdio: "ignore" }).status === 0;
  if (aerospace) steps.push({ step: "reload aerospace", argv: ["aerospace", "reload-config"], done: false });

  if (!opts.json) info(`${accent(mode)} ${dim(opts.dryRun ? "preview, nothing changes" : `${steps.length} steps`)}`);

  for (const s of steps) {
    if (opts.dryRun) {
      if (s.step !== "bootstrap") {
        info(dim(`· would ${s.step}: ${s.argv.join(" ")}`));
        continue;
      }
      if (needsMise) {
        info(dim(`· would run ${s.argv.join(" ")} once mise is installed`));
        continue;
      }
      const dir = needsLink ? mkdtempSync(join(tmpdir(), "mac-preview-")) : null;
      if (dir) {
        symlinkSync(REPO_CONFIG, join(dir, "config.toml"));
        info(dim("· previewing with only the repo config loaded, hooks may print twice"));
      }
      s.code = run(s.argv, opts, dir ? { MISE_CONFIG_DIR: dir } : {});
      if (dir) rmSync(dir, { recursive: true, force: true });
    } else if (s.step === "back up existing mise config") {
      renameSync(LIVE_CONFIG, `${LIVE_CONFIG}.bak`);
      info(dim(`→ moved ${LIVE_CONFIG} to ${LIVE_CONFIG}.bak`));
      s.code = 0;
    } else if (s.step === "link mise config") {
      mkdirSync(dirname(LIVE_CONFIG), { recursive: true });
      symlinkSync(REPO_CONFIG, LIVE_CONFIG);
      info(dim(`→ linked ${LIVE_CONFIG}`));
      s.code = 0;
    } else {
      if (s.step === "bootstrap" && !which("mise")) fail("mise is still missing after install");
      s.code = run(s.argv, opts);
    }
    s.done = s.code === 0;
    if (!s.done && s.step !== "reload aerospace") {
      if (opts.json) emit({ ok: false, mode, dry_run: opts.dryRun, failed: s.step, steps });
      else info(`${accent("✗")} ${s.step} failed with exit ${s.code}`);
      return s.code ?? 1;
    }
  }
  if (opts.json) emit({ ok: true, mode, dry_run: opts.dryRun, steps });
  return 0;
}
