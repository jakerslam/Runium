import { readFileSync } from "node:fs";
import { isExcludedCommit, validateConventionalCommit } from "./conventional-commit.mjs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/check-commit-message.mjs <message-file>");
  process.exit(2);
}

try {
  // Git may append commented status lines to the message.
  const message = readFileSync(file, "utf8").split(/\r?\n/).filter(line => !line.startsWith("#")).join("\n").trim();
  if (!isExcludedCommit({ message })) {
    const result = validateConventionalCommit(message);
    if (!result.ok) {
      console.error(result.error);
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(`Unable to validate commit message: ${error.message}`);
  process.exitCode = 1;
}
