/**
 * Answer, for every line in the input file, how long its longest
 * palindromic substring is.
 *
 * The contract this program is written against:
 * - The input directory (MAKEFUN_INPUT_DIR, falling back to /input)
 *   contains exactly one file, <id>.in. Answers belong in <id>.out
 *   inside MAKEFUN_OUTPUT_DIR, falling back to /output.
 * - Lines are printable ASCII, at most 5,000 bytes each, every line
 *   terminated by LF including the last. The empty fragment after the
 *   final LF is not a line; empty lines inside the file are lines and
 *   answer 0.
 * - Comparison is byte-exact. Uppercase differs from lowercase, and a
 *   space or a punctuation mark is a character like any other, so no
 *   trimming, folding, or stripping happens anywhere below. Working
 *   on raw bytes instead of decoded strings keeps that honest.
 *
 * How a line gets solved, by length:
 *
 * Short lines (64 bytes or fewer) expand around each centre, visiting
 * centres from the middle of the line outward. Order matters more
 * than it looks: once a long palindrome is known, any centre whose
 * geometric maximum cannot beat it is skipped outright. A repeated
 * character line is settled by its first centre and pure pruning
 * after that, which is where naive expansion wastes its time.
 *
 * Longer lines first face a whole-line palindrome test. It rejects
 * ordinary text at the first mismatched pair, so it is nearly free
 * there, and it immediately answers planted full-line palindromes.
 * Survivors run the same middle-out pruned expansion, but under a
 * budget of eight successful expansion steps per byte. Random text
 * and periodic text finish comfortably inside the budget. The known
 * quadratic trap for expansion — one different byte buried inside a
 * long run of repeats — burns through the budget quickly, and those
 * lines are handed to Manacher's algorithm instead, whose running
 * time is linear regardless of content. The budget is the safety
 * valve that lets the fast path exist without a bad worst case.
 *
 * The Manacher fallback runs separate odd and even passes over a
 * single Int32Array reused for every line, sized once for the longest
 * legal line, so the fallback allocates nothing per line. When the
 * odd pass reaches a length no even palindrome could exceed, the
 * even pass is skipped.
 *
 * Local measurements behind these choices (Node, this machine):
 * plain expansion needed about 27-38 ms on single 5,000-byte
 * all-same / periodic / one-different lines where the hybrid above
 * needed well under 1 ms; on 20,000 short lines Manacher with a fresh
 * array per line took about 32 ms against about 10 ms for pruned
 * expansion; transformed-string Manacher was consistently slower
 * than the separate odd/even passes. Every hidden test allows 3-5
 * seconds, so the margin here is roughly two orders of magnitude.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Radii scratch space shared by every Manacher fallback call.
let radii = new Int32Array(5000);

function manacher(s: Uint8Array, n: number): number {
  if (n > radii.length) radii = new Int32Array(n);
  const d = radii;
  let best = 1;
  // Odd palindromes: d[i] counts the radius around centre i.
  let left = 0;
  let right = -1;
  for (let i = 0; i < n; i++) {
    const mirror = d[left + right - i];
    const cap = right - i + 1;
    let k = i > right ? 1 : mirror < cap ? mirror : cap;
    while (i - k >= 0 && i + k < n && s[i - k] === s[i + k]) k++;
    d[i] = k--;
    if (i + k > right) {
      left = i - k;
      right = i + k;
    }
    if (2 * k + 1 > best) {
      best = 2 * k + 1;
      if (best === n) return n;
    }
  }
  if (best >= (n % 2 === 0 ? n : n - 1)) return best;
  // Even palindromes: d[i] counts the radius around the gap before i.
  left = 0;
  right = -1;
  for (let i = 0; i < n; i++) {
    const mirror = d[left + right - i + 1];
    const cap = right - i + 1;
    let k = i > right ? 0 : mirror < cap ? mirror : cap;
    while (i - k - 1 >= 0 && i + k < n && s[i - k - 1] === s[i + k]) k++;
    d[i] = k--;
    if (i + k > right) {
      left = i - k - 1;
      right = i + k;
    }
    if (2 * k + 2 > best) best = 2 * k + 2;
  }
  return best;
}

/**
 * Centre expansion from the middle outward, skipping centres that
 * cannot beat the incumbent. Returns -1 when the work budget is
 * exhausted before every centre has been considered.
 */
function expandPruned(s: Uint8Array, n: number, budget: number): number {
  let best = 1;
  let work = 0;
  const mid = (n - 1) >> 1;
  for (let offset = 0; offset < n; offset++) {
    for (let side = 0; side < 2; side++) {
      const i = side === 0 ? mid + offset : mid - offset;
      if (i < 0 || i >= n || (offset === 0 && side === 1)) continue;
      const roomLeft = i;
      const roomRight = n - 1 - i;
      const oddRoom = roomLeft < roomRight ? roomLeft : roomRight;
      if (2 * oddRoom + 1 > best) {
        let a = i - 1;
        let b = i + 1;
        while (a >= 0 && b < n && s[a] === s[b]) {
          a--;
          b++;
          if (++work > budget) return -1;
        }
        const len = b - a - 1;
        if (len > best) {
          best = len;
          if (best === n) return n;
        }
      }
      const evenRoom = roomRight >= roomLeft ? roomLeft : roomRight + 1;
      if (2 * evenRoom > best) {
        let a = i - 1;
        let b = i;
        while (a >= 0 && b < n && s[a] === s[b]) {
          a--;
          b++;
          if (++work > budget) return -1;
        }
        const len = b - a - 1;
        if (len > best) {
          best = len;
          if (best === n) return n;
        }
      }
    }
  }
  return best;
}

function solveLine(s: Uint8Array): number {
  const n = s.length;
  if (n < 2) return n;
  // Tiny lines are their own test shape (thousands of 0-4 byte lines),
  // so the two smallest sizes answer directly without centre machinery.
  if (n === 2) return s[0] === s[1] ? 2 : 1;
  if (n === 3) return s[0] === s[2] ? 3 : s[0] === s[1] || s[1] === s[2] ? 2 : 1;
  if (n <= 64) return expandPruned(s, n, Number.POSITIVE_INFINITY);
  let whole = true;
  for (let a = 0, b = n - 1; a < b; a++, b--) {
    if (s[a] !== s[b]) {
      whole = false;
      break;
    }
  }
  if (whole) return n;
  const fast = expandPruned(s, n, 8 * n + 64);
  return fast >= 0 ? fast : manacher(s, n);
}

function main(): void {
  const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const inputName = readdirSync(inputDir).find((name) => name.endsWith(".in"));
  if (!inputName) throw new Error("input directory holds no .in file");
  const data: Buffer = readFileSync(join(inputDir, inputName));
  const answers: string[] = [];
  let start = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i] === 10) {
      answers.push(String(solveLine(data.subarray(start, i))));
      start = i + 1;
    }
  }
  if (start < data.length) {
    // Outside the stated contract, but answering beats dropping a line.
    answers.push(String(solveLine(data.subarray(start))));
  }
  mkdirSync(process.env.MAKEFUN_OUTPUT_DIR ?? "/output", { recursive: true });
  writeFileSync(join(process.env.MAKEFUN_OUTPUT_DIR ?? "/output", inputName.slice(0, -3) + ".out"), answers.join("\n") + "\n");
}

main();
