import { readFile, writeFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist@5.4.149/legacy/build/pdf.mjs';
import { normalizeQuestions } from '../js/bank.js';
import { compareQuestions, newestOfficial, officialQuery, parseOfficialText } from './official-bank.js';
const jsonDir = new URL('../json/', import.meta.url);
const reviewedPath = new URL('./official-reviewed.json', import.meta.url);
const site = 'https://owinform.wdasec.gov.tw/ExamNet/';
const accept = process.argv.includes('--accept');
const reviewed = JSON.parse(await readFile(reviewedPath, 'utf8'));
const catalog = JSON.parse(await readFile(new URL('banks.json', jsonDir), 'utf8'));
const [year, month, day] = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' }).split('-');
const today = `${year - 1911}${month}${day}`;
async function request(path, options) {
    const response = await fetch(new URL(path, site), options);
    if (!response.ok) throw new Error(`官方網站回應 HTTP ${response.status}：${path}`);
    return response;
}
async function listPdfs({ profession, level }) {
    const response = await request('inc/ExtAjaxFgetList.ashx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        body: JSON.stringify({ sPLACRTDAY: today, sPROFID: profession, sMYLEVEL: level })
    });
    const { Jsondt: rows } = await response.json();
    const files = rows
        .filter(row => row.PROFID === profession && row.PLAFILETYPE === '1' && row.PLAFILE.endsWith('.pdf'))
        .map(row => row.PLAFILE);
    if (files.length === 0) throw new Error(`官方網站查不到 ${profession} 的學科參考資料`);
    return files;
}
async function readPdf(file) {
    const response = await request(`owInform/DLowFile/${file}`);
    const pdf = await getDocument({ data: new Uint8Array(await response.arrayBuffer()), verbosity: 0 }).promise;
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number++) {
        const { items } = await (await pdf.getPage(number)).getTextContent();
        pages.push(items.map(item => item.str + (item.hasEOL ? '\n' : '')).join(''));
    }
    return { file, ...parseOfficialText(pages.join('\f')) };
}
function plain(question) {
    return [question.question, ...question.options].join('｜').replace(/\s+/g, ' ');
}
function report(label, pairs, detail) {
    if (pairs.length > 0) console.log(`  ${label}（${pairs.length} 題）：${pairs.map(detail).join('、')}`);
}
let outdated = 0;
for (const bank of catalog.banks) {
    const query = officialQuery(bank.file);
    if (!query) continue;
    const official = newestOfficial(await Promise.all((await listPdfs(query)).map(readPdf)));
    const { questions } = normalizeQuestions(JSON.parse(await readFile(new URL(bank.file, jsonDir), 'utf8')));
    const { added, removed, moved, answer, text } = compareQuestions(official.questions, questions);
    const last = reviewed[bank.file];
    const sameVersion = last?.version === official.version;
    const unseenText = text.filter(({ question }) => !sameVersion || !last.text.includes(question.id));
    const wrongDate = !bank.title.includes(official.effective);
    const contentChanged = [added, removed, moved, answer].some(pairs => pairs.length > 0) || wrongDate;
    if (accept && !contentChanged) {
        reviewed[bank.file] = { version: official.version, text: text.map(({ question }) => question.id) };
    } else if (contentChanged || unseenText.length > 0 || !sameVersion) {
        outdated++;
        console.log(`${bank.shortTitle}（${bank.file}）需要核對，官方檔案是 ${official.file}`);
        if (!sameVersion) console.log(`  版次：${last?.version ?? '尚未核對'} → ${official.version}`);
        if (wrongDate) console.log(`  適用日期：官方為 ${official.effective} 起，題庫標題是「${bank.title}」`);
        report('官方新增', added, ({ question }) => question.id);
        report('官方刪除', removed, ({ own }) => own.id);
        report('題號改變', moved, ({ question, own }) => `${own.id} → ${question.id}`);
        report('答案不同', answer, ({ question, own }) => `${question.id}（官方 ${question.answer}，題庫 ${own.answer}）`);
        report('文字不同', unseenText, ({ question }) => question.id);
        unseenText.forEach(({ question, own }) => console.log(`    ${question.id}\n      官方：${plain(question)}\n      題庫：${plain(own)}`));
        continue;
    }
    console.log(`${bank.shortTitle}：${official.questions.length} 題與官方 ${official.version} 一致`);
}
if (accept) await writeFile(reviewedPath, `${JSON.stringify(reviewed, null, 2)}\n`);
if (outdated > 0) {
    console.error(`${outdated} 套題庫需要核對；確認文字差異可以接受後，執行 bun run check:official --accept 記錄版次`);
    process.exitCode = 1;
}
