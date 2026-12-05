// Makes the files that hold a copy's own settings from their examples, where
// they are missing. They are not committed, and nothing runs without them.
import { copyFileSync, existsSync } from "node:fs";

for (const [example, file] of [
  ["wrangler.example.jsonc", "wrangler.jsonc"],
  [".dev.vars.example", ".dev.vars"],
]) {
  if (!existsSync(file)) {
    copyFileSync(example, file);
    console.log(`Made ${file} from ${example}`);
  }
}
