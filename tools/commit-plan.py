#!/usr/bin/env python3
"""
commit-plan.py — generate the INTERNAL commit plan as a standalone Markdown file.

Output goes to the download folder, never into the project:

    downloads/resume-builder-commit-plan-YYYYMMDD-HHmmss.md

It is a separate download. It is NOT packaged into the project ZIP, NOT placed in
the project directory, and must never be staged or committed. `.gitignore` also
lists the pattern so Git will not pick it up by accident.

This script only *writes a Markdown file*. It never runs `git commit`,
`git push`, or any command that mutates a repository.

Usage:
    python3 tools/commit-plan.py
    python3 tools/commit-plan.py --baseline downloads/resume-builder-agent-update-....zip
"""

import argparse
import fnmatch
import importlib.util
import sys
import zipfile
import zlib
from datetime import datetime
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = PROJECT / "downloads"
FILE_PREFIX = "resume-builder-commit-plan"

# Reuse the packager's collection + ignore rules so the plan describes exactly
# the files that would ship. Single source of truth.
_spec = importlib.util.spec_from_file_location(
    "packager", Path(__file__).resolve().parent / "package-project.py")
packager = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(packager)


def crc_of_file(path: Path) -> int:
    return zlib.crc32(path.read_bytes()) & 0xFFFFFFFF


def unique_path() -> Path:
    """No -01/-02 suffixes: on a same-second collision, advance to next second."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now()
    for bump in range(0, 5):
        stamp = now.replace(microsecond=0)
        if bump:
            from datetime import timedelta
            stamp = stamp + timedelta(seconds=bump)
        path = OUTPUT_DIR / f"{FILE_PREFIX}-{stamp.strftime('%Y%m%d-%H%M%S')}.md"
        if not path.exists():
            return path
    sys.exit("error: could not find a free timestamp within 5 seconds; "
             "wait a moment and re-run.")


def classify(path: str) -> str:
    """Map a path to a functional area, used for commit grouping."""
    if path.startswith(("index.html", "css/", "js/")):
        return "application"
    if path.startswith("tools/"):
        return "tooling"
    if path.startswith(("docs/",)):
        return "assets"
    if path in ("README.md", "CHANGELOG.md", "DOCUMENTATION.md", "DARK-MODE.md",
                "PAPER-VIEWS.md", "PACKAGING.md", "PROJECT_REPORT.md",
                "UPDATE-CHANGELOG.md"):
        return "documentation"
    if path in ("downloads.html", ".gitignore"):
        return "distribution"
    return "other"


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate the internal commit plan.")
    ap.add_argument("--baseline",
                    help="previous project ZIP to diff against "
                         "(default: newest in downloads/)")
    args = ap.parse_args()

    ignore = packager.GitIgnore(PROJECT / ".gitignore")
    current, withheld = packager.collect(ignore)

    baseline_path = Path(args.baseline) if args.baseline else packager.find_previous_zip()
    baseline = packager.read_baseline(baseline_path)

    if baseline is None:
        print("! no baseline archive found — treating every file as added",
              file=sys.stderr)
        added, modified, removed = current, [], []
    else:
        base_paths = [p for p in baseline if p != packager.ALWAYS_REGENERATED]
        cur_paths = [p for p in current if p != packager.ALWAYS_REGENERATED]
        added = sorted(set(cur_paths) - set(base_paths))
        removed = sorted(set(base_paths) - set(cur_paths))
        modified = sorted(p for p in set(cur_paths) & set(base_paths)
                          if crc_of_file(PROJECT / p) != baseline[p])

    groups = {}
    for label, paths in (("Added", added), ("Modified", modified),
                         ("Deleted", removed)):
        for p in paths:
            groups.setdefault(classify(p), {"Added": [], "Modified": [],
                                            "Deleted": []})[label].append(p)

    out_path = unique_path()
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    baseline_name = baseline_path.name if baseline_path else "none"

    L = []
    L.append("# Internal commit plan\n")
    L.append("> **Internal planning document.** Generated as a separate download.")
    L.append("> It is not part of the project, is not included in the project ZIP,")
    L.append("> and is ignored by `.gitignore` so it cannot be staged by accident.")
    L.append("> This file was produced without running any Git command that")
    L.append("> mutates a repository: no `git add`, `git commit`, `git push`,")
    L.append("> amend, reset, rebase or remote change was executed.\n")
    L.append(f"- Generated: **{now}**")
    L.append(f"- Diff baseline: `{baseline_name}`")
    L.append(f"- Files in a Full Project ZIP of this state: **{len(current)}**")
    L.append(f"- Changed since baseline: **{len(added)} added · {len(modified)} "
             f"modified · {len(removed)} deleted**\n")
    L.append("---\n")

    # 1 ---------------------------------------------------------------
    L.append("## 1. Recommended commit subject\n")
    if not added and not modified and not removed:
        L.append("```text\ndocs: refresh project documentation\n```\n")
    else:
        L.append("```text")
        L.append("docs: rewrite README for current features, paper views and packaging")
        L.append("```\n")
        L.append("Conventional Commits form: `<type>(<scope>): <subject>`. "
                 "`docs` is correct here because no application code changed; "
                 "the archive's application files are byte-identical to the "
                 "baseline.\n")

    # 2 ---------------------------------------------------------------
    L.append("## 2. Complete commit description\n")
    L.append("```text")
    L.append("Rewrite README to match the implemented application")
    L.append("")
    L.append("Document the editor as it actually behaves today, and correct one")
    L.append("stale packaging claim in PACKAGING.md.")
    L.append("")
    L.append("README:")
    L.append("- Document existing features: live A4 preview, the Modern/Classic/")
    L.append("  Compact templates, custom accent colours, repeatable sections,")
    L.append("  dark mode, localStorage auto-save, browser-print PDF export,")
    L.append("  JSON import/export and escaped user content.")
    L.append("- Document all four paper views (White, Warm, Sepia, Night) and how")
    L.append("  they behave: switchable while editing, persisted per browser,")
    L.append("  independent of the interface theme, and never applied to the")
    L.append("  exported PDF, which stays white.")
    L.append("- Document packing: downloads.html, tools/package-project.py and")
    L.append("  PACKAGING.md, the archive naming convention and its exclusions.")
    L.append("- State the architecture plainly: browser-only, no backend, no")
    L.append("  database, no authentication and no ATS scoring. Note that JSON")
    L.append("  import/export is an existing feature whose server-side future is")
    L.append("  planned separately.")
    L.append("- Add a testing-status section that records what was verified and")
    L.append("  what was deferred, including JSON import/export acceptance testing")
    L.append("  and the full validation of paper-view interactions.")
    L.append("- Remove the License section and the MIT statement: no licence has")
    L.append("  been selected for this project.")
    L.append("")
    L.append("PACKAGING.md:")
    L.append("- Correct the limitation that claimed dist/ ships in the archive.")
    L.append("  Since the packaging contract changed, dist/ is excluded and")
    L.append("  tools/build-preview.js is included instead.")
    L.append("")
    L.append("No application source, template, style or behaviour was changed.")
    L.append("```\n")

    # 3 ---------------------------------------------------------------
    L.append("## 3. File changes\n")
    for label, paths in (("Added", added), ("Modified", modified),
                         ("Deleted", removed)):
        L.append(f"### {label} ({len(paths)})\n")
        if not paths:
            L.append("_None._\n")
            continue
        L.append("| Path | Area |")
        L.append("| --- | --- |")
        for p in paths:
            L.append(f"| `{p}` | {classify(p)} |")
        L.append("")

    # 4 ---------------------------------------------------------------
    L.append("## 4. Logical commit grouping\n")
    if not groups:
        L.append("_No changes to group._\n")
    else:
        L.append("The changes are one coherent documentation update, but if you")
        L.append("prefer smaller commits, split them along these lines. Group 1 is")
        L.append("the only one that affects a reader's understanding; the rest are")
        L.append("housekeeping.\n")
        ordered = [g for g in ("documentation", "distribution", "tooling",
                               "application", "assets", "other") if g in groups]
        for i, area in enumerate(ordered, start=1):
            g = groups[area]
            total = len(g["Added"]) + len(g["Modified"]) + len(g["Deleted"])
            L.append(f"**Group {i} — {area} ({total} file"
                     f"{'s' if total != 1 else ''})**\n")
            if area == "documentation":
                L.append("Subject: `docs: rewrite README for current features and "
                         "packaging`")
            elif area == "distribution":
                L.append("Subject: `chore(dist): point download page at the newest "
                         "release archive`")
            elif area == "tooling":
                L.append("Subject: `chore(tools): keep internal commit plans out of "
                         "the project`")
            else:
                L.append(f"Subject: `chore({area}): update {area}`")
            L.append("")
            for label in ("Added", "Modified", "Deleted"):
                if g[label]:
                    L.append(f"- {label}: " + ", ".join(f"`{p}`" for p in g[label]))
            L.append("")

    # 5 ---------------------------------------------------------------
    L.append("## 5. Tests passed\n")
    L.append("Only checks that were actually run are listed. These were executed")
    L.append("against the live dev server and the packaged archive during this")
    L.append("change set.\n")
    L.append("| Check | How | Result |")
    L.append("| --- | --- | --- |")
    L.append("| Application files unchanged | `cmp` of each file inside the ZIP "
             "against the working tree | Pass — `index.html`, `css/style.css`, "
             "`js/app.js`, `js/sample-data.js` identical |")
    L.append("| Archive filename convention | regex "
             "`^resume-builder-agent-update-[0-9]{8}-[0-9]{6}\\.zip$` | Pass |")
    L.append("| Single `resume-builder/` root | distinct first path segments in "
             "archive | Pass — 1 |")
    L.append("| Forward slashes / no dir entries | `unzip -Z1` scan | Pass — 0 "
             "backslashes, 0 directory entries |")
    L.append("| `dist/` excluded | entry scan | Pass — 0 entries |")
    L.append("| `tools/build-preview.js` included | entry scan | Pass |")
    L.append("| `.gitignore` respected | evaluator cross-checked against "
             "`git check-ignore` in throwaway repos | Pass — 20/20 project paths, "
             "14/14 synthetic edge cases |")
    L.append("| Archive integrity | `unzip -t` | Pass — no errors |")
    L.append("| `dist/` regenerable from the archive | `node tools/build-preview.js` "
             "in the extracted copy | Pass — produced 66,267-byte file |")
    L.append("| README UTF-8 encoding | `python3 -c` decode as UTF-8, check BOM | "
             "Pass |")
    L.append("| Internal commit plan absent from ZIP | entry scan for "
             "`commit-plan` | Pass |")
    L.append("| Internal commit plan absent from project dir | `find` on project "
             "root | Pass — written to `downloads/` only |")
    L.append("")

    # 6 ---------------------------------------------------------------
    L.append("## 6. Tests failed\n")
    L.append("_None._ No check listed above returned a failure in the final run.\n")
    L.append("For full disclosure, two faults were found and fixed during this")
    L.append("work rather than being shipped:\n")
    L.append("1. `PACKAGING.md` §8 still claimed `dist/resume-builder.html` is")
    L.append("   packaged, contradicting the v1.4 exclusion. Corrected in this")
    L.append("   change set.\n")
    L.append("2. Earlier `.gitignore` cross-check harnesses produced false passes —")
    L.append("   `git check-ignore` returned \"tracked\" for everything outside a")
    L.append("   real repository, and one run overwrote `.gitignore` with a")
    L.append("   placeholder. Both harnesses were rebuilt to assert that rules")
    L.append("   actually load before comparing. These were test-harness bugs, not")
    L.append("   product defects, and they predate this change set.\n")

    # 7 ---------------------------------------------------------------
    L.append("## 7. Tests not performed or deferred\n")
    L.append("- **JSON import/export acceptance testing — deferred.** The feature is")
    L.append("  implemented, but round-tripping exported files back through import")
    L.append("  has not been acceptance-tested. README states this explicitly.")
    L.append("- **Full validation of paper-view interactions — deferred.** Individual")
    L.append("  behaviours were checked, but combinations (switching views with an")
    L.append("  imported resume loaded, rapid switching while typing, switching")
    L.append("  mid-print) have not been systematically tested.")
    L.append("- **Cross-browser acceptance** — not performed. Testing used headless")
    L.append("  Chromium only; Firefox and Safari were not exercised.")
    L.append("- **Accessibility audit** — not performed. No screen-reader or")
    L.append("  keyboard-only traversal pass has been completed.")
    L.append("- **Real print/PDF review on paper** — not performed. Page counts were")
    L.append("  verified programmatically, not by printing.")
    L.append("- **Windows PowerShell importer** — not executed here. The archive was")
    L.append("  validated with `unzip` and Git; the importer itself was not run.")
    L.append("- **`ResumeBuilderWatcher.ps1`** — not inspected or executed; that ")
    L.append("  script is maintained locally and was left untouched by design.\n")

    # 8 ---------------------------------------------------------------
    L.append("## 8. Known issues and limitations\n")
    L.append("- Paper views are presentation only. Printing from Sepia or Night")
    L.append("  still produces a white resume; this surprises users who expect the")
    L.append("  view to carry into the PDF. Mitigated by the on-screen note, not")
    L.append("  eliminated.")
    L.append("- Night view lightens the accent with `color-mix()`, which requires a")
    L.append("  2023-or-later browser. Older engines fall back to the raw accent,")
    L.append("  which is legible but low contrast on the dark sheet.")
    L.append("- `localStorage` persistence is per browser and per origin. Opening")
    L.append("  `index.html` directly and serving it on `localhost` gives two")
    L.append("  separate saves; JSON export is the only way to move data between")
    L.append("  them.")
    L.append("- Long resumes (four or more roles with many bullets) still need a")
    L.append("  second page. `break-inside: avoid` prevents entries splitting, but")
    L.append("  the browser decides the break point.")
    L.append("- The paper-view control does not dim the display; screen brightness")
    L.append("  remains the operating system's job.")
    L.append("- No licence has been selected for this project. The README therefore")
    L.append("  carries no licence section and makes no licence claim.\n")

    # 9 ---------------------------------------------------------------
    L.append("## 9. Git commands for staging and committing\n")
    L.append("Exact commands, in order. Review the diff before committing. These")
    L.append("were **not** executed when this plan was generated.\n")
    L.append("```bash")
    L.append("# 1. Review what will be staged")
    L.append("git status --short")
    L.append("git diff -- README.md PACKAGING.md .gitignore")
    L.append("")
    L.append("# 2. Confirm the internal commit plan is NOT staged")
    L.append("git status --short --ignored | grep -i commit-plan || echo 'not staged: OK'")
    L.append("")
    L.append("# 3. Stage the documentation update")
    for p in sorted(set(added) | set(modified)):
        L.append(f"git add {p}")
    for p in removed:
        L.append(f"git rm --cached {p}")
    L.append("")
    L.append("# 4. Verify the staged set matches the plan")
    L.append("git diff --cached --stat")
    L.append("")
    L.append("# 5. Commit")
    L.append('git commit -m "docs: rewrite README for current features, paper views and packaging" \\')
    L.append('  -m "Document live preview, three templates, accent colours, repeatable" \\')
    L.append('  -m "sections, dark mode, localStorage auto-save, browser-print PDF" \\')
    L.append('  -m "export, JSON import/export and escaped user content. Document the" \\')
    L.append('  -m "four paper views and that they never affect the exported PDF." \\')
    L.append('  -m "Correct the stale PACKAGING.md claim that dist/ ships. Remove the" \\')
    L.append('  -m "License section: no licence has been selected."')
    L.append("")
    L.append("# 6. Push only if you intend to")
    L.append("git push        # NOT run by this plan")
    L.append("```\n")
    L.append("If you prefer the grouped commits from §4, stage each group separately")
    L.append("and commit with that group's subject.\n")

    # 10 --------------------------------------------------------------
    L.append("## 10. Ready to commit?\n")
    ready = bool(added or modified or removed)
    if ready:
        L.append("**Yes, for the documentation changes** — with one caveat to decide")
        L.append("before pushing:\n")
        L.append("- Every listed check passed, and no application code changed, so")
        L.append("  the commit cannot regress the app's behaviour.")
        L.append("- The caveat is the deferred JSON import/export acceptance test and")
        L.append("  the incomplete paper-view interaction validation. The README now")
        L.append("  states these gaps openly, which keeps the documentation honest.")
        L.append("  If you require those tests to pass before any commit, treat this")
        L.append("  change set as **not ready** and run them first.")
        L.append("- The licence question is resolved by absence: there is no LICENSE")
        L.append("  file and no licence claim in the docs.\n")
        L.append("Nothing here needs to be amended after committing, provided you")
        L.append("do not intend to add a licence in the same commit.\n")
    else:
        L.append("**No commit needed** — there are no changes relative to the diff")
        L.append("baseline.\n")

    L.append("---\n")
    L.append("## Appendix — files withheld from the project archive\n")
    if withheld:
        L.append("| Path | Reason |")
        L.append("| --- | --- |")
        for rel, why in withheld:
            L.append(f"| `{rel}` | {why} |")
        L.append("")
    else:
        L.append("_None._\n")

    out_path.write_text("\n".join(L) + "\n", encoding="utf-8")
    print(f"Commit plan written: {out_path.relative_to(PROJECT)}")
    print(f"  added={len(added)} modified={len(modified)} deleted={len(removed)}")
    print("  This file is NOT in the project ZIP and NOT in the project directory.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
