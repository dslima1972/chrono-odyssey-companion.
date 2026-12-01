import fs from "node:fs/promises";

const SHARD_SIZE = 10;
const OUTPUT_DIR = "data/build-planner-details";
const INDEX_PATH = "data/build-planner-details-index.json";
const sources = [
  { category: "weapon", manifest: "data/weapon-details-manifest.json" },
  { category: "accessory", manifest: "data/accessory-details-manifest.json" },
  { category: "armor", manifest: "data/armor-build-manifest.json", bySlot: true }
];

const ignored = new Set(["gearscore","chancepercentage","statvalue","statvalue1","value","amount","min","max","minvalue","maxvalue","requiredlevel","tier","weight","maxdurability","candoreinforce"]);
const primaryAliases = new Set(["attack","basicattack","basicatk","ataque","ataquebasico","physicaldefense","defensephysical","physicaldefence","defencephysical","physicalarmor","physicalarmour","defesafisica","magicdefense","magicaldefense","defensemagic","defensemagical","magicdefence","magicaldefence","defencemagic","defencemagical","magicarmor","magicalarmor","defesamagica"]);

function normalizeStatIdentity(value) {
  const key = String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const defenseWord = /(defense|defence|defesa|armor|armour|def)/.test(key);
  if ((defenseWord && /(physical|physic|physdef)/.test(key)) || key.includes("defesafisica")) return "physicaldefense";
  if ((defenseWord && /(magic|magical|mag|magdef)/.test(key)) || key.includes("defesamagica")) return "magicdefense";
  if (["attack","ataque","ataquebasico","basicattack","basicatk","attackpower","attackvalue"].includes(key)) return "attack";
  return key;
}
function hasValue(value) {
  if (value === null || value === undefined || value === "") return false;
  if (typeof value !== "object") return true;
  if (Array.isArray(value)) return value.some(hasValue);
  const levels = value.gearScore ?? value.levels ?? value.values;
  if (levels && typeof levels === "object") return Object.values(levels).some(hasValue);
  const direct = value.statValue ?? value.statValue1 ?? value.value ?? value.amount ?? value.baseValue ?? value.maxValue ?? value.minValue;
  return direct !== undefined && direct !== null && direct !== "" && hasValue(direct);
}
function collectStats(item) {
  const stats = new Set();
  const add = (key, raw) => {
    const statType = raw && typeof raw === "object" ? (raw.statType ?? raw.type ?? raw.key ?? key) : key;
    if (!statType || !hasValue(raw)) return;
    stats.add(normalizeStatIdentity(statType));
  };
  const raw = item?.itemStats?.stats;
  if (Array.isArray(raw)) raw.forEach(entry => add(entry?.statType ?? entry?.type ?? entry?.key ?? "Atributo", entry));
  else if (raw && typeof raw === "object") Object.entries(raw).forEach(([key, value]) => add(key, value));
  const walk = (node, keyHint = "", depth = 0) => {
    if (!node || depth > 7) return;
    if (Array.isArray(node)) { node.forEach(value => walk(value, keyHint, depth + 1)); return; }
    if (typeof node !== "object") { if (keyHint) add(keyHint, node); return; }
    const explicit = node.statType ?? node.type ?? node.key;
    const hasValueField = ["gearScore","levels","values","statValue","statValue1","value","amount"].some(key => Object.prototype.hasOwnProperty.call(node, key));
    if (explicit && hasValueField) { add(explicit, node); return; }
    if (keyHint && hasValueField) { add(keyHint, node); return; }
    for (const [key, value] of Object.entries(node)) {
      if (ignored.has(key.toLowerCase())) continue;
      walk(value, key, depth + 1);
    }
  };
  walk(item?.equipmentStats);
  walk(item?.itemStats?.equipmentStats);
  const scanPrimaryAliases = (node, depth = 0, seen = new Set()) => {
    if (!node || typeof node !== "object" || depth > 8 || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) { node.forEach(value => scanPrimaryAliases(value, depth + 1, seen)); return; }
    for (const [key, value] of Object.entries(node)) {
      if (primaryAliases.has(normalizeStatIdentity(key)) && hasValue(value)) stats.add(normalizeStatIdentity(key));
      if (value && typeof value === "object") scanPrimaryAliases(value, depth + 1, seen);
    }
  };
  scanPrimaryAliases(item);
  return [...stats].filter(Boolean).sort();
}
function normalizeId(value) { return String(value).replace(/^item-/, ""); }

async function readParts(parts) {
  const records = {};
  for (const name of parts) {
    const part = JSON.parse(await fs.readFile("data/" + name, "utf8"));
    Object.assign(records, part.items || {});
  }
  return records;
}
async function writeCategory(category, groups, index) {
  const categoryIndex = {};
  let shardNumber = 0;
  for (const [groupName, records] of Object.entries(groups)) {
    const entries = Object.entries(records).map(([id, record]) => [normalizeId(id), record]).sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true }));
    for (let offset = 0; offset < entries.length; offset += SHARD_SIZE) {
      const chunk = entries.slice(offset, offset + SHARD_SIZE);
      const shardName = category + "-" + (groupName === "all" ? "" : groupName + "-") + String(++shardNumber).padStart(3, "0") + ".json";
      const shardPath = OUTPUT_DIR + "/" + shardName;
      const items = Object.fromEntries(chunk);
      await fs.writeFile(shardPath, JSON.stringify({ category, group: groupName, items }));
      for (const [id, record] of chunk) {
        categoryIndex[id] = { stats: collectStats(record), shard: shardPath };
      }
    }
  }
  index.categories[category] = { itemCount: Object.keys(categoryIndex).length, items: categoryIndex };
}

await fs.rm(OUTPUT_DIR, { recursive: true, force: true });
await fs.mkdir(OUTPUT_DIR, { recursive: true });
const sourceDates = [];
const index = { source: "Questlog local detail manifests", version: 1, generatedAt: null, shardSize: SHARD_SIZE, categories: {} };

for (const source of sources) {
  const manifest = JSON.parse(await fs.readFile(source.manifest, "utf8"));
  if (manifest.generatedAt) sourceDates.push(manifest.generatedAt);
  const groups = {};
  if (source.bySlot) {
    for (const [slot, parts] of Object.entries(manifest.categories || {})) {
      if (!Array.isArray(parts) || !parts.length) continue;
      groups[slot] = await readParts(parts);
    }
  } else {
    if (!Array.isArray(manifest.parts) || !manifest.parts.length) throw new Error("Manifesto sem partes: " + source.manifest);
    groups.all = await readParts(manifest.parts);
  }
  await writeCategory(source.category, groups, index);
  console.log(source.category + ": " + index.categories[source.category].itemCount + " itens divididos em blocos de até " + SHARD_SIZE + ".");
}

index.generatedAt = sourceDates.sort().at(-1) || null;
const total = Object.values(index.categories).reduce((sum, category) => sum + category.itemCount, 0);
await fs.writeFile(INDEX_PATH, JSON.stringify(index));
console.log("Índice gravado: " + INDEX_PATH + " (" + total + " fichas; " + Object.values(index.categories).reduce((sum, category) => sum + Object.keys(category.items).length, 0) + " mapeamentos).");
