import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const commitMsgPath =
  process.argv[2] || path.resolve(process.cwd(), ".git/COMMIT_EDITMSG");

let commitMsg = "";
try {
  commitMsg = fs.readFileSync(commitMsgPath, "utf8").trim();
} catch (error) {
  console.error("Failed to read commit message file:", error);
  process.exit(1);
}

const pattern =
  /^(\w+) - (build|fix|refactor|revert|pull|style|test|translation|security|changeset|config) - (.+) - (v\d+(?:\.\d+)*)$/;

const currentMatch = commitMsg.match(pattern);
if (!currentMatch) {
  console.error("Invalid commit type or format.");
  console.error(
    "Format should be: branch - subject (must be from [build|fix|refactor|revert|pull|style|test|translation|security|changeset|config]) - description - version",
  );
  process.exit(1);
}

const version = currentMatch[4];

// Get the last commit message
let lastCommitMsg = "";
try {
  lastCommitMsg = execSync("git log -1 --pretty=%B", {
    encoding: "utf8",
  }).trim();
} catch (error) {
  console.warn("Could not read previous commit message:", error);
  process.exit(0);
}

if (lastCommitMsg) {
  const lastCommitMatch = lastCommitMsg.match(pattern);
  if (lastCommitMatch) {
    const lastVersion = lastCommitMatch[4];
    if (version === lastVersion) {
      console.error("Version must be different from the previous commit.");
      process.exit(1);
    }
  }
}

process.exit(0);