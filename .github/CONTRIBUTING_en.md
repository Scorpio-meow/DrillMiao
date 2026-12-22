# Contributing

[繁體中文版](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/.github/CONTRIBUTING.md)

Thank you for helping improve DrillMiao! This is a client-side self-study tool maintained by one person. Bug reports, question fixes, accessibility improvements and code contributions are all welcome. By participating, you agree to follow the [Code of Conduct](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/.github/CODE_OF_CONDUCT_en.md).

---

## Table of Contents

- [Ways to Contribute](#ways-to-contribute)
- [Development Setup](#development-setup)
- [Coding Conventions](#coding-conventions)
- [Adding or Fixing Question Banks](#adding-or-fixing-question-banks)
- [Documentation](#documentation)
- [Commit Messages](#commit-messages)
- [Pull Request Process](#pull-request-process)
- [License](#license)

---

## Ways to Contribute

| What you want to do | Where to go |
|---------------------|-------------|
| Report a bug | [Bug report](https://github.com/Scorpio-meow/DrillMiao/issues/new?template=bug_report.yml) |
| Report a wrong question, answer or explanation | [Question error](https://github.com/Scorpio-meow/DrillMiao/issues/new?template=question_error.yml) |
| Report an accessibility barrier | [Accessibility issue](https://github.com/Scorpio-meow/DrillMiao/issues/new?template=accessibility.yml), see also the [Accessibility statement](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/.github/ACCESSIBILITY_en.md) |
| Suggest a feature or a new bank | [Feature request](https://github.com/Scorpio-meow/DrillMiao/issues/new?template=feature_request.yml) |
| Report a security vulnerability | **Do not open a public issue.** Report it privately as described in the [Security policy](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/.github/SECURITY_en.md) |
| Fix code or documentation | Follow the [Pull Request process](#pull-request-process) below |

Please search [existing issues](https://github.com/Scorpio-meow/DrillMiao/issues?q=is%3Aissue) before opening a new one. For larger changes such as new features, architectural changes or new question banks, open an issue first so we can agree on the direction before you start.

---

## Development Setup

The site has no build step and no dependencies to install. You only need:

- [Bun](https://bun.sh/) to run the unit tests and the bank statistics script.
- Any static web server. Browsers do not load ES modules or bank JSON over `file://`; see [Quick Start in the README](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/README_en.md#quick-start).

Make sure these commands pass before you submit:

```bash
bun test
```

```bash
bun run check:banks
```

---

## Coding Conventions

See [ADR-001](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/docs/adr/ADR-001-local-security-validation_en.md), [ADR-002](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/docs/adr/ADR-002-frontend-architecture_en.md) and [ADR-003](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/docs/adr/ADR-003-exam-paper-interface_en.md) for the full design decisions.

### Architecture

- **Zero runtime dependencies**: do not add npm packages, CDN resources or external font services. The CSP in `index.html` only allows `'self'`, so browsers block external resources. Fonts may only be added as subset files in `assets/fonts/`, under a license that allows redistribution; see [Updating the Font Subsets](#updating-the-font-subsets).
- **No inline code or styles**: do not write inline `<script>`, `<style>`, `style` attributes or inline handlers such as `onclick` in HTML. The CSP blocks all of them.
- **Module boundaries**: pure logic lives in the shared `js/` modules, never touches the DOM and gets `bun test` coverage in `tests/`. View code lives in `js/views/`. `app.js` only handles startup, routing and cross-view flows.

### Security

- Always build DOM nodes with `h()` and `svg()` from `js/dom.js`, passing text through the `text` property (`textContent`). Never use `innerHTML`. The CSP enforces Trusted Types, so supporting browsers throw a `TypeError` on writes such as `innerHTML`.
- Validate the structure of anything read from localStorage, URL parameters or question banks. When the data does not match, skip or discard it and explain why in the console. Do not generate substitute content or guessed defaults.
- Reuse the CSV formula escaping in `js/export.js` when adding export fields.

### Styling and Accessibility

- Use the color, spacing and type-size tokens in `style.css`, define both light and dark values for colors, and keep WCAG AA contrast.
- Keep touch targets at least 44px, and put animations inside `@media (prefers-reduced-motion: no-preference)`.
- Every interactive control must work with the keyboard alone and show a visible focus indicator. New single-key shortcuts must be switchable off under 「其他」 (Other) on the home page admission ticket. See the [Accessibility statement](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/.github/ACCESSIBILITY_en.md).

### Style

Follow the surrounding code: 4-space indentation, single quotes and semicolons at the end of statements.

---

## Adding or Fixing Question Banks

### Adding a Bank

1. Put the bank JSON in `json/`, following the [Data Schema in the README](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/README_en.md#data-schema--standards). The file name must match `^[A-Za-z0-9][A-Za-z0-9 _.-]*\.json$`.
2. If a question or its options use images, put the WebP files in `json/images/` and write a text description that does not give away the answer.
3. Add an entry to `banks` in `json/banks.json` (`file`, `group`, `title`, `shortTitle` and an optional `subtitle`).
4. Run `bun run build:banks` to generate the statistics and check the content. A new bank must have no errors (`錯誤`). Review every question listed in a warning (`警告`); you may keep the ones you have confirmed are fine, and explain them in the pull request.

```bash
bun run build:banks
```

5. Run `bun test`. If the short name uses characters missing from the font subsets, the test lists them; update the subsets as described in the next section.

### Updating the Font Subsets

Book titles, headings and the subject on the admission ticket use self-hosted font subsets that contain only the characters in use. Questions, options and explanations use system fonts and need no update.

1. Add the missing characters listed by the test to `scripts/font-chars/titles.txt` (bank short names and group names) or `headings.txt` (interface headings).
2. Get `NotoSerifTC[wght].ttf` and `Iansui-Regular.ttf` from `ofl/notoseriftc` and `ofl/iansui` in [google/fonts](https://github.com/google/fonts) and put them in the project root. Do not commit these source files.
3. Install [uv](https://docs.astral.sh/uv/), then run these commands in order from the project root:

```bash
uvx --from "fonttools[woff]" fonttools varLib.instancer "NotoSerifTC[wght].ttf" wght=800 --output=NotoSerifTC-800.ttf
```

```bash
uvx --from "fonttools[woff]" pyftsubset NotoSerifTC-800.ttf --text-file=scripts/font-chars/titles.txt --text-file=scripts/font-chars/headings.txt --flavor=woff2 --no-hinting --layout-features=kern,vert,vrt2 --name-IDs=0,1,2,3,4,5,6,7,13,14 --output-file=assets/fonts/noto-serif-tc-800.woff2
```

```bash
uvx --from "fonttools[woff]" pyftsubset Iansui-Regular.ttf --text-file=scripts/font-chars/titles.txt --flavor=woff2 --no-hinting --layout-features=kern,vert,vrt2 --name-IDs=0,1,2,3,4,5,6,7,13,14 --output-file=assets/fonts/iansui.woff2
```

4. Run `bun test` again to confirm that no characters are missing.

`barlow-600.woff2` already contains every ASCII character and rarely needs an update.

### Fixing Questions, Answers or Explanations

- Cite your source in the pull request, such as an official announcement, a textbook title and page number, or a legal provision.
- Change only the fields that are actually wrong. Do not reword other questions along the way.
- Run `bun run build:banks` after changing bank content so the catalog statistics stay in sync.

### Content Sources and Rights

- Only submit content you have the right to publish. Cite the source and year of questions taken from official announcements.
- Photographed or copied material from paid textbooks or question banks without permission will not be accepted.
- If you have no reliable source for an explanation, leave it empty instead of writing a guess. Use `bun run explain` to add new explanations with their sources; see [Writing Explanations in the README](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/README_en.md#writing-explanations).

---

## Documentation

- **Bilingual docs**: the README, CHANGELOG, ADRs and the community docs in `.github/` each have a Traditional Chinese version and an `_en` English version (for example `README_en.md` and `.github/CONTRIBUTING_en.md`). Update both when you change one. If you cannot write the other language, say so in the pull request and the maintainer will fill it in.
- **Changelog**: record user-facing changes under `[Unreleased]` in [CHANGELOG_en.md](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/CHANGELOG_en.md), following [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
- **Architecture decisions**: add an ADR in `docs/adr/` for decisions that affect the overall architecture, using the same Status, Context, Decision and Consequences structure as the existing ADRs.

---

## Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). Descriptions may be written in Traditional Chinese or English:

| Type | Use | Example |
|------|-----|---------|
| `feat` | New feature | `feat: add an advanced project management bank` |
| `fix` | Bug fix | `fix: ignore full-width spaces in short-answer matching` |
| `docs` | Documentation | `docs: clarify the bank schema` |
| `style` | Formatting with no behavior change | `style: unify bank JSON indentation` |
| `refactor` | Restructuring with no behavior change | `refactor: split the result review tabs` |
| `perf` | Performance | `perf: lazy-render the history trend chart` |
| `test` | Tests | `test: cover v3 config migration` |
| `chore` | Tooling and housekeeping | `chore: update development scripts` |

Mark breaking changes with `!` after the type, for example `feat!: change the bank catalog format`, and describe the migration in the body.

---

## Pull Request Process

1. Fork the repository and create a branch from the default branch, for example `feature/practice-timer`, `fix/csv-export` or `docs/contributing`.
2. Run `bun test` and `bun run check:banks` after your changes. If you changed the interface or the answering flow, also run the [browser tests](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/README_en.md#browser-tests).
3. Open a pull request and fill in the template: what changed, related issues and how you tested it.
4. For interface changes, attach screenshots in light theme, dark theme and at a 375px mobile width, and confirm keyboard operation still works.
5. The maintainer may ask for changes after review. Push them to the same branch; there is no need to open a new pull request.

Keep each pull request focused on one change. Small pull requests are easier to review and merge sooner. Once merged into `version_5`, GitHub Actions runs `bun test` and `bun run check:banks` again and, if both pass, deploys the live site automatically; see [Deployment in the README](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/README_en.md#deployment).

---

## License

Code and content you write yourself, such as explanations and documentation, are released under the project's [MIT License](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/LICENSE). Questions taken from official announcements remain the property of their original rights holders, so cite the source in the pull request. The [Code of Conduct](https://github.com/Scorpio-meow/DrillMiao/blob/HEAD/.github/CODE_OF_CONDUCT_en.md) is adapted from the Contributor Covenant and licensed separately under CC BY-SA 4.0.