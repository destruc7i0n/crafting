import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { $ } from "bun";

import { MinecraftVersion } from "@/data/types";

const mcmetaRepoUrl = "https://github.com/misode/mcmeta.git";

const mcmetaVersionOverrides: Partial<Record<MinecraftVersion, string>> = {
  [MinecraftVersion.V114]: "1.14.4", // cut sandstone slabs in #slabs
  [MinecraftVersion.V115]: "1.15.2",
  [MinecraftVersion.V116]: "1.16.5", // furnace recipe uses #stone_crafting_materials
  [MinecraftVersion.V117]: "1.17.1",
  [MinecraftVersion.V118]: "1.18.2",
  [MinecraftVersion.V119]: "1.19.4", // adds #axes, #swords etc
  [MinecraftVersion.V120]: "1.20.6", // scute -> turtle_scute, wolf armor
  [MinecraftVersion.V121]: "1.21.1",
  [MinecraftVersion.V1212]: "1.21.3",
  [MinecraftVersion.V1217]: "1.21.8",
  [MinecraftVersion.V1219]: "1.21.10",
  [MinecraftVersion.V261]: "26.1.2",
};

export function getMcmetaVersion(version: MinecraftVersion): string {
  return mcmetaVersionOverrides[version] ?? version;
}

export async function cloneMcmetaRepo(): Promise<string> {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "crafting-vanilla-data-"));
  const gitDir = path.join(tempDir, "mcmeta.git");

  console.log(`Cloning mcmeta into ${gitDir}`);

  try {
    await $`git clone --bare --filter=blob:none ${mcmetaRepoUrl} ${gitDir}`.quiet();
  } catch {
    await rm(tempDir, { recursive: true, force: true });
    throw new Error("Failed to clone mcmeta repo");
  }

  return gitDir;
}

export async function cleanupMcmetaRepo(gitDir: string): Promise<void> {
  console.log("Cleaning up temporary mcmeta clone");
  await rm(path.dirname(gitDir), { recursive: true, force: true });
}

export async function resolveMcmetaRef(gitDir: string, ref: string): Promise<string> {
  const candidates = [ref, `refs/heads/${ref}`, `refs/tags/${ref}`];

  for (const candidate of candidates) {
    try {
      const resolved = await $`git --git-dir=${gitDir} rev-parse --verify ${candidate}`.text();
      return resolved.trim();
    } catch {
      // Try the next candidate.
    }
  }

  throw new Error(`Could not resolve mcmeta ref ${ref}`);
}

export async function listMcmetaFiles(
  gitDir: string,
  ref: string,
  prefix: string,
): Promise<string[]> {
  const resolvedRef = await resolveMcmetaRef(gitDir, ref);
  const output =
    await $`git --git-dir=${gitDir} ls-tree -r --name-only ${resolvedRef} ${prefix}`.text();

  return output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.endsWith(".json"));
}

export async function exportMcmetaTree(
  gitDir: string,
  ref: string,
  prefix: string,
): Promise<string> {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "crafting-mcmeta-tree-"));
  const resolvedRef = await resolveMcmetaRef(gitDir, ref);

  try {
    await $`git --git-dir=${gitDir} archive --format=tar ${resolvedRef} ${prefix} | tar -xf - -C ${tempDir}`.quiet();
  } catch {
    await rm(tempDir, { recursive: true, force: true });
    throw new Error(`Failed to export mcmeta tree ${ref}:${prefix}`);
  }

  return tempDir;
}

export async function tryReadMcmetaJson<T>(
  gitDir: string,
  ref: string,
  filePath: string,
): Promise<T | undefined> {
  const resolvedRef = await resolveMcmetaRef(gitDir, ref);
  const result = await $`git --git-dir=${gitDir} show ${resolvedRef}:${filePath}`.quiet().nothrow();

  if (result.exitCode !== 0) {
    return undefined;
  }

  return JSON.parse(result.stdout.toString()) as T;
}

export async function getSummaryCommitForVersion(
  gitDir: string,
  version: string,
): Promise<string | null> {
  const escapedVersion = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const sha =
    await $`git --git-dir=${gitDir} log -1 --format=%H --grep=${`Update summary for ${escapedVersion}$`} summary`.text();

  return sha.trim() || null;
}
