# ADR-003: Exam-Paper Interface and Self-Hosted Fonts

[繁體中文版](ADR-003-exam-paper-interface.md)

## Status
Accepted, effective from v5.0.0. Supersedes the page layouts of [ADR-002](ADR-002-frontend-architecture_en.md) (bank cards, start panel and question map). Its modules, routing, bank catalog, storage format, CSP and accessible interaction model stay in place.

## Context
The v4.1.0 interface was complete, but it used a card layout that could belong to any utility site, and it had three usability problems:

1. **The result of a check was often hidden**: in a 30-question practice sample on a 375×667 phone, the verdict landed off screen or behind the bottom bar for 18 questions after pressing check. On 390×844 it was 19.
2. **The start button was far away on phones**: it sat about 1,850px down the home page, and moved further down with every new bank.
3. **The question map did not suit large banks**: the mobile sheet for 443 questions was 4,231px tall, and it only showed whether a question was answered, not what was chosen.

The number of banks also grew from 11 to 23, with multiple-choice questions and question images added, which the wall of cards could not hold.

## Decision

```mermaid
flowchart LR
    A[Shelf<br/>pick a bank] --> B[Admission ticket<br/>count, mode, settings]
    B --> C[Booklet<br/>question and options]
    C <--> D[Answer card<br/>marks, flags, navigation]
    C --> E[Red-pen marking<br/>verdict and explanation]
    D --> F[Score report<br/>score, wrong answers, full answer card]
    E --> F
```

### 1. Build the interface from the objects of a paper exam
Each object stands for an existing function rather than decoration: a book's thickness is its question count, the admission ticket is the start panel, the answer card is question navigation, and red pen is used only for marking and the score. On the exam and result pages, green is the printing color of the answer card, red only means wrong or graded, and yellow only means flagged.

### 2. Keep the main actions in one place
Previous, check and next stay in the bottom bar of the exam page, and the verdict appears in the same bar, so the buttons do not move while answering. On phones the admission ticket is fixed to the bottom of the home page, so starting needs no scrolling.

### 3. The answer card replaces the question map
Every question shows which option is marked. After grading, green marks the correct answer and red marks a wrong choice. Multiple-choice questions can have several marks: correct answers that were chosen are filled, while missed ones only get a thick ring, so the difference does not rely on color alone. Banks with more than 50 questions are split into ranges. The card stays on the right on desktop and opens as a bottom sheet on phones. Marks are computed by pure functions in `js/answer-card.js`, which `bun test` covers directly.

### 4. Self-host font subsets
The convention since ADR-002 was to use no external fonts. **Self-hosted** font subsets are now allowed. The site still contacts no font service, and the CSP is unchanged:

| Use | Font | Coverage |
|-----|------|----------|
| Book titles and headings | Noto Serif TC 800 | Bank short names, group names, interface headings |
| Subject on the ticket, red-pen score | Iansui | Bank short names, digits |
| Question numbers, option letters, figures | Barlow 600 | ASCII and a few punctuation marks |

Questions, options, explanations and buttons keep using system fonts, so bank content is not limited by the subsets. The character lists live in `scripts/font-chars/`, and `tests/fonts.test.js` reads the woff2 files directly and lists missing characters, so a new bank cannot slip through. All three fonts use the SIL Open Font License 1.1; the full text is in `assets/fonts/OFL.txt`.

### 5. Single and multiple choice share one option design
Single-choice questions use native radio buttons and multiple-choice questions use native checkboxes, both drawn as answer-card bubbles. The verdicts and texts of options live in `js/choice.js`, shared by the exam and result pages.

## Comparison

| Dimension | v4.1.0 | This redesign |
|-----------|--------|---------------|
| Verdict not visible after checking (375×667, 30-question sample) | 18 questions | 0 questions |
| Verdict not visible after checking (390×844, 30-question sample) | 19 questions | 0 questions |
| Start button position on the mobile home page (375×667) | About 1,850px down | Fixed within the first screen |
| Content height of the mobile question sheet | 4,231px for 443 questions | 1,166px for 770 questions |
| Wrong answers on the result page | All expanded by default | Collapsed by default, with the chosen and correct answers listed first |
| HTML, CSS and JS transfer size (estimated with gzip) | 50.1 KB | 59.0 KB |
| Fonts | 0 | 91.2 KB |
| Interface images | 2.5 KB | 16.7 KB |

The JS growth includes multiple-choice questions and question images, which were added at the same time.

## Consequences

### Positive
- The interface has its own identity, and every visual element carries information.
- Buttons stay in place while answering, and the verdict is visible on the tested phone sizes.
- The shelf and the answer card stay manageable as banks and questions are added.

### Trade-offs & Constraints
- The first load grows from about 52.5 KB to about 166.9 KB, of which 91.2 KB is fonts. Fonts use `font-display: swap`, so text appears in a system font until they arrive.
- When the short name of a new bank contains characters outside the subsets, the subsets must be regenerated as described in the [contributing guide](../../.github/CONTRIBUTING_en.md#updating-the-font-subsets). Until then those characters fall back to a system font rather than disappearing, but `bun test` fails.
- On a 375×667 phone, the last option of a longer question still needs scrolling (17 of the 30 sampled questions).
- Styles stay in a single `style.css`, which grows from 52 KB to 67 KB before compression.
