import {
  lstatSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { isBinary } from "../rebrand/rename-map";
import { scanText } from "../rebrand/report";

/*
 * 导出脚本（export-clean-repo.sh）的两步，对一棵已经解开的树（`git archive` 的结果）操作：
 *
 *   bun export/export-tree.ts apply --manifest <manifest.txt> --dir <树>
 *     按去留清单删掉排除的文件；清单要求逐个登记的目录（`listed`）下有没登记的文件就退出 3，什么都不删。
 *   bun export/export-tree.ts verify --manifest <manifest.txt> --dir <树>
 *     复核：树里不剩任何按清单该排除的文件（不看 `.git/`），剩了就逐个列出并退出 2。
 *   bun export/export-tree.ts scan --manifest <manifest.txt> --dir <树>
 *     对整棵树跑验收搜索词，有命中就逐条列出并退出 1。清单里的 `allow` 登记按「路径 + 精确文本」放行。
 *
 * 验收搜索词与放行规则（计划「Global Constraints」）：不分大小写搜 openbot|open-bot|open_bot|open.bot|copilotkit；
 * 放行只有依赖声明（package.json 的依赖名、bun.lock、导入路径里的 @copilotkit/）与许可证文件里
 * `Copyright (c) 2026 CopilotKit` 加 MIT 原文。逐行判定复用 rebrand/report.ts 的 scanText（R4 护栏的同一套放行），
 * 但不走 findLeftovers：它跳过 SKIP_PATHS 与品牌护栏路径、按保护清单放行 forever 条目，而导出出去的每个文件
 * 都进新仓库，一个都不能不看，保护清单在这里也不算放行。另外比 R4 多查三样：文件路径本身、二进制文件的原始字节，
 * 以及看起来像 base64 的长串解码之后的内容（见 {@link encodedHits}）。
 *
 * 用户另外裁定（计划第 476 行的口径）：依赖引用与许可证段可以放行，但只按「路径 + 精确文本」逐处登记，
 * 写在清单的 `allow` 行里。登记的文本在该文件里必须恰好出现一次；同一文件里别的命中照样拦。
 */

const ANY_WORD = /openbot|open-bot|open_bot|open\.bot|copilotkit/i;
const ANY_WORD_GLOBAL = /openbot|open-bot|open_bot|open\.bot|copilotkit/gi;
/** 不放行任何保护片段：保护清单的 forever 条目是产品仓库内部的登记，不是验收的放行。 */
const NOTHING = /$^/g;

export type Rule = {
  keep: boolean;
  pattern: string;
  /** 清单里的行号，报告用。 */
  line: number;
};

/** 一处放行：`file` 里恰好一处 `text`（单行、逐字）里的命中不算。 */
export type Allow = {
  file: string;
  text: string;
  /** 清单里的行号，报告用。 */
  line: number;
};

export type Manifest = {
  rules: Rule[];
  /** 这些目录下的每个文件都必须被某条规则命中（逐文件去留清单），以 `/` 结尾。 */
  listed: string[];
  allows: Allow[];
};

export type Hit = {
  file: string;
  /** 0 表示命中不在某一行：文件路径本身或二进制文件。 */
  line: number;
  word: string;
  kind: "文本" | "路径" | "二进制" | "编码" | "登记";
  text: string;
};

/**
 * 清单格式：一行一条，`#` 起是注释。
 *   - <模式>      排除
 *   + <模式>      保留
 *   listed <目录>/  该目录下每个文件都要被某条规则命中
 *   allow <路径> <精确文本>  放行该文件里恰好一处的这段文本；文本是路径之后到行尾的全部内容（去掉首尾空白），
 *                           原样比对，所以这一行不能带注释
 * 多条规则命中同一文件时最后一条说了算（与 .gitignore 相同）；一条都不命中的文件保留。
 */
export function parseManifest(text: string): Manifest {
  const rules: Rule[] = [];
  const listed: string[] = [];
  const allows: Allow[] = [];
  text.split("\n").forEach((raw, index) => {
    const allow = /^allow\s+(\S+)\s+(\S.*?)\s*$/.exec(raw.trim());
    if (allow) {
      allows.push({
        file: allow[1] as string,
        text: allow[2] as string,
        line: index + 1,
      });
      return;
    }
    if (/^allow\b/.test(raw.trim()))
      throw new Error(
        `manifest 第 ${index + 1} 行：allow 后要跟路径和精确文本`,
      );
    const body = raw.replace(/(^|\s)#.*$/, "").trim();
    if (body === "") return;
    const match = /^([+-]|listed)\s+(\S+)$/.exec(body);
    if (!match)
      throw new Error(`manifest 第 ${index + 1} 行看不懂：${raw.trim()}`);
    const [, op, pattern] = match as unknown as [string, string, string];
    if (op === "listed") {
      if (!pattern.endsWith("/"))
        throw new Error(
          `manifest 第 ${index + 1} 行：listed 后要跟以 / 结尾的目录`,
        );
      listed.push(pattern);
    } else rules.push({ keep: op === "+", pattern, line: index + 1 });
  });
  return { rules, listed, allows };
}

const escapeRegExp = (text: string) =>
  text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");

/**
 * 模式写法：以 `/` 结尾的是目录（连同其下所有文件）；`*` 不跨 `/`，`**` 跨任意层；
 * 含 `/`（包括结尾的）的模式从树根起算，不含 `/` 的在任意层级按文件名匹配。
 */
export function patternToRegExp(pattern: string): RegExp {
  const directory = pattern.endsWith("/");
  const body = directory ? pattern.slice(0, -1) : pattern;
  const anchored = pattern.includes("/");
  const parts = body.split("/");
  const source = parts
    .map((part, index) => {
      const last = index === parts.length - 1;
      if (part === "**") return last ? ".*" : "(?:[^/]+/)*";
      return `${escapeRegExp(part).replaceAll("*", "[^/]*")}${last ? "" : "/"}`;
    })
    .join("");
  return new RegExp(
    `${anchored ? "^" : "(?:^|/)"}${source}${directory ? "/" : "(?:/|$)"}`,
  );
}

/** 文件命中的最后一条规则；没有规则命中时给 undefined。 */
export function decide(path: string, rules: readonly Rule[]): Rule | undefined {
  let last: Rule | undefined;
  for (const rule of rules)
    if (patternToRegExp(rule.pattern).test(path)) last = rule;
  return last;
}

export function classify(files: readonly string[], manifest: Manifest) {
  const kept: string[] = [];
  const excluded: Array<{ file: string; rule: Rule }> = [];
  const unlisted: string[] = [];
  for (const file of files) {
    const rule = decide(file, manifest.rules);
    if (!rule && manifest.listed.some((dir) => file.startsWith(dir)))
      unlisted.push(file);
    if (rule && !rule.keep) excluded.push({ file, rule });
    else kept.push(file);
  }
  return { kept, excluded, unlisted };
}

/** `files` 里按清单该排除、却还在的文件。 */
export function leftoverExcluded(
  files: readonly string[],
  manifest: Manifest,
): string[] {
  return files.filter((file) => {
    const rule = decide(file, manifest.rules);
    return rule !== undefined && !rule.keep;
  });
}

/** 树里的所有文件（含符号链接，不跟进），相对树根、按字典序。 */
export function listFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string, prefix: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(join(dir, entry.name), rel);
      else out.push(rel);
    }
  };
  walk(root, "");
  return out.sort();
}

/** 从下往上删掉空目录（树根本身不删）。 */
function pruneEmpty(dir: string, isRoot = true): boolean {
  let empty = true;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && pruneEmpty(join(dir, entry.name), false))
      continue;
    empty = false;
  }
  if (empty && !isRoot) rmdirSync(dir);
  return empty;
}

/** bun.lock 整个是依赖声明：只放行依赖名所在的 copilotkit 族，openbot 族照常算命中。 */
const isLockfile = (file: string) => /(?:^|\/)bun\.lock$/.test(file);

/**
 * 看起来像 base64 的串：标准与 URL 安全两种字母表，至少 {@link MIN_ENCODED} 个字符，可带结尾的 `=`。
 *
 * 阈值 10：最短的搜索词 openbot 单独编码是 10 个有效字符（`b3BlbmJvdA`），再短的串装不下任何一个搜索词，
 * 不必解码。阈值只决定解码多少串，不决定误伤：只有解码结果里真的出现搜索词才拦。随机串解码后恰好拼出
 * 某个 7 字节的词（不分大小写）的概率每个位置约 (2/256)^7 ≈ 2^-49，整棵树加起来也可以忽略。
 */
const MIN_ENCODED = 10;
const ENCODED_RUN = new RegExp(`[A-Za-z0-9+/_-]{${MIN_ENCODED},}={0,2}`, "g");
/** 解码出来的内容里可能还套着一层编码（证明文件里的证书、载荷），最多再往下解两层。 */
const MAX_DEPTH = 3;

/** 串的前面可能沾着不属于编码的字母（`key=…` 之类），按 0–3 个字符的四种起点各解一次。 */
function decodings(run: string): string[] {
  const body = run.replace(/=+$/, "").replaceAll("-", "+").replaceAll("_", "/");
  const out: string[] = [];
  for (
    let offset = 0;
    offset < 4 && body.length - offset >= MIN_ENCODED;
    offset++
  ) {
    // 不补 `=`、不截尾：Buffer 照样解出最后不满 4 个字符的那一组，词落在串尾也不漏。
    out.push(Buffer.from(body.slice(offset), "base64").toString("latin1"));
  }
  return out;
}

/** `text` 里的编码串逐个解码（可嵌套），返回每个解码后含搜索词的串：起点、串长与命中的词和上下文。 */
export function encodedHits(
  text: string,
  depth = 1,
): Array<{ index: number; length: number; word: string; context: string }> {
  const found: Array<{
    index: number;
    length: number;
    word: string;
    context: string;
  }> = [];
  for (const match of text.matchAll(ENCODED_RUN)) {
    const run = match[0];
    let hit: { word: string; context: string } | undefined;
    for (const decoded of decodings(run)) {
      const word = ANY_WORD.exec(decoded);
      if (word) {
        const at = word.index;
        hit = {
          word: word[0],
          context: decoded
            .slice(Math.max(0, at - 30), at + word[0].length + 30)
            .replace(/[^\x20-\x7e]/g, "."),
        };
        break;
      }
      if (depth < MAX_DEPTH) {
        const inner = encodedHits(decoded, depth + 1)[0];
        if (inner) {
          hit = { word: inner.word, context: `（再解一层）${inner.context}` };
          break;
        }
      }
    }
    if (hit)
      found.push({ index: match.index ?? 0, length: run.length, ...hit });
  }
  return found;
}

/** 把登记过的那一处换成等长的空格：只放行它，同一文件里别处照常查。返回替换后的文本与没对上的登记。 */
export function maskAllowed(
  text: string,
  allows: readonly Allow[],
): { text: string; problems: Array<{ allow: Allow; count: number }> } {
  let out = text;
  const problems: Array<{ allow: Allow; count: number }> = [];
  for (const allow of allows) {
    const count = out.split(allow.text).length - 1;
    if (count !== 1) {
      problems.push({ allow, count });
      continue;
    }
    out = out.replace(allow.text, " ".repeat(allow.text.length));
  }
  return { text: out, problems };
}

const lineAt = (text: string, index: number) =>
  text.slice(0, index).split("\n").length;

/** 对一棵树逐文件查验收搜索词。`files` 相对 `root`；`allows` 是清单里的放行登记。 */
export function scanTree(
  root: string,
  files: readonly string[],
  allows: readonly Allow[] = [],
): Hit[] {
  const hits: Hit[] = [];
  const present = new Set(files);
  for (const allow of allows)
    if (!present.has(allow.file))
      hits.push({
        file: allow.file,
        line: 0,
        word: "-",
        kind: "登记",
        text: `manifest 第 ${allow.line} 行的放行登记指向的文件不在导出树里`,
      });
  for (const file of files) {
    for (const match of file.matchAll(ANY_WORD_GLOBAL))
      hits.push({ file, line: 0, word: match[0], kind: "路径", text: file });
    const full = join(root, file);
    if (lstatSync(full).isSymbolicLink()) continue;
    const buffer = readFileSync(full);
    if (isBinary(buffer)) {
      const raw = buffer.toString("latin1");
      const match = ANY_WORD.exec(raw);
      if (match)
        hits.push({
          file,
          line: 0,
          word: match[0],
          kind: "二进制",
          text: `二进制文件里有 ${raw.match(ANY_WORD_GLOBAL)?.length ?? 1} 处`,
        });
      for (const encoded of encodedHits(raw))
        hits.push({
          file,
          line: 0,
          word: encoded.word,
          kind: "编码",
          text: `二进制文件第 ${encoded.index} 字节起的 ${encoded.length} 个字符解码后：${encoded.context}`,
        });
      continue;
    }
    const masked = maskAllowed(
      buffer.toString("utf8"),
      allows.filter((allow) => allow.file === file),
    );
    for (const { allow, count } of masked.problems)
      hits.push({
        file,
        line: 0,
        word: "-",
        kind: "登记",
        text: `manifest 第 ${allow.line} 行的放行文本在文件里出现 ${count} 次，要恰好 1 次：${allow.text}`,
      });
    const text = masked.text;
    for (const encoded of encodedHits(text))
      hits.push({
        file,
        line: lineAt(text, encoded.index),
        word: encoded.word,
        kind: "编码",
        text: `${encoded.length} 个字符的编码串解码后：${encoded.context}`,
      });
    if (!ANY_WORD.test(text)) continue;
    const lines = text.split("\n");
    for (const found of scanText(file, text, NOTHING)) {
      if (isLockfile(file) && found.family === "copilotkit") continue;
      hits.push({
        file,
        line: found.line,
        word: found.word,
        kind: "文本",
        text: (lines[found.line - 1] ?? "").trim().slice(0, 200),
      });
    }
  }
  return hits;
}

export function formatHits(hits: readonly Hit[]): string {
  return hits
    .map(
      (hit) =>
        `${hit.file}${hit.line > 0 ? `:${hit.line}` : ""}: [${hit.kind}] ${hit.word} | ${hit.text}`,
    )
    .join("\n");
}

const USAGE =
  "用法: bun export/export-tree.ts apply|verify|scan --manifest <manifest.txt> --dir <树>";

function fail(message: string, code = 2): never {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function option(argv: string[], name: string): string {
  const at = argv.indexOf(name);
  const value = at >= 0 ? argv[at + 1] : undefined;
  if (!value) fail(`缺 ${name}\n${USAGE}`);
  return value;
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "apply") {
    const dir = option(rest, "--dir");
    const manifest = parseManifest(
      readFileSync(option(rest, "--manifest"), "utf8"),
    );
    const { kept, excluded, unlisted } = classify(listFiles(dir), manifest);
    if (unlisted.length > 0)
      fail(
        `${unlisted.length} 个文件在要求逐个登记的目录（${manifest.listed.join(" ")}）下却没登记去留，先补进 manifest.txt：\n${unlisted.join("\n")}`,
        3,
      );
    for (const { file } of excluded) rmSync(join(dir, file), { force: true });
    pruneEmpty(dir);
    process.stdout.write(
      `排除 ${excluded.length} 个文件，保留 ${kept.length} 个\n${excluded
        .map(
          ({ file, rule }) =>
            `  - ${file}（manifest 第 ${rule.line} 行 ${rule.pattern}）`,
        )
        .join("\n")}\n`,
    );
  } else if (command === "verify") {
    const dir = option(rest, "--dir");
    const manifest = parseManifest(
      readFileSync(option(rest, "--manifest"), "utf8"),
    );
    const files = listFiles(dir).filter(
      (file) => file !== ".git" && !file.startsWith(".git/"),
    );
    const left = leftoverExcluded(files, manifest);
    if (left.length > 0)
      fail(`${left.length} 个该排除的文件还在导出树里：\n${left.join("\n")}`);
    process.stdout.write("复核：该排除的文件都不在导出树里\n");
  } else if (command === "scan") {
    const dir = option(rest, "--dir");
    const manifest = parseManifest(
      readFileSync(option(rest, "--manifest"), "utf8"),
    );
    const hits = scanTree(dir, listFiles(dir), manifest.allows);
    if (hits.length > 0) {
      process.stderr.write(
        `验收搜索词有 ${hits.length} 处命中，不导出：\n${formatHits(hits)}\n`,
      );
      process.exit(1);
    }
    process.stdout.write("验收搜索词 0 处命中\n");
  } else fail(USAGE);
}

if (import.meta.main) main();
