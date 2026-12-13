import { existsSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { capture } from "./lib.ts";

export interface BundleInfo {
  name: string;
  appPath: string;
  execPath: string;
  version: string | null;
  background: boolean;
  ino: number;
  ctimeMs: number;
}

export interface RunningCaskApp extends BundleInfo {
  token: string;
  pids: number[];
  startedMs: number;
}

interface BrewCaskInfo {
  casks?: {
    token: string;
    artifacts?: Record<string, unknown>[] | null;
  }[] | null;
}

interface InfoPlist {
  CFBundleDisplayName?: string;
  CFBundleName?: string;
  CFBundleExecutable?: string;
  CFBundleShortVersionString?: string;
  CFBundleVersion?: string;
  LSUIElement?: boolean | number | string;
  LSBackgroundOnly?: boolean | number | string;
}

function appTargets(artifacts: Record<string, unknown>[] | null | undefined): string[] {
  const out: string[] = [];
  for (const art of artifacts ?? []) {
    if (!("app" in art)) continue;
    if (typeof art.target === "string" && art.target.endsWith(".app")) {
      out.push(art.target);
      continue;
    }
    const items = Array.isArray(art.app) ? art.app : [];
    for (const item of items) {
      if (typeof item === "string" && item.endsWith(".app")) {
        out.push(join("/Applications", basename(item)));
      }
    }
  }
  return out;
}

function isTruthyPlist(v: boolean | number | string | undefined): boolean {
  return v === true || v === 1 || v === "1" || v === "true";
}

export async function readBundle(appPath: string): Promise<BundleInfo | null> {
  const plistPath = join(appPath, "Contents/Info.plist");
  if (!existsSync(plistPath)) return null;
  const r = await capture("plutil", ["-convert", "json", "-o", "-", plistPath]);
  if (r.code !== 0) return null;
  let plist: InfoPlist;
  try {
    plist = JSON.parse(r.stdout) as InfoPlist;
  } catch {
    return null;
  }
  if (!plist.CFBundleExecutable) return null;
  const execPath = join(appPath, "Contents/MacOS", plist.CFBundleExecutable);
  let st;
  try {
    st = statSync(execPath);
  } catch {
    return null;
  }
  const version = plist.CFBundleShortVersionString || plist.CFBundleVersion || null;
  const name = plist.CFBundleDisplayName || plist.CFBundleName || basename(appPath, ".app");
  return {
    name,
    appPath,
    execPath,
    version,
    background: isTruthyPlist(plist.LSUIElement) || isTruthyPlist(plist.LSBackgroundOnly),
    ino: st.ino,
    ctimeMs: st.ctimeMs,
  };
}

async function runningProcesses(): Promise<Map<string, { pids: number[]; startedMs: number }>> {
  const r = await capture("ps", ["-ww", "-eo", "pid=,lstart=,comm="]);
  const map = new Map<string, { pids: number[]; startedMs: number }>();
  if (r.code !== 0) return map;
  for (const raw of r.stdout.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(\d+)\s+([A-Z][a-z]{2}\s+[A-Z][a-z]{2}\s+\d+\s+\d+:\d+:\d+\s+\d{4})\s+(.+)$/);
    if (!m) continue;
    const pid = Number(m[1]);
    const startedMs = Date.parse(m[2]);
    const comm = m[3].trim();
    if (!comm.includes(".app/Contents/MacOS/") || Number.isNaN(startedMs)) continue;
    const prev = map.get(comm);
    if (prev) {
      prev.pids.push(pid);
      prev.startedMs = Math.min(prev.startedMs, startedMs);
    } else {
      map.set(comm, { pids: [pid], startedMs });
    }
  }
  return map;
}

export async function runningCaskApps(): Promise<RunningCaskApp[]> {
  const [brew, procs] = await Promise.all([
    capture("brew", ["info", "--json=v2", "--cask", "--installed"]),
    runningProcesses(),
  ]);
  if (brew.code !== 0 || procs.size === 0) return [];
  let data: BrewCaskInfo;
  try {
    data = JSON.parse(brew.stdout) as BrewCaskInfo;
  } catch {
    return [];
  }
  const candidates: { token: string; appPath: string }[] = [];
  const seen = new Set<string>();
  for (const cask of data.casks ?? []) {
    for (const appPath of appTargets(cask.artifacts)) {
      if (seen.has(appPath)) continue;
      seen.add(appPath);
      candidates.push({ token: cask.token, appPath });
    }
  }
  const bundles = await Promise.all(
    candidates.map(async (c): Promise<RunningCaskApp | null> => {
      const info = await readBundle(c.appPath);
      if (!info) return null;
      const proc = procs.get(info.execPath);
      if (!proc) return null;
      return {
        token: c.token,
        pids: proc.pids,
        startedMs: proc.startedMs,
        name: info.name,
        appPath: info.appPath,
        execPath: info.execPath,
        version: info.version,
        background: info.background,
        ino: info.ino,
        ctimeMs: info.ctimeMs,
      };
    }),
  );
  return bundles.filter((b): b is RunningCaskApp => b !== null);
}

export async function staleCaskApps(apps?: RunningCaskApp[]): Promise<RunningCaskApp[]> {
  const running = apps ?? (await runningCaskApps());
  const checked = await Promise.all(
    running.map(async (app): Promise<RunningCaskApp | null> => {
      const lsof = await capture("lsof", ["-a", "-p", String(app.pids[0]), "-d", "txt", "-Fni"]);
      if (lsof.code === 0 && lsof.stdout.trim()) {
        const inodes = new Set<number>();
        for (const line of lsof.stdout.split("\n")) {
          if (line.startsWith("i")) {
            const n = Number(line.slice(1));
            if (!Number.isNaN(n)) inodes.add(n);
          }
        }
        if (inodes.size > 0) return inodes.has(app.ino) ? null : app;
      }
      if (app.ctimeMs > app.startedMs + 2000) return app;
      return null;
    }),
  );
  return checked.filter((a): a is RunningCaskApp => a !== null);
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export async function terminateApp(pids: number[], timeoutMs = 5000): Promise<boolean> {
  for (const pid of pids) {
    try {
      process.kill(pid, "SIGTERM");
    } catch {}
  }
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (pids.every((p) => !alive(p))) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return pids.every((p) => !alive(p));
}
