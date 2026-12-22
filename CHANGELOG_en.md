# Changelog

[繁體中文版](CHANGELOG.md)

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

---

## [5.0.0] - 2026-12-23

The whole site is redesigned around a paper exam, with support for multiple-choice questions and question figures. See [ADR-003](docs/adr/ADR-003-exam-paper-interface_en.md) for the design decisions.

### Added
- **Skills Certification banks**: a new Skills Certification group with 11 banks and 5,239 questions (4,579 single choice, 660 multiple choice): 100 each for the common subjects Occupational Safety and Health, Work Ethics, Environmental Protection, and Energy Saving and Carbon Reduction, and 120 for Information Trades, plus Accounting Level C (762), International Trade Level C (770) and Computer Software Application Level C (748), and Accounting Level B (872), International Trade Level B (791) and Computer Software Application Level B (776). The questions come from the [written-test reference material](https://owinform.wdasec.gov.tw/ExamNet/owInform/TestReferData.aspx) published by the Skill Evaluation Center of the Workforce Development Agency, Ministry of Labor, Taiwan, which provides no explanations. The app now ships 23 banks.
- **Multiple-choice questions**: banks can include multiple-choice questions with `"type": "multiple"` and `"answer": "ACD"`. An answer is correct only when it contains every correct option and nothing else, with no partial credit. Option shuffling, saved progress, exports and the bank checks all support them.
- **Question and option images**: banks can add a figure to a question with `image` and use images as options with `optionImages`, with the files in `json/images/`. Images move with their options when options are shuffled, exports include the text description of a question's figure, and the bank checks block questions whose image file is missing.
- **ESG Sustainable Investing and Green Finance bank**: added `json/ESG_Green_Finance_2026.json` with the 2026 question bank of the Taiwan Sustainable Finance and Enterprise Impact Association, 110 single-choice questions (7 with three options), in the Management & Finance group. 107 questions have explanations written by this project, not provided by the association; 2 of them mark their answers as disputed because the association's key could not be traced to a source or conflicts with the rules found, and the other 3 are left blank for lack of a reliable source.
- **Deployment docs**: the README's "Development & Testing" section gains a "Deployment" subsection on the GitHub Actions steps and what gets published, the file structure lists `.github/workflows/deploy-pages.yml`, and the contributing guide notes that merges deploy automatically.
- **Bank content checks**: `bun run build:banks` and `bun run check:banks` now check bank content and list the question IDs. Duplicate IDs, questions with identical text and options, missing IDs and invalid questions the site would skip are errors that exit with a non-zero status and block deployment. Repeated options, options that look cut off, similar questions, explanations that hard-code option letters and heavily skewed answers are warnings.
- **Skills Certification version check**: `bun run check:official` downloads the current written-test reference material from the Skill Evaluation Center and compares it with the 11 banks question by question, listing new versions and questions that were added, removed, renumbered, given a different answer or reworded.
- **Browser tests**: `e2e/` uses Playwright to test answering, scoring, exporting, resuming, multiple-choice questions, questions with figures and clearing data across tabs in Chromium, Firefox and WebKit, and scans every screen with axe. GitHub Actions runs them on pushes and pull requests.
- **Explanation workflow**: `bun run explain` creates drafts for the next questions without an explanation, or for the IDs and ranges you pick, and checks sources. Explanations without a source or longer than 120 characters cannot be written to a bank. The steps are an Agent Skill in `skills/write-explanations/`, installable in Claude Code, Codex, Gemini CLI and other tools. Questions can record the URLs behind an explanation in `sources`, now filled in for ERP Planner questions 68 to 90.
- **Occupational Safety and Health explanations**: 99 of the 100 questions of common subject 90006 now have explanations with source URLs, written by this project from current laws, government sources and public material from universities and hospitals rather than provided by the Skill Evaluation Center; question 92 is left blank for lack of a reliable source. For question 2, the Taipei City Department of Labor says days of personal leave also count toward the average wage; the explanation says so, and the answer stays as published.

### Changed
- **New interface**: the whole site is redesigned around a paper exam. Banks stand on a shelf, thicker with more questions; the admission ticket sets the question count and mode; the exam page shows the question on the left page and an answer card on the right; checking and submitting mark the work in red pen and write the score. Light and dark themes, desktop and mobile are all redesigned. Shortcuts, URLs, saved data and export formats are unchanged. See [ADR-003](docs/adr/ADR-003-exam-paper-interface_en.md) for the decisions and figures.
- **Check results are no longer hidden**: the verdict and the correct answer appear in the bottom bar without scrolling, and the buttons stay in place while moving on and checking.
- **Start right away on phones**: the admission ticket is fixed to the bottom of the screen, so there is no need to scroll past the whole bank list to start.
- **The answer card replaces the question map**: every question shows which option is marked, and grading adds the correct answer and wrong choices. Banks with more than 50 questions are split into ranges, which keeps the mobile sheet short.
- **Answering multiple-choice questions**: these questions say 「可以選多個，全部選對才算答對」 (choose more than one; correct only when all are right), and options can be selected and cleared with a mouse, touch or the number keys. After checking, correct, missed and extra choices are labeled separately.
- **Easier wrong-answer review**: wrong answers on the result page are collapsed by default and state the chosen and correct answers up front; open one to see its options and explanation. The full answer card jumps to any question.
- **Fonts**: titles, headings, figures and the red-pen score use self-hosted font subsets (Noto Serif TC, Barlow and Iansui, 91 KB in total, SIL Open Font License 1.1) without contacting any font service. The first load grows from about 53 KB to about 167 KB as a result.
- **Faster home page load**: the bank catalog `json/banks.json` is now preloaded from the HTML and downloads alongside the code, instead of waiting until every module has run.
- **Clearer explanation label**: banks with explanations for only some questions now show the number on the home page, for example 「99 題含解析」 (99 questions with explanations). Banks with explanations for every question still say 「含解析」.
- **CSV export format**: every field, including the header row, is wrapped in double quotes. The content is unchanged.

### Fixed
- **Cleared data coming back**: clearing local data now reloads other open tabs, and returning to the site with the Back button uses the stored data, so neither writes the history and progress held in memory back to storage.
- **Tabs overwriting each other's history**: records are re-read before saving, so submitting in two tabs keeps both attempts.
- **Duplicate ERP Planner questions**: removed the second copies of questions 206 and 411. The bank now has 441 questions instead of 443, with unique IDs from 1 to 441.
- **Garbled ERP Planner questions**: 31 questions had the end of an option merged into the question text, words out of order, cut-off endings or stray page headers. They are restored from the Chinese Enterprise Resource Planning Society's [practice system](https://testbank.cerps.org.tw/) (questions 14, 37, 131, 159, 162, 163, 178, 179, 214, 215, 216, 221, 222, 227, 231, 237, 254, 267, 287, 291, 295, 296, 344, 376, 385, 408, 409, 419, 422, 423 and 438); answers and explanations are unchanged.
- **Missing symbols in ERP Planner questions**: restored the minus signs, range dashes, hyphens and arrows missing from 41 questions, using the same source. Questions 26, 41, 184, 199, 232 and 424 were affected in meaning; for example, "1025%" is now "10-25%". Spaces between English words are also restored in 164 questions; for example, "SoftwareasaService" is now "Software as a Service". The text of the questions, options and answers now matches that source.
- **Misplaced ERP Planner explanations**: the explanations for questions 68 to 90 (23 questions) belonged to other questions, so all of them have been rewritten. The new ones were written by this project, not provided by the society. Question 77 is based on [The Geography of Transport Systems](https://transportgeography.org/contents/chapter7/logistics-freight-distribution/types-freight-facilities/), and the other 22 on [SAP documentation](https://help.sap.com/) and SAP Learning.
- **Explanations not matching shuffled options**: 96 explanations hard-coded option letters such as "故選 A", which pointed to the wrong option when option shuffling was on. They now quote the content or simply state the reason. The answer to question 42 of iPAS L1101 #130994 is disputed, and its explanation now says so.
- **Stray spaces in the ERP fundamentals bank**: removed stray spaces between Chinese characters or inside item numbers in 34 questions, and corrected "分期姓導入" to "分期性導入" in questions 108 and 109. For the 108 questions that also appear in the Chinese Enterprise Resource Planning Society's current reference set, all answers match, and so does the text (ignoring spaces) except in question 108, where that source still has the typo.
- **Outdated rules in the financial planning bank**: the housing rent deduction limit in question 133 is now NT$180,000 instead of NT$120,000 ([in effect since 1 January 2024](https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=G0340003&flno=17)). Option A of question 126 now says NT$1.2 million instead of NT$1 million, because NT$1 million has [matched the current rule](https://www.etax.nat.gov.tw/etwmain/tax-info/understanding/tax-q-and-a/national/estate-tax/exemption/egZLqEv) since 2024 and would be correct alongside answer B.
- **Source of #130994**: the README described it as official published questions, but no basis for that was found; it now says the bank is adapted from Yamol.
- **Export not working in Safari**: clicking "匯出 CSV" or "匯出 JSON" with a mouse in Safari closed the menu without exporting; both now work.

### Security
- **Content Security Policy**: added `form-action 'none'`, enforced Trusted Types and tightened `base-uri` to `'none'`; a `no-referrer` policy stops sending the page address to other sites.
- **CSV formula injection**: the leading single quote now also covers full-width `＝＋－＠`, formula characters preceded by zero-width or control characters, and content starting with a tab, line break or null character.
- **Deployment**: testing and deployment are now separate jobs and the test job has no deploy permissions; every action is pinned to a commit SHA, the Bun version is pinned, and Dependabot checks for action updates weekly.

---

## [4.1.0] - 2026-11-14

### Added
- **Community docs**: added the contributing guide [CONTRIBUTING_en.md](.github/CONTRIBUTING_en.md), a code of conduct adapted from Contributor Covenant 3.0 [CODE_OF_CONDUCT_en.md](.github/CODE_OF_CONDUCT_en.md), the security policy [SECURITY_en.md](.github/SECURITY_en.md) and the accessibility statement [ACCESSIBILITY_en.md](.github/ACCESSIBILITY_en.md), each in Chinese and English.
- **Issue and pull request templates**: added four issue forms (bug report, question error, feature request and accessibility issue) and a pull request template.
- **GitHub Actions deployment**: GitHub Pages is now deployed by a workflow that runs the unit tests and the bank statistics check first, publishes only the files the site needs and generates `sitemap.xml`.

### Changed
- **Renamed to DrillMiao (刷題喵)**: the page title, header and footer use the new name, the GitHub repository is now `Scorpio-meow/DrillMiao`, and the live site moves to <https://scorpio-meow.github.io/DrillMiao/>. The old URL does not redirect. The domain is unchanged, so saved progress, settings and history in the browser are kept.
- **Field errors after input is finished**: the custom question count and passing score no longer show an error while typing. The error appears once the field is left and is read out once by screen readers. Errors the user did not type, such as after switching to a bank with fewer questions, still show right away.
- **Screen reader announcements**: browsers that support `ariaNotify()` now use it to announce answer feedback; other browsers keep using the existing live region.
- **Tidier root folder**: community docs now live in `.github/`, and the site icons `favicon-32.png`, `favicon-512.png`, `apple-touch-icon.png` and the source `favicon.png` moved to `assets/icons/`, with the paths in `index.html` updated.
- **Practice mode: select, then check**: single-choice answers now show right or wrong and the explanation only after pressing 「核對答案」 ("Check answer") or <kbd>Enter</kbd>, and can be changed until then. Single-choice and short-answer questions share the same check flow, and the question map's "answered, not checked" legend now applies to single-choice questions too.
- **`_en` naming for translations**: `README.en.md`, `CHANGELOG.en.md` and the two English ADRs are renamed to `_en.md`, and the English community docs move from `.github/en/` to `.github/` with an `_en` suffix (for example `.github/CONTRIBUTING_en.md`), with all links updated.

### Fixed
- **Keyboard answering in practice mode**: moving through options with the up and down arrow keys checked and locked the first option reached, so keyboard and screen reader users could not hear all options first. The select-then-check flow fixes this and meets the WCAG 3.3.4 requirement that answers can be changed before they are submitted.
- **In-repo links in community docs**: the code of conduct, contributing, security and accessibility tabs on the GitHub repository page resolved relative links inside `.github/` incorrectly, so these links are now absolute URLs.
- **Page scrolling behind dialogs**: scrolling on a dialog or its backdrop no longer scrolls the page behind it (in Safari the page can still scroll when the dialog content does not overflow).

---

## [4.0.0] - 2026-10-09

A full rewrite of the interface and code architecture that resolves the 6 P0 and 31 P1–P3 issues found in the v3.5.2 UI/UX review. See [ADR-002](docs/adr/ADR-002-frontend-architecture_en.md) for the design decisions. The interface is in Traditional Chinese, so UI labels are quoted in Chinese with an English translation.

### Added
- **Bank Cards**: The home page lists the 11 banks in three groups (ERP, iPAS AI Application Planner, Management & Finance); each card shows a short name, question count, question types, whether explanations are included, and the last and best scores.
- **Start Panel**: Choose the mode and question count (10 / 20 / 50 / all / custom; choices larger than the bank are hidden), and the start button states the count, for example 「開始 20 題模擬考」 ("Start a 20-question exam"). The custom count and passing score are validated inline, and an exam cannot start before its bank has loaded. On narrow screens a floating start button appears once the start button scrolls out of view.
- **Practice Mode**: Each answer immediately shows right or wrong, the correct answer and the explanation, and is then locked; short answers use 「核對答案」 ("Check answer") to reveal the reference answer.
- **Wrong-Answer Retry**: 「重練錯題（N）」 ("Retry N wrong answers") on the result page redoes this attempt's wrong answers in practice mode. Retry attempts are recorded but do not count toward a bank's last and best scores or its trend chart.
- **Flags & Question Map**: Flag a question with <kbd>F</kbd> or the 「標記」 ("Flag") button. The question map marks current, answered, flagged and unanswered questions (plus right and wrong in practice mode), can filter to unanswered or flagged questions, and opens as a bottom sheet on phones.
- **Submission Dialog**: The 「交卷」 ("Submit") button stays in the exam top bar; the dialog lists answered, unanswered and flagged counts and can jump to the first unanswered question.
- **Leave Exam**: A new 「離開」 ("Leave") button on the exam page saves progress before returning home, just like the browser Back button.
- **Hash Routing**: Home `#/`, exam `#/exam`, result `#/result` and history `#/history`.
- **Score Summary**: The score ring changes color with the pass state and marks the passing line, with a pass badge, the change from the previous attempt, correct / wrong / unanswered / pending counts, the time spent and the average time per question.
- **Review Tabs**: Wrong, unanswered, pending self-grade, flagged and all; wrong and pending questions are expanded by default, everything can be expanded or collapsed, and 50 questions are shown per page.
- **Short-Answer Self-Grading**: Short answers that do not match are marked as pending and shown next to the reference answer; choosing 「我答對了」 / 「我答錯了」 ("I got it right" / "I got it wrong") updates the score and history immediately.
- **History Page**: Grouped by bank, with the last and best scores, a score trend chart (each score can be read with the mouse or the arrow keys, with a table alternative) and the attempt list.
- **Dark Mode**: Follows the system by default with a toggle in the top bar; `color-scheme` is written only after a manual choice, and the browser toolbar color follows the theme.
- **Shortcuts**: <kbd>F</kbd> flags a question and <kbd>?</kbd> opens the shortcut guide; number keys, <kbd>F</kbd> and <kbd>?</kbd> can be turned off in the advanced settings.
- **Timer Toggle**: The timer can be hidden during an exam, and the choice is remembered.
- **Data & Privacy**: A footer dialog explains how local data is kept and can clear all local data after confirmation.
- **Toasts**: Non-blocking messages for saved progress, exports, cleared data and storage failures.
- **Resume Progress Card**: The top of the home page shows unfinished progress (bank, mode, answered count, start time) with 「繼續作答」 ("Continue") and 「放棄並重新開始」 ("Discard and restart"), replacing the `confirm()` shown during page load.
- **Load Errors with Retry**: When the bank catalog or a bank fails to load, the reason (connection failure, HTTP status, invalid JSON, no usable questions) appears with a retry button.
- **Bank Catalog `json/banks.json`**: One place for groups, names and question statistics; `bun run build:banks` generates the statistics and `bun run check:banks` reports stale ones.
- **Unit Tests**: 98 `bun test` cases covering bank normalization, the catalog whitelist, storage validation and legacy migration, drawing and grading, history and CSV protection.
- **Architecture Decision Record**: Added [ADR-002](docs/adr/ADR-002-frontend-architecture_en.md) in Chinese and English.

### Changed
- **Code Architecture**: The single 1,700-line `app.js` is split into ES modules: the `app.js` entry point, 10 shared modules in `js/` and 4 view modules in `js/views/`. There are still no runtime dependencies, and the site still deploys directly to GitHub Pages.
- **New Interface & Stylesheet**: `style.css` is rewritten with `@layer` and design tokens; text and component contrast meets WCAG AA in both light and dark themes, touch targets are at least 44px, and `prefers-reduced-motion` is respected.
- **Dialogs**: Every native `confirm()` / `alert()` is replaced by `<dialog>` dialogs and toasts, and focus returns to the triggering button on close.
- **Native Radio Options**: Options are radio buttons inside a `fieldset` named by the question stem, so one click records one answer and the up and down arrow keys keep their native behavior.
- **Focus & Announcements**: Focus moves to the page heading after navigation, and question changes are announced through `aria-live`.
- **Mobile Layout**: The exam page has a fixed bottom bar (previous, question list, next), and bank cards form two columns on narrow screens.
- **Answer Keys**: Answers are keyed by the question's position in the bank (`q<n>`) instead of its `id`.
- **Session Structure v2**: Progress and the last result also store flags, checked questions, short-answer self-grades, answering time and the passing score at start. v3 progress, settings and history are migrated automatically, and data that cannot be fully understood is discarded.
- **Timing**: Only the time spent on the exam page counts; the time between leaving and resuming is excluded.
- **Question Counts**: The choices are now 10 / 20 / 50 / all / custom; saved 30- and 100-question settings become custom counts.
- **Settings**: Added `mode`, `showTimer` and `shortcuts`; `drawQuestionCount` / `customDrawCount` became `count` / `customCount` with automatic migration.
- **History**: The limit grows from 10 to 100 attempts, and each record also stores the mode, wrong / unanswered / pending counts, time spent and passing score.
- **Short-Answer Matching**: A lenient match (ignoring full-width versus half-width forms, spaces, letter case and trailing punctuation) runs first, and non-matching answers are graded by the user.
- **Export**: The "Is Correct" column in CSV / JSON gains 「待自評」 (pending self-grade), and file names use the bank file name, for example `exam_result_ipas-ai-l12-a_20261009_221530.csv`, instead of a Chinese bank title that filtering reduced to an empty or partial name.
- **Bank Normalization**: Invalid questions are skipped and the reasons are listed in the console instead of being filled with placeholder text such as 「正確選項」 or 「選項A」; option prefixes are removed only when the letter matches the option's position.
- **Storage Full**: When saving progress fails, the last result is removed and the save is retried; if it still fails, the user is notified.
- **Bank Switching**: Only updates `?bank=` with `replaceState` and no longer adds history entries.
- **Lighter Site Icons**: Replaced the 4.5 MB 2048×2048 `favicon.png` with 32×32, 512×512 and 180×180 (Apple Touch Icon, opaque background) versions totaling about 55 KB; the top bar logo uses the 2.4 KB `assets/logo-64.png`.
- **Submission Always Confirms**: Submitting opens the confirmation dialog even when every question is answered.
- **Shortcut Scope**: Key combinations with Alt / Ctrl / ⌘ and keys pressed during IME composition no longer trigger exam shortcuts.
- **Documentation**: Rewrote the README files and llms.txt, and replaced the screenshots with WebP captures of the real interface.

### Removed
- The bank dropdown and the `ALLOWED_BANKS` set in `app.js`; `json/banks.json` manages banks now.
- The result page's "wrong answer analysis" and speed comments; wrong answers are handled by the review tabs and retry, and the average time per question moved to the score summary.
- The home page's "Important Notes" card; its content moved to the footer and the Data & Privacy dialog.
- The `autoSave` setting; answers are always saved automatically.
- The conditional logger; normal runs no longer print debug output, and `console.warn` is used only for data problems.
- `frame-ancestors` from the CSP `<meta>` tag (the directive is not supported in `<meta>` and only produced a console warning).
- The old SVG mock-up screenshots (`preview.svg`, `sidebar.svg`, `settings-panel.svg`, `result-export.svg`).

### Fixed
- Fixed resumed progress landing on the home page, where pressing "Start Exam" wiped the restored answers.
- Fixed Enter on the result page always restarting the exam, which discarded results when using the export buttons from the keyboard.
- Fixed the exam page intercepting Enter globally, which broke the question-number and "Previous" buttons and sent the final question straight into submission.
- Fixed arrow keys changing the answer instead of the question, and number keys 1–4 not working, after clicking an option with the mouse.
- Fixed being able to start an empty exam, or one with the previous bank's questions, after a question bank failed to load.
- Fixed answers overwriting each other for the duplicated question ids (206 and 411) in the ERP Planner bank.
- Fixed the browser Back button leaving the site during an exam, or wiping progress after the bank had been switched.

### Security
- The bank whitelist now has three checks: the file is listed in `json/banks.json`, its name matches `^[A-Za-z0-9][A-Za-z0-9 _.-]*\.json$` (no slashes, `..` or query strings), and the resolved URL stays inside the `json/` folder.
- Progress, the last result, settings and history are fully validated when read from LocalStorage, and corrupted or tampered data is discarded.

---

## [3.5.2] - 2026-06-03

### Added
- **ERP Planner Explanation Completion**: Added comprehensive explanations in Traditional Chinese for all questions in the ERP Planner mock question bank (`ERP Planner_Reference Question Types_202509_V06.json`).

### Changed
- **Unified Question Bank Directory Structure**: Moved all JSON question banks to the `./json/` directory (including IPAS-AI series, Basic Financial Planning, Project Management, etc.).
- **Question Bank Loading Paths**: Updated the question bank base URL path resolution in `app.js` to ensure proper routing into the `/json/` subfolder across all deployment environments.
- **Synchronized Question Bank Identifiers**: Aligned filenames across codebase whitelist, documentation, and the select dropdown.

### Fixed
- Fixed question bank loading failures caused by inconsistencies in relative directory paths.
- Fixed bank switching exceptions triggered by filename casing or spacing discrepancies.

---

## [3.5.1] - 2026-06-01

### Added
- **Question Bank Whitelist Guard**: Implemented the `ALLOWED_BANKS` whitelist mechanism to strictly validate filenames during initialization and bank toggles, preventing path injection vectors.
- **LocalStorage Progress Schema Verification**: Introduced the `_validateProgressSchema()` method to verify array structure, property types, and valid ranges before restoring progress states, purging corrupted entries automatically.
- **LocalStorage History Schema Audit**: Introduced the `_validateRecordsSchema()` method to validate exam history structures before reading.
- **Safe Configuration Deserializer**: Introduced the `_sanitizeConfig()` method to explicitly sanitize properties and ranges before loading configurations, replacing unsafe direct object spreads.

### Changed
- **Tightened Content Security Policy (CSP)**: Removed `data:` URI support from `img-src` and `font-src`, restricting them to `'self'` for reduced data exfiltration risks.
- **Safe Download Mechanism**: Triggered CSV and JSON file exports via `dispatchEvent(new MouseEvent(...))` instead of appending temporary anchor elements into the DOM tree.
- **Tiered Logger Output**: Configured production environments to silence `log` and `info` while preserving critical `warn` and `error` outputs.

### Security
- Mitigated potential prototype pollution and configuration state corruption in `loadConfig()`.
- Neutralized path injection vectors via the URL `bank` query parameter.
- Shielded the application from runtime logic crashes caused by unvalidated LocalStorage states.

---

## [3.5.0] - 2026-06-01

### Added
- **Random Question Drawing**: Added the "Drawing Limit" option to the settings panel, allowing users to extract all, 10, 20, 30, 50, 100, or a customized number of questions.
- **Expanded Professional Question Banks**:
  - ERP Planner Mock Exam Questions (`ERP Planner_Reference Question Types_202509_V06.json`)
  - ERP Basic Certification Exam (`PFERP_Reference119_20240201.json`)

### Changed
- **UI Aesthetics & Design Tokens**: Refactored CSS variables, visual hierarchy, spacing rhythms, and contrast for improved readability.
- **Standardized Favicon**: Unified Web Favicon and Apple Touch Icon paths to the local `favicon.png`.
- **Codebase Streamlining**: Cleaned redundant controller logic to improve rendering speed and state transition performance.

---

## [3.4.1] - 2025-11-02

### Added
- **Scope & Disclaimer Notice**: Added a prominent notice on the home page stating that the tool is intended for personal practice and self-evaluation, with questions publicly stored on the client side.
- **Git Ignore Configuration**: Added `.gitignore` to prevent committing development variables, environment configurations, and local logs.

### Changed
- **Conditional Logging**: Automatically silenced debug trace messages in production environments (GitHub Pages) while keeping them accessible during local development.
- **Security Documentation**: Documented client-side security practices and architectural boundaries in project documentation.

### Security
- Removed debug traces in production builds to reduce frontend information disclosure risks.
- Clearly communicated tool scope to prevent misuse in anti-cheating, high-stakes examination environments.

---

## [3.4.0] - 2025-11-01

### Added
- **Bank Switching Confirmation**: Introduced a confirmation modal when switching banks during active exam sessions to prevent accidental loss of progress.
- **LocalStorage Capacity Warnings**: Handled `QuotaExceededError` gracefully by purging older historical logs and alerting the user safely.
- **Defensive DOM Query Wrappers**: Added `_getElement()` and `_querySelector()` helpers to guard against null pointer exceptions.
- **Accessibility (A11y) Enhancements**:
  - Attached `aria-checked` attributes to option buttons.
  - Implemented `aria-live="polite"` state notifications for screen readers during question navigation.
- **JSON Schema Validation**: Validated question bank schemas during file loading.

### Changed
- Improved error layouts and fallback messaging.
- Refactored controller structure for better maintainability.

### Fixed
- Fixed missing confirmations when changing question banks during active sessions.
- Fixed storage exhaustion crashes.
- Fixed null reference exceptions on dynamically rendered DOM nodes.

---

## [3.3.2] - 2025-11-01

### Added
- **IPAS AI Question Banks**:
  - L11 Fundamentals & Governance (Mock Exam A & B)
  - L12 GenAI Application & Planning (Mock Exam A, B, C, D)
- **Question Navigation Grid Sidebar**:
  - Sidebar matrix allowing instant jumping to any question.
  - Live counters for answered, unanswered, and active questions.
- **CSV & JSON Export Engine**:
  - Exported test sessions to UTF-8 with BOM CSV files to avoid Excel character corruption.
  - Implemented CSV Formula Injection defenses.
- **LocalStorage TTL (Time-To-Live)**:
  - LocalStorage progress and records expire automatically after 7 days.
  - Added a "Clear All Local Data" button inside settings.
- **Security Hardening**:
  - Removed all `innerHTML` operations in favor of safe DOM APIs and `textContent`.
  - Tightened CSP rules and eliminated external font dependencies to eliminate supply chain risks.

### Changed
- Refined multi-bank session isolation logic.
- Optimized progress saving timing and retrieval reliability.

### Fixed
- Fixed progress collision when alternating between question banks.
- Fixed correct answer misalignment when option shuffling is enabled.

---

## [3.2.0] - 2024-12-15

### Added
- **Exam Configuration Panel**:
  - Shuffled question ordering.
  - Shuffled option ordering (with dynamic correct answer re-mapping).
  - Configurable passing score threshold (0–100).
  - Toggable explanation displays on review screens.
- **Keyboard Navigation System**:
  - Arrow keys `←` / `→` for question navigation.
  - Number keys `1`–`4` for single choice option selection.
  - `Enter` key for jumping questions and exam submission.
- **Historical Records**: Preserved metrics for the 10 most recent tests.
- **Auto-save Loop**: Backed up active progress to LocalStorage periodically.

### Changed
- Enhanced dark mode contrast and visual feedback.
- Refined touch targets and responsiveness on mobile viewports.

---

## [3.1.0] - 2024-11-20

### Added
- **Short Answer Questions (SAQ)**: Introduced SAQ formats alongside single choice items.
- **Question Bank Switching**: Enabled switching across multiple subject domains.
- **Post-Exam Review**: Visual review indicating correct answers, user choices, and explanations.
- **Performance Evaluation**: Added accuracy indicators, time analysis, and domain performance breakdown.

### Changed
- Refactored codebase architecture into clean controller layers.
- Improved layout fluidity across varied screen resolutions.

---

## [3.0.0] - 2024-10-01

### Added
- Initial official release.
- Single choice testing flow and scoring algorithm.
- Progress bars and countdown timer controls.
- Responsive design and dark/light theme switching.

---

## Versioning Policy

This project strictly adheres to Semantic Versioning:
- **Major**: Breaking architectural changes or incompatible API updates.
- **Minor**: Backward-compatible new features and bank additions.
- **Patch**: Backward-compatible bug fixes and security improvements.