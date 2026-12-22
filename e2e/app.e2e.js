import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';
import { normalizeQuestions, optionLetter } from '../js/bank.js';
const SAMPLE_SIZE = 10;
const CARD_RANGE = 50;
const WEBKIT_SELECT_NOISE = 'Refused to apply a stylesheet';
const PHONE = { width: 375, height: 812 };
const jsonDir = new URL('../json/', import.meta.url);
const { banks } = readJson('banks.json');
const explainedBank = banks.find(bank => bank.explanationCount === bank.questionCount && bank.typeCounts.saq === 0);
const richBank = banks.find(bank => bank.typeCounts.multiple > 0 && readQuestions(bank).some(question => question.image));
function readJson(file) {
    return JSON.parse(readFileSync(new URL(file, jsonDir), 'utf8'));
}
function readQuestions(bank) {
    return normalizeQuestions(readJson(bank.file)).questions;
}
function correctOptions(question) {
    return question.options.filter((_, index) => question.answer.includes(optionLetter(index)));
}
const test = base.extend({
    page: async ({ page, browserName }, use) => {
        const errors = [];
        const isNoise = text => browserName === 'webkit' && text.startsWith(WEBKIT_SELECT_NOISE);
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', message => message.type() === 'error' && !isNoise(message.text()) && errors.push(message.text()));
        await use(page);
        expect(errors, '頁面不應出現錯誤').toEqual([]);
    }
});
function choice(page, role, name) {
    return page.locator('label').filter({ has: page.getByRole(role, { name, exact: typeof name === 'string' }) });
}
function article(page) {
    return page.getByRole('article');
}
function option(page, text) {
    return article(page).locator('label').filter({ has: page.getByText(text, { exact: true }) });
}
async function openBank(page, bank) {
    await page.goto(`./?bank=${encodeURIComponent(bank.file)}`);
    await expect(page.getByRole('button', { name: /^開始/ })).toBeVisible();
}
async function start(page, { mode, count }) {
    await choice(page, 'radio', mode).click();
    await choice(page, 'radio', count).click();
    await page.getByRole('button', { name: /^開始/ }).click();
    await expect(article(page)).toBeVisible();
}
async function currentQuestion(page, questions) {
    const stem = await page.locator('#question-stem').textContent();
    const shown = await article(page).locator('.option__text').allTextContents();
    return questions.find(({ question, options }) => question === stem && options.every(text => shown.includes(text)));
}
async function goTo(page, index) {
    await page.getByRole('combobox', { name: '題號範圍' }).selectOption(String(Math.floor(index / CARD_RANGE)));
    await page.getByRole('button', { name: new RegExp(`^第 ${index + 1} 題，`) }).click();
    await expect(article(page).getByRole('heading', { name: new RegExp(`^第 ${index + 1} 題，`) })).toBeVisible();
}
async function submit(page) {
    await page.getByRole('main').getByRole('button', { name: '交卷', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: '交卷' }).click();
    await expect(page.getByRole('heading', { name: '作答結果' })).toBeVisible();
}
async function exportFile(page, name) {
    await page.getByRole('button', { name: '匯出', exact: true }).click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    return { name: download.suggestedFilename(), text: readFileSync(await download.path(), 'utf8') };
}
async function expectAccessible(page, name) {
    const { violations } = await new AxeBuilder({ page }).options({ rules: { 'target-size': { enabled: true } } }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}：${nodes.map(node => node.target).join('、')}`), name).toEqual([]);
}
test('選項隨機排列時依正解作答，分數、歷史紀錄與匯出內容都正確', async ({ page }) => {
    const questions = readQuestions(explainedBank);
    await openBank(page, explainedBank);
    await page.getByText('其他', { exact: true }).click();
    await choice(page, 'switch', '隨機選項順序').click();
    await start(page, { mode: '模擬考', count: `${SAMPLE_SIZE} 題` });
    const last = SAMPLE_SIZE - 1;
    for (let index = 0; index < last; index++) {
        const question = await currentQuestion(page, questions);
        for (const text of correctOptions(question)) await option(page, text).click();
        await page.getByRole('button', { name: '下一題' }).click();
    }
    await expect(article(page).getByRole('heading', { name: `第 ${SAMPLE_SIZE} 題` })).toBeVisible();
    await submit(page);
    await expect(page.getByText('90分', { exact: true })).toBeVisible();
    const csv = await exportFile(page, /^匯出 CSV/);
    expect(csv.name).toMatch(/\.csv$/);
    expect(csv.text.match(/,"是",/g)).toHaveLength(last);
    const json = await exportFile(page, '匯出 JSON');
    expect(json.name).toMatch(/\.json$/);
    expect(JSON.parse(json.text).map(row => row['是否正確'])).toEqual([...Array(last).fill('是'), '否']);
    await page.getByRole('link', { name: '歷史紀錄' }).click();
    await expect(page.getByRole('region', { name: explainedBank.shortTitle }).getByRole('row', { name: `90 ${last} / ${SAMPLE_SIZE}` })).toBeVisible();
});
test('練習模式只用鍵盤核對答案，重新整理後接著作答', async ({ page }) => {
    const questions = readQuestions(explainedBank);
    await openBank(page, explainedBank);
    await start(page, { mode: '練習', count: `${SAMPLE_SIZE} 題` });
    const question = await currentQuestion(page, questions);
    await page.keyboard.press('1');
    await page.keyboard.press('Enter');
    await expect(article(page).getByRole('heading', { name: '解析' })).toBeVisible();
    for (const text of correctOptions(question)) await expect(option(page, text)).toContainText('正確答案');
    await expect(async () => {
        await page.keyboard.press('Enter');
        await expect(article(page).getByRole('heading', { name: '第 2 題' })).toBeVisible({ timeout: 1000 });
    }).toPass();
    await page.reload();
    await expect(article(page).getByRole('heading', { name: '第 2 題' })).toBeVisible();
    await page.getByRole('button', { name: /^離開/ }).click();
    await page.getByRole('button', { name: '繼續作答' }).click();
    await expect(page.getByRole('main').getByText(`練習，已答 1 / ${SAMPLE_SIZE}`, { exact: true })).toBeVisible();
});
test('附圖題顯示圖片，複選題要全部選對才得分', async ({ page }) => {
    const questions = readQuestions(richBank);
    await openBank(page, richBank);
    await start(page, { mode: '模擬考', count: /^全部/ });
    await goTo(page, questions.findIndex(question => question.image));
    await expect.poll(() => article(page).getByRole('img').first().evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    const [full, partial] = questions.filter(question => question.type === 'multiple');
    await goTo(page, questions.indexOf(full));
    for (const text of correctOptions(full)) await option(page, text).click();
    await goTo(page, questions.indexOf(partial));
    await option(page, correctOptions(partial)[0]).click();
    await submit(page);
    const summary = page.getByRole('group', { name: '篩選回顧題目' });
    await expect(summary.getByRole('radio', { name: /^錯題/ })).toHaveAccessibleName(/^錯題\s*1$/);
    await expect(summary.getByRole('radio', { name: /^未答/ })).toHaveAccessibleName(new RegExp(`^未答\\s*${questions.length - 2}$`));
});
test('清除本機資料後，其他分頁不會把進度寫回來', async ({ page, context }) => {
    await openBank(page, explainedBank);
    await start(page, { mode: '模擬考', count: `${SAMPLE_SIZE} 題` });
    await article(page).locator('label').first().click();
    const other = await context.newPage();
    await other.goto('./');
    await expect(other.getByRole('button', { name: '繼續作答' })).toBeVisible();
    await other.getByRole('button', { name: '資料與隱私' }).click();
    await other.getByRole('button', { name: '清除所有本機資料' }).click();
    await other.getByRole('button', { name: '清除所有資料' }).click();
    await expect(other.getByRole('button', { name: '繼續作答' })).toBeHidden();
    await expect(page.getByRole('button', { name: /^開始/ })).toBeVisible();
    await other.reload();
    await expect(other.getByRole('button', { name: /^開始/ })).toBeVisible();
    await expect(other.getByRole('button', { name: '繼續作答' })).toBeHidden();
});
for (const colorScheme of ['light', 'dark']) {
    for (const [device, viewport] of Object.entries({ 桌面: null, 手機: PHONE })) {
        test(`無障礙掃描：${colorScheme === 'dark' ? '深色' : '淺色'}${device}`, async ({ page, browserName }) => {
            test.skip(browserName !== 'chromium', '規則與瀏覽器無關，只掃描一次');
            await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
            if (viewport) await page.setViewportSize(viewport);
            await openBank(page, explainedBank);
            await expectAccessible(page, '首頁');
            await start(page, { mode: '練習', count: `${SAMPLE_SIZE} 題` });
            await expectAccessible(page, '作答');
            await article(page).locator('label').first().click();
            await page.getByRole('button', { name: '核對答案' }).click();
            await expectAccessible(page, '核對後');
            await page.getByRole('main').getByRole('button', { name: '交卷', exact: true }).click();
            await expectAccessible(page, '交卷確認');
            await page.getByRole('dialog').getByRole('button', { name: '交卷' }).click();
            await expect(page.getByRole('heading', { name: '作答結果' })).toBeVisible();
            await expectAccessible(page, '結果');
            await page.goto('./#/history');
            await expect(page.getByRole('heading', { level: 1, name: '歷史紀錄' })).toBeVisible();
            await expectAccessible(page, '歷史紀錄');
        });
    }
}
