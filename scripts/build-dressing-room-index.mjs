import fs from "node:fs";
import path from "node:path";

const armorData = JSON.parse(fs.readFileSync("data/armor-export.json", "utf8"));
const armors = Array.isArray(armorData.items) ? armorData.items : [];
const imageDirectory = "assets/images/dressing-room/sets";
const outputPath = "data/dressing-room-sets.json";
const rarityByGrade = { 0: "Comum", 1: "Incomum", 2: "Raro", 3: "Épico", 4: "Lendário" };
const imageExtensions = new Set([".webp", ".png", ".jpg", ".jpeg"]);
const IMAGE_ALIASES = { "ancient-guardian-plate": ["guardian-plate", "ancient-guardian-plate"] };
const ARMOR_SET_SLOTS = new Set(["head", "chest", "hands", "legs", "feet"]);
const ARMOR_SET_SUFFIXES = {
  head: /\s+(?:(?:masked|horned|skull|feathered|witch|wreath|full|great|leather|verdant|ebony|arming)\s+)*(?:masked coif|coif|helm|helmet|hat|hood|cap|beret|circlet|hornhelm|skull cap|arming cap|headpiece|headgear|crown)$/i,
  chest: /\s+(?:upper garment|combat suit|chain mail|armor|armour|brigandine|tunic|robe|cuirass|chestpiece|vest|jacket|mail)$/i,
  hands: /\s+(?:bracers?|armguards?|gauntlets?|gloves?|vambraces?|handguards?)$/i,
  legs: /\s+(?:bases leggings|leg guards|leggings?|legguards?|pants|trousers|breeches|bases|kilt|greaves|legwear)$/i,
  feet: /\s+(?:boots|shoes|footwear)$/i
};

function armorSetBase(item) {
  const original = String(item?.name || "").replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!original || /^Ragged\b/i.test(original)) return "";
  const pattern = ARMOR_SET_SUFFIXES[String(item?.subCategory || "").toLowerCase()];
  if (!pattern) return "";
  const base = original.replace(pattern, "").replace(/[\s:–—-]+$/, "").trim();
  return base && base !== original ? base : "";
}

function armorSetGroupKey(item) {
  if (!ARMOR_SET_SLOTS.has(String(item?.subCategory || "").toLowerCase())) return "";
  const id = String(item?.id || item?.compoundId || "").replace(/^item-/, "");
  if (/^112\d{5}$/.test(id)) return "questlog:" + id.slice(0, 4) + id.slice(5);
  if (/^3\d{4}$/.test(id) && /^Elite Rodinian\b/.test(String(item?.name || ""))) return "elite:" + id.slice(0, 2);
  const base = armorSetBase(item);
  return base ? "name:" + base.toLocaleLowerCase("en-US") : "";
}

function armorSetGroupLabel(key, items) {
  if (key.startsWith("elite:")) {
    const idPrefix = key.slice(-2);
    const material = items.map(item => String(item.name || "").match(/^Elite Rodinian\s+(Plate|Leather)\b/i)?.[1]).find(Boolean) || "";
    return "Elite Rodinian" + (material ? " " + material : "") + " · Variante " + idPrefix;
  }
  const counts = new Map();
  items.map(armorSetBase).filter(Boolean).forEach(base => counts.set(base, (counts.get(base) || 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0]?.[0] || String(items[0]?.name || "Conjunto");
}

function slugify(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function rarityFor(items) {
  const grade = Number(items[0]?.grade);
  return rarityByGrade[grade] || "Comum";
}

function findImage(label, imageFiles) {
  const expected = [...new Set([...(IMAGE_ALIASES[slugify(label)] || []), slugify(label)])];
  const match = imageFiles.find(file =>
    imageExtensions.has(path.extname(file).toLowerCase()) &&
    expected.includes(path.basename(file, path.extname(file)).toLowerCase())
  );
  return match ? "./" + path.posix.join(imageDirectory, match) : null;
}

// Usa o mesmo agrupamento da página Armaduras: categorias, sufixos e IDs Questlog.
const grouped = new Map();
for (const item of armors) {
  const key = armorSetGroupKey(item);
  if (!key) continue;
  if (!grouped.has(key)) grouped.set(key, []);
  grouped.get(key).push(item);
}

const allGroups = [...grouped.entries()].map(([key, items]) => ({
  key,
  label: armorSetGroupLabel(key, items),
  items
}));

// Repete a desambiguação de nomes usada pela página Armaduras.
const labelCounts = new Map();
allGroups.forEach(group => labelCounts.set(group.label, (labelCounts.get(group.label) || 0) + 1));
allGroups.forEach(group => {
  if (labelCounts.get(group.label) > 1 && !group.key.startsWith("elite:")) {
    group.label += " · " + group.key.slice(-3);
  }
});

const imageFiles = fs.existsSync(imageDirectory) ? fs.readdirSync(imageDirectory) : [];
const sets = allGroups
  .filter(group => group.items.length >= 5)
  .map(group => ({
    id: slugify(group.label),
    name: group.label,
    rarity: rarityFor(group.items),
    src: findImage(group.label, imageFiles),
    itemIds: group.items.map(item => String(item.id || item.compoundId || "").replace(/^item-/, "")),
    pieceCount: group.items.length
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

const output = {
  source: "armor-export.json — mesmo agrupamento da página Armaduras",
  generatedAtBuild: true,
  minimumPieces: 5,
  totalSets: sets.length,
  rarityCounts: sets.reduce((counts, set) => {
    counts[set.rarity] = (counts[set.rarity] || 0) + 1;
    return counts;
  }, {}),
  sets
};

fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + "\n");
console.log("Provador: " + sets.length + " conjuntos com 5 peças ou mais; " +
  sets.filter(set => set.src).length + " com imagem e " +
  sets.filter(set => !set.src).length + " sem imagem.");
console.log("Raridades: " + JSON.stringify(output.rarityCounts));
