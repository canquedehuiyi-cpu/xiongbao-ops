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
import {
  classify,
  encodedHits,
  leftoverExcluded,
  parseManifest,
  patternToRegExp,
} from "./export-tree";

/*
 * 夹具：一个假的旧仓库（main 上一个提交），按真实的 manifest.txt 导出到临时目录。
 * 作者一律是假的；环境里故意放另一套 git 身份，证明提交只认参数。
 */

const script = join(import.meta.dir, "export-clean-repo.sh");
const AUTHOR = { name: "Test Author", email: "author@example.test" };

const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: "Env Author",
  GIT_AUTHOR_EMAIL: "env-author@example.test",
  GIT_COMMITTER_NAME: "Env Committer",
  GIT_COMMITTER_EMAIL: "env-committer@example.test",
};

let work: string;
let old: string;
let out: string;

function git(cwd: string, ...args: string[]): string {
  const result = Bun.spawnSync(["git", ...args], { cwd, env: GIT_ENV });
  if (result.exitCode !== 0)
    throw new Error(`git ${args.join(" ")}: ${result.stderr.toString()}`);
  return result.stdout.toString().trim();
}

const put = (path: string, content: string) => {
  const full = join(old, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
};

const commit = () => {
  git(old, "add", "-A");
  git(old, "commit", "-q", "-m", "fixture");
};

const run = (extra: string[] = []) => {
  const result = Bun.spawnSync(
    [
      "bash",
      script,
      old,
      out,
      "--author-name",
      AUTHOR.name,
      "--author-email",
      AUTHOR.email,
      ...extra,
    ],
    { env: GIT_ENV },
  );
  return {
    code: result.exitCode,
    out: result.stdout.toString(),
    err: result.stderr.toString(),
  };
};

const BIOME = `{\n  "groups": [\n    "@copilotkit/**",\n    "drizzle-orm"\n  ]\n}\n`;
const LICENCE =
  "export const LICENCE_PARAGRAPH = `MIT License\n\nCopyright (c) 2026 CopilotKit\n\nPermission is hereby granted.\n`;\n";

/** 一棵干净的树：每个文件都过得了验收搜索词（登记放行的两处除外）。 */
const CLEAN: Record<string, string> = {
  "README.md": "# 熊宝\n",
  "CONTEXT.md": "# 术语表\n",
  "xiongbao/package.json": `${JSON.stringify(
    { name: "app", dependencies: { "@copilotkit/react-core": "1.0.0" } },
    null,
    2,
  )}\n`,
  "xiongbao/app/src/chat.ts":
    'import { CopilotChat } from "@copilotkit/react-core";\nexport const chat = CopilotChat;\n',
  "xiongbao/LICENSE": "MIT License\n\nCopyright (c) 2026 熊宝\n",
  "docs/decisions/0001-组团流水线的执行通道.md": "# 决策\n",
  // 根目录的工作流留着；嵌套在 xiongbao/ 下的那份副本要排除。
  ".github/workflows/ci.yml": "name: ci\n",
  "xiongbao/docs/releasing.md": "# 发版\n",
  // 真实清单里登记放行的两处：依赖分组里的包通配与许可证版权行。
  "xiongbao/biome.json": BIOME,
  "xiongbao/shared/licence-paragraph.ts": LICENCE,
  // 干净的编码串与长标识符：解码后没有搜索词，不该误伤。
  "xiongbao/shared/fixtures/clean-encoded.json": `${JSON.stringify({
    payload: Buffer.from('{"subject":"ghcr.io/xiongbao/server"}').toString(
      "base64",
    ),
    digest: "b896cbbfbd354cbd5593b4baec9a9215d5ca5a50d071d59de2cc4e1efe482fd9",
    name: "a_rather_long_identifier_with-dashes/and/slashes",
  })}\n`,
};

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "export-clean-repo-"));
  old = join(work, "old");
  out = join(work, "out");
  mkdirSync(old);
  git(old, "init", "-q", "-b", "main");
  for (const [path, content] of Object.entries(CLEAN)) put(path, content);
});

afterEach(() => rmSync(work, { recursive: true, force: true }));

describe("export-clean-repo.sh", () => {
  test("a file with an old word blocks the export", () => {
    put("xiongbao/server/src/names.ts", "export const product = 'OpenBot';\n");
    commit();
    const result = run();
    expect(result.code).toBe(1);
    expect(result.err).toContain("xiongbao/server/src/names.ts:1");
    expect(result.err).toContain("OpenBot");
    // 没通过就不建仓库：输出目录不存在，也就不会被误推。
    expect(existsSync(out)).toBe(false);
  });

  test("excluded paths are absent from the output", () => {
    // 排除的文件里有旧词也不拦：排除在搜索之前。
    put("archives/20261018/old.md", "openbot\n");
    put("CLOUD-SOURCE-RECOVERY-REPORT.md", "openbot/agent-computer\n");
    put("MIGRATION-RECOVERY.md", "# 迁移恢复\n");
    put("docs/plans/2026-11-24-full-rebrand.md", "OpenBot\n");
    put("docs/superpowers/notes.md", "# 过程\n");
    put("docs/specs/2026-11-24-full-rebrand.md", "OpenBot\n");
    put("docs/specs/2026-11-24-full-rebrand-recon.md", "OpenBot\n");
    put("xiongbao/.github/workflows/ci.yml", "name: copy\n");
    put("xiongbao/.github/actions/test-shard/action.yml", "name: shard\n");
    put("xiongbao/.github/published-images.json", "[]\n");
    put(
      "xiongbao/docs/delivery-acceptance-2026-11-23-deliverables.md",
      "# 验收记录\n",
    );
    commit();
    const result = run();
    expect(result.err).toBe("");
    expect(result.code).toBe(0);
    const files = git(out, "-c", "core.quotepath=false", "ls-files")
      .split("\n")
      .sort();
    expect(files).toEqual(Object.keys(CLEAN).sort());
    for (const gone of [
      "archives",
      "CLOUD-SOURCE-RECOVERY-REPORT.md",
      "MIGRATION-RECOVERY.md",
      "docs/plans",
      "docs/superpowers",
      "docs/specs",
      "xiongbao/.github",
      "xiongbao/docs/delivery-acceptance-2026-11-23-deliverables.md",
    ])
      expect(existsSync(join(out, gone))).toBe(false);
    expect(existsSync(join(out, ".github/workflows/ci.yml"))).toBe(true);
    expect(existsSync(join(out, "xiongbao/docs/releasing.md"))).toBe(true);
  });

  test("output is a single commit by the given author", () => {
    commit();
    const result = run();
    expect(result.code).toBe(0);
    expect(git(out, "rev-list", "--count", "--all")).toBe("1");
    expect(git(out, "log", "-1", "--format=%an|%ae|%cn|%ce")).toBe(
      `${AUTHOR.name}|${AUTHOR.email}|${AUTHOR.name}|${AUTHOR.email}`,
    );
    expect(git(out, "rev-parse", "--abbrev-ref", "HEAD")).toBe("main");
    expect(git(out, "status", "--porcelain")).toBe("");
    // 内容与旧仓库 main 的树逐字节相同（未排除的部分）。
    expect(git(out, "rev-parse", "HEAD^{tree}")).toBe(
      git(old, "rev-parse", "main^{tree}"),
    );
  });

  test("a docs file missing from the manifest stops the export", () => {
    put("docs/new-notes.md", "# 没登记的文件\n");
    commit();
    const result = run();
    expect(result.code).toBe(3);
    expect(result.err).toContain("docs/new-notes.md");
    expect(existsSync(out)).toBe(false);
  });

  test("a non-empty output directory is refused", () => {
    commit();
    mkdirSync(out);
    writeFileSync(join(out, "keep.txt"), "x");
    const result = run();
    expect(result.code).toBe(2);
    expect(readFileSync(join(out, "keep.txt"), "utf8")).toBe("x");
    expect(existsSync(join(out, ".git"))).toBe(false);
  });

  test("the author comes only from the arguments", () => {
    commit();
    const result = Bun.spawnSync(["bash", script, old, out], { env: GIT_ENV });
    expect(result.exitCode).toBe(2);
    expect(existsSync(out)).toBe(false);
  });
});

describe("allow and encoded content", () => {
  test("a registered path and exact text let that line through", () => {
    commit();
    const result = run();
    expect(result.err).toBe("");
    expect(result.code).toBe(0);
  });

  test("another hit in a file with a registered text is still blocked", () => {
    put(
      "xiongbao/biome.json",
      BIOME.replace('"drizzle-orm"', '"drizzle-orm",\n    "copilotkit-extra"'),
    );
    commit();
    const result = run();
    expect(result.code).toBe(1);
    expect(result.err).toContain("xiongbao/biome.json:5");
    expect(result.err).not.toContain("xiongbao/biome.json:3");
    expect(existsSync(out)).toBe(false);
  });

  test("a registered text that appears twice lets neither through", () => {
    put(
      "xiongbao/biome.json",
      BIOME.replace('"drizzle-orm"', '"@copilotkit/**"'),
    );
    commit();
    const result = run();
    expect(result.code).toBe(1);
    expect(result.err).toContain("出现 2 次");
    expect(result.err).toContain("xiongbao/biome.json:3");
    expect(result.err).toContain("xiongbao/biome.json:4");
  });

  test("a registered file missing from the export is reported", () => {
    commit();
    git(old, "rm", "-q", "xiongbao/shared/licence-paragraph.ts");
    git(old, "commit", "-q", "-m", "drop");
    const result = run();
    expect(result.code).toBe(1);
    expect(result.err).toContain("xiongbao/shared/licence-paragraph.ts");
    expect(result.err).toContain("不在导出树里");
  });

  test("a word hidden in base64 blocks the export", () => {
    const statement = JSON.stringify({
      subject: [{ name: "ghcr.io/copilotkit/x" }],
    });
    put(
      "xiongbao/shared/fixtures/attestation.json",
      `{\n  "payload": "${Buffer.from(statement).toString("base64")}"\n}\n`,
    );
    commit();
    const result = run();
    expect(result.code).toBe(1);
    expect(result.err).toContain("xiongbao/shared/fixtures/attestation.json:2");
    expect(result.err).toContain("[编码] copilotkit");
  });

  // 发版证明夹具不再排除：干净的就带进新仓库，让用它的用例真正跑；藏着旧名的照样被解码扫描拦下。
  const ATTESTATION =
    "xiongbao/shared/fixtures/releases/provenance.sigstore.json";
  const attestation = (name: string) =>
    `{"payload":"${Buffer.from(JSON.stringify({ subject: [{ name }] })).toString("base64")}"}\n`;

  test("a clean release attestation fixture is exported", () => {
    put(ATTESTATION, attestation("xiongbao-source.tar.gz"));
    commit();
    const result = run();
    expect(result.err).toBe("");
    expect(result.code).toBe(0);
    expect(existsSync(join(out, ATTESTATION))).toBe(true);
  });

  test("a release attestation fixture hiding an old name blocks the export", () => {
    put(ATTESTATION, attestation("ghcr.io/copilotkit/x"));
    commit();
    const result = run();
    expect(result.code).toBe(1);
    expect(result.err).toContain(`${ATTESTATION}:1: [编码] copilotkit`);
    expect(existsSync(out)).toBe(false);
  });

  test("encoded words are found at the tail, unpadded and nested", () => {
    const b64 = (text: string) => Buffer.from(text).toString("base64");
    // 最短的词单独编码、去掉 `=`：10 个字符，正好是阈值。
    expect(encodedHits(b64("openbot").replace(/=+$/, ""))[0]?.word).toBe(
      "openbot",
    );
    // 前面沾着不属于编码的字母（起点错开 1 个字符）。
    expect(encodedHits(`k${b64("an open_bot here")}`)[0]?.word).toBe(
      "open_bot",
    );
    // 编码里再套一层编码。
    expect(
      encodedHits(
        b64(JSON.stringify({ inner: b64("github.com/x/open.bot") })),
      )[0]?.word,
    ).toBe("open.bot");
    expect(encodedHits(b64("熊宝的发版证明，没有旧词"))).toEqual([]);
  });
});

describe("manifest", () => {
  test("the last matching rule wins and unmatched files are kept", () => {
    const manifest = parseManifest(
      "listed docs/\n- docs/specs/  # 整目录\n+ docs/specs/keep.md\n- *-REPORT.md\n",
    );
    const { kept, excluded, unlisted } = classify(
      [
        "docs/specs/keep.md",
        "docs/specs/drop.md",
        "docs/other.md",
        "A-REPORT.md",
        "xiongbao/sub/B-REPORT.md",
        "xiongbao/src/a.ts",
      ],
      manifest,
    );
    expect(kept).toEqual([
      "docs/specs/keep.md",
      "docs/other.md",
      "xiongbao/src/a.ts",
    ]);
    expect(excluded.map((entry) => entry.file)).toEqual([
      "docs/specs/drop.md",
      "A-REPORT.md",
      "xiongbao/sub/B-REPORT.md",
    ]);
    expect(unlisted).toEqual(["docs/other.md"]);
  });

  test("patterns anchor at the root only when they contain a slash", () => {
    expect(patternToRegExp("archives/").test("archives/a/b.md")).toBe(true);
    expect(patternToRegExp("archives/").test("xiongbao/archives/a.md")).toBe(
      false,
    );
    expect(
      patternToRegExp("MIGRATION-RECOVERY.md").test("x/MIGRATION-RECOVERY.md"),
    ).toBe(true);
    expect(patternToRegExp("docs/**/*.png").test("docs/a/b/c.png")).toBe(true);
    expect(patternToRegExp("docs/**/*.png").test("docs/c.png")).toBe(true);
    expect(patternToRegExp("docs/*.png").test("docs/a/c.png")).toBe(false);
  });

  test("the real manifest excludes what the user named and keeps the rest", () => {
    const manifest = parseManifest(
      readFileSync(join(import.meta.dir, "manifest.txt"), "utf8"),
    );
    const gone = [
      "archives/20261018/a.zip",
      "CLOUD-SOURCE-RECOVERY-REPORT.md",
      "MIGRATION-RECOVERY.md",
      "docs/plans/2026-11-24-full-rebrand.md",
      "docs/superpowers/notes.md",
      "docs/specs/2026-11-24-full-rebrand.md",
      "docs/specs/2026-11-24-full-rebrand-recon.md",
      "docs/acceptance/STORIES.md",
      "xiongbao/.github/workflows/ci.yml",
      "xiongbao/.github/workflows/publish-release.yml",
      "xiongbao/.github/actions/test-shard/action.yml",
      "xiongbao/.github/CODEOWNERS",
      "xiongbao/.github/published-images.json",
      "xiongbao/docs/delivery-acceptance-2026-11-23-deliverables.md",
    ];
    const kept = [
      ".github/workflows/ci.yml",
      ".github/workflows/release.yml",
      "xiongbao/docs/releasing.md",
      "xiongbao/shared/fixtures/releases/provenance.sigstore.json",
      "xiongbao/scripts/test-floor.test.ts",
      "README.md",
    ];
    expect(leftoverExcluded([...gone, ...kept], manifest)).toEqual(gone);
  });

  test("verify names an excluded file left in a tree", () => {
    const tree = join(work, "tree");
    mkdirSync(join(tree, "xiongbao/.github/workflows"), { recursive: true });
    mkdirSync(join(tree, ".git"));
    writeFileSync(join(tree, "xiongbao/.github/workflows/ci.yml"), "x");
    writeFileSync(join(tree, "README.md"), "x");
    writeFileSync(join(tree, ".git/HEAD"), "x");
    const result = Bun.spawnSync([
      "bun",
      join(import.meta.dir, "export-tree.ts"),
      "verify",
      "--manifest",
      join(import.meta.dir, "manifest.txt"),
      "--dir",
      tree,
    ]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain(
      "xiongbao/.github/workflows/ci.yml",
    );
    expect(result.stderr.toString()).not.toContain("README.md");
  });

  test("the real manifest parses", () => {
    const text = readFileSync(join(import.meta.dir, "manifest.txt"), "utf8");
    const manifest = parseManifest(text);
    expect(manifest.listed).toEqual(["docs/"]);
    expect(manifest.allows.map(({ file, text }) => [file, text])).toEqual([
      ["xiongbao/biome.json", '"@copilotkit/**"'],
      ["xiongbao/shared/licence-paragraph.ts", "Copyright (c) 2026 CopilotKit"],
    ]);
    expect(manifest.rules.length).toBeGreaterThan(0);
  });
});
