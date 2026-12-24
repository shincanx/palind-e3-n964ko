# First to Pass: Longest Palindromic Substring

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-longest-627f8a95.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-longest-627f8a95)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-longest-627f8a95/shincanx/palind-e3-n964ko/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-longest-627f8a95)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-longest-627f8a95/shincanx/palind-e3-n964ko/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-longest-627f8a95)

Entry for the [make.fun bounty](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-longest-627f8a95):
for each input line, write the length of its longest palindromic substring.

`main.ts` (Node.js 22, built-in modules only) reads the single `<id>.in`
file from `MAKEFUN_INPUT_DIR` (else `/input`) and writes one decimal
length per line to `<id>.out` in `MAKEFUN_OUTPUT_DIR` (else `/output`).
Characters compare exactly as written; an empty line answers 0.

Approach: short lines expand around centres middle-out with incumbent
pruning; long lines get a whole-line palindrome check, then the same
pruned expansion under a linear work budget, falling back to Manacher's
algorithm (odd/even passes over one reused `Int32Array`) when the budget
runs out. Worst case stays linear; typical lines finish far faster.
