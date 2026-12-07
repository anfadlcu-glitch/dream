#!/usr/bin/env python3
"""Build the self-hosted Korean reader typefaces from OFL originals (fontTools and brotli).

Input layout: SOURCE/<slug>/original.ttf and SOURCE/<slug>/OFL.txt.
Exact source files and immutable upstream links are listed in docs/reader-font-credits.md.
"""
from pathlib import Path
import shutil
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FAMILIES = {
    'notoserifkr': 'Dream Reed',
    'gowunbatang': 'Dream Linen',
    'ibmplexsanskr': 'Dream Granite',
    'jua': 'Dream Beads',
    'gaegu': 'Dream Scribble',
}

CHOICES = {
    'notoserifkr': 'classic',
    'gowunbatang': 'linen',
    'ibmplexsanskr': 'clean',
    'jua': 'roundplay',
    'gaegu': 'scribble',
}

def ranges_for(codes):
    ranges = []
    for cp in sorted(codes):
        if ranges and ranges[-1][1] + 1 == cp:
            ranges[-1] = (ranges[-1][0], cp)
        else:
            ranges.append((cp, cp))
    return ', '.join('U+%04X' % a + ('-%04X' % b if a != b else '') for a, b in ranges)

def common_hangul(code):
    # The common syllables use the complete KS X 1001 Hangul allocation.
    try:
        data = chr(code).encode('euc_kr')
    except UnicodeEncodeError:
        return False
    return len(data) == 2 and 0xB0 <= data[0] <= 0xC8 and 0xA1 <= data[1] <= 0xFE

def make_build(font_source, license_source, dest, family):
    source_font = TTFont(font_source, recalcTimestamp=False)
    cmap = source_font.getBestCmap()
    selected = {cp for cp in cmap if
        0x20 <= cp <= 0x7E or 0xA0 <= cp <= 0x24F or 0x1100 <= cp <= 0x11FF or
        0x2000 <= cp <= 0x206F or cp in (0x20A9, 0x2212) or 0x3000 <= cp <= 0x303F or
        0x3130 <= cp <= 0x318F or 0xA960 <= cp <= 0xA97F or
        0xAC00 <= cp <= 0xD7FF or 0xFF00 <= cp <= 0xFFEF}
    base = {cp for cp in selected if not 0xAC00 <= cp <= 0xD7A3 or common_hangul(cp)}
    rare = selected - base
    pieces = [('basic', base)] + [
        ('extra-%d' % (i + 1), {cp for cp in rare if a <= cp < b})
        for i, (a,b) in enumerate(((0xAC00,0xBAF0),(0xBAF0,0xC980),(0xC980,0xD7A4)))
    ]
    dest.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(license_source, dest / 'LICENSE')
    css = ['/* Self-hosted Korean reader font. See this folder\'s LICENSE and docs/reader-font-credits.md. */']
    for suffix, cps in pieces:
        if not cps:
            continue
        font = TTFont(font_source, recalcTimestamp=False)
        if 'fvar' in font:
            instantiateVariableFont(font, {axis.axisTag: (400 if axis.axisTag=='wght' else axis.defaultValue) for axis in font['fvar'].axes}, inplace=True, static=True)
        names = font['name']
        naming_ids = {1,2,3,4,6,16,17,18,20,21,22,25}
        names.names = [n for n in names.names if n.nameID not in naming_ids]
        ps = family.replace(' ', '') + '-' + suffix
        for platform, encoding, language in [(3,1,0x409),(1,0,0)]:
            for i, name in {1:family,2:'Regular',3:ps,4:family,6:ps,16:family,17:'Regular'}.items():
                names.setName(name, i, platform, encoding, language)
        # Keep the original setup's attribution and licensing strings (including name IDs 0, 8, 9, 13 and 14).
        options = subset.Options()
        options.name_IDs = ['*']
        options.name_legacy = True
        options.name_languages = ['*']
        options.recalc_timestamp = False
        options.hinting = False
        selection = subset.Subsetter(options=options)
        selection.populate(unicodes=cps)
        selection.subset(font)
        font.flavor = 'woff2'
        filename = f'{suffix}.woff2'
        font.save(dest / filename)
        css += [
            '@font-face {',
            f"  font-family: '{family}';",
            '  font-style: normal;',
            '  font-weight: 400;',
            '  font-display: swap;',
            f"  src: url('./{filename}') format('woff2');",
            f'  unicode-range: {ranges_for(cps)};',
            '}',
        ]
        print(dest.name, suffix, len(cps), (dest / filename).stat().st_size, flush=True)
    fallback = "var(--font-round)" if dest.name == "jua" else "var(--font-sans)"
    css.append(f"body[data-font='{CHOICES[dest.name]}'] {{ --read-font: '{family}', {fallback}; }}")
    (dest / 'face.css').write_text('\n'.join(css) + '\n', encoding='utf-8')

if __name__ == '__main__':
    sources = Path(sys.argv[1])
    repo = Path(__file__).resolve().parents[1]
    wanted = sys.argv[2:] or list(FAMILIES)
    for slug in wanted:
        path = sources / slug
        make_build(path / 'original.ttf', path / 'OFL.txt', repo / 'css/fonts' / slug, FAMILIES[slug])
