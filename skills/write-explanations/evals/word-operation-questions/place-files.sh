#!/usr/bin/env bash
set -euo pipefail
project="$(cd "$(dirname "$0")/../../../.." && pwd)"
(cd "$project" && tar --exclude=node_modules --exclude=skills -cf - * .github) | tar -xf -
grep -rlZ write-explanations . | xargs -0 sed -i '/write-explanations/d'
bun -e '
const path = "json/WDA_11800_Computer_Software_C.json";
const questions = JSON.parse(await Bun.file(path).text()).map(({ explanation, sources, ...question }) => question);
await Bun.write(path, JSON.stringify(questions, null, 2) + "\n");
'
bun run build:banks
