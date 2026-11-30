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
 *   bun export/export-tree.ts scan --dir <树>
 *     对整棵树跑验收搜索词，有命中就逐条列出并退出 1。
 *
 * 验收搜索词与放行规则（计划「Global Constraints」）：不分大小写搜 openbot|open-bot|open_bot|open.bot|copilotkit；
 * 放行只有依赖声明（package.json 的依赖名、bun.lock、导入路径里的 @copilotkit/）与许可证文件里
 * `Copyright (c) 2026 CopilotKit` 加 MIT 原文。逐行判定复用 rebrand/report.ts 的 scanText（R4 护栏的同一套放行），
 * 但不走 findLeftovers：它跳过 SKIP_PATHS 与品牌护栏路径、按保护清单放行 forever 条目，而导出出去的每个文件
 * 都进新仓库，一个都不能不看，保护清单在这里也不算放行。另外比 R4 多查两样：文件路径本身，以及二进制文件的原始字节。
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

export type Manifest = {
  rules: Rule[];
  /** 这些目录下的每个文件都必须被某条规则命中（逐文件去留清单），以 `/` 结尾。 */
  listed: string[];
};

export type Hit = {
  file: string;
  /** 0 表示命中不在某一行：文件路径本身或二进制文件。 */
  line: number;
  word: string;
  kind: "文本" | "路径" | "二进制";
  text: string;
};

/**
 * 清单格式：一行一条，`#` 起是注释。
 *   - <模式>      排除
 *   + <模式>      保留
 *   listed <目录>/  该目录下每个文件都要被某条规则命中
 * 多条规则命中同一文件时最后一条说了算（与 .gitignore 相同）；一条都不命中的文件保留。
 */
export function parseManifest(text: string): Manifest {
  const rules: Rule[] = [];
  const listed: string[] = [];
  text.split("\n").forEach((raw, index) => {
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
  return { rules, listed };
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

/** 对一棵树逐文件查验收搜索词。`files` 相对 `root`。 */
export function scanTree(root: string, files: readonly string[]): Hit[] {
  const hits: Hit[] = [];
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
      continue;
    }
    const text = buffer.toString("utf8");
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
  "用法: bun export/export-tree.ts apply --manifest <manifest.txt> --dir <树> | scan --dir <树>";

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
  } else if (command === "scan") {
    const dir = option(rest, "--dir");
    const hits = scanTree(dir, listFiles(dir));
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
