import { readFile, writeFile } from 'node:fs/promises';
import { MAX_LENGTH, applyDraft, createDraft, filledEntries, pageHasEvidence, pickDraft, reviewDraft } from './explanation-draft.js';
const jsonDir = new URL('../json/', import.meta.url);
const PAGE_TIMEOUT_MS = 20_000;
const GONE = [404, 410];
const [command, ...args] = process.argv.slice(2);
async function saveDraft(bank, draftPath, select) {
    const raw = JSON.parse(await readFile(new URL(bank, jsonDir), 'utf8'));
    const questions = select(raw);
    await writeFile(draftPath, `${JSON.stringify({ bank, questions }, null, 2)}\n`, { flag: 'wx' }).catch(error => {
        throw error.code === 'EEXIST' ? new Error(`${draftPath} 已經存在，請先寫回或刪除上一份草稿`) : error;
    });
    console.log(`已把 ${questions.length} 題寫到 ${draftPath}，這個題庫共有 ${raw.filter(question => !question.explanation).length} 題沒有解析。每則解析最多 ${MAX_LENGTH} 字`);
}
async function readPage(url) {
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(PAGE_TIMEOUT_MS) });
        return { missing: GONE.includes(response.status), status: response.status, html: response.ok ? await response.text() : '' };
    } catch {
        return { missing: true, html: '' };
    }
}
function describeEvidence({ status, html }, evidence) {
    if (!html) return `網站沒有回傳內容（HTTP ${status}），請人工開啟核對`;
    if (html.startsWith('%PDF')) return '這是 PDF，請人工開啟核對';
    return pageHasEvidence(html, evidence) ? '網頁中找得到' : '網頁中找不到，請人工開啟核對';
}
async function apply(draftPath) {
    const { bank, questions } = JSON.parse(await readFile(draftPath, 'utf8'));
    const bankPath = new URL(bank, jsonDir);
    const text = await readFile(bankPath, 'utf8');
    const entries = filledEntries(questions);
    const errors = reviewDraft(JSON.parse(text), entries);
    const urls = [...new Set(entries.flatMap(entry => (entry.sources ?? []).map(source => source.url)))].filter(url => URL.canParse(url));
    const pages = new Map(await Promise.all(urls.map(async url => [url, await readPage(url)])));
    pages.forEach((page, url) => page.missing && errors.push(`來源網頁打不開：${url}`));
    if (errors.length > 0) {
        errors.forEach(message => console.error(`錯誤：${message}`));
        console.error('題庫沒有變更');
        process.exitCode = 1;
        return;
    }
    await writeFile(bankPath, applyDraft(text, entries));
    entries.forEach(entry => {
        console.log(`\n第 ${entry.id} 題（${entry.answer}）${entry.question}\n${entry.explanation.trim()}`);
        entry.sources.forEach(({ url, evidence }) => {
            console.log(`- ${url}\n  摘錄：${evidence}（${describeEvidence(pages.get(url), evidence)}）`);
        });
    });
    console.log(`\n已寫入 ${entries.length} 題，${questions.length - entries.length} 題留空。接著執行 bun run build:banks`);
}
async function run() {
    if (command === 'todo' && (args.length === 3 || args.length === 4)) {
        const [bank, count, draftPath, afterId] = args;
        await saveDraft(bank, draftPath, raw => createDraft(raw, Number(count), afterId));
    } else if (command === 'pick' && args.length >= 3) {
        const [bank, draftPath, ...selectors] = args;
        await saveDraft(bank, draftPath, raw => pickDraft(raw, selectors));
    } else if (command === 'apply' && args.length === 1) {
        await apply(...args);
    } else {
        throw new Error(`用法：
  bun run explain todo <題庫檔名> <題數> <草稿檔> [從這一題之後開始]
  bun run explain pick <題庫檔名> <草稿檔> <題號或範圍，例如 12 或 02-13..02-18> [更多題號]
  bun run explain apply <草稿檔>`);
    }
}
await run().catch(error => {
    console.error(`錯誤：${error.message}`);
    process.exitCode = 1;
});
