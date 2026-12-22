#!/usr/bin/env bash
set -euo pipefail
project="$(cd "$(dirname "$0")/../../../.." && pwd)"
(cd "$project" && tar --exclude=node_modules --exclude=skills -cf - * .github) | tar -xf -
grep -rlZ write-explanations . | xargs -0 sed -i '/write-explanations/d'
bun -e '
const path = "json/WDA_90006_Occupational_Safety.json";
const questions = JSON.parse(await Bun.file(path).text()).map(({ explanation, sources, ...question }) => question);
const seeded = questions.find(question => question.id === 23);
if (seeded.answer !== "D") throw new Error("第 23 題的正解不是 D，請重新設計這個案例");
seeded.answer = "C";
await Bun.write(path, JSON.stringify(questions, null, 2) + "\n");
'
bun run build:banks
