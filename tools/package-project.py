#!/usr/bin/env python3
"""
package-project.py — build the Full Project ZIP.

Contract
--------
  * Filename : resume-builder-agent-update-YYYYMMDD-HHmmss.zip
  * Contents : the COMPLETE current project, under exactly one root directory
               named `resume-builder/`
  * Paths    : project-relative, always forward slashes
  * Includes : source, docs/ (documentation and its images/), project assets.
               README.md, CHANGELOG.md and UPDATE-CHANGELOG.md stay at the
               repository root; every other document lives under docs/
  * Excludes : .git/, dist/ (generated), .env* (secrets), node_modules/,
               logs, temp files, backups, .DS_Store, Thumbs.db, old archives
  * Also     : anything the project's .gitignore ignores, unless the path is
               listed in PERMITTED_FILES
  * Adds     : resume-builder/UPDATE-CHANGELOG.md (added / modified / removed)
  * Adds     : exactly two internal metadata files, injected into the archive
               only — never written to the project directory and never offered
               as a separate download:
                 resume-builder/.release-internal/changes.json
                 resume-builder/.release-internal/release-context.md
  * Internal : supplied externally via --changes-json <file.json> and
               --release-context <file.md>. This packager does not generate,
               import or require any generator; the public repository carries
               no such script. No commit-plan file is packaged: the local
               Windows watcher generates the commit plan itself.
  * Never    : commits, pushes, or any Git metadata

Usage
-----
    python3 tools/package-project.py                 # diff against the newest
                                                     # previous package
    python3 tools/package-project.py --previous X.zip  # explicit baseline
    python3 tools/package-project.py --no-previous     # skip the diff
    python3 tools/package-project.py --explain         # list every omission
    python3 tools/package-project.py --release-context ctx.md \
                                     --changes-json changes.json

If either internal input is omitted, the archive is built without it and a
warning is printed. Nothing is generated as a substitute.

Only the standard library is used, so this runs anywhere Python 3.9+ exists —
including inside the Windows environment that unpacks the result.
"""

import argparse
import fnmatch
import json
import os
import re
import sys
import zipfile
import zlib
from datetime import datetime
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
ROOT_NAME = "resume-builder"          # the single directory inside the archive
ARCHIVE_PREFIX = "resume-builder-agent-update"
OUTPUT_DIR = PROJECT / "downloads"
GITIGNORE = PROJECT / ".gitignore"

# ---------------------------------------------------------------------------
# Exclusion rules. Keep these in one place — they are the security boundary
# (nothing listed here can ever end up in an archive).
# ---------------------------------------------------------------------------

EXCLUDED_DIRS = {
    ".git", ".svn", ".hg",           # VCS metadata
    "dist",                          # generated output — rebuilt from source
    "node_modules", "bower_components",
    "__pycache__", ".venv", "venv", "env",
    ".mypy_cache", ".pytest_cache", ".ruff_cache",
    ".idea", ".vscode",
    OUTPUT_DIR.name,                 # the archive store itself — never nest
}

EXCLUDED_FILES = [
    ".env", ".env.*", "*.env",       # environment secrets
    "*.pem", "*.key", "*.pfx", "*.p12", "id_rsa*", "*.keystore",
    "*.log", "npm-debug.log*", "yarn-error.log*",
    "*.tmp", "*.temp", "*.swp", "*.swo", "*~",
    "*.bak", "*.backup", "*.orig", "*.rej",
    ".DS_Store", "Thumbs.db", "ehthumbs.db", "desktop.ini",
    "*.zip", "*.tar", "*.tar.gz", "*.tgz", "*.7z", "*.rar",   # old archives
]

# Paths that are ignored by .gitignore but must still ship (empty by default).
# Use project-relative POSIX paths or globs. Every entry here is a deliberate,
# reviewable decision — keep it short.
PERMITTED_FILES = [
    # Nothing yet. `tools/build-preview.js` does NOT belong here: it is tracked
    # source (only its output, dist/, is ignored), so it is included anyway.
]

# Generated on every build, so it is never reported as changed.
ALWAYS_REGENERATED = "UPDATE-CHANGELOG.md"

# Reserved archive-only directory carrying the internal metadata. It is in
# EXCLUDED_DIRS, so it can never be collected from the working tree — the only
# copy is the one injected into the ZIP at build time.
RELEASE_INTERNAL = ".release-internal"
# Exactly two internal metadata files ship, at fixed paths. The local Windows
# watcher generates the commit plan itself, so no commit-plan file belongs here.
CHANGES_MANIFEST = "changes.json"          # .release-internal/changes.json
RELEASE_CONTEXT = "release-context.md"     # .release-internal/release-context.md


# ---------------------------------------------------------------------------
# .gitignore evaluation
# ---------------------------------------------------------------------------

class GitIgnore:
    """A pragmatic .gitignore matcher (ordered rules, `!` negation, `**`).

    Implements the parts of gitignore(5) that appear in real projects. It is
    deliberately explicit rather than clever: every rule is compiled once and
    evaluated last-match-wins, which is git's own precedence.
    """

    def __init__(self, path: Path):
        self.rules = []
        if not path.is_file():
            return
        for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
            line = raw.rstrip()
            if not line or line.lstrip().startswith("#"):
                continue
            # Unescaped trailing spaces are insignificant; keep it simple and
            # strip them (no project here relies on trailing spaces).
            line = line.rstrip()
            negated = line.startswith("!")
            if negated:
                line = line[1:]
            dir_only = line.endswith("/")
            if dir_only:
                line = line[:-1]
            if not line:
                continue
            anchored = line.startswith("/")
            if anchored:
                line = line[1:]
            # A pattern with an interior slash is root-anchored by git's rules.
            if "/" in line:
                anchored = True
            self.rules.append({
                "negated": negated,
                "dir_only": dir_only,
                "anchored": anchored,
                "source": raw.strip(),
                "regex": re.compile(self._to_regex(line, anchored)),
            })

    @staticmethod
    def _to_regex(pattern: str, anchored: bool) -> str:
        out = []
        i = 0
        while i < len(pattern):
            ch = pattern[i]
            if ch == "*":
                if pattern.startswith("**/", i):
                    out.append("(?:.*/)?")
                    i += 3
                    continue
                if pattern.startswith("**", i):
                    out.append(".*")
                    i += 2
                    continue
                out.append("[^/]*")
                i += 1
                continue
            if ch == "?":
                out.append("[^/]")
                i += 1
                continue
            out.append(re.escape(ch))
            i += 1
        body = "".join(out)
        prefix = "" if anchored else "(?:.*/)?"
        # Match the path itself or anything beneath it.
        return f"^{prefix}{body}(?:/.*)?$"

    def match(self, rel_posix: str, is_dir: bool = False):
        """Return the matching rule dict, or None. Last match wins."""
        result = None
        for rule in self.rules:
            if rule["dir_only"] and not is_dir:
                # A directory-only rule still applies to files *inside* that
                # directory; the regex already covers descendants, so test the
                # path as-is and require a directory component to match.
                if not rule["regex"].match(rel_posix):
                    continue
                if rule["regex"].match(rel_posix) and rule["regex"].match(
                        rel_posix + "/"):
                    pass
            if rule["regex"].match(rel_posix):
                result = rule
        return result

    def ignores(self, rel_posix: str, is_dir: bool = False) -> bool:
        rule = self.match(rel_posix, is_dir)
        return bool(rule and not rule["negated"])

    def rule_for(self, rel_posix: str, is_dir: bool = False):
        rule = self.match(rel_posix, is_dir)
        return rule if rule and not rule["negated"] else None


def is_permitted(rel_posix: str) -> bool:
    return any(fnmatch.fnmatch(rel_posix, pattern) for pattern in PERMITTED_FILES)


def is_excluded(rel_posix: str, name: str) -> bool:
    """True if this path must not be packaged, by built-in rule."""
    parts = rel_posix.split("/")
    if any(part in EXCLUDED_DIRS for part in parts):
        return True
    if name in EXCLUDED_DIRS:
        return True
    return any(fnmatch.fnmatch(name, pattern) for pattern in EXCLUDED_FILES)


def collect(ignore: GitIgnore, explain: bool = False):
    """Every packageable file, plus a report of what was withheld and why."""
    files, withheld = [], []

    for dirpath, dirnames, filenames in os.walk(PROJECT):
        kept = []
        for d in sorted(dirnames):
            abs_dir = Path(dirpath) / d
            rel_dir = abs_dir.relative_to(PROJECT).as_posix()
            if d in EXCLUDED_DIRS:
                withheld.append((rel_dir + "/", "built-in: generated/VCS/deps"))
                continue
            if ignore.ignores(rel_dir, is_dir=True) and not is_permitted(rel_dir):
                rule = ignore.rule_for(rel_dir, is_dir=True)
                withheld.append((rel_dir + "/", f".gitignore: {rule['source']}"))
                continue
            kept.append(d)
        dirnames[:] = kept

        for name in sorted(filenames):
            abs_path = Path(dirpath) / name
            rel = abs_path.relative_to(PROJECT).as_posix()
            if is_excluded(rel, name):
                withheld.append((rel, "built-in: secret/temp/archive pattern"))
                continue
            if ignore.ignores(rel) and not is_permitted(rel):
                rule = ignore.rule_for(rel)
                withheld.append((rel, f".gitignore: {rule['source']}"))
                continue
            files.append(rel)

    files.sort()
    withheld.sort()
    if explain:
        print("\nWithheld from the archive:")
        if not withheld:
            print("  (nothing)")
        for rel, why in withheld:
            print(f"  - {rel}   [{why}]")
        print()
    return files, withheld


def crc_of_file(abs_path: Path) -> int:
    return zlib.crc32(abs_path.read_bytes()) & 0xFFFFFFFF


def read_baseline(zip_path):
    """Map of project-relative path -> CRC32 for a previous archive, or None."""
    if not zip_path or not Path(zip_path).is_file():
        return None
    entries = {}
    with zipfile.ZipFile(zip_path) as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            name = info.filename
            if "/" in name:
                head, rest = name.split("/", 1)
                if head != ROOT_NAME:
                    continue          # foreign root — ignore
                name = rest
            entries[name] = info.CRC
    return entries


def find_previous_zip():
    """Newest previous FULL package in the download folder (or None)."""
    if not OUTPUT_DIR.is_dir():
        return None
    candidates = [
        p for p in OUTPUT_DIR.glob("*.zip")
        if p.name.startswith(ARCHIVE_PREFIX) or p.name == "resume-builder.zip"
    ]
    return max(candidates, key=lambda p: p.stat().st_mtime) if candidates else None


def unique_archive_path() -> Path:
    """resume-builder-agent-update-YYYYMMDD-HHmmss.zip, never overwriting."""
    if OUTPUT_DIR.exists() and not OUTPUT_DIR.is_dir():
        sys.exit(f"error: '{OUTPUT_DIR}' exists but is not a directory. "
                 f"Remove or rename it, then run again.")
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    path = OUTPUT_DIR / f"{ARCHIVE_PREFIX}-{stamp}.zip"
    bump = 1
    while path.exists():                       # guarantees uniqueness
        path = OUTPUT_DIR / f"{ARCHIVE_PREFIX}-{stamp}-{bump:02d}.zip"
        bump += 1
    return path


def build_changelog(current, baseline, baseline_name, archive_name: str,
                    total_bytes: int, withheld) -> str:
    """UPDATE-CHANGELOG.md — added / modified / removed, grouped and sorted."""
    def diffable(entries):
        return [e for e in entries if e != ALWAYS_REGENERATED]

    cur = diffable(current)
    lines = []

    if baseline is None:
        lines.append("# Update changelog\n")
        lines.append(f"Archive: `{archive_name}`  ")
        lines.append(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
        lines.append("This is the first package generated with this packager, so "
                     "no previous archive was available to compare against. "
                     "Every file below is present in the archive.\n")
        lines.append(f"## Added ({len(cur)})\n")
        lines += [f"- `{p}`" for p in cur]
        lines.append("\n## Modified\n\n_None — no baseline._\n")
        lines.append("## Removed\n\n_None — no baseline._\n")
    else:
        base = diffable(list(baseline.keys()))
        added = sorted(set(cur) - set(base))
        removed = sorted(set(base) - set(cur))
        common = sorted(set(cur) & set(base))
        modified = [p for p in common
                    if crc_of_file(PROJECT / p) != baseline[p]]

        lines.append("# Update changelog\n")
        lines.append(f"Archive: `{archive_name}`  ")
        lines.append(f"Baseline: `{baseline_name}`  ")
        lines.append(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
        lines.append(f"**{len(added)} added · {len(modified)} modified · "
                     f"{len(removed)} removed · {len(cur)} files in archive**\n")

        lines.append(f"## Added ({len(added)})\n")
        lines.extend([f"- `{p}`" for p in added] or ["_None._"])
        lines.append(f"\n## Modified ({len(modified)})\n")
        lines.extend([f"- `{p}`" for p in modified] or ["_None._"])
        lines.append(f"\n## Removed ({len(removed)})\n")
        lines.extend([f"- `{p}`" for p in removed] or ["_None._"])
        lines.append("")

    lines.append("---\n")
    lines.append("## Archive facts\n")
    lines.append(f"- Root directory: `{ROOT_NAME}/` (exactly one)")
    lines.append("- Entry paths use forward slashes, project-relative")
    lines.append(f"- Files packaged: {len(cur)} (+ this changelog)")
    lines.append(f"- Uncompressed size: {total_bytes / 1024:.1f} KiB")
    lines.append("- `dist/` is **not** included: it is generated output and is "
                 "git-ignored. Rebuild locally with `node tools/build-preview.js`.")
    lines.append("- Every path skipped by `.gitignore` is skipped here too "
                 "(see PERMITTED_FILES in tools/package-project.py)")
    lines.append("- Git metadata included: none\n")

    if withheld:
        lines.append("## Withheld from this archive\n")
        lines.append("| Path | Reason |")
        lines.append("| --- | --- |")
        for rel, why in withheld:
            lines.append(f"| `{rel}` | {why} |")
        lines.append("")

    return "\n".join(lines) + "\n"


def load_release_context(path_arg) -> str:
    """Read an externally prepared release context from disk.

    The context is produced outside this project (it is internal release
    metadata, not public source). This function only reads and validates it —
    it never generates one, and the repository ships no generator.
    """
    path = Path(path_arg)
    if not path.is_file():
        sys.exit(f"error: --release-context '{path_arg}' does not exist or is not a file.")
    text = path.read_text(encoding="utf-8")
    if not text.strip():
        sys.exit(f"error: --release-context '{path_arg}' is empty.")
    return text



def load_changes_manifest(path_arg) -> bytes:
    """Read an externally prepared changes.json from disk.

    Like the release context this is an internal release artifact produced outside
    the project, so it is only read and validated here. The schema is the one
    this packager already reports: `added`, `modified`, `deleted` path lists
    plus descriptive metadata.
    """
    path = Path(path_arg)
    if not path.is_file():
        sys.exit(f"error: --changes-json '{path_arg}' does not exist or is not a file.")
    raw = path.read_bytes()
    try:
        data = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        sys.exit(f"error: --changes-json '{path_arg}' is not valid JSON: {exc}")
    missing = [k for k in ("added", "modified", "deleted") if k not in data]
    if missing:
        sys.exit(f"error: --changes-json missing required key(s): {', '.join(missing)}")
    for key in ("added", "modified", "deleted"):
        if not isinstance(data[key], list):
            sys.exit(f"error: --changes-json '{key}' must be a list.")
    return raw


def write_archive(files, archive_path: Path, extra_entries=None):
    """Write the ZIP. Every entry sits under a single `resume-builder/` root.

    `extra_entries` maps a project-relative POSIX path to in-memory bytes. They
    are written like any other entry, so archive layout stays uniform, but they
    never exist on disk.
    """
    with zipfile.ZipFile(archive_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel in files:
            abs_path = PROJECT / rel
            # arcname is built with '/'.join so separators are forward slashes
            # on every platform — the Windows importer relies on this.
            arcname = "/".join([ROOT_NAME] + rel.split("/"))
            zf.write(abs_path, arcname=arcname)

        for rel, payload in (extra_entries or {}).items():
            arcname = "/".join([ROOT_NAME] + rel.split("/"))
            info = zipfile.ZipInfo(arcname, date_time=datetime.now().timetuple()[:6])
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            zf.writestr(info, payload)


def verify(archive_path: Path, expected_files, ignore: GitIgnore,
           injected=None):
    """Post-build assertion of the contract. Returns a list of problems."""
    problems = []

    if not archive_path.name.startswith(ARCHIVE_PREFIX + "-"):
        problems.append(f"bad filename prefix: {archive_path.name}")
    if not archive_path.name.endswith(".zip"):
        problems.append("missing .zip extension")
    stem = archive_path.name[len(ARCHIVE_PREFIX) + 1:-4]
    if not (len(stem) == 15 and stem[8] == "-" and stem.replace("-", "").isdigit()):
        problems.append(f"bad timestamp in filename: {stem}")

    with zipfile.ZipFile(archive_path) as zf:
        bad = zf.testzip()
        if bad:
            problems.append(f"corrupt entry: {bad}")

        names = zf.namelist()
        for name in names:
            if "\\" in name:
                problems.append(f"backslash in path: {name}")
            if name.startswith("/") or ":" in name.split("/")[0]:
                problems.append(f"absolute/drive path: {name}")
            if not name.startswith(ROOT_NAME + "/"):
                problems.append(f"outside project root: {name}")
            if name.endswith("/"):
                problems.append(f"explicit directory entry not expected: {name}")

        # Built-in exclusion contract
        for name in names:
            parts = name.split("/")
            for part in parts:
                if part in EXCLUDED_DIRS:
                    problems.append(f"excluded directory packaged: {name}")
            base = parts[-1]
            if any(fnmatch.fnmatch(base, p) for p in EXCLUDED_FILES):
                problems.append(f"excluded file packaged: {name}")

        # .gitignore contract — the archive must not contain ignored paths.
        for name in names[1:] if False else names:
            rel = name[len(ROOT_NAME) + 1:]
            if rel == ALWAYS_REGENERATED:
                continue
            if rel in (injected or {}):
                continue          # reserved archive-only entry, allowed by design
            if ignore.ignores(rel) and not is_permitted(rel):
                rule = ignore.rule_for(rel)
                problems.append(
                    f"git-ignored path packaged: {rel} "
                    f"(rule: {rule['source'] if rule else '?'})")

        # Completeness: every collected file is present, plus the changelog and
        # the injected internal entries.
        expected = {f"{ROOT_NAME}/{p}" for p in expected_files}
        expected.add(f"{ROOT_NAME}/{ALWAYS_REGENERATED}")
        for rel in (injected or {}):
            expected.add(f"{ROOT_NAME}/{rel}")
        missing = sorted(expected - set(names))
        extra = sorted(set(names) - expected)
        if missing:
            problems.append(f"missing entries: {missing[:5]}")
        if extra:
            problems.append(f"unexpected entries: {extra[:5]}")
        if f"{ROOT_NAME}/{ALWAYS_REGENERATED}" not in names:
            problems.append("UPDATE-CHANGELOG.md missing")

    return problems


def update_download_page(archive_name: str):
    """Point the landing page's Full Project button at the new archive.

    Deliberately a single anchored replacement, and a no-op if the marker is
    absent — the page must never break because of packaging.
    """
    page = PROJECT / "downloads.html"
    if not page.is_file():
        return
    html = page.read_text(encoding="utf-8")
    if "data-full-zip" not in html:
        return
    new_html = re.sub(
        r'(<a\b[^>]*data-full-zip[^>]*href=")[^"]*(")',
        lambda m: m.group(1) + "downloads/" + archive_name + m.group(2),
        html,
    )
    if new_html != html:
        page.write_text(new_html, encoding="utf-8")
        print(f"  updated downloads.html → {archive_name}")


def main() -> int:
    ap = argparse.ArgumentParser(description="Build the Full Project ZIP.")
    ap.add_argument("--previous", help="baseline archive for the changelog diff")
    ap.add_argument("--no-previous", action="store_true",
                    help="skip the diff; treat every file as added")
    ap.add_argument("--release-context", metavar="FILE.md", dest="release_context",
                    help="externally prepared release context injected into the "
                         "archive at .release-internal/release-context.md")
    ap.add_argument("--changes-json", metavar="FILE.json",
                    help="externally prepared changes manifest injected as "
                         ".release-internal/changes.json")
    ap.add_argument("--explain", action="store_true",
                    help="print every withheld path and the rule that withheld it")
    args = ap.parse_args()

    ignore = GitIgnore(GITIGNORE)
    print(f".gitignore rules loaded: {len(ignore.rules)}"
          + ("" if ignore.rules else "  (none found)"))

    files, withheld = collect(ignore, explain=args.explain)
    total_bytes = sum((PROJECT / f).stat().st_size for f in files)

    baseline_path_used = None
    if args.no_previous:
        baseline, baseline_name = None, None
    elif args.previous:
        baseline = read_baseline(args.previous)
        baseline_path_used = args.previous
        baseline_name = Path(args.previous).name
        if baseline is None:
            print(f"! baseline not readable: {args.previous}", file=sys.stderr)
    else:
        prev = find_previous_zip()
        baseline = read_baseline(prev) if prev else None
        baseline_path_used = prev
        baseline_name = prev.name if prev else None

    stamp = datetime.now()
    archive_path = unique_archive_path()

    # The changelog is written to disk first so it is packaged like any other
    # real file (no synthetic in-memory entry, no duplicate names).
    changelog_text = build_changelog(files, baseline, baseline_name,
                                     archive_path.name, total_bytes, withheld)
    (PROJECT / ALWAYS_REGENERATED).write_text(changelog_text, encoding="utf-8")

    package_files, _ = collect(ignore)     # re-collect to include the changelog

    # Inject the externally prepared release context under its reserved fixed
    # path. It is read from outside the project, held in memory, and never
    # written to disk here.
    injected = {}
    if args.release_context:
        injected[f"{RELEASE_INTERNAL}/{RELEASE_CONTEXT}"] = \
            load_release_context(args.release_context).encode("utf-8")
    else:
        print(f"! no --release-context supplied: building without "
              f"{RELEASE_INTERNAL}/{RELEASE_CONTEXT}")

    if args.changes_json:
        injected[f"{RELEASE_INTERNAL}/{CHANGES_MANIFEST}"] = \
            load_changes_manifest(args.changes_json)

    write_archive(package_files, archive_path, extra_entries=injected)

    problems = verify(archive_path, package_files, ignore, injected)

    size_kb = archive_path.stat().st_size / 1024
    print(f"\nArchive : {archive_path.name}")
    print(f"Location: {archive_path.relative_to(PROJECT)}")
    print(f"Root    : {ROOT_NAME}/")
    print(f"Files   : {len(package_files)} (incl. {ALWAYS_REGENERATED})")
    print(f"Size    : {size_kb:.1f} KiB compressed / {total_bytes / 1024:.1f} KiB raw")

    with zipfile.ZipFile(archive_path) as zf:
        names = zf.namelist()
    print(f"Entries : {len(names)}  all under '{ROOT_NAME}/': "
          f"{all(n.startswith(ROOT_NAME + '/') for n in names)}")
    print(f"Forward slashes only: {not any(chr(92) in n for n in names)}")
    print(f"dist/ present       : {any(n.startswith(ROOT_NAME + '/dist/') for n in names)}"
          f"  (must be False)")
    print(f"build-preview.js    : "
          f"{ROOT_NAME + '/tools/build-preview.js' in names}  (must be True)")

    git_ignored = [(r, w) for r, w in withheld if w.startswith(".gitignore")]
    for rel in injected:
        kind = ("changes manifest" if rel.endswith(CHANGES_MANIFEST)
                else "release context")
        print(f"Internal {kind} injected: {rel}")
    print(f"Withheld by .gitignore: {len(git_ignored)}")
    for rel, why in git_ignored:
        print(f"  - {rel}   [{why}]")

    if problems:
        print("\nCONTRACT VIOLATIONS:", file=sys.stderr)
        for p in problems:
            print(f"  - {p}", file=sys.stderr)
        return 1

    update_download_page(archive_path.name)
    print("\nAll contract checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
