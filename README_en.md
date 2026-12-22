# DrillMiao

[繁體中文版](README.md)

> A client-side practice and mock exam platform with zero runtime dependencies: pick a bank from the shelf, fill in the admission ticket and start, mark answers on an answer card, choose between exam and practice modes, retry wrong answers, self-grade short answers, keep progress automatically, track score trends, switch between light and dark themes, and export results defensively.

[![Version](https://img.shields.io/badge/Version-5.0.0-brightgreen?style=flat-square)](CHANGELOG_en.md)
[![License](https://img.shields.io/badge/License-MIT-orange?style=flat-square)](LICENSE)
[![Tech Stack](https://img.shields.io/badge/Stack-HTML5%20%7C%20CSS3%20%7C%20ES%20Modules-blue?style=flat-square)](https://developer.mozilla.org/en-US/)
[![Dependencies](https://img.shields.io/badge/Runtime%20Dependencies-Zero%20Dependency-success?style=flat-square)](package.json)
[![Accessibility](https://img.shields.io/badge/Accessibility-axe%20WCAG%202.2%20AA%200%20violations-purple?style=flat-square)](docs/adr/ADR-002-frontend-architecture_en.md)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-brightgreen?style=flat-square&logo=github)](https://scorpio-meow.github.io/DrillMiao/)
[![Issues](https://img.shields.io/github/issues/Scorpio-meow/DrillMiao?style=flat-square&logo=github)](https://github.com/Scorpio-meow/DrillMiao/issues)
[![Pull Requests](https://img.shields.io/github/issues-pr/Scorpio-meow/DrillMiao?style=flat-square&logo=github)](https://github.com/Scorpio-meow/DrillMiao/pulls)

---

## Table of Contents

- [Quick Start](#quick-start)
- [Live Demo](#live-demo)
- [Architecture & Data Flow](#architecture--data-flow)
- [Features](#features)
- [Available Question Banks](#available-question-banks)
- [Configuration Settings](#configuration-settings)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Data Schema & Standards](#data-schema--standards)
- [File Structure](#file-structure)
- [Security & Defensive Architecture](#security--defensive-architecture)
- [Visual Previews](#visual-previews)
- [Development & Testing](#development--testing)
- [Troubleshooting](#troubleshooting)
- [FAQ](#faq)
- [Changelog](#changelog)
- [Contribution Guide](#contribution-guide)
- [Contact](#contact)
- [License](#license)

---

## Quick Start

### Online Execution (Recommended)

Open [https://scorpio-meow.github.io/DrillMiao/](https://scorpio-meow.github.io/DrillMiao/) directly; nothing needs to be installed.

### Local Execution

1. Clone or download the repository:
   ```bash
   git clone https://github.com/Scorpio-meow/DrillMiao.git
   cd DrillMiao
   ```

2. Start a local static file server (required: browsers do not load ES modules or the question bank JSON over `file://`):

   - **Using Bun (Recommended)**:
     ```bash
     bun x http-server -p 8000
     ```

   - **Using Python 3**:
     ```bash
     python3 -m http.server 8000
     ```

   - **Using Windows PowerShell**:
     ```powershell
     py -3 -m http.server 8000
     ```

3. Open [http://localhost:8000](http://localhost:8000) in your browser.

4. Pick a bank from the shelf on the home page, choose a question count and exam or practice mode on the admission ticket (「准考證」), then press the start button (for example 「開始 20 題」, "Start 20 questions").

> **Important Notice**: Do not open `index.html` by double-clicking it in your file explorer. Browser cross-origin rules block the modules and question banks from loading.

---

## Live Demo

The application is deployed on GitHub Pages over HTTPS, with a responsive layout for desktops, tablets and phones:

**[https://scorpio-meow.github.io/DrillMiao/](https://scorpio-meow.github.io/DrillMiao/)**

Use the `?bank=` parameter to preselect a bank, for example [`?bank=IPAS-AI-L12-A.json`](https://scorpio-meow.github.io/DrillMiao/?bank=IPAS-AI-L12-A.json).

---

## Architecture & Data Flow

The system is a serverless client-side application. ES modules separate the responsibilities, and hash routes switch between four views: home, exam, result and history. See [ADR-002: Front-end Rewrite](docs/adr/ADR-002-frontend-architecture_en.md) for the full design decisions.

```mermaid
flowchart TD
    subgraph Boot [Startup & Loading]
        A[User opens the page] --> B[js/color-scheme.js applies the saved scheme]
        B --> C[Load the json/banks.json catalog]
        C --> D{validateCatalog: catalog and filename whitelist}
        D -- invalid --> E[Show the reason and a retry button]
        D -- valid --> F[sanitizeConfig / validateSession / sanitizeRecords restore local data]
    end

    subgraph Home ["#/ Home"]
        F --> G[Shelf: titles, counts, last scores]
        G --> H[Admission ticket: bank, count, mode, other settings]
        F --> I[Bookmark: resume progress]
    end

    subgraph Exam ["#/exam Exam"]
        H --> J[createSession draws and shuffles questions]
        I --> J
        J --> K[Answer, flag, answer card, instant feedback in practice mode]
        K --> L[Every answer is saved to LocalStorage]
        L --> M[Submit dialog: answered / unanswered / flagged]
    end

    subgraph Result ["#/result Result and #/history History"]
        M --> N[summarize grades answers and matches short answers]
        N --> O[Score summary, review tabs, short-answer self-grading]
        O --> P[Retry wrong answers / retake]
        O --> Q[JSON or CSV export: UTF-8 BOM + formula escaping]
        N --> R[History: score trends grouped by bank]
    end
```

---

## Features

### Examination & Interaction

| Feature | Description |
|---------|-------------|
| Bank Shelf | 23 banks grouped into ERP, iPAS AI, Management & Finance and Skills Certification, arranged as books on a shelf. Banks with more questions are thicker, and each book shows its question count and last score; the admission ticket shows the question types, whether explanations are included, and the last and best scores |
| Two Modes | "Exam" reveals answers after submission; "Practice" shows right or wrong and the explanation as soon as you press 「核對答案」 ("Check answer") or <kbd>Enter</kbd>. The answer can be changed until it is checked and is locked afterwards |
| Flexible Drawing | 10 / 20 / 50 / all / custom question counts; choices larger than the bank are hidden, and the start button states the count (「開始 20 題」) |
| Shuffled Questions & Options | Questions and options can be shuffled; the correct answer is re-mapped after shuffling options |
| Flags & Answer Card | Press <kbd>F</kbd> to flag a question; the answer card mirrors the option marked for every question, the current question and flags, can filter to unanswered or flagged ones, and splits into ranges of 50 questions |
| Submission Dialog | The 「交卷」 (Submit) button stays in the top bar; the dialog lists answered, unanswered and flagged counts and can jump to the first unanswered question |
| Timer | Counts only the time spent on the exam page; the time between leaving and resuming is excluded, and the timer can be hidden |
| Mobile | A fixed bottom bar (previous, answer card, next) whose main button stays in place while moving on or checking, a bottom sheet for the answer card, and touch targets of at least 44px |

### Results & Retry

| Feature | Description |
|---------|-------------|
| Score Summary | The score is written in red pen with the pass state and the passing score; it shows correct, wrong and unanswered counts, the time spent and the change from the previous attempt |
| Answer Review | Tabs for wrong, unanswered, pending self-grade, flagged and all questions; each row states the chosen and correct answers first and opens to show the options and explanation, everything can be expanded at once, the full answer card jumps to any question, and 50 questions are shown per page |
| Retry Wrong Answers | One click redoes the wrong answers of this attempt in practice mode |
| Short-Answer Self-Grading | A lenient match (ignoring full-width forms, spaces, letter case and trailing punctuation) runs first; answers that do not match are graded by the user with 「我答對了」 / 「我答錯了」 ("I got it right" / "I got it wrong"), and the score updates immediately |
| History | Keeps the latest 100 attempts and shows the latest score, best score and a score trend chart for each bank |

### Persistence & Interface

| Feature | Description |
|---------|-------------|
| Auto-save | Every answer is written to LocalStorage; both "Leave" and the browser Back button save progress before returning home |
| Resume Progress | The top of the home page shows unfinished progress (bank, answered count, start time) with continue and discard-and-restart actions |
| Data Lifetime (TTL) | Progress, the last result, settings and history are kept for 7 days after their last update and then removed |
| Light & Dark Themes | Follows the system by default with a toggle in the top bar; every color is a token checked against WCAG AA contrast |
| Data & Privacy | The 「資料與隱私」 (Data & Privacy) footer link explains retention and can clear all local data after confirmation; other open tabs reload as well, so they cannot write old data back |
| Legacy Migration | v3 progress, settings and history are converted automatically on upgrade |

### Exported Fields

The exported column names are in Traditional Chinese; the English meaning is shown in parentheses.

| Export Field | Description | Example Format |
|--------------|-------------|----------------|
| 編號 (Index) | Question order in this attempt | `1` |
| ID | Original question bank identifier | `101` |
| 類型 (Type) | Question type | `單選題` (single choice) / `複選題` (multiple choice) / `簡答題` (short answer) |
| 題目 (Question) | Question statement | `專案的三大限制為何？` |
| 選項 (Options) | Options block | `A. 範疇\nB. 時程\nC. 成本\nD. 品質` |
| 作答 (User Answer) | Answer given by the user | `A` |
| 解答 (Correct Answer) | Standard answer | `A` |
| 是否正確 (Is Correct) | Grading result | `是` (yes) / `否` (no) / `待自評` (pending self-grade) |
| 解釋 (Explanation) | Explanation | `傳統專案管理三角形限制為範疇、時程與成本。` |
| 題庫標籤 (Bank Label) | Bank name | `專案管理` |
| 匯出時間 (Export Time) | Export timestamp | `2026-10-09T10:15:30.000Z` |

- **CSV Formula Injection Mitigation**: CSV files use `UTF-8 with BOM` so Microsoft Excel detects Chinese text, every field is wrapped in double quotes, and cells beginning with `=`, `+`, `-` or `@` (including the full-width forms), a tab, a line break or a null character get a leading single quote to block formula injection.
- **Safe Download Dispatch**: Blob downloads are triggered with `dispatchEvent(new MouseEvent(...))` without attaching a temporary `<a>` element to the document; the file name includes the bank file name, for example `exam_result_ipas-ai-l12-a_20261009_221530.csv`.

---

## Available Question Banks

The repository ships 23 banks in the `./json/` directory. [`json/banks.json`](json/banks.json) manages their groups, names and question statistics:

| Bank Name | File Path | Questions | Focus Area & Description |
|-----------|-----------|-----------|--------------------------|
| ERP Planner Reference Questions | `json/ERP Planner_Reference Question Types_202509_V06.json` | 441 | ERP framework, production, distribution, accounting and implementation (with Traditional Chinese explanations) |
| ERP Basic Certification (Academic) | `json/PFERP_Reference119_20240201.json` | 119 | Business process integration, production control, sales and inventory, accounting and ERP certification fundamentals |
| iPAS AI Application Planner L11 (A) | `json/IPAS-AI-L11-A.json` | 45 | AI fundamentals, machine learning concepts, algorithm evaluation and AI governance |
| iPAS AI Application Planner L11 (B) | `json/IPAS-AI-L11-B.json` | 45 | Ethics and privacy, data governance, the ML project lifecycle and model validation |
| iPAS AI Application Planner L1101 #130994 | `json/IPAS-AI-L11-130994.json` | 50 | Concept questions on AI cognitive functions, narrow and general AI, machine learning and deep learning, adapted from Yamol exam #130994 |
| iPAS AI Application Planner L12 (A) | `json/IPAS-AI-L12-A.json` | 35 | Generative AI prompt engineering, LLM parameters and RAG architecture |
| iPAS AI Application Planner L12 (B) | `json/IPAS-AI-L12-B.json` | 35 | Retrieval augmentation, fine-tuning and vector databases |
| iPAS AI Application Planner L12 (C) | `json/IPAS-AI-L12-C.json` | 35 | AI agent workflows, evaluation metrics and output consistency control |
| iPAS AI Application Planner L12 (D) | `json/IPAS-AI-L12-D.json` | 35 | Enterprise generative AI architecture, security validation, cost optimization and operations |
| Project Management | `json/Project_Management.json` | 50 | PMI PMBOK 12 principles, 8 performance domains and agile delivery |
| Financial Planning | `json/Basic_Financial_Planning.json` | 151 | Household budgeting, investment strategy, taxation, insurance and retirement (138 single choice, 13 short answer) |
| ESG Sustainable Investing and Green Finance 2026 | `json/ESG_Green_Finance_2026.json` | 110 | Net-zero transition and Taiwan's Climate Change Response Act, carbon fees and carbon credit trading, sustainability disclosure (IFRS / ISSB), green finance and sustainable investing; 2026 question bank of the Taiwan Sustainable Finance and Enterprise Impact Association (7 questions have three options; explanations written by this project, not by the association, with 3 left blank for lack of a reliable source and 2 marked as having a disputed answer) |
| Skills Certification 90006 Occupational Safety and Health (common subject) | `json/WDA_90006_Occupational_Safety.json` | 100 | Occupational safety and health questions shared by all trades; for applicants from 2027-01-01 |
| Skills Certification 90007 Work Ethics (common subject) | `json/WDA_90007_Work_Ethics.json` | 100 | Work and professional ethics questions shared by all trades; for applicants from 2027-01-01 |
| Skills Certification 90008 Environmental Protection (common subject) | `json/WDA_90008_Environmental_Protection.json` | 100 | Environmental protection questions shared by all trades (1 question has image options); for applicants from 2027-01-01 |
| Skills Certification 90009 Energy Saving and Carbon Reduction (common subject) | `json/WDA_90009_Energy_Saving.json` | 100 | Energy saving and carbon reduction questions shared by all trades (1 question has image options, 2 have a figure); for applicants from 2027-01-01 |
| Skills Certification 90011 Information Trades (common subject) | `json/WDA_90011_Information_Common.json` | 120 | Questions shared by information-related trades, including Computer Software Application Level C (14 questions have a figure, 1 of which also has image options); for applicants from 2027-01-01 |
| Skills Certification 14900 Accounting, Level C | `json/WDA_14900_Accounting_C.json` | 762 | Accounting basics, regular and period-end procedures, accounting information systems and related laws; for applicants from 2025-07-01 |
| Skills Certification 14900 Accounting, Level B | `json/WDA_14900_Accounting_B.json` | 872 | Written-test questions shared by the manual bookkeeping and information categories (615 single choice, 257 multiple choice, 5 with a figure); for applicants from 2025-07-01 |
| Skills Certification 20000 International Trade, Level C | `json/WDA_20000_International_Trade_C.json` | 770 | Trade procedures, customs clearance, trade English, export pricing, letters of credit, insurance and international transport; for applicants from 2025-01-01 |
| Skills Certification 20000 International Trade, Level B | `json/WDA_20000_International_Trade_B.json` | 791 | Level B written-test questions (538 single choice, 253 multiple choice); for applicants from 2025-01-01 |
| Skills Certification 11800 Computer Software Application, Level C | `json/WDA_11800_Computer_Software_C.json` | 748 | Computer basics, application software, system software and information security (1 question has a figure); for applicants from 2026-01-01 |
| Skills Certification 11800 Computer Software Application, Level B | `json/WDA_11800_Computer_Software_B.json` | 776 | Level B written-test questions (626 single choice, 150 multiple choice, 8 with a figure); for applicants from 2026-01-01 |

Every bank except ERP Basic Certification, Financial Planning and the 11 Skills Certification banks includes explanations. Among the Skills Certification banks, only Occupational Safety and Health has explanations so far; this project wrote them from current laws, government sources and public material from universities and hospitals, and the Skill Evaluation Center did not provide them. 1 of its 100 questions is left blank for lack of a reliable source. The explanations for ERP Planner questions 68 to 90 were written by this project from SAP documentation and other public sources, not provided by the society. The ESG Sustainable Investing explanations were written by this project, not provided by the association, and 3 of its 110 questions are left blank for lack of a reliable source. Two more have answer keys that could not be traced to a source or conflict with the rules found, and their explanations mark the answers as disputed.

The Skills Certification banks come from the [written-test reference material](https://owinform.wdasec.gov.tw/ExamNet/owInform/TestReferData.aspx) published by the Skill Evaluation Center of the Workforce Development Agency, Ministry of Labor, Taiwan. They are used with attribution under the center's [open data declaration](https://www.wdasec.gov.tw/cp.aspx?n=EAB483BB24D56F64); the center is not involved in and does not endorse this project. The center states that the material is for reference only and must not be treated as the basis for test questions or answers, so check its website for the latest version before an exam. To fit the page, the text that followed the options in 21 questions was moved into the question with 「＿＿＿」 marking where the option goes, and the Windows logos in the options of 4 questions were replaced with the text 「Windows 鍵」 (Windows key).

---

## Configuration Settings

The options on the home page admission ticket, including its 「其他」 (Other) settings, are remembered automatically (stored in `examConfig`):

| Setting Key | Type | Default | Valid Options / Range | Description |
|-------------|------|---------|-----------------------|-------------|
| `bank` | String | `defaultBank` in `json/banks.json` | A file name in the bank catalog | The selected bank; the `?bank=` URL parameter takes priority |
| `mode` | String | `exam` | `exam` / `practice` | Exam or practice mode |
| `count` | String / Number | `all` | `10` / `20` / `50` / `all` / `custom` | Number of questions to draw |
| `customCount` | Number | `20` | `1` ~ bank size | Question count when "custom" is selected |
| `shuffleQuestions` | Boolean | `false` | `true` / `false` | Shuffle the question order |
| `shuffleOptions` | Boolean | `false` | `true` / `false` | Shuffle the options of single-choice and multiple-choice questions |
| `passingScore` | Number | `60` | `0` ~ `100` | Passing score (stored with each attempt when it starts) |
| `showExplanation` | Boolean | `true` | `true` / `false` | Show explanations after answering in practice mode and in the result review |
| `showTimer` | Boolean | `true` | `true` / `false` | Show the timer on the exam page (can also be toggled during an exam) |
| `shortcuts` | Boolean | `true` | `true` / `false` | Enable single-key shortcuts (number keys, F, ?) |

The color scheme preference is stored separately in `color-scheme` and is written only after a manual toggle.

---

## Keyboard Shortcuts

| Key Binding | Context | Action |
|-------------|---------|--------|
| <kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> / <kbd>4</kbd> | Single and multiple choice | Select option A / B / C / D; in multiple choice, press again to clear it |
| <kbd>←</kbd> / <kbd>→</kbd> | Exam page | Previous / next question |
| <kbd>Enter</kbd> | Exam page | When focus is not on a button or link, checks the answer in practice mode if one is selected but not yet checked, and otherwise goes to the next question; activates the focused button otherwise. Never submits the exam |
| <kbd>F</kbd> | Exam page | Flag or unflag the current question |
| <kbd>?</kbd> | Exam page | Open the shortcut guide |
| <kbd>Esc</kbd> | Dialogs | Close the dialog or the answer card sheet |

Shortcuts are ignored while typing in a short-answer box, and combinations with <kbd>Alt</kbd> / <kbd>Ctrl</kbd> / <kbd>⌘</kbd> are left to the browser. Number keys, <kbd>F</kbd> and <kbd>?</kbd> can be turned off under 「其他」 (Other) on the admission ticket.

---

## Data Schema & Standards

### Question Bank JSON Schema

#### Single Choice Question Format

```json
[
  {
    "id": 1,
    "question": "What are the triple constraints in traditional project management?",
    "options": [
      "A. Scope, Schedule, Cost",
      "B. Quality, Communication, Risk",
      "C. Resources, Equipment, Capital",
      "D. Objectives, Plans, Execution"
    ],
    "answer": "A",
    "explanation": "The traditional project management triangle constraints are Scope, Schedule (Time), and Cost."
  }
]
```

#### Multiple Choice Question Format

```json
[
  {
    "id": 3,
    "type": "multiple",
    "question": "Which of these are prime numbers?",
    "options": ["A. 2", "B. 4", "C. 5", "D. 7"],
    "answer": "ACD"
  }
]
```

- Set `type` to `multiple`. `answer` holds the letters of every correct option, at least two and without repeats, such as `ACD`.
- An answer counts as correct only when it contains every correct option and nothing else. There is no partial credit.

#### Short Answer Question (SAQ) Format

```json
[
  {
    "id": 2,
    "type": "SAQ",
    "question": "Explain the core operational concept of Retrieval-Augmented Generation (RAG).",
    "answer": "RAG combines external document retrieval with LLMs to provide contextually accurate responses while mitigating hallucinations.",
    "explanation": "RAG retrieves relevant document chunks from a vector database and injects them as context into the prompt before LLM generation."
  }
]
```

#### Questions with Images

```json
[
  {
    "id": 86,
    "question": "如下圖，這是什麼標章？",
    "image": { "file": "wda-90009-86.webp", "alt": "藍色圖案，左側是帶有笑臉的水滴與向上的箭頭，右側是流動的水波" },
    "options": ["A. 奈米標章", "B. 環保標章", "C. 省水標章", "D. 節能標章"],
    "answer": "C"
  },
  {
    "id": 2,
    "question": "下列何者為節能標章？",
    "optionImages": ["wda-90009-02-1.webp", "wda-90009-02-2.webp", "wda-90009-02-3.webp", "wda-90009-02-4.webp"],
    "options": [
      "A. 台灣地圖形狀的圖案，寫著 MIT 與台灣製",
      "B. 藍色愛心圖案，線條末端是插頭，中間有紅色火焰",
      "C. 綠色腳印圖案，寫著 CO₂",
      "D. 綠色圖案，葉片包覆著地球"
    ],
    "answer": "B"
  }
]
```

- Image files go in `json/images/` as WebP, with names matching `^[a-z0-9][a-z0-9-]*\.webp$`. `image` is a figure for the question and its `alt` is required. `optionImages` holds one image per option in the same order as `options`, and `options` then contains the text description of each image. Describe only what is visible and never give away the answer.
- `sources` is optional: a list of https URLs that support the explanation, such as `["https://law.moj.gov.tw/…"]`. It stays in the bank file for verification and is not shown on the page.
- Option prefixes (`A.`, `B．`, `C、` and similar) are removed only when the letter matches the option's position.
- Questions without a statement, with an answer outside the options, with an unsupported type or with an invalid image setting are skipped and the reasons are listed in the browser console; the system never generates placeholder content.

### Bank Catalog `json/banks.json`

```json
{
  "defaultBank": "ERP Planner_Reference Question Types_202509_V06.json",
  "groups": [{ "id": "ipas", "title": "iPAS AI 應用規劃師" }],
  "banks": [
    {
      "file": "IPAS-AI-L12-A.json",
      "group": "ipas",
      "title": "IPAS AI應用規劃師【L12 生成式 AI 應用與規劃】模擬考(A卷)",
      "shortTitle": "L12 · A 卷",
      "subtitle": "生成式 AI 應用與規劃",
      "questionCount": 35,
      "typeCounts": { "single": 35, "multiple": 0, "saq": 0 },
      "explanationCount": 35
    }
  ]
}
```

`questionCount`, `typeCounts` and `explanationCount` are generated from the bank contents by `bun run build:banks`; the other fields are maintained by hand.

---

## File Structure

```
DrillMiao/
├── index.html                  # Page skeleton: top bar, four views, dialogs and SVG icons
├── app.js                      # Entry point: startup, hash routing and cross-view flows
├── style.css                   # Stylesheet (@layer cascade, light / dark tokens)
├── js/
│   ├── color-scheme.js         # Prevents a color scheme flash (synchronous classic script)
│   ├── catalog.js              # Catalog validation and filename whitelist
│   ├── bank.js                 # Bank download and normalization
│   ├── session.js              # Drawing, answering, flags, grading, short-answer matching
│   ├── storage.js              # LocalStorage TTL, schema validation, v3 migration
│   ├── history.js              # History aggregation and per-bank statistics
│   ├── export.js               # JSON / CSV export
│   ├── router.js               # Hash routing
│   ├── ui.js                   # Dialogs, toasts and menus
│   ├── theme.js                # Light / dark toggle
│   ├── dom.js                  # Safe DOM building and formatting helpers
│   ├── answer-card.js          # Answer card: marks, filters and ranges
│   ├── choice.js               # Single and multiple choice selection, option verdicts and texts
│   ├── question-media.js       # Question and option images
│   ├── spines.js               # Book spine colors
│   └── views/                  # home.js, exam.js, result.js, history.js
├── json/
│   ├── banks.json              # Bank catalog (whitelist and statistics)
│   ├── *.json                  # 23 question banks
│   └── images/                 # Question and option images (WebP)
├── assets/
│   ├── cat.webp                # The cat on the shelf
│   ├── cat-face.webp           # Top bar logo
│   ├── fonts/                  # Self-hosted font subsets and their OFL license (see ADR-003)
│   └── icons/
│       ├── favicon.png         # Source icon artwork (2048×2048, not referenced by the page)
│       ├── favicon-32.png      # Browser tab icon (32×32)
│       ├── favicon-512.png     # High-resolution site icon (512×512)
│       └── apple-touch-icon.png # iOS home screen icon (180×180, opaque background)
├── scripts/
│   ├── build-banks.js          # Generates / checks catalog statistics
│   ├── bank-lint.js            # Bank content check rules
│   ├── check-official.js       # Compares Skills Certification banks with the current official release
│   ├── official-bank.js        # Reads official PDF text and compares questions
│   ├── official-reviewed.json  # Reviewed official versions and accepted wording differences
│   ├── explain.js              # Creates explanation drafts, checks sources and writes them to banks
│   ├── explanation-draft.js    # Rules for explanation drafts
│   └── font-chars/             # Character lists for the font subsets
├── tests/                      # bun test unit tests
├── e2e/                        # Browser tests (with their own package.json)
├── package.json                # Development scripts (the site has no dependencies)
├── CHANGELOG.md / CHANGELOG_en.md
├── README.md / README_en.md
├── llms.txt                    # Project index for LLMs and AI tools
├── LICENSE                     # MIT License
├── skills/write-explanations/  # Agent Skill for writing explanations, installable in many AI tools
├── .github/
│   ├── ISSUE_TEMPLATE/         # Issue forms: bug, question error, feature, accessibility
│   ├── pull_request_template.md # Pull request template
│   ├── workflows/deploy-pages.yml # Tests, then deploys to GitHub Pages and generates sitemap.xml
│   ├── workflows/e2e.yml       # Browser tests
│   ├── dependabot.yml          # Weekly update check for actions and browser test packages
│   ├── CONTRIBUTING.md / CONTRIBUTING_en.md
│   ├── CODE_OF_CONDUCT.md / CODE_OF_CONDUCT_en.md
│   ├── SECURITY.md / SECURITY_en.md
│   └── ACCESSIBILITY.md / ACCESSIBILITY_en.md
└── docs/
    ├── screenshots/            # Interface screenshots (WebP)
    └── adr/                    # Architecture Decision Records ADR-001 to ADR-003 (Chinese & English)
```

---

## Security & Defensive Architecture

See [ADR-001: Client-Side Data Security and Defensive Verification Mechanism](docs/adr/ADR-001-local-security-validation_en.md) and [ADR-002: Front-end Rewrite](docs/adr/ADR-002-frontend-architecture_en.md) for the full analysis.

```mermaid
graph LR
    subgraph Defenses [Security Layer]
        D1[json/banks.json whitelist + filename rule + folder check] --> S1[Blocks path injection]
        D2[textContent and DOM APIs everywhere] --> S2[Prevents XSS]
        D3[Strict CSP: self only, no inline scripts or styles, Trusted Types enforced] --> S3[Blocks unauthorized resources and exfiltration]
        D4[sanitizeConfig per-field sanitizing] --> S4[Prevents prototype pollution and overrides]
        D5[validateSession / sanitizeRecords schema checks] --> S5[Corrupted or tampered data never crashes the UI]
        D6[UTF-8 BOM + formula escaping] --> S6[Prevents CSV formula injection]
    end
```

### Architectural Scope Disclaimer

> **This project is designed as a client-side practice and self-study tool**:
> 1. All question banks and answers are public JSON files in the browser.
> 2. All grading runs in browser JavaScript with no server-side verification.
> 3. This system is **not suitable** for official certification, competitive or proctored exams.

---

## Visual Previews

The interface is in Traditional Chinese.

### Home: Shelf and Admission Ticket

![Home page: banks as books grouped on a shelf with a cat standing beside them, and the admission ticket for the question count and mode below](docs/screenshots/home.webp)

### Exam: Booklet and Answer Card

![Exam page: the question and options on the left page, and an answer card with marked options, flags and the current question on the right page](docs/screenshots/exam.webp)

### Practice Mode and Dark Theme

![Practice mode after checking: the wrong choice is circled in red pen, with the correct answer and the explanation](docs/screenshots/practice.webp)

![Practice mode in the dark theme](docs/screenshots/dark-practice.webp)

### Result and History

![Result page: the score in red pen, the pass state, the change from the previous attempt, the wrong-answer review and the full answer card](docs/screenshots/result.webp)

![History: score trend chart and attempt table](docs/screenshots/history.webp)

### Mobile

<p>
  <img src="docs/screenshots/mobile-exam.webp" alt="Mobile exam page with the fixed bottom bar" width="320">
  <img src="docs/screenshots/mobile-map.webp" alt="Mobile answer card sheet" width="320">
</p>

---

## Development & Testing

Development tooling uses [Bun](https://bun.sh/); the site itself needs no build step.

```bash
bun test
```

```bash
bun run build:banks
```

```bash
bun run check:banks
```

- `bun test`: runs the unit tests in `tests/` (bank normalization, catalog whitelist, storage validation and legacy migration, drawing and grading, history, CSV protection, bank content checks, answer card marks, multiple-choice verdicts, spine colors, missing font characters).
- `bun run build:banks`: recalculates the statistics in `json/banks.json` from the `json/` contents and checks the bank content.
- `bun run check:banks`: writes nothing, and checks whether the statistics are stale and the bank content is valid; run it before committing.

Bank content checks have two levels, and every finding lists the question IDs:

| Level | Checks | Effect |
|-------|--------|--------|
| Error | Invalid questions the site would skip, missing IDs, duplicate IDs, questions with identical text and options | Exits with a non-zero status, so nothing is deployed |
| Warning | Repeated options, option text that looks cut off or merged into the question, similar questions with the same options and answer, explanations that hard-code option letters, banks where picking one letter throughout passes (60 points), bank files missing from the catalog | Reported only; the maintainer decides |

### Browser Tests

[Playwright](https://playwright.dev/) operates the site in Chromium, Firefox and WebKit (the engine behind Safari). The tests cover answering and scoring with shuffled options, exporting, keyboard use and resuming in practice mode, questions with figures, multiple-choice questions, and clearing data across tabs. axe also scans the home, answering, checked, submit, result and history screens in light and dark themes at desktop and mobile sizes. The test packages are installed only in `e2e/`; the site itself still has no dependencies.

Install them once:

```bash
cd e2e && bun install && bunx playwright install
```

Then run this in `e2e/`:

```bash
bun run test
```

[`.github/workflows/e2e.yml`](.github/workflows/e2e.yml) runs them on every push to `version_5` and on pull requests, except when only documentation changes. It is separate from the deployment workflow, so a failure does not block deployment.

### Comparing Skills Certification Banks With the Official Release

```bash
bun run check:official
```

This downloads the current written-test reference material for the 11 banks from the Skill Evaluation Center and compares every question. It lists new versions, effective dates, and questions that were added, removed, renumbered, given a different answer or reworded. It exits with a non-zero status when something differs and never changes a bank. It needs a network connection, and Bun downloads a pinned version of pdfjs-dist on the first run.

Six questions intentionally differ in wording from the official PDFs (the Windows logo, a check mark symbol and text inside a figure). They are recorded in `scripts/official-reviewed.json`. After updating a bank, review the remaining wording differences, then run `bun run check:official --accept` to record the new version. Banks whose questions, numbering, answers or effective date do not match are not recorded.

### Writing Explanations

```bash
bun run explain todo "<bank file>" <count> explanations-draft.json
```

`<bank file>` is the file name in `json/`, including `.json`. This drafts the given number of questions that have no explanation. Add a question ID at the end to start after that question. The command also prints the maximum length of an explanation. To write specific questions only, use `pick` with any mix of IDs and ranges, such as `1 12 21..24`:

```bash
bun run explain pick "<bank file>" explanations-draft.json <ID or range> ...
```

Fill in the explanations, source URLs and quoted evidence, then write them to the bank:

```bash
bun run explain apply explanations-draft.json
```

Nothing in the draft is written if any explanation has no source, a source page cannot be opened, an explanation is over the maximum length or hard-codes an option letter, or an existing explanation would be overwritten. Questions left without an explanation stay empty.

See [`skills/write-explanations/SKILL.md`](skills/write-explanations/SKILL.md) (in Chinese) for the full workflow and accepted sources, which also apply when writing by hand.

The workflow uses the open [Agent Skills](https://agentskills.io) format, so tools such as Claude Code, Codex, GitHub Copilot, Cursor and Gemini CLI can use it. Install it from the project root with the [`skills`](https://github.com/vercel-labs/skills) command, which detects your AI tools and uses the right folder for each:

```bash
bunx skills add . --skill write-explanations
```

Add `-a` to install it for specific tools only, such as `-a claude-code -a codex`. Then ask the AI to write explanations for a bank. The generated `.agents/`, `.claude/` and `skills-lock.json` are not tracked by Git; run the same command again after `SKILL.md` changes.

### Deployment

The live site is deployed to GitHub Pages by GitHub Actions, configured in [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml). On every push to the `version_5` branch, or when run manually from the Actions tab, it:

1. Runs `bun test` and `bun run check:banks` in the `test` job, and stops without deploying if either fails. This job has no deploy permissions; the remaining steps run in a separate `deploy` job.
2. Copies only the files the site needs: `index.html`, `app.js`, `style.css`, `llms.txt`, `js/`, `json/` and `assets/`. Tests, docs and development scripts are not published.
3. Generates `sitemap.xml`, with `lastmod` set to the last commit that touched those files.
4. Uploads and publishes the result to GitHub Pages.

When the site gains a file or folder that must be published, add it to `SITE_FILES` in the workflow as well.

Every action in the workflows is pinned to a commit SHA, and [`.github/dependabot.yml`](.github/dependabot.yml) checks the actions and the `e2e/` packages for updates weekly and opens pull requests. The Bun version is set by `bun-version` in the workflow and is updated by hand.

---

## Troubleshooting

| Issue | Potential Cause | Recommended Solution |
|-------|-----------------|----------------------|
| Stuck on 「正在載入題庫目錄」 ("Loading the bank catalog") or shows 「無法載入題庫目錄」 ("Cannot load the bank catalog") | Opened via `file://`, or the server does not serve `json/banks.json` | Start a local server as described in [Quick Start](#quick-start); the retry button reloads the catalog |
| The admission ticket shows 「題庫載入失敗」 ("Failed to load the bank") | Network problem or a missing bank file | Check the connection and press retry; when adding a bank, make sure its file name is in `json/banks.json` |
| The console reports `json/banks.json 的統計與 … 實際內容不符` (catalog statistics do not match the bank) | The bank changed but the catalog statistics were not regenerated | Run `bun run build:banks` |
| CSV export shows garbled text in Excel | Older Excel versions do not detect UTF-8 automatically | Use Excel "Data > From Text/CSV" and choose "65001 : Unicode (UTF-8)" |
| Shortcuts do not respond | Typing in a text box, a dialog is open, or single-key shortcuts are turned off | Click the question area and try again, or turn them on under 「其他」 (Other) on the home page admission ticket |
| Progress or history is gone | Private browsing, or more than 7 days since the last update | The app relies on LocalStorage; use a normal window for long-term practice |
| Need to clear everything and start over | Old settings or records get in the way | Open 「資料與隱私」 (Data & Privacy) in the footer and choose 「清除所有本機資料」 (Clear all local data) |

---

## FAQ

**Q: What is the difference between exam and practice mode?**
A: Exam mode shows right or wrong and the explanations only after submission, and answers can be changed until then. Practice mode shows the result and explanation as soon as you press 「核對答案」 ("Check answer") or <kbd>Enter</kbd>. You can change the answer until it is checked, and it is locked afterwards, which suits question-by-question study.

**Q: How are multiple-choice questions scored?**
A: An answer is correct only when it contains every correct option and nothing else. Missing or extra options make it wrong, with no penalty beyond that. Each question carries the same weight as a single-choice question. In the official Level B written test a multiple-choice question is worth 2 points and a single-choice question 1 point, so scores here are calculated differently from the real test.

**Q: How are short answers scored?**
A: The system first runs a lenient match that ignores full-width versus half-width forms, spaces, letter case and trailing punctuation. Matching answers count as correct; the rest are marked as pending self-grade, and the result page shows your answer next to the reference answer so you can choose 「我答對了」 / 「我答錯了」. The score and history update immediately.

**Q: Will shuffling options cause scoring errors?**
A: No. Shuffling re-maps the correct answer letter by option content, and the unit tests cover this case.

**Q: Can I use this on phones or tablets?**
A: Yes. The mobile layout has a fixed bottom bar and an answer card sheet with touch targets of at least 44px; the layout was accepted on a 375px-wide phone viewport.

**Q: How do I add a new question bank?**
A: Follow three steps:
1. Put the bank JSON into `./json/` following the [Data Schema](#data-schema--standards).
2. Add an entry to `banks` in `json/banks.json` (`file`, `group`, `title`, `shortTitle`, optional `subtitle`).
3. Run `bun run build:banks` to generate the statistics, then run `bun test`. If it reports missing font characters, regenerate the font subsets as described in the [contributing guide](.github/CONTRIBUTING_en.md#updating-the-font-subsets). Reload the page to see the new bank on the shelf.

---

## Changelog

Detailed release notes are tracked in [CHANGELOG_en.md](CHANGELOG_en.md).

- **Current Version**: `v5.0.0` (2026-12-23)
  - The whole site is redesigned around a paper exam: a bookshelf of banks, an answer card and red-pen grading
  - Added 11 Skills Certification banks and an ESG bank, for 23 built-in banks
  - Supports multiple-choice questions, question figures and image options
  - Fixed garbled text, misplaced explanations and outdated regulations in the ERP, iPAS and financial planning banks
  - Fixed cleared data coming back, and exports not working with a mouse in Safari
- **Milestone Releases**:
  - `v4.1.0`: Renamed to DrillMiao (刷題喵), select-then-check practice mode, and deployment with GitHub Actions
  - `v4.0.0`: New interface and design system, practice mode and wrong-answer retry, result review and history trends, ES modules and unit tests
  - `v3.5.2`: Completed explanations for ERP Planner reference questions and unified bank paths under `json/`
  - `v3.5.1`: Introduced bank whitelisting, defensive schema verification, CSP hardening, and safe file dispatching
  - `v3.5.0`: Added random question extraction, multi-bank ERP additions, and UI aesthetic refactoring
  - `v3.4.1`: Introduced conditional logging and explicit client-side scope boundaries
  - `v3.3.2`: Added iPAS AI banks, question grid sidebar, CSV/JSON exports, and LocalStorage TTL

---

## Contribution Guide

We welcome contributions to question banks, architecture and features. See [CONTRIBUTING_en.md](.github/CONTRIBUTING_en.md) for the full workflow, coding conventions and bank rules. Everyone taking part must follow the [Code of Conduct](.github/CODE_OF_CONDUCT_en.md). Report security vulnerabilities privately as described in the [Security policy](.github/SECURITY_en.md), and see the [Accessibility statement](.github/ACCESSIBILITY_en.md) for supported environments and how to report barriers.

1. Fork this repository to your GitHub account.
2. Create a feature branch: `git checkout -b feature/your-feature-name`.
3. Run `bun test` and `bun run check:banks` after your changes.
4. Commit using Conventional Commits: `git commit -m 'feat: add new question bank'`.
5. Push to your branch: `git push origin feature/your-feature-name`.
6. Open a Pull Request describing your changes and test results.

---

## Contact

| Channel | Badge / Link |
|---------|--------------|
| **Email** | [![Email](https://img.shields.io/badge/Email-yao921024%40gmail.com-blue?style=flat-square&logo=gmail&logoColor=white)](mailto:yao921024@gmail.com) |
| **Instagram** | [![Instagram](https://img.shields.io/badge/Instagram-%40scorpio__meow__1024-E4405F?style=flat-square&logo=Instagram&logoColor=white)](https://www.instagram.com/scorpio_meow_1024) |
| **Threads** | [![Threads](https://img.shields.io/badge/Threads-%40scorpio__meow__1024-000000?style=flat-square&logo=Threads&logoColor=white)](https://www.threads.com/@scorpio_meow_1024) |
| **Issue Tracker** | [![GitHub Issues](https://img.shields.io/github/issues/Scorpio-meow/DrillMiao?style=flat-square&logo=github)](https://github.com/Scorpio-meow/DrillMiao/issues) |
| **Pull Requests** | [![GitHub PRs](https://img.shields.io/github/issues-pr/Scorpio-meow/DrillMiao?style=flat-square&logo=github)](https://github.com/Scorpio-meow/DrillMiao/pulls) |
| **Repository** | [![GitHub Repository](https://img.shields.io/badge/GitHub-Repository-181717?style=flat-square&logo=github)](https://github.com/Scorpio-meow/DrillMiao) |

---

## License

This project is licensed under the [MIT License](LICENSE). The fonts in `assets/fonts/` are licensed under the [SIL Open Font License 1.1](assets/fonts/OFL.txt), not the MIT License.