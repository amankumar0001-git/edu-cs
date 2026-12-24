"""Run python -I scripts/check_secrets.py from the repo root before committing.

Check the proposed tree (the Git index), never untracked or unstaged files.
"""

import re
import subprocess
import sys
from fnmatch import fnmatchcase

PRIVATE_DIRS = {
    b".aws", b".ssh", b".continue", b"backups",
    # Generated trees can contain session data, local paths and vendored fixtures.
    b".playwright-mcp", b"playwright-report", b"test-results",
    b".venv", b"venv", b"node_modules",
}
PRIVATE_FILES = (
    b".env", b".env.*", b"*.env", b"*.env.*", b".netrc", b".npmrc", b".pypirc",
    b"credentials*", b"client_secret*.json", b"application_default_credentials.json",
    b"*service-account*.json", b"*service_account*.json", b"token.json",
    b"id_rsa*", b"id_ed25519*", b"*.pem", b"*.key", b"*.p12", b"*.pfx",
    b"rclone.conf", b"*.sql.gz", b"gitleaks*.json", b"gitleaks*.sarif",
)
PROVIDER_KEY = re.compile(rb"(?:gsk_|nvapi-|xai-)[A-Za-z0-9_-]{16,}", re.I)
ASSIGNMENT = re.compile(
    rb"""^\s*#?\s*(?:export\s+)?['"]?([A-Z_][A-Z0-9_]*)['"]?\s*=\s*(.*)$""", re.I
)
SENSITIVE = re.compile(
    rb"(?:^|_)(?:API_KEY|SECRET|SECRET_KEY|PRIVATE_KEY|ACCESS_KEY|TOKEN|PASSWORD|"
    rb"CLIENT_ID|EMAIL_USERNAME|DATABASE_URL|REDIS_URL)$", re.I
)
EMPTY = re.compile(rb"""(?:''|"")?\s*""")


def entries():
    """Reject forbidden paths before requesting any content from Git."""
    index = subprocess.check_output(
        ["git", "ls-files", "--full-name", "--stage", "-z", "--", ":/"],
        stderr=subprocess.DEVNULL,
    )
    for number, entry in enumerate(index.rstrip(b"\0").split(b"\0"), 1):
        if not entry:
            continue
        metadata, path = entry.split(b"\t", 1)
        mode, oid, stage = metadata.split()
        if stage != b"0":
            raise ValueError("Unmerged index")
        *dirs, name = path.lower().split(b"/")
        template = name == b".env.example"
        blocked_name = not template and any(fnmatchcase(name, glob) for glob in PRIVATE_FILES)
        if PRIVATE_DIRS.intersection(dirs) or blocked_name or (template and mode == b"120000"):
            yield number, None, False
        elif mode != b"160000":
            yield number, oid, template


def check():
    errors = 0
    # Use object IDs without checkout filters, symlink dereferencing or path arguments.
    with subprocess.Popen(
        ["git", "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
    ) as git:
        for number, oid, template in entries():
            # Omit even filenames since a credential can occur in a name.
            location = f"Git index entry {number}"
            if oid is None:
                print(f"{location}: forbidden private path, generated artifact or template symlink", file=sys.stderr)
                errors += 1
                continue
            git.stdin.write(oid + b"\n")
            git.stdin.flush()
            digest, kind, size = git.stdout.readline().split()
            if digest != oid or kind != b"blob":
                raise ValueError("Unexpected Git object")
            data = git.stdout.read(int(size))
            if len(data) != int(size) or git.stdout.read(1) != b"\n":
                raise ValueError("Incomplete Git object")
            match = PROVIDER_KEY.search(data)
            if match:
                line = data.count(b"\n", 0, match.start()) + 1
                print(f"{location}, line {line}: literal provider key", file=sys.stderr)
                errors += 1
            if template:
                for line, text in enumerate(data.removeprefix(b"\xef\xbb\xbf").splitlines(), 1):
                    assignment = ASSIGNMENT.match(text)
                    if not assignment or not SENSITIVE.search(assignment[1]):
                        continue
                    if not EMPTY.fullmatch(assignment[2]):
                        print(f"{location}, line {line}: leave sensitive example blank", file=sys.stderr)
                        errors += 1
        git.stdin.close()
        if git.wait():
            raise ValueError("Git failed")
    return int(bool(errors))


if __name__ == "__main__":
    try:
        sys.exit(check())
    except (OSError, ValueError, subprocess.SubprocessError):
        sys.exit("Cannot verify the Git index. Run from the repository root and resolve conflicts.")
