import fs from "node:fs";
import path from "node:path";

const armorData = JSON.parse(fs.readFileSync("data/armor-export.json", "utf8"));
const armorItems = Array.isArray(armorData.items) ? armorData.items : [];
const byId = new Map(armorItems.map(item => [String(item.id), item]));
const imageDirectory = "assets/images/dressing-room/sets";
const outputPath = "data/dressing-room-sets.json";
const rarityByGrade = { 0: "Comum", 1: "Incomum", 2: "Raro", 3: "Épico", 4: "Lendário" };
const imageExtensions = [".webp", ".png", ".jpg", ".jpeg"];

const families = [
  { prefix: "1125", names: ["Guerillas", "Sharpshooter", "Shadowserpent", "Forerunner", "Darkwing", "Shadowdrake", "Crimson Warlock", "Bluescale", "Azure Wing", "Arcane Keeper Velvet"] },
  { prefix: "1126", names: ["White Wolf", "Ichnus Hunter", "Black Rock", "Vanquisher", "Nightstalker", "Tarnished Dragonknight", "White Tiger", "Scorpion", "Lamia Slayer", "Crimson Scorpion"] },
  { prefix: "1127", names: ["Crescent", "Punisher", "Arbiter Plate", "Dark Mane", "Guardian Plate", "Fallen Knight", "Frontier Defender", "Crimson Chain", "Golden Defender Plate", "Golden Scale"] }
];

const specialSets = [
  { name: "Ancestral", itemIds: ["11671203", "11672203", "11673201", "11674201", "11675201", "11677204"] },
  { name: "Stone Giant", itemIds: ["11671202", "11672202", "11655202"] },
  { name: "Frontier", itemIds: ["11671204", "11672204", "11673202", "11674202", "11675202", "11677205"] },
  { name: "Ferredoom", itemIds: ["11671301", "11654301", "11663301"] },
  { name: "Giant Spider", itemIds: ["11651201", "11663201", "11664201"] },
  { name: "Giant Scorpion", itemIds: ["11661304", "11673304", "11674304"] },
  { name: "Gran Karif", itemIds: ["11651303", "11662303", "11675303"] },
  { name: "Phantom", itemIds: ["11652302", "11653302", "11665302"] }
];

const idOverrides = {
  "Arbiter Plate": "arbiter-plate",
  "Arcane Keeper Velvet": "arcane-keeper-velvet",
  "Guardian Plate": "guardian-plate",
  "Golden Defender Plate": "golden-defender-plate"
};
const imageAliases = {
  "arbiter-plate": ["arbiter-plate"],
  "arcane-keeper-velvet": ["arcane-keeper-velvet"],
  "guardian-plate": ["guardian-plate"],
  "golden-defender-plate": ["golden-defender-plate"]
};

function slugify(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function rarityFor(items) {
  const counts = new Map();
  for (const item of items) {
    const grade = Number(item.grade);
    counts.set(grade, (counts.get(grade) || 0) + 1);
  }
  const grade = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0];
  return rarityByGrade[grade] || "Comum";
}
function findImage(id, name) {
  const candidates = [...new Set([...(imageAliases[id] || []), id, slugify(name)])];
  for (const candidate of candidates) {
    for (const extension of imageExtensions) {
      const relative = path.posix.join(imageDirectory, candidate + extension);
      if (fs.existsSync(relative)) return "./" + relative;
    }
  }
  return null;
}

const sets = [];
for (const family of families) {
  family.names.forEach((name, index) => {
    const suffix = String(index + 1).padStart(2, "0");
    const itemIds = [];
    for (const slot of ["1", "2", "3", "4", "5"]) {
      const itemId = family.prefix + slot + "5" + suffix;
      if (byId.has(itemId)) itemIds.push(itemId);
    }
    if (itemIds.length < 3) return;
    const id = idOverrides[name] || slugify(name);
    const items = itemIds.map(itemId => byId.get(itemId));
    sets.push({ id, name, rarity: rarityFor(items), src: findImage(id, name), itemIds });
  });
}

for (const special of specialSets) {
  const itemIds = special.itemIds.filter(itemId => byId.has(itemId));
  if (itemIds.length < 3) continue;
  const id = slugify(special.name);
  const items = itemIds.map(itemId => byId.get(itemId));
  sets.push({ id, name: special.name, rarity: rarityFor(items), src: findImage(id, special.name), itemIds });
}

sets.sort((a, b) => a.name.localeCompare(b.name, "en"));
const output = {
  source: "armor-export.json + dressing-room/sets",
  generatedAtBuild: true,
  totalSets: sets.length,
  sets
};
fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + "\n");
console.log("Provador: " + sets.length + " conjuntos gerados; " +
  sets.filter(set => set.src).length + " com imagem e " +
  sets.filter(set => !set.src).length + " sem imagem.");
