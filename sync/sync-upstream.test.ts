import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/*
 * 夹具：三棵树——上游旧同步点（base）、上游新点（target）、产品仓库（已改名，且有自己的改动）。
 * 上游仓库根对应产品仓库的 xiongbao/。
 */

const script = join(import.meta.dir, "sync-upstream.ts");

const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.test",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.test",
};

let work: string;
let upstream: string;
let product: string;
let statePath: string;
let base: string;

function git(cwd: string, ...args: string[]): string {
  const result = Bun.spawnSync(["git", ...args], { cwd, env: GIT_ENV });
  if (result.exitCode !== 0)
    throw new Error(`git ${args.join(" ")}: ${result.stderr.toString()}`);
  return result.stdout.toString().trim();
}

function put(root: string, path: string, content: string) {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

function commitAll(root: string, message: string): string {
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", message);
  return git(root, "rev-parse", "HEAD");
}

/** 产品分支上某个文件的内容；文件不存在时给 undefined。 */
function show(branch: string, path: string): string | undefined {
  const result = Bun.spawnSync(["git", "show", `${branch}:${path}`], {
    cwd: product,
  });
  return result.exitCode === 0 ? result.stdout.toString() : undefined;
}

function run(args: string[]) {
  const result = Bun.spawnSync(["bun", script, ...args], {
    cwd: work,
    env: GIT_ENV,
  });
  return {
    code: result.exitCode,
    out: result.stdout.toString(),
    err: result.stderr.toString(),
  };
}

/** 跑一次同步：上游地址、产品与状态文件都指向夹具。 */
function sync(target: string, extra: string[] = []) {
  return run([
    "--upstream",
    upstream,
    "--target",
    target,
    "--product",
    product,
    "--state",
    statePath,
    ...extra,
  ]);
}

const CLIENT_BASE = [
  "export const openbotClient = 1;",
  'export const keep = "a";',
  "export function useOpenBot() {",
  "  return openbotClient;",
  "}",
  "",
].join("\n");

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "xiongbao-sync-test-"));
  upstream = join(work, "upstream");
  product = join(work, "product");
  statePath = join(work, "state.json");
  mkdirSync(upstream);
  mkdirSync(product);

  git(upstream, "init", "-q", "-b", "main");
  put(upstream, "app/src/openbot-client.ts", CLIENT_BASE);
  put(upstream, "shared/note.md", "OpenBot shared note\n");
  put(upstream, "server/src/server.ts", "export const port = 1;\n");
  base = commitAll(upstream, "base");

  // 产品仓库：上游旧点已改名放在 xiongbao/ 下，再加产品自己的改动。
  git(product, "init", "-q", "-b", "main");
  put(product, "README.md", "熊宝\n");
  put(
    product,
    "xiongbao/app/src/xiongbao-client.ts",
    `${CLIENT_BASE.replaceAll("openbot", "xiongbao").replaceAll("OpenBot", "XiongBao")}export const tenant = "熊宝";\n`,
  );
  put(product, "xiongbao/shared/note.md", "XiongBao shared note\n");
  put(product, "xiongbao/server/src/server.ts", "export const port = 2;\n");
  commitAll(product, "product");

  writeFileSync(
    statePath,
    `${JSON.stringify({ upstream, commit: base }, null, 2)}\n`,
  );
});

afterEach(() => rmSync(work, { recursive: true, force: true }));

describe("sync-upstream", () => {
  test("upstream change in a renamed file merges cleanly", () => {
    put(
      upstream,
      "app/src/openbot-client.ts",
      CLIENT_BASE.replace('keep = "a"', 'keep = "b"'),
    );
    const target = commitAll(upstream, "target");

    const result = sync(target, ["--dirs", "app"]);
    expect(result.code).toBe(0);
    const branch = `sync/upstream-${target.slice(0, 12)}`;
    expect(result.out).toContain(branch);
    expect(show(branch, "xiongbao/app/src/xiongbao-client.ts")).toBe(
      [
        "export const xiongbaoClient = 1;",
        'export const keep = "b";',
        "export function useXiongBao() {",
        "  return xiongbaoClient;",
        "}",
        'export const tenant = "熊宝";',
        "",
      ].join("\n"),
    );
    // 新分支以产品当前提交为父，产品的工作区与当前分支不动。
    expect(git(product, "rev-parse", `${branch}^`)).toBe(
      git(product, "rev-parse", "main"),
    );
    expect(git(product, "branch", "--show-current")).toBe("main");
    expect(git(product, "status", "--porcelain")).toBe("");
    expect(result.out).toContain("冲突文件：无");
  });

  test("upstream new word not in the map is reported", () => {
    put(
      upstream,
      "app/src/docs-link.ts",
      [
        "// see the open-bot handbook",
        "export const openbotDocs = 1;",
        'export const repo = "https://github.com/CopilotKit/OpenBot";',
        "",
      ].join("\n"),
    );
    const target = commitAll(upstream, "target");

    const result = sync(target, ["--dirs", "app"]);
    expect(result.code).toBe(0);
    // open-bot 不在改名表里：合并后原样留下，报告点名文件、行号与词。
    expect(result.out).toContain("xiongbao/app/src/docs-link.ts:1: open-bot");
    // 改名表认得的写法已改掉，不进报告。
    expect(result.out).not.toContain("docs-link.ts:2");
    // 上游自有地址不改名，单独列出待删。
    expect(result.out).toContain("xiongbao/app/src/docs-link.ts:3: OpenBot");
    expect(
      show(
        `sync/upstream-${target.slice(0, 12)}`,
        "xiongbao/app/src/docs-link.ts",
      ),
    ).toContain("export const xiongbaoDocs = 1;");
  });

  test("paths are renamed before merging", () => {
    git(
      upstream,
      "mv",
      "app/src/openbot-client.ts",
      "app/src/OpenBotClient.ts",
    );
    put(upstream, "app/openbot-assets/openbot-logo.txt", "logo\n");
    const target = commitAll(upstream, "target");

    const result = sync(target, ["--dirs", "app"]);
    expect(result.code).toBe(0);
    const branch = `sync/upstream-${target.slice(0, 12)}`;
    expect(show(branch, "xiongbao/app/xiongbao-assets/xiongbao-logo.txt")).toBe(
      "logo\n",
    );
    // 上游把文件改了名：产品里改过名的那份跟着走，产品自己加的行留着；旧名的文件不出现。
    expect(show(branch, "xiongbao/app/src/XiongBaoClient.ts")).toContain(
      'export const tenant = "熊宝";',
    );
    expect(show(branch, "xiongbao/app/src/xiongbao-client.ts")).toBeUndefined();
    const tree = git(product, "ls-tree", "-r", "--name-only", branch);
    expect(tree).not.toMatch(/openbot/i);
  });

  test("directories outside --dirs are ignored", () => {
    put(upstream, "server/src/server.ts", "export const port = 9;\n");
    put(upstream, "shared/note.md", "OpenBot shared note, changed\n");
    put(
      upstream,
      "app/src/openbot-client.ts",
      CLIENT_BASE.replace('keep = "a"', 'keep = "c"'),
    );
    const target = commitAll(upstream, "target");

    const result = sync(target, ["--dirs", "app"]);
    expect(result.code).toBe(0);
    const branch = `sync/upstream-${target.slice(0, 12)}`;
    expect(show(branch, "xiongbao/server/src/server.ts")).toBe(
      "export const port = 2;\n",
    );
    expect(show(branch, "xiongbao/shared/note.md")).toBe(
      "XiongBao shared note\n",
    );
    expect(show(branch, "xiongbao/README.md")).toBeUndefined();
    expect(show(branch, "README.md")).toBe("熊宝\n");
    expect(show(branch, "xiongbao/app/src/xiongbao-client.ts")).toContain(
      'keep = "c"',
    );
  });

  test("默认 --dirs 含 shared，且 agent-* 按通配匹配", () => {
    put(upstream, "shared/note.md", "OpenBot shared note, changed\n");
    put(upstream, "agent-openbot-x/main.py", "OPENBOT_X = 1\n");
    put(upstream, "server/src/server.ts", "export const port = 9;\n");
    const target = commitAll(upstream, "target");

    const result = sync(target);
    expect(result.code).toBe(0);
    const branch = `sync/upstream-${target.slice(0, 12)}`;
    expect(show(branch, "xiongbao/shared/note.md")).toBe(
      "XiongBao shared note, changed\n",
    );
    expect(show(branch, "xiongbao/agent-xiongbao-x/main.py")).toBe(
      "XIONGBAO_X = 1\n",
    );
    expect(show(branch, "xiongbao/server/src/server.ts")).toBe(
      "export const port = 2;\n",
    );
  });

  test("两边改了同一行：列出冲突文件，分支照建、留冲突标记，退出 1", () => {
    put(
      upstream,
      "app/src/openbot-client.ts",
      CLIENT_BASE.replace('keep = "a"', 'keep = "upstream"'),
    );
    const target = commitAll(upstream, "target");
    put(
      product,
      "xiongbao/app/src/xiongbao-client.ts",
      (show("main", "xiongbao/app/src/xiongbao-client.ts") as string).replace(
        'keep = "a"',
        'keep = "product"',
      ),
    );
    commitAll(product, "product edit");

    const result = sync(target, ["--dirs", "app"]);
    expect(result.code).toBe(1);
    expect(result.out).toContain("xiongbao/app/src/xiongbao-client.ts");
    const merged = show(
      `sync/upstream-${target.slice(0, 12)}`,
      "xiongbao/app/src/xiongbao-client.ts",
    ) as string;
    expect(merged).toContain("<<<<<<<");
    expect(merged).toContain('keep = "upstream"');
    expect(merged).toContain('keep = "product"');
  });

  test("同步本身不改 state.json；--confirm 在同步提交合进产品主线后才更新同步点", () => {
    put(
      upstream,
      "app/src/openbot-client.ts",
      CLIENT_BASE.replace('keep = "a"', 'keep = "b"'),
    );
    const target = commitAll(upstream, "target");
    const before = readFileSync(statePath, "utf8");
    expect(sync(target, ["--dirs", "app"]).code).toBe(0);
    expect(readFileSync(statePath, "utf8")).toBe(before);

    const confirm = () =>
      run([
        "--confirm",
        "--target",
        target,
        "--product",
        product,
        "--into",
        "main",
        "--state",
        statePath,
      ]);
    const early = confirm();
    expect(early.code).toBe(1);
    expect(early.err).toContain("还没有合进");
    expect(readFileSync(statePath, "utf8")).toBe(before);

    git(
      product,
      "merge",
      "-q",
      "--ff-only",
      `sync/upstream-${target.slice(0, 12)}`,
    );
    const done = confirm();
    expect(done.code).toBe(0);
    expect(JSON.parse(readFileSync(statePath, "utf8"))).toEqual({
      upstream,
      commit: target,
    });
  });

  test("目标分支已存在时拒绝，不覆盖", () => {
    put(upstream, "app/src/extra.ts", "export const extra = 1;\n");
    const target = commitAll(upstream, "target");
    git(product, "branch", `sync/upstream-${target.slice(0, 12)}`);
    const result = sync(target, ["--dirs", "app"]);
    expect(result.code).toBe(2);
    expect(result.err).toContain("已存在");
  });

  test("参数不全时退出 2 并说明用法", () => {
    const result = run(["--product", product]);
    expect(result.code).toBe(2);
    expect(result.err).toContain("--target");
    expect(existsSync(statePath)).toBe(true);
  });
});
