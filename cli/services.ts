import { existsSync, lstatSync, readdirSync, realpathSync } from "node:fs";
import { basename, join } from "node:path";
import { HOME, capture } from "./lib.ts";

export interface BrewService {
  name: string;
  label: string;
  scope: "user" | "system";
  domain: string;
  pid: number;
  program: string;
  optPath: string;
  installedVersion: string;
  linkMtimeMs: number;
}

export interface StaleService extends BrewService {
  runningVersion: string | null;
}

const BREW_OPT = "/opt/homebrew/opt";
const SERVICE_PLIST = /^(?:sh\.brew|homebrew\.mxcl)\.(.+)\.plist$/;

function scanPlists(dir: string, scope: "user" | "system", domain: string): { label: string; fallbackName: string; scope: "user" | "system"; domain: string }[] {
  if (!existsSync(dir)) return [];
  const out: { label: string; fallbackName: string; scope: "user" | "system"; domain: string }[] = [];
  for (const file of readdirSync(dir)) {
    const m = file.match(SERVICE_PLIST);
    if (!m) continue;
    out.push({ label: file.slice(0, -6), fallbackName: m[1], scope, domain });
  }
  return out;
}

export function linkedVersion(optPath: string): string | null {
  try {
    return basename(realpathSync(optPath));
  } catch {
    return null;
  }
}

export function restartArgv(svc: BrewService): string[] {
  const target = `${svc.domain}/${svc.label}`;
  return svc.scope === "system" ? ["sudo", "launchctl", "kickstart", "-k", target] : ["launchctl", "kickstart", "-k", target];
}

export async function runningServices(): Promise<BrewService[]> {
  const uid = process.getuid?.() ?? 501;
  const candidates = [
    ...scanPlists(join(HOME, "Library/LaunchAgents"), "user", `gui/${uid}`),
    ...scanPlists("/Library/LaunchDaemons", "system", "system"),
  ];
  const inspected = await Promise.all(
    candidates.map(async (c): Promise<BrewService | null> => {
      const r = await capture("launchctl", ["print", `${c.domain}/${c.label}`]);
      if (r.code !== 0 || !/^\tstate = running$/m.test(r.stdout)) return null;
      const pidMatch = r.stdout.match(/^\tpid = (\d+)$/m);
      const progMatch = r.stdout.match(/^\tprogram = (.+)$/m);
      if (!pidMatch || !progMatch) return null;
      const program = progMatch[1].trim();
      const name = program.match(/^\/opt\/homebrew\/opt\/([^/]+)\//)?.[1] ?? c.fallbackName;
      const optPath = join(BREW_OPT, name);
      const installedVersion = linkedVersion(optPath);
      if (!installedVersion) return null;
      let linkMtimeMs = 0;
      try {
        linkMtimeMs = lstatSync(optPath).mtimeMs;
      } catch {
        return null;
      }
      return {
        name,
        label: c.label,
        scope: c.scope,
        domain: c.domain,
        pid: Number(pidMatch[1]),
        program,
        optPath,
        installedVersion,
        linkMtimeMs,
      };
    }),
  );
  return inspected.filter((s): s is BrewService => s !== null);
}

export async function staleServices(services?: BrewService[]): Promise<StaleService[]> {
  const running = services ?? (await runningServices());
  const checked = await Promise.all(
    running.map(async (svc): Promise<StaleService | null> => {
      const [lsof, ps] = await Promise.all([
        capture("lsof", ["-a", "-p", String(svc.pid), "-d", "txt", "-Fn"]),
        capture("ps", ["-o", "lstart=", "-p", String(svc.pid)]),
      ]);
      if (lsof.code === 0) {
        const prefix = `n/opt/homebrew/Cellar/${svc.name}/`;
        const hit = lsof.stdout.split("\n").find((l) => l.startsWith(prefix));
        const runningVersion = hit ? hit.slice(prefix.length).split("/")[0] : null;
        if (runningVersion) return runningVersion !== svc.installedVersion ? { ...svc, runningVersion } : null;
      }
      const startedMs = Date.parse(ps.stdout.trim());
      if (!Number.isNaN(startedMs) && svc.linkMtimeMs > startedMs + 2000) {
        return { ...svc, runningVersion: null };
      }
      return null;
    }),
  );
  return checked.filter((s): s is StaleService => s !== null);
}
