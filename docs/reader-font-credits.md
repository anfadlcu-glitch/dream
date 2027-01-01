# DREAM reader font credits

The five optional Korean webfonts are served by DREAM, not a third-party CDN. Each is a Korean/Latin WOFF2 build of its original family. All five remain licensed under the [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/); their copyright notices, any Reserved Font Name declarations, and the full original license text accompany the files in each font directory.

| Reading setting | Webfont family | Original family and pinned source | Shipped license |
| --- | --- | --- | --- |
| 문예 명조 | Dream Reed | [Noto Serif KR](https://github.com/google/fonts/tree/4662aa00aa3cbe69de11428b65ead922c2ab9683/ofl/notoserifkr) by Google | [LICENSE](../css/fonts/notoserifkr/LICENSE) |
| 고운 바탕 | Dream Linen | [Gowun Batang](https://github.com/google/fonts/tree/4662aa00aa3cbe69de11428b65ead922c2ab9683/ofl/gowunbatang) by The Gowun Batang Project Authors | [LICENSE](../css/fonts/gowunbatang/LICENSE) |
| 단정 고딕 | Dream Granite | [IBM Plex Sans KR](https://github.com/google/fonts/tree/4662aa00aa3cbe69de11428b65ead922c2ab9683/ofl/ibmplexsanskr) by IBM Corp. The upstream font reserves the name “Plex”; the derivative does not use it. | [LICENSE](../css/fonts/ibmplexsanskr/LICENSE) |
| 말랑 둥근 | Dream Beads | [Jua](https://github.com/google/fonts/tree/4662aa00aa3cbe69de11428b65ead922c2ab9683/ofl/jua) by The Jua Project Authors | [LICENSE](../css/fonts/jua/LICENSE) |
| 낙서 손글씨 | Dream Scribble | [Gaegu](https://github.com/google/fonts/tree/4662aa00aa3cbe69de11428b65ead922c2ab9683/ofl/gaegu) by The Gaegu Project Authors | [LICENSE](../css/fonts/gaegu/LICENSE) |

## Screen block font

| Where | Webfont family | Original family and pinned source | Shipped license |
| --- | --- | --- | --- |
| 익명게시판 직장인형 (`css/board-blind.css`) | Pretendard (Regular·Medium·SemiBold) | [Pretendard v1.3.9](https://github.com/orioncactus/pretendard) by Kil Hyung-jin. The files are the author's own published KS X 1001 subset WOFF2 builds (npm `pretendard@1.3.9`, `dist/web/static/woff2-subset/`), unmodified, so they keep the reserved name. | [LICENSE](../css/fonts/pretendard/LICENSE) |
| 퀘스트 알림 장면 (`css/quest-notice.css`) | Dream Quest Display · Dream Quest Mono · Dream Quest Comic | [Orbitron](https://github.com/google/fonts/tree/main/ofl/orbitron) by The Orbitron Project Authors (reserved name “Orbitron”, so the subset is renamed), [JetBrains Mono](https://github.com/google/fonts/tree/main/ofl/jetbrainsmono) by The JetBrains Mono Project Authors, [Black Han Sans](https://github.com/google/fonts/tree/main/ofl/blackhansans) by The Black Han Sans Project Authors. Subset with FontTools to Basic Latin (+ Hangul syllables for Black Han Sans) as WOFF2 with renamed internal names. | [LICENSE](../css/fonts/quest/LICENSE) |
| 효과글자 명조·먹붓 (`css/sfx-word.css`) | Noto Serif KR (Black) · Nanum Brush Script | [Noto Serif KR](https://fonts.google.com/noto/specimen/Noto+Serif+KR) by Google, [Nanum Brush Script](https://fonts.google.com/specimen/Nanum+Brush+Script) by NHN. Unmodified WOFF2 slices from npm `@fontsource/noto-serif-kr` and `@fontsource/nanum-brush-script`; only the slices with Hangul syllables or Basic Latin are kept. | [LICENSE](../css/fonts/noto-serif-kr-black/LICENSE) · [LICENSE](../css/fonts/nanum-brush-script/LICENSE) |

## Game font (not OFL)

`desk.html` (저승 전화접수처) uses 조선궁서체 (ChosunGs) by The Chosunilbo for its paper forms. It is free to use, embed and redistribute, but only unmodified and not for sale, so it is kept outside `css/fonts/` in `assets/desk/fonts/` with its own [LICENSE.txt](../assets/desk/fonts/LICENSE.txt) and is loaded by that page alone. The paragraph below is about the OFL fonts above, not this one.

These license permissions allow commercial reading and bundling/redistribution subject to the OFL, not selling a font by itself. The native reading settings, artwork, and manuscripts are not relicensed by the fonts. No endorsement by the original designers is implied.

## Building the web assets

Use Python with FontTools and Brotli. From the pinned sources above, stage the files in a source directory as follows:

| Directory | Copy to `original.ttf` | Copy with original name |
| --- | --- | --- |
| `notoserifkr` | `NotoSerifKR[wght].ttf` | `OFL.txt` |
| `gowunbatang` | `GowunBatang-Regular.ttf` | `OFL.txt` |
| `ibmplexsanskr` | `IBMPlexSansKR-Regular.ttf` | `OFL.txt` |
| `jua` | `Jua-Regular.ttf` | `OFL.txt` |
| `gaegu` | `Gaegu-Regular.ttf` | `OFL.txt` |

Run `python3 tools/vendor-reader-fonts.py SOURCE_DIRECTORY`. The build selects the regular weight, gives the modified fonts distinct internal names, compacts them as WOFF2 and sets disjoint range declarations for the common glyphs versus less common Hangul syllables. It copies the unmodified license text as `LICENSE` and retains the original attribution fields. Rare characters that aren't present in the original face and excluded scripts, including Hanja, use the reader's existing fallback. Original fonts and other weights can be obtained from the pinned upstream sources.
