"""Build allowlisted, credential-free directory packages. Requires Python 3."""
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent.parent
VERSION = json.loads((ROOT / 'package.json').read_text())['version']
SKILLS = ['seo-setup', 'search-console', 'keyword-plan', 'ai-visibility-audit', 'listicle-hunt', 'weekly-review']
DIST = ROOT / 'dist'
DIST.mkdir(exist_ok=True)
skill_dir = DIST / 'clawhub' / 'seobyagents'
skill_dir.mkdir(parents=True, exist_ok=True)
(skill_dir / 'SKILL.md').write_bytes((ROOT / 'SKILL.md').read_bytes())
print('dist/clawhub/seobyagents/SKILL.md: standalone skill staged; not published')

MANIFESTS = {
    'chatgpt': ['.codex-plugin/plugin.json', '.mcp.json'],
    'claude': ['.claude-plugin/plugin.json', '.mcp.json'],
}
for surface, manifests in MANIFESTS.items():
    source = ROOT / 'integrations' / surface
    files = [(source / name, name) for name in manifests]
    files += [(ROOT / 'skills' / name / 'SKILL.md', f'skills/{name}/SKILL.md') for name in SKILLS]
    files += [(ROOT / 'LICENSE', 'LICENSE')]
    files += [(source / 'README.md', 'README.md')]
    if surface == 'claude':
        files += [(source / '.claude-plugin' / 'icon.png', '.claude-plugin/icon.png')]
        # Claude's directory installs a GitHub folder, so keep its contents
        # self-contained as well as building the downloadable archive.
        for path, target in files:
            destination = source / target
            if path != destination:
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(path.read_bytes())
    archive = DIST / f'seobyagents-{surface}-{VERSION}.zip'
    with ZipFile(archive, 'w', ZIP_DEFLATED) as out:
        for path, target in files:
            if path.is_symlink():
                raise ValueError(f'Symlink not allowed: {path}')
            data = path.read_bytes()
            if b'sba_live_' in data or b'Bearer ' in data:
                raise ValueError(f'Credential-like content in directory package: {target}')
            entry = ZipInfo(target, date_time=(2026, 1, 1, 0, 0, 0))
            entry.compress_type = ZIP_DEFLATED
            entry.external_attr = 0o644 << 16
            out.writestr(entry, data)
    with ZipFile(archive) as check:
        assert check.testzip() is None
        assert 'skills/link-building/SKILL.md' not in check.namelist()
        assert 'README.md' in check.namelist()
    print(f'{archive.relative_to(ROOT)}: {len(files)} files, six skills; no buying skill')
