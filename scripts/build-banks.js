
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { normalizeQuestions, summarizeQuestions } from '../js/bank.js';
import { validateCatalog } from '../js/catalog.js';
import { lintQuestions } from './bank-lint.js';
const jsonDir = fileURLToPath(new URL('../json/', import.meta.url));
const catalogPath = join(jsonDir, 'banks.json');
const checkOnly = process.argv.includes('--check');
const catalogText = await readFile(catalogPath, 'utf8');
const catalog = JSON.parse(catalogText);
const imageFiles = new Set(await readdir(join(jsonDir, 'images')));
const errors = [];
const warnings = [];
for (const bank of catalog.banks) {
    const raw = JSON.parse(await readFile(join(jsonDir, bank.file), 'utf8'));
    const { questions, warnings: skipped } = normalizeQuestions(raw);
    const lint = lintQuestions(questions);
    [...skipped, ...lint.errors].forEach(message => errors.push(`${bank.file}：${message}`));
    questions
        .flatMap(({ image, optionImages = [] }) => [...(image ? [image.file] : []), ...optionImages])
        .filter(file => !imageFiles.has(file))
        .forEach(file => errors.push(`${bank.file}：找不到圖檔 images/${file}`));
    lint.warnings.forEach(message => warnings.push(`${bank.file}：${message}`));
    const { questionCount, typeCounts, explanationCount } = summarizeQuestions(questions);
    Object.assign(bank, { questionCount, typeCounts, explanationCount });
}
const listed = new Set(catalog.banks.map(bank => bank.file));
const unlisted = (await readdir(jsonDir)).filter(file => file.endsWith('.json') && file !== 'banks.json' && !listed.has(file));
unlisted.forEach(file => warnings.push(`${file}：尚未加入 banks.json，網站不會載入這個題庫`));
validateCatalog(catalog);
const nextText = `${JSON.stringify(catalog, null, 2)}\n`;
warnings.forEach(message => console.warn(`警告：${message}`));
errors.forEach(message => console.error(`錯誤：${message}`));
if (checkOnly) {
    if (JSON.stringify(catalog) !== JSON.stringify(JSON.parse(catalogText))) {
        console.error('banks.json 的統計已過期，請執行 bun run build:banks');
        process.exitCode = 1;
    } else {
        console.log(`banks.json 的統計與 ${catalog.banks.length} 個題庫一致`);
    }
} else {
    await writeFile(catalogPath, nextText);
    console.log(`已更新 banks.json（${catalog.banks.length} 個題庫）`);
}
if (errors.length > 0) {
    console.error(`題庫有 ${errors.length} 項錯誤，修正後才能部署`);
    process.exitCode = 1;
}
