import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const outPath = "src/types/database.types.ts";
const output = execSync("npx supabase gen types typescript --local", {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
});

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, output.replace(/\r\n/g, "\n"), "utf8");
console.log(`Tipos generados en ${outPath}`);
