import { readFile, writeFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const input = process.argv[2];
if (!input) throw new Error("Supply a Capology wage snapshot JSON file.");
const {asOf, clubs} = JSON.parse(await readFile(input, "utf8"));
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || !clubs || !Object.keys(clubs).length) {
  throw new Error("The snapshot must have a date and at least one club.");
}

const market = await readFile(new URL("./market-values.js", import.meta.url), "utf8");
const {valuationClub, valuationKey} = runInNewContext(market + "\n({valuationClub, valuationKey})", {
  normalize: text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
});
const normalizedClubs = new Map();
for (const [club, {source, players}] of Object.entries(clubs)) {
  const url = new URL(source);
  if (url.protocol !== "https:" || !["capology.com", "www.capology.com", "fbref.com"].includes(url.hostname) ||
    !Array.isArray(players) || !players.length) {
    throw new Error("Missing Capology or Capology-attributed wage source for " + club);
  }
  const key = valuationClub(club);
  if (!key || normalizedClubs.has(key)) throw new Error("Duplicate or invalid club " + club);
  const wages = new Map();
  for (const [name, pounds] of players) {
    const id = valuationKey(name);
    if (!id || !Number.isSafeInteger(pounds) || pounds < 1 || pounds > 5_000_000) {
      throw new Error("Invalid gross weekly GBP amount for " + name);
    }
    if (wages.has(id) && wages.get(id) !== pounds) throw new Error("Ambiguous wage for " + name + " at " + club);
    wages.set(id, pounds);
  }
  normalizedClubs.set(key, {source, wages:Object.fromEntries([...wages].sort())});
}
const lines = [...normalizedClubs].sort().map(([club, data]) => "    " + JSON.stringify(club) + ": " + JSON.stringify(data));
const output = "// Gross base weekly wages in GBP, estimated by Capology. See ROSTERS.md.\n"
  + "const capologyWageSnapshot = {\n  asOf: " + JSON.stringify(asOf) + ",\n  clubs: {\n"
  + lines.join(",\n") + "\n  },\n};\n";
await writeFile(new URL("./scouting/wages.js", import.meta.url), output);
console.log("Updated Capology wage estimates for " + normalizedClubs.size + " clubs.");
