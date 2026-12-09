import fs from "node:fs/promises";

const categories = [
  ["weapon", "data/weapon-details-manifest.json", "data/weapon-details-index.json"],
  ["armor", "data/armor-details-manifest.json", "data/armor-details-index.json"],
  ["accessory", "data/accessory-details-manifest.json", "data/accessory-details-index.json"]
];

for (const [category, manifestPath, outputPath] of categories) {
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  if (!Array.isArray(manifest.parts) || !manifest.parts.length) throw new Error("Manifesto sem partes: " + manifestPath);
  const items = {};
  for (const partName of manifest.parts) {
    const part = JSON.parse(await fs.readFile("data/" + partName, "utf8"));
    for (const id of Object.keys(part.items || {})) items[String(id).replace(/^item-/, "")] = partName;
  }
  const output = { source: "Questlog item details", category, generatedAt: new Date().toISOString(), itemCount: Object.keys(items).length, items };
  await fs.writeFile(outputPath, JSON.stringify(output));
  console.log(category + ": " + output.itemCount + " itens indexados em " + outputPath);
}
