import { spawn, spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readlinkSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";

export const HOME = homedir();
export const REPO = join(HOME, "System/config");
export const REPO_CONFIG = join(REPO, "programs/mise/config.toml");
export const LIVE_CONFIG = join(HOME, ".config/mise/config.toml");

export interface Opts {
  json: boolean;
  dryRun: boolean;
  yes: boolean;
  verbose: boolean;
}

const color = !process.env.NO_COLOR && !process.argv.includes("--no-color") && process.stdout.isTTY === true;
const ansi = (code: string) => (s: string) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
export const bold = ansi("1");
export const dim = ansi("2");
export const accent = ansi(process.env.COLORTERM === "truecolor" ? "38;2;214;96;24" : "38;5;166");
export const red = ansi("31");

export const OK = "✓";
export const WARN = "●";
export const FAIL = "✗";

export function pad(s: string, n: number): string {
  const len = s.replace(/\x1b\[[0-9;]*m/g, "").length;
  return len >= n ? s : s + " ".repeat(n - len);
}

export function info(s: string): void {
  process.stderr.write(s + "\n");
}

const JSON_MODE = process.argv.includes("--json");

export function fail(message: string, code = 1): never {
  if (JSON_MODE) process.stdout.write(JSON.stringify({ ok: false, error: message, exit: code }) + "\n");
  info(`${red(FAIL)} ${message}`);
  process.exit(code);
}

export function linked(): boolean {
  try {
    return lstatSync(LIVE_CONFIG).isSymbolicLink() && readlinkSync(LIVE_CONFIG) === REPO_CONFIG;
  } catch {
    return false;
  }
}

let childEnv: Record<string, string> | null = null;

export function env(): Record<string, string> {
  if (childEnv) return childEnv;
  const base: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined) base[k] = v;
  const path = (base.PATH ?? "/usr/bin:/bin:/usr/sbin:/sbin").split(":");
  for (const dir of ["/opt/homebrew/bin", "/opt/homebrew/sbin", join(HOME, ".local/bin")]) if (!path.includes(dir)) path.push(dir);
  base.PATH = path.join(":");
  base.HOMEBREW_NO_ENV_HINTS = "1";
  if (!base.GITHUB_TOKEN && !base.MISE_GITHUB_TOKEN && which("gh")) {
    const r = spawnSync("gh", ["auth", "token"], { encoding: "utf8", env: base });
    const token = (r.stdout ?? "").trim();
    if (r.status === 0 && token) base.GITHUB_TOKEN = token;
  }
  childEnv = base;
  return base;
}

export function which(bin: string): string | null {
  const path = (process.env.PATH ?? "").split(":");
  for (const dir of ["/opt/homebrew/bin", join(HOME, ".local/bin"), ...path]) {
    if (dir && existsSync(join(dir, bin))) return join(dir, bin);
  }
  return null;
}

export interface Result {
  code: number;
  stdout: string;
  stderr: string;
}

export function capture(cmd: string, args: string[], cwd = HOME): Promise<Result> {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    const child = spawn(cmd, args, { cwd, env: env(), stdio: ["ignore", "pipe", "pipe"] });
    child.stdout?.on("data", (d: Buffer) => (stdout += d.toString()));
    child.stderr?.on("data", (d: Buffer) => (stderr += d.toString()));
    child.on("error", (e: Error) => resolve({ code: 127, stdout, stderr: stderr + e.message }));
    child.on("close", (code: number | null) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}

export function show(argv: string[]): string {
  return argv.map((a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`)).join(" ");
}

export function run(argv: string[], opts: Opts, extraEnv: Record<string, string> = {}): number {
  info(dim(`→ ${show(argv)}`));
  const e = { ...env(), ...extraEnv };
  if (!opts.json) return spawnSync(argv[0], argv.slice(1), { cwd: HOME, env: e, stdio: "inherit" }).status ?? 1;
  const r = spawnSync(argv[0], argv.slice(1), { cwd: HOME, env: e, stdio: ["inherit", "pipe", "inherit"], encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (r.stdout) process.stderr.write(r.stdout);
  return r.status ?? 1;
}

export function mise(...args: string[]): string[] {
  return ["mise", "-C", HOME, ...args];
}

export async function confirm(question: string, opts: Opts): Promise<boolean> {
  if (opts.yes) return true;
  if (!process.stdin.isTTY) fail("needs confirmation, pass --yes to run without a prompt", 2);
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  const answer = await rl.question(`${accent("?")} ${question} ${dim("[y/N]")} `);
  rl.close();
  if (!/^y(es)?$/i.test(answer.trim())) fail("cancelled", 1);
  return true;
}

export function emit(value: unknown): void {
  process.stdout.write(JSON.stringify(value, null, 2) + "\n");
}

export function configPath(): string {
  return existsSync(REPO_CONFIG) ? REPO_CONFIG : realpathSync(LIVE_CONFIG);
}

export interface Entry {
  key: string;
  kind: "tool" | "brew" | "cask";
  line: number;
  name: string;
}

export function readEntries(): Entry[] {
  const lines = readFileSync(configPath(), "utf8").split("\n");
  const entries: Entry[] = [];
  let section = "";
  lines.forEach((raw, i) => {
    const line = raw.trim();
    const header = line.match(/^\[([^\]]+)\]\s*(#.*)?$/);
    if (header) {
      section = header[1];
      const table = section.match(/^tools\.(?:"(.+)"|([\w-]+))$/);
      if (table) {
        const key = table[1] ?? table[2];
        entries.push({ key, kind: "tool", line: i, name: shortName(key) });
      }
      return;
    }
    const kv = line.match(/^(?:"([^"]+)"|([\w-]+))\s*=/);
    if (!kv) return;
    const key = kv[1] ?? kv[2];
    if (section === "tools") entries.push({ key, kind: "tool", line: i, name: shortName(key) });
    if (section === "bootstrap.packages") {
      if (key.startsWith("brew-cask:")) entries.push({ key, kind: "cask", line: i, name: shortName(key) });
      else if (key.startsWith("brew:")) entries.push({ key, kind: "brew", line: i, name: shortName(key) });
    }
  });
  return entries;
}

export function shortName(key: string): string {
  const bare = key.replace(/^[\w-]+:/, "");
  return bare.split("/").pop() ?? bare;
}

const SELF_UPDATING_CASKS = new Set(["t3-code", "rex-app", "rex", "ardia"]);

export function isSelfUpdating(name: string): boolean {
  const base = shortName(name).replace(/@.*/, "").toLowerCase();
  return SELF_UPDATING_CASKS.has(base);
}

export function channelOf(key: string): string | null {
  const name = shortName(key);
  const at = name.indexOf("@");
  return at > 0 ? name.slice(at + 1) : null;
}

export function match(query: string, entries: Entry[], fuzzy = true): Entry[] {
  const q = query.toLowerCase().replace(/^cask:/, "brew-cask:");
  const tiers: ((e: Entry) => boolean)[] = [
    (e) => e.key.toLowerCase() === q,
    (e) => e.key.replace(/^[\w-]+:/, "").toLowerCase() === q,
    (e) => e.name.toLowerCase() === q,
    (e) => e.name.replace(/@.*/, "").toLowerCase() === q,
    (e) => fuzzy && e.key.toLowerCase().includes(q),
  ];
  for (const t of tiers) {
    const hits = entries.filter(t);
    if (hits.length) return hits;
  }
  return [];
}

export function removeLine(line: number): void {
  const file = configPath();
  const lines = readFileSync(file, "utf8").split("\n");
  lines.splice(line, 1);
  writeFileSync(file, lines.join("\n"));
}
