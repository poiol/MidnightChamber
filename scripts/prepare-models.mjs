import { spawnSync } from "node:child_process";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const characterNames = [
  "Amiya",
  "Kal'tsit",
  "Exusiai",
  "Texas",
  "Lappland",
  "Ch'en",
  "Surtr",
  "Skadi",
  "Eyjafjalla",
  "Angelina",
  "Suzuran",
  "Hoshiguma",
  "Saria",
  "Ifrit",
  "Nightingale",
  "Shining",
  "Nearl",
  "Mudrock",
  "W",
  "Specter",
  "Ling",
  "Nian",
  "Dusk",
  "Blaze",
  "Ines",
  "Rosa",
  "Goldenglow",
  "Muelsyse",
  "Fiammetta",
  "Shu",
  "Schwarz",
  "Ptilopsis",
];

const args = process.argv.slice(2);
const sourceIndex = args.indexOf("--source");
const sourceRoot = path.resolve(
  sourceIndex >= 0 ? args[sourceIndex + 1] : process.env.MIDNIGHT_ASSET_ROOT ?? "",
);
if (!sourceRoot || sourceRoot === process.cwd()) {
  throw new Error("Pass --source <character-pack-folder> or set MIDNIGHT_ASSET_ROOT.");
}

const projectRoot = process.cwd();
const modelDirectory = path.join(projectRoot, "public", "models");
const rosterPath = path.join(sourceRoot, "roster", "data", "roster.json");
const roster = JSON.parse(await readFile(rosterPath, "utf8"));
const selected = characterNames.map((name) => {
  const match = roster.records
    .filter((entry) => entry.nameEn === name && entry.form === entry.person)
    .sort((a, b) => a.key.localeCompare(b.key))[0];
  if (!match) throw new Error(`No base-form model was found for ${name}.`);
  return match;
});
if (new Set(selected.map((entry) => entry.person)).size !== characterNames.length) {
  throw new Error("The curated roster must contain 32 distinct characters.");
}

await mkdir(modelDirectory, { recursive: true });
await mkdir(path.join(projectRoot, "src", "data"), { recursive: true });
const cliPath = fileURLToPath(new URL("../node_modules/@gltf-transform/cli/bin/cli.js", import.meta.url));
let sourceBytes = 0;
let optimizedBytes = 0;
const records = [];

for (const entry of selected) {
  if (!/^models\/[a-zA-Z0-9_-]+\.glb$/.test(entry.glb)) {
    throw new Error(`Unexpected model path for ${entry.name}: ${entry.glb}`);
  }
  const input = path.join(sourceRoot, "showoff", entry.glb);
  const filename = path.basename(entry.glb);
  const output = path.join(modelDirectory, filename);
  const inputInfo = await stat(input);
  const result = spawnSync(
    process.execPath,
    [
      cliPath,
      "optimize",
      input,
      output,
      "--compress",
      "meshopt",
      "--texture-compress",
      "webp",
      "--texture-size",
      "1024",
    ],
    { stdio: "inherit", windowsHide: true },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Model optimization failed for ${entry.name}.`);

  const outputInfo = await stat(output);
  sourceBytes += inputInfo.size;
  optimizedBytes += outputInfo.size;
  records.push({
    ...entry,
    sourceGlb: entry.glb,
    model: `/models/${filename}`,
    sourceBytes: inputInfo.size,
    optimizedBytes: outputInfo.size,
  });
  console.log(`${entry.name} / ${entry.nameEn}: ${inputInfo.size} -> ${outputInfo.size} bytes`);
}

await writeFile(
  path.join(projectRoot, "src", "data", "characters.json"),
  `${JSON.stringify(records, null, 2)}\n`,
);
console.log(
  `\n${records.length} characters: ${(sourceBytes / 1024 / 1024).toFixed(2)} MiB -> ${(optimizedBytes / 1024 / 1024).toFixed(2)} MiB (${((1 - optimizedBytes / sourceBytes) * 100).toFixed(1)}% smaller).`,
);
