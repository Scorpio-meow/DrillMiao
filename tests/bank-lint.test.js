import { describe, expect, test } from 'bun:test';
import { normalizeQuestions } from '../js/bank.js';
import { lintQuestions } from '../scripts/bank-lint.js';
import { rawQuestion } from './helpers.js';
const ANSWERS = ['A', 'B', 'C', 'D'];
function lint(...overrides) {
    const raw = overrides.map((override, index) => rawQuestion(index + 1, {
        question: `第 ${index + 1} 個主題`,
        options: ANSWERS.map(letter => `${letter}. 選項內容 ${index + 1}${letter}`),
        answer: ANSWERS[index % ANSWERS.length],
        ...override
    }));
    return lintQuestions(normalizeQuestions(raw).questions);
}
test('沒有問題的題庫不回報任何訊息', () => {
    expect(lint({}, {}, {}, {})).toEqual({ errors: [], warnings: [] });
});
describe('錯誤', () => {
    test('題號重複，數字與文字視為相同', () => {
        expect(lint({ id: 7 }, { id: '7' }, {}).errors).toEqual(['題號重複（1 組）：7／7']);
    });
    test('缺少題號時以位置標示', () => {
        expect(lint({}, { id: undefined }, { id: null }).errors).toEqual(['缺少題號（2 題）：第 2 題、第 3 題']);
    });
    test('題目與選項完全相同，忽略空白、全形與選項順序', () => {
        const { errors, warnings } = lint(
            { question: '何謂 ERP？', options: ['A. 甲', 'B. 乙'], answer: 'A' },
            { question: '何謂ＥＲＰ?', options: ['A. 乙', 'B. 甲'], answer: 'B' }
        );
        expect(errors).toEqual(['題目與選項完全相同（1 組）：1／2']);
        expect(warnings).toEqual([]);
    });
    test('複選題比對所有正確選項的內容', () => {
        const { errors } = lint(
            { type: 'multiple', question: '何者正確？', options: ['A. 甲', 'B. 乙', 'C. 丙'], answer: 'AB' },
            { type: 'multiple', question: '何者正確？', options: ['A. 丙', 'B. 乙', 'C. 甲'], answer: 'BC' }
        );
        expect(errors).toEqual(['題目與選項完全相同（1 組）：1／2']);
    });
    test('題幹相同但選項不同不算重複', () => {
        expect(lint({ question: '下列敘述何者錯誤' }, { question: '下列敘述何者錯誤' }, {}).errors).toEqual([]);
    });
});
describe('警告', () => {
    test('同一題有重複選項', () => {
        expect(lint({ options: ['A. 甲', 'B. 乙', 'C. 甲'] }, {}, {}).warnings).toEqual(['選項重複（1 題）：1']);
    });
    test('只有大小寫不同的選項不算重複', () => {
        expect(lint({ options: ['A. book', 'B. BOOK', 'C. 大明'] }, {}, {}).warnings).toEqual([]);
    });
    test('選項的下半句被併入題幹', () => {
        const { warnings } = lint(
            { question: '關於到貨作業之描述，下列選項何者錯誤理方式' },
            { question: '依照驗收結果的敘述，何者的後續處理方式錯誤再通知採購單位' },
            { options: ['A. 不論數量多寡皆可全數點收入庫，', 'B. 乙', 'C. 丙'] }
        );
        expect(warnings).toEqual(['疑似選項文字被截斷或併入題幹（3 題）：1、2、3']);
    });
    test('正常題幹不會被誤判為截斷', () => {
        const { warnings } = lint(
            { question: '下列敘述何者正確' },
            { question: '下列何者錯誤？' },
            { question: '關於貿易條件之敘述，下列何者錯誤﹖' },
            { question: '下列何者為理財的正確觀念？' },
            { question: '下列順序何者正確 (1) 訂單 (2) 生產排程' },
            { question: '下列何者為正確的生產工單流程順序' },
            { question: '下列何者能提高庫存資料的正確性與及時性' }
        );
        expect(warnings).toEqual([]);
    });
    test('題幹相似且選項與答案相同', () => {
        const shared = { options: ['A. 八百萬', 'B. 九百萬'], answer: 'A' };
        const { errors, warnings } = lint(
            { ...shared, question: '某甲現年 40 歲，年收入 80 萬元，個人年支出 40 萬元，應投保多少人壽保險？' },
            { ...shared, question: '某甲現年 40 歲，年收入 80 萬元，年支出 40 萬元，應投保多少人壽保險？' },
            {},
            {}
        );
        expect(errors).toEqual([]);
        expect(warnings).toEqual(['題幹相似且選項與答案相同（1 組）：1／2']);
    });
    test('題幹相似但答案不同不回報', () => {
        const options = ['A. 上升', 'B. 下降'];
        expect(lint(
            { options, answer: 'A', question: '在需求量大增的情況下，產品的價格便會' },
            { options, answer: 'B', question: '在需求量大減的情況下，產品的價格便會' }
        ).warnings).toEqual([]);
    });
    test('解析寫死選項字母，英文縮寫不誤判', () => {
        const { warnings } = lint(
            { explanation: '整體擁有成本包含獲得成本與營運成本，故選A。' },
            { explanation: '選項B描述的是早期大型主機。' },
            { explanation: '實帳戶的餘額結轉至下一期，故C敘述錯誤。' },
            { explanation: '選項 API 閘道負責轉送請求。' },
            { explanation: 'B2B 是企業對企業的交易。' }
        );
        expect(warnings).toEqual(['解析寫死選項字母，開啟隨機選項後會對不上（3 題）：1、2、3']);
    });
    test('全部選同一個答案就能及格', () => {
        expect(lint({ answer: 'B' }, { answer: 'B' }, { answer: 'B' }, { answer: 'A' }, { answer: 'C' }).warnings)
            .toEqual(['正解集中在 B（3/5 題），全部選 B 就有 60 分']);
    });
});
test('簡答題只檢查題號與重複內容', () => {
    const saq = { type: 'SAQ', options: undefined, question: '說明 RAG', answer: '檢索增強生成', explanation: '故選A' };
    expect(lint(saq, saq)).toEqual({ errors: ['題目與選項完全相同（1 組）：1／2'], warnings: [] });
});
