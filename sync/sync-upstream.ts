import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import {
  buildLasting,
  buildProtect,
  isBinary,
  isGuardPath,
  isSkipped,
  type ProtectEntry,
  readProtectEntries,
  renamePath,
  renameText,
} from "../rebrand/rename-map";
import { type Leftover, scanText } from "../rebrand/report";

/*
 * 上游同步：把上游新版本按改名表改名后，与产品仓库 xiongbao/ 做三方合并，结果放到产品仓库的新分支。
 *
 *   bun sync/sync-upstream.ts --upstream <git 地址> --target <上游提交> --product <产品仓库路径>
 *     [--dirs app,extension,shared,mobile,agent-*,api,tokens,management-agent,docs]
 *     [--branch <新分支名>] [--base <产品仓库里的起点，默认 HEAD>] [--state <state.json>]
 *
 *   bun sync/sync-upstream.ts --confirm --target <上游提交> --product <产品仓库路径>
 *     [--into <产品主线，默认 origin/main，没有就 main>] [--state <state.json>]
 *
 * 做法：取上游旧同步点（state.json 的 commit）与目标提交两棵树里 --dirs 范围内的文件 → 对两棵树套同一张
 * 改名表（内容 + 路径，保护清单只剩 forever、R5 与上游自有地址）→ 以改名后的旧同步点为共同祖先，与产品仓库
 * 对应目录做 `git merge-tree` 三方合并（在临时仓库里做，上游原始对象不进产品仓库）→ 合并结果作为产品
 * 当前提交的子提交写到新分支（不碰产品的工作区与当前分支）→ 打印剩余旧词报告与冲突文件列表。
 *
 * 上游仓库根对应产品仓库的 xiongbao/。state.json 只在 --confirm 时更新：同步提交合进产品主线之后。
 *
 * 退出码：0 合并干净；1 有冲突（分支照建，冲突文件里留着冲突标记），或 --confirm 时还没合进主线；2 参数或环境错误。
 */

export const DEFAULT_DIRS: readonly string[] = [
  "app",
  "extension",
  "shared",
  "mobile",
  "agent-*",
  "api",
  "tokens",
  "management-agent",
  "docs",
];

/** 产品仓库里对应上游仓库根的目录。 */
export const PRODUCT_ROOT = "xiongbao/";

const DEFAULT_STATE = join(import.meta.dir, "state.json");

const TRAILER_FROM = "Upstream-Sync-From";
const TRAILER_TARGET = "Upstream-Sync-Target";

const USAGE = [
  "用法:",
  "  bun sync/sync-upstream.ts --upstream <git 地址> --target <上游提交> --product <产品仓库路径>",
  `    [--dirs ${DEFAULT_DIRS.join(",")}] [--branch <新分支名>] [--base <起点，默认 HEAD>] [--state <state.json>]`,
  "  bun sync/sync-upstream.ts --confirm --target <上游提交> --product <产品仓库路径> [--into <主线>] [--state <state.json>]",
].join("\n");

export type SyncState = { upstream: string; commit: string };

class UsageError extends Error {}

type Entry = { mode: string; type: string; oid: string; path: string };

type GitOptions = {
  input?: string | Buffer;
  env?: Record<string, string>;
  /** 这些退出码不算失败（如 merge-tree 有冲突时的 1）。 */
  ok?: number[];
};

function gitRaw(cwd: string, args: string[], options: GitOptions = {}) {
  const result = Bun.spawnSync(
    ["git", "-c", "core.hooksPath=/dev/null", ...args],
    {
      cwd,
      stdin:
        options.input === undefined ? "ignore" : Buffer.from(options.input),
      env: { ...process.env, ...options.env },
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  const ok = options.ok ?? [0];
  if (!ok.includes(result.exitCode))
    throw new Error(
      `git ${args.join(" ")}（在 ${cwd}）失败：${result.stderr.toString().trim()}`,
    );
  return { code: result.exitCode, stdout: result.stdout as Buffer };
}

const git = (cwd: string, args: string[], options?: GitOptions) =>
  gitRaw(cwd, args, options).stdout.toString().trim();

const gitOk = (cwd: string, args: string[]) =>
  gitRaw(cwd, args, { ok: [0, 1, 128] }).code === 0;

/** `ls-tree -r -z` 的输出。 */
function lsTree(cwd: string, treeish: string, paths: string[] = []): Entry[] {
  const out = gitRaw(cwd, [
    "ls-tree",
    "-r",
    "-z",
    "--full-tree",
    treeish,
    "--",
    ...paths,
  ]).stdout.toString();
  return out
    .split("\0")
    .filter(Boolean)
    .map((line) => {
      const tab = line.indexOf("\t");
      const [mode, type, oid] = line.slice(0, tab).split(" ") as [
        string,
        string,
        string,
      ];
      return { mode, type, oid, path: line.slice(tab + 1) };
    });
}

/** 一次读出一批 blob 的内容（`cat-file --batch`）。 */
function readBlobs(cwd: string, oids: string[]): Map<string, Buffer> {
  const blobs = new Map<string, Buffer>();
  const unique = [...new Set(oids)];
  if (unique.length === 0) return blobs;
  const out = gitRaw(cwd, ["cat-file", "--batch"], {
    input: `${unique.join("\n")}\n`,
  }).stdout;
  let at = 0;
  while (at < out.length) {
    const newline = out.indexOf(10, at);
    const header = out.subarray(at, newline).toString();
    const [oid, type, size] = header.split(" ");
    if (type === "missing" || !oid || !size)
      throw new Error(`读不到对象：${header}`);
    const start = newline + 1;
    const end = start + Number(size);
    blobs.set(oid, Buffer.from(out.subarray(start, end)));
    at = end + 1;
  }
  return blobs;
}

/** 把一批内容写成 blob，返回各自的对象名（一次 `hash-object --stdin-paths`，不套任何过滤器）。 */
function writeBlobs(
  cwd: string,
  scratch: string,
  contents: Buffer[],
): string[] {
  if (contents.length === 0) return [];
  const paths = contents.map((content, index) => {
    const path = join(scratch, `blob-${index}`);
    writeFileSync(path, content);
    return path;
  });
  const out = git(cwd, ["hash-object", "-w", "--no-filters", "--stdin-paths"], {
    input: `${paths.join("\n")}\n`,
  });
  for (const path of paths) rmSync(path, { force: true });
  return out.split("\n");
}

/** 用一份临时索引把条目写成树。 */
function writeTree(
  cwd: string,
  scratch: string,
  name: string,
  entries: Entry[],
): string {
  const index = join(scratch, `index-${name}`);
  const env = { GIT_INDEX_FILE: index };
  git(cwd, ["read-tree", "--empty"], { env });
  if (entries.length > 0)
    git(cwd, ["update-index", "-z", "--index-info"], {
      env,
      input: entries
        .map((entry) => `${entry.mode} ${entry.oid}\t${entry.path}\0`)
        .join(""),
    });
  return git(cwd, ["write-tree"], { env });
}

const globToRegExp = (glob: string) =>
  new RegExp(
    `^${glob
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join("[^/]*")}$`,
  );

/** 顶层目录名是否落在 --dirs 里（支持 `*` 通配）。 */
export function dirMatcher(dirs: readonly string[]): (name: string) => boolean {
  const patterns = dirs.map(globToRegExp);
  return (name) => patterns.some((pattern) => pattern.test(name));
}

const topDir = (path: string) =>
  path.includes("/") ? path.slice(0, path.indexOf("/")) : undefined;

/** 上游路径在产品仓库里的路径：跳过路径不改名，其余每一段套改名表。 */
export function productPathOf(upstreamPath: string): string {
  const plain = `${PRODUCT_ROOT}${upstreamPath}`;
  return isSkipped(plain)
    ? plain
    : `${PRODUCT_ROOT}${renamePath(upstreamPath)}`;
}

/** 按文件取保护正则，带作用域的文件各自缓存。 */
function protectCache(
  entries: readonly ProtectEntry[],
  build: (file?: string) => RegExp,
) {
  const scoped = new Set<string>();
  for (const entry of entries)
    if (entry.file) {
      scoped.add(entry.file);
      scoped.add(renamePath(entry.file));
    }
  const base = build();
  const perFile = new Map<string, RegExp>();
  return {
    scoped,
    get(file: string) {
      if (!scoped.has(file)) return base;
      let regex = perFile.get(file);
      if (!regex) {
        regex = build(file);
        perFile.set(file, regex);
      }
      return regex;
    },
  };
}

type Renamed = Entry & { upstreamPath: string };

/**
 * 上游一棵树里 --dirs 范围内的文件，套改名表后的条目（路径已是产品路径）。
 * 内容改了的写成新 blob；没改的沿用原对象。两个上游路径改名后撞到同一个产品路径时报错。
 */
function renameTree(
  repo: string,
  scratch: string,
  commit: string,
  inDirs: (name: string) => boolean,
  protect: ReturnType<typeof protectCache>,
  cache: Map<string, string>,
): Renamed[] {
  const entries = lsTree(repo, commit).filter((entry) => {
    const dir = topDir(entry.path);
    return dir !== undefined && inDirs(dir);
  });
  const blobs = readBlobs(
    repo,
    entries.filter((entry) => entry.type === "blob").map((entry) => entry.oid),
  );
  const pending: Array<{ key: string; content: Buffer }> = [];
  const result: Renamed[] = [];
  const seen = new Map<string, string>();
  for (const entry of entries) {
    const path = productPathOf(entry.path);
    const clash = seen.get(path);
    if (clash !== undefined)
      throw new Error(`上游的 ${clash} 与 ${entry.path} 改名后都成了 ${path}`);
    seen.set(path, entry.path);
    result.push({ ...entry, path, upstreamPath: entry.path });
    if (entry.type !== "blob") continue;
    const key = `${entry.oid}\0${protect.scoped.has(path) ? path : ""}\0${entry.mode}`;
    if (cache.has(key)) continue;
    const buffer = blobs.get(entry.oid) as Buffer;
    let renamed: string | undefined;
    if (entry.mode === "120000") {
      renamed = renamePath(buffer.toString("utf8"));
    } else if (!isSkipped(path) && !isBinary(buffer)) {
      renamed = renameText(buffer.toString("utf8"), protect.get(path));
    }
    if (renamed === undefined || renamed === buffer.toString("utf8")) {
      cache.set(key, entry.oid);
    } else {
      cache.set(key, "");
      pending.push({ key, content: Buffer.from(renamed, "utf8") });
    }
  }
  const written = writeBlobs(
    repo,
    scratch,
    pending.map((item) => item.content),
  );
  pending.forEach((item, index) => {
    cache.set(item.key, written[index] as string);
  });
  for (const entry of result) {
    if (entry.type !== "blob") continue;
    const key = `${entry.oid}\0${protect.scoped.has(entry.path) ? entry.path : ""}\0${entry.mode}`;
    entry.oid = cache.get(key) as string;
  }
  return result;
}

export type SyncReportHit = Leftover & {
  /** missed：改名表漏掉的新词；upstream-owned：上游自有地址（不改名，待删）。 */
  kind: "missed" | "upstream-owned";
};

export type SyncResult = {
  branch: string;
  commit: string;
  base: string;
  target: string;
  dirs: string[];
  conflicts: string[];
  changed: string[];
  leftovers: SyncReportHit[];
};

export type SyncOptions = {
  upstream: string;
  target: string;
  product: string;
  dirs?: readonly string[];
  branch?: string;
  /** 产品仓库里合并的起点，默认 HEAD。 */
  base?: string;
  state: SyncState;
};

/** 在临时仓库里取上游的一个提交（对象名或引用名都行），返回完整对象名。 */
function fetchUpstream(repo: string, url: string, revs: string[]): string[] {
  const resolved: string[] = [];
  let fetchedAll = false;
  for (const rev of revs) {
    if (gitOk(repo, ["fetch", "-q", "--no-tags", url, rev])) {
      resolved.push(
        git(repo, ["rev-parse", "--verify", "FETCH_HEAD^{commit}"]),
      );
      continue;
    }
    if (!fetchedAll) {
      // 有的服务端不许按对象名取：退回取全部分支与标签。
      git(repo, [
        "fetch",
        "-q",
        "--no-tags",
        url,
        "+refs/heads/*:refs/upstream/heads/*",
        "+refs/tags/*:refs/upstream/tags/*",
      ]);
      fetchedAll = true;
    }
    const candidates = [
      rev,
      `refs/upstream/tags/${rev}`,
      `refs/upstream/heads/${rev}`,
    ];
    const found = candidates.find((candidate) =>
      gitOk(repo, [
        "rev-parse",
        "--verify",
        "--quiet",
        `${candidate}^{commit}`,
      ]),
    );
    if (!found) throw new Error(`上游 ${url} 里找不到 ${rev}`);
    resolved.push(git(repo, ["rev-parse", "--verify", `${found}^{commit}`]));
  }
  return resolved;
}

function identity(product: string): Record<string, string> {
  const read = (key: string) =>
    gitRaw(product, ["config", key], { ok: [0, 1] })
      .stdout.toString()
      .trim();
  const name =
    process.env.GIT_AUTHOR_NAME || read("user.name") || "xiongbao-ops";
  const email =
    process.env.GIT_AUTHOR_EMAIL ||
    read("user.email") ||
    "xiongbao-ops@localhost";
  return {
    GIT_AUTHOR_NAME: name,
    GIT_AUTHOR_EMAIL: email,
    GIT_COMMITTER_NAME: process.env.GIT_COMMITTER_NAME || name,
    GIT_COMMITTER_EMAIL: process.env.GIT_COMMITTER_EMAIL || email,
  };
}

/** 新词报告：目标树里相对旧同步点新增的行中，改名后仍留着的旧词（forever 条目保护的不报）。 */
function newWords(
  repo: string,
  baseTree: Renamed[],
  targetTree: Renamed[],
  entries: readonly ProtectEntry[],
): { changed: string[]; hits: SyncReportHit[] } {
  const before = new Map(baseTree.map((entry) => [entry.path, entry]));
  const changed = targetTree.filter(
    (entry) =>
      entry.type === "blob" && before.get(entry.path)?.oid !== entry.oid,
  );
  const protect = protectCache(entries, (file) =>
    buildProtect(entries, "R4", file),
  );
  const lasting = protectCache(entries, (file) => buildLasting(entries, file));
  const oids = changed.flatMap((entry) => {
    const old = before.get(entry.path);
    return old?.type === "blob" ? [entry.oid, old.oid] : [entry.oid];
  });
  const blobs = readBlobs(repo, oids);
  const hits: SyncReportHit[] = [];
  for (const entry of changed) {
    if (
      entry.mode === "120000" ||
      isSkipped(entry.path) ||
      isGuardPath(entry.path)
    )
      continue;
    const buffer = blobs.get(entry.oid) as Buffer;
    if (isBinary(buffer)) continue;
    const old = before.get(entry.path);
    const oldLines = new Map<string, number>();
    if (old?.type === "blob")
      for (const line of (blobs.get(old.oid) as Buffer)
        .toString("utf8")
        .split("\n"))
        oldLines.set(line, (oldLines.get(line) ?? 0) + 1);
    const lines = buffer.toString("utf8").split("\n");
    const fresh = new Set<number>();
    lines.forEach((line, index) => {
      const count = oldLines.get(line) ?? 0;
      if (count > 0) oldLines.set(line, count - 1);
      else fresh.add(index + 1);
    });
    for (const hit of scanText(
      entry.path,
      buffer.toString("utf8"),
      protect.get(entry.path),
      lasting.get(entry.path),
    )) {
      if (!fresh.has(hit.line) || hit.lasting) continue;
      hits.push({ ...hit, kind: hit.protected ? "upstream-owned" : "missed" });
    }
  }
  return { changed: changed.map((entry) => entry.path).sort(), hits };
}

export function syncUpstream(options: SyncOptions): SyncResult {
  const product = git(options.product, ["rev-parse", "--show-toplevel"]);
  const dirs = [...(options.dirs ?? DEFAULT_DIRS)];
  const inDirs = dirMatcher(dirs);
  const productCommit = git(product, [
    "rev-parse",
    "--verify",
    `${options.base ?? "HEAD"}^{commit}`,
  ]);
  const entries = readProtectEntries();
  const scratch = mkdtempSync(join(tmpdir(), "xiongbao-sync-"));
  try {
    const repo = join(scratch, "repo");
    git(scratch, ["init", "-q", repo]);
    // 临时仓库借读产品仓库的对象（alternates）：产品的树不用拷，上游的原始对象只落在临时仓库里。
    const objects = resolve(
      product,
      git(product, ["rev-parse", "--git-path", "objects"]),
    );
    writeFileSync(join(repo, ".git/objects/info/alternates"), `${objects}\n`);

    const [base, target] = fetchUpstream(repo, options.upstream, [
      options.state.commit,
      options.target,
    ]) as [string, string];
    const branch = options.branch ?? `sync/upstream-${target.slice(0, 12)}`;
    if (
      gitOk(product, [
        "show-ref",
        "--verify",
        "--quiet",
        `refs/heads/${branch}`,
      ])
    )
      throw new UsageError(
        `产品仓库里分支 ${branch} 已存在，不覆盖（换 --branch 或先删掉它）`,
      );

    const protect = protectCache(entries, (file) =>
      buildProtect(entries, "R4", file),
    );
    const cache = new Map<string, string>();
    const baseTree = renameTree(repo, scratch, base, inDirs, protect, cache);
    const targetTree = renameTree(
      repo,
      scratch,
      target,
      inDirs,
      protect,
      cache,
    );

    // 合并范围：上游两棵树里命中的顶层目录（改名后），加上产品 xiongbao/ 下命中 --dirs 的顶层目录。
    const productEntries = lsTree(repo, productCommit);
    const scope = new Set<string>();
    for (const entry of [...baseTree, ...targetTree])
      scope.add(topDir(entry.path.slice(PRODUCT_ROOT.length)) as string);
    for (const entry of productEntries) {
      if (!entry.path.startsWith(PRODUCT_ROOT)) continue;
      const dir = topDir(entry.path.slice(PRODUCT_ROOT.length));
      if (dir !== undefined && inDirs(dir)) scope.add(dir);
    }
    const inScope = (path: string) => {
      if (!path.startsWith(PRODUCT_ROOT)) return false;
      const dir = topDir(path.slice(PRODUCT_ROOT.length));
      return dir !== undefined && scope.has(dir);
    };
    const oursTree = productEntries.filter((entry) => inScope(entry.path));

    const env = identity(product);
    const commitOf = (tree: string, message: string, parents: string[] = []) =>
      git(
        repo,
        [
          "commit-tree",
          tree,
          ...parents.flatMap((p) => ["-p", p]),
          "-m",
          message,
        ],
        {
          env,
        },
      );
    const baseCommit = commitOf(
      writeTree(repo, scratch, "base", baseTree),
      "上游旧同步点（已改名）",
    );
    const theirsCommit = commitOf(
      writeTree(repo, scratch, "theirs", targetTree),
      "上游目标（已改名）",
    );
    const oursCommit = commitOf(
      writeTree(repo, scratch, "ours", oursTree),
      "产品",
    );

    const merge = gitRaw(
      repo,
      [
        "merge-tree",
        "--write-tree",
        "--name-only",
        "-z",
        `--merge-base=${baseCommit}`,
        oursCommit,
        theirsCommit,
      ],
      { ok: [0, 1] },
    );
    const parts = merge.stdout.toString().split("\0");
    const mergedTree = parts[0] as string;
    const conflicts: string[] = [];
    for (const part of parts.slice(1)) {
      if (part === "") break;
      if (!conflicts.includes(part)) conflicts.push(part);
    }

    const finalEntries = [
      ...productEntries.filter((entry) => !inScope(entry.path)),
      ...lsTree(repo, mergedTree),
    ];
    const finalTree = writeTree(repo, scratch, "final", finalEntries);
    const message = [
      `同步上游 ${target.slice(0, 12)}：改名后三方合并（${dirs.join(",")}）`,
      "",
      conflicts.length > 0
        ? `有 ${conflicts.length} 个冲突文件，冲突标记留在文件里，解决后再提交：\n${conflicts.map((path) => `- ${path}`).join("\n")}`
        : "合并干净，没有冲突。",
      "",
      `${TRAILER_FROM}: ${base}`,
      `${TRAILER_TARGET}: ${target}`,
    ].join("\n");
    const commit = commitOf(finalTree, message, [productCommit]);
    git(repo, ["update-ref", "refs/heads/sync-result", commit]);
    git(product, [
      "fetch",
      "-q",
      "--no-tags",
      repo,
      `refs/heads/sync-result:refs/heads/${branch}`,
    ]);

    const { changed, hits } = newWords(repo, baseTree, targetTree, entries);
    return {
      branch,
      commit,
      base,
      target,
      dirs,
      conflicts,
      changed,
      leftovers: hits,
    };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export function readState(path: string): SyncState {
  const state = JSON.parse(readFileSync(path, "utf8")) as Partial<SyncState>;
  if (typeof state.upstream !== "string" || typeof state.commit !== "string")
    throw new UsageError(`${path} 缺 upstream 或 commit`);
  return { upstream: state.upstream, commit: state.commit };
}

export function writeState(path: string, state: SyncState) {
  writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`);
}

/**
 * 同步提交合进产品主线之后，把 state.json 的同步点推进到目标提交。主线历史里要有一条带
 * `Upstream-Sync-Target: <目标>` 的提交（同步提交本身被合进来，或压缩合并时保留了提交说明），
 * 且它的 `Upstream-Sync-From` 与 state.json 当前的同步点一致。
 */
export function confirmSync(options: {
  product: string;
  target: string;
  into?: string;
  statePath: string;
}): SyncState {
  const product = git(options.product, ["rev-parse", "--show-toplevel"]);
  const state = readState(options.statePath);
  const into =
    options.into ??
    ["origin/main", "main"].find((ref) =>
      gitOk(product, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]),
    );
  if (
    !into ||
    !gitOk(product, ["rev-parse", "--verify", "--quiet", `${into}^{commit}`])
  )
    throw new UsageError(
      `产品仓库里找不到主线 ${options.into ?? "origin/main 或 main"}`,
    );
  if (!/^[0-9a-f]{4,40}$/.test(options.target))
    throw new UsageError(
      "--confirm 的 --target 要上游提交的对象名（十六进制）",
    );
  const found = git(product, [
    "log",
    "--format=%H",
    `--grep=^${TRAILER_TARGET}: ${options.target}`,
    into,
  ])
    .split("\n")
    .filter(Boolean);
  if (found.length === 0)
    throw new NotMergedError(
      `上游 ${options.target} 的同步提交还没有合进 ${into}（找不到带 ${TRAILER_TARGET} 的提交）；合并后再确认，state.json 未改`,
    );
  const trailers = (key: string) =>
    git(product, [
      "log",
      "-1",
      `--format=%(trailers:key=${key},valueonly)`,
      found[0] as string,
    ]);
  const target = trailers(TRAILER_TARGET);
  const from = trailers(TRAILER_FROM);
  if (from !== state.commit)
    throw new UsageError(
      `同步提交的起点 ${from} 与 state.json 的同步点 ${state.commit} 不一致，state.json 未改`,
    );
  const next = { upstream: state.upstream, commit: target };
  writeState(options.statePath, next);
  return next;
}

class NotMergedError extends Error {}

function parseArgs(argv: string[]) {
  const values: Record<string, string> = {};
  let confirm = false;
  const takes = [
    "--upstream",
    "--target",
    "--product",
    "--dirs",
    "--branch",
    "--base",
    "--state",
    "--into",
  ];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === "--confirm") confirm = true;
    else if (takes.includes(arg)) {
      const value = argv[++i];
      if (value === undefined || value.startsWith("--"))
        throw new UsageError(`${arg} 缺值`);
      values[arg.slice(2)] = value;
    } else throw new UsageError(`不认识的参数 ${arg}`);
  }
  for (const key of ["target", "product"])
    if (!values[key]) throw new UsageError(`缺 --${key}`);
  return { confirm, ...values } as {
    confirm: boolean;
    upstream?: string;
    target: string;
    product: string;
    dirs?: string;
    branch?: string;
    base?: string;
    state?: string;
    into?: string;
  };
}

function printReport(result: SyncResult) {
  const out: string[] = [];
  out.push(
    `已在产品仓库建分支 ${result.branch}（提交 ${result.commit.slice(0, 12)}）`,
    `上游 ${result.base.slice(0, 12)} → ${result.target.slice(0, 12)}，范围 ${result.dirs.join(",")}，上游改动的文件 ${result.changed.length} 个`,
  );
  out.push(
    result.conflicts.length === 0
      ? "冲突文件：无"
      : `冲突文件（${result.conflicts.length} 个，冲突标记留在文件里）：\n${result.conflicts.map((path) => `  ${path}`).join("\n")}`,
  );
  const missed = result.leftovers.filter((hit) => hit.kind === "missed");
  const owned = result.leftovers.filter((hit) => hit.kind === "upstream-owned");
  const list = (hits: SyncReportHit[]) =>
    hits.map((hit) => `  ${hit.file}:${hit.line}: ${hit.word}`).join("\n");
  out.push(
    missed.length === 0
      ? "改名表漏掉的新词：无"
      : `改名表漏掉的新词（${missed.length} 处，上游新增的行里改名后仍留着的旧词，需人工处理或补进改名表）：\n${list(missed)}`,
  );
  out.push(
    owned.length === 0
      ? "上游自有地址：无"
      : `上游自有地址（${owned.length} 处，改名表不动它们，产品里应删除或改成熊宝自己的地址）：\n${list(owned)}`,
  );
  out.push(
    "",
    "下一步：检出该分支，解决冲突、处理上面列出的旧词，跑产品仓库的检查后开 PR；",
    `PR 合进主线后运行 bun sync/sync-upstream.ts --confirm --target ${result.target} --product <产品仓库路径> 推进 state.json 的同步点。`,
  );
  process.stdout.write(`${out.join("\n")}\n`);
}

function main() {
  let args: ReturnType<typeof parseArgs>;
  try {
    args = parseArgs(process.argv.slice(2));
    if (!existsSync(args.product))
      throw new UsageError(`--product ${args.product} 不存在`);
    if (!gitOk(args.product, ["rev-parse", "--show-toplevel"]))
      throw new UsageError(`--product ${args.product} 不是 git 仓库`);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n${USAGE}\n`);
    process.exit(2);
  }
  const statePath = args.state
    ? isAbsolute(args.state)
      ? args.state
      : resolve(args.state)
    : DEFAULT_STATE;
  try {
    if (args.confirm) {
      const next = confirmSync({
        product: args.product,
        target: args.target,
        into: args.into,
        statePath,
      });
      process.stdout.write(`已把 ${statePath} 的同步点推进到 ${next.commit}\n`);
      return;
    }
    const state = readState(statePath);
    const result = syncUpstream({
      upstream: args.upstream ?? state.upstream,
      target: args.target,
      product: args.product,
      dirs: args.dirs
        ?.split(",")
        .map((dir) => dir.trim())
        .filter(Boolean),
      branch: args.branch,
      base: args.base,
      state,
    });
    printReport(result);
    process.exit(result.conflicts.length === 0 ? 0 : 1);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    process.exit(error instanceof NotMergedError ? 1 : 2);
  }
}

if (import.meta.main) main();
