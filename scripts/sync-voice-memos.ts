#!/usr/bin/env bun

import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const recordingsDirectory = join(
  homedir(),
  "Library/Group Containers/group.com.apple.VoiceMemos.shared/Recordings",
);
const outputDirectory = join(import.meta.dir, "..", "voices");
const syncWaitMilliseconds = 30_000;

async function run(command: string, args: string[]): Promise<void> {
  const process = Bun.spawn([command, ...args], {
    stdin: "ignore",
    stdout: "inherit",
    stderr: "inherit",
  });

  const exitCode = await process.exited;
  if (exitCode !== 0) {
    throw new Error(`${command} exited with status ${exitCode}`);
  }
}

function outputName(sourceName: string): string | undefined {
  const match = sourceName.match(
    /^(\d{4})(\d{2})(\d{2}) (\d{2})(\d{2})(\d{2})-[^.]+\.qta$/i,
  );

  if (!match) return undefined;

  const [, year, month, day, hour, minute, second] = match;
  // The source timestamp is local time from the recording device. Compact ISO
  // time avoids characters that are awkward in filenames.
  return `${year}-${month}-${day}T${hour}${minute}${second}.mp4`;
}

async function isVoiceMemosRunning(): Promise<boolean> {
  const process = Bun.spawn(["pgrep", "-x", "VoiceMemos"], {
    stdin: "ignore",
    stdout: "ignore",
    stderr: "ignore",
  });
  return (await process.exited) === 0;
}

async function quitVoiceMemos(): Promise<void> {
  if (!(await isVoiceMemosRunning())) return;

  const process = Bun.spawn([
    "osascript",
    "-e",
    'tell application id "com.apple.VoiceMemos" to quit',
  ], {
    stdin: "ignore",
    stdout: "ignore",
    stderr: "ignore",
  });
  await process.exited;

  // AppleScript sends a graceful quit request, but the app can take a moment
  // (or occasionally ignore it while syncing). Give it five seconds, then
  // terminate the app process without force-killing it.
  for (let attempt = 0; attempt < 20; attempt++) {
    if (!(await isVoiceMemosRunning())) return;
    await Bun.sleep(250);
  }

  const fallback = Bun.spawn(["pkill", "-TERM", "-x", "VoiceMemos"], {
    stdin: "ignore",
    stdout: "ignore",
    stderr: "ignore",
  });
  await fallback.exited;
}

let handlingSignal = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    if (handlingSignal) return;
    handlingSignal = true;

    void quitVoiceMemos().finally(() => {
      process.exit(signal === "SIGINT" ? 130 : 143);
    });
  });
}

async function main(): Promise<void> {
  if (!Bun.which("ffmpeg")) {
    throw new Error("ffmpeg is required but was not found in PATH");
  }

  await mkdir(outputDirectory, { recursive: true });

  console.log("Opening Voice Memos…");
  await run("open", ["-g", "-j", "-a", "VoiceMemos"]);

  try {
    console.log("Waiting 30 seconds for iCloud sync…");
    await Bun.sleep(syncWaitMilliseconds);

    const entries = await readdir(recordingsDirectory, { withFileTypes: true });
    const recordings = entries
      .filter((entry) => entry.isFile() && outputName(entry.name))
      .sort((left, right) => left.name.localeCompare(right.name));

    const sourceByOutput = new Map<string, string>();
    for (const recording of recordings) {
      const normalizedName = outputName(recording.name)!;
      const previousSource = sourceByOutput.get(normalizedName);
      if (previousSource) {
        throw new Error(
          `Cannot remove IDs: ${previousSource} and ${recording.name} have the same timestamp`,
        );
      }
      sourceByOutput.set(normalizedName, recording.name);
    }

    if (recordings.length === 0) {
      console.log("No Voice Memos recordings found.");
      return;
    }

    let converted = 0;
    let skipped = 0;

    for (const recording of recordings) {
      const normalizedName = outputName(recording.name)!;
      const source = join(recordingsDirectory, recording.name);
      const destination = join(outputDirectory, normalizedName);

      if (await Bun.file(destination).exists()) {
        console.log(`Skipping existing ${normalizedName}`);
        skipped++;
        continue;
      }

      const temporaryDestination = join(
        outputDirectory,
        `.${normalizedName}.${process.pid}.tmp.mp4`,
      );

      console.log(`Converting ${recording.name} -> ${normalizedName}`);
      try {
        await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-nostdin",
          "-y",
          "-i",
          source,
          "-map",
          "0:a:0",
          "-c:a",
          "copy",
          "-movflags",
          "+faststart",
          temporaryDestination,
        ]);
        await rename(temporaryDestination, destination);
        converted++;
      } finally {
        await rm(temporaryDestination, { force: true });
      }
    }

    console.log(
      `Done: ${converted} converted, ${skipped} already present in ${outputDirectory}`,
    );
  } finally {
    console.log("Closing Voice Memos…");
    await quitVoiceMemos();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Voice Memos sync failed: ${message}`);
  process.exitCode = 1;
});
