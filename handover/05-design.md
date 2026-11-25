# Design: Answer booklet (25 Nov 2026)

- Shared by ATX, AA and ACCA Compass. Each app keeps its own accent.
- Paper #fdfdfb, ink #1c2230. Compass accent brass #8a6116 (was amber #b45309). ATX plum #4b2c82, AA teal #155e75. Compass has no study-text utility, so no margin rule yet.
- Font: Atkinson Hyperlegible Next Variable (self-hosted). Replaced Inter from Google Fonts, so text works offline.
- The one bold move: study text (`prose-*` utility) has the exam booklet's red margin rule (`--margin-rule`). `mark` looks like a highlighter (`--highlighter`). `booklet-margin` utility for other blocks.
- Days to exam is the big number on Today.
- No all-caps labels. Icons recoloured.
