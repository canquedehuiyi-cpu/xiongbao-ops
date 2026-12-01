import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  buildLasting,
  buildProtect,
  GUARD_PATHS,
  isBinary,
  isGuardPath,
  isSkipped,
  loadProtect,
  type ProtectEntry,
  readProtectEntries,
  renamePath,
  renameText,
  SKIP_PATHS,
  VARIANTS,
} from "./rename-map";

describe("renameText", () => {
  const p = loadProtect("R1");

  test("改包名、标识符与路径片段", () => {
    expect(renameText('from "@openbot/shared"', p)).toBe(
      'from "@xiongbao/shared"',
    );
    expect(renameText("normaliseOpenBotOrigin", p)).toBe(
      "normaliseXiongBaoOrigin",
    );
  });

  test("六个变体各自落到对应的新写法（不带保护）", () => {
    const none = /$^/g;
    expect(renameText("openBotRun OPENBOT_ openbotRoot", none)).toBe(
      "xiongBaoRun XIONGBAO_ xiongbaoRoot",
    );
    expect(renameText("OpenBot Openbot @openbot/x", none)).toBe(
      "XiongBao Xiongbao @xiongbao/x",
    );
  });

  test("forever 条目在自己的文件里每个阶段都受保护，同一行的别的写法照改", () => {
    // 内联构造：产品仓库 R5 清理后旧品牌的历史值改为编码存放，真实清单里已没有限定到文件、含旧名的 forever 条目。
    const file = "xiongbao/server/src/auth/index.ts";
    const entries: ProtectEntry[] = [
      { text: '"openbotmobile://"', file, until: "forever", reason: "f" },
    ];
    for (const phase of ["R1", "R2", "R3", "R4"] as const)
      expect(
        renameText(
          '"openbotmobile://", openbotRoot',
          buildProtect(entries, phase, file),
        ),
      ).toBe('"openbotmobile://", xiongbaoRoot');
    expect(renameText('"openbotmobile://"', buildProtect(entries, "R4"))).toBe(
      '"xiongbaomobile://"',
    );
    expect(
      renameText('"openbotmobile://"', buildProtect(entries, "R4", "b/x.ts")),
    ).toBe('"xiongbaomobile://"');
  });

  test("许可证署名与依赖包名永远不动", () => {
    expect(renameText("Copyright (c) 2026 CopilotKit", p)).toBe(
      "Copyright (c) 2026 CopilotKit",
    );
    expect(renameText('import "@copilotkit/react-core"', p)).toBe(
      'import "@copilotkit/react-core"',
    );
    expect(renameText("https://open.bot/errors/x", p)).toBe(
      "https://open.bot/errors/x",
    );
  });

  test("renaming twice equals renaming once", () => {
    const mixed = [
      'import { OpenBotRole } from "@openbot/shared/openbot-actor";',
      "const openBotRun = process.env.OPENBOT_PUBLIC_URL ?? openbotRoot;",
      'const label = "openbot-bearer"; // Openbot',
      "Copyright (c) 2026 CopilotKit",
    ].join("\n");
    for (const phase of ["R1", "R2", "R3", "R4"] as const) {
      const protect = loadProtect(phase);
      const once = renameText(mixed, protect);
      expect(renameText(once, protect)).toBe(once);
    }
  });

  test("计划放在 R1 改的名字在 R1 就改：扩展消息类型、K8s 标签、开发邮箱、令牌头、测试域名", () => {
    for (const [from, to] of [
      ['{ type: "openbot.ping" }', '{ type: "xiongbao.ping" }'],
      ['"openbot.dev/component"', '"xiongbao.dev/component"'],
      ["dev@openbot.local", "dev@xiongbao.local"],
      ['"x-openbot-agent-token"', '"x-xiongbao-agent-token"'],
      ['"https://openbot.example.com"', '"https://xiongbao.example.com"'],
      ['"name": "openbot-mobile"', '"name": "xiongbao-mobile"'],
    ] as const) {
      expect(renameText(from, p)).toBe(to);
    }
  });

  test("作用域条目只在自己的文件里生效", () => {
    const entries: ProtectEntry[] = [
      {
        text: 'ID = "openbot"',
        file: "a/openbot-x.ts",
        until: "R3",
        reason: "r",
      },
    ];
    const line = 'const ID = "openbot";';
    expect(
      renameText(line, buildProtect(entries, "R1", "a/openbot-x.ts")),
    ).toBe(line);
    // 文件在 R1 被改名之后，再按新路径找也认。
    expect(
      renameText(line, buildProtect(entries, "R2", "a/xiongbao-x.ts")),
    ).toBe(line);
    expect(renameText(line, buildProtect(entries, "R1", "b/other.ts"))).toBe(
      'const ID = "xiongbao";',
    );
    expect(renameText(line, buildProtect(entries, "R1"))).toBe(
      'const ID = "xiongbao";',
    );
  });

  test("输入含 NUL 时抛错，不悄悄与占位符混淆", () => {
    expect(() => renameText(`a${String.fromCharCode(0)}b`, p)).toThrow(/NUL/);
  });

  test("空文本与没有任何命中的文本原样返回", () => {
    expect(renameText("", /$^/g)).toBe("");
    expect(renameText("nothing here", loadProtect("R1"))).toBe("nothing here");
  });

  test("保护片段按长度降序匹配，长的精确串优先于短的", () => {
    const entries: ProtectEntry[] = [
      { text: "openbot", until: "R3", reason: "短" },
      { text: "openbot-keep", until: "R3", reason: "长" },
    ];
    const protect = buildProtect(entries, "R1");
    expect(renameText("openbot-keep openbot-x", protect)).toBe(
      "openbot-keep openbot-x",
    );
    const shortOnly = buildProtect([entries[1] as ProtectEntry], "R1");
    expect(renameText("openbot-keep openbot-x", shortOnly)).toBe(
      "openbot-keep xiongbao-x",
    );
  });

  test("text 条目按字面转义，pattern 条目按正则", () => {
    const protect = buildProtect(
      [
        { text: "a.b(c)", until: "forever", reason: "字面" },
        { pattern: "ENV_[A-Z]+", until: "forever", reason: "正则" },
      ],
      "R1",
    );
    expect(renameText("a.b(c) aXb(c) ENV_FOO openbot", protect)).toBe(
      "a.b(c) aXb(c) ENV_FOO xiongbao",
    );
  });
});

describe("保护清单按阶段到期", () => {
  test("protect entries expire by phase", () => {
    const entries: ProtectEntry[] = [
      { text: "keep-until-r2", until: "R2", reason: "r2" },
    ];
    expect(buildProtect(entries, "R1").test("keep-until-r2")).toBe(true);
    expect(buildProtect(entries, "R2").test("keep-until-r2")).toBe(false);
    expect(buildProtect(entries, "R4").test("keep-until-r2")).toBe(false);
  });

  test("forever 条目在每个阶段都生效", () => {
    const entries: ProtectEntry[] = [
      { text: "forever-text", until: "forever", reason: "f" },
    ];
    for (const phase of ["R1", "R2", "R3", "R4"] as const) {
      expect(buildProtect(entries, phase).test("forever-text")).toBe(true);
    }
  });

  test("没有任何生效条目时不匹配任何文本", () => {
    expect(buildProtect([], "R1").test("anything")).toBe(false);
  });

  test("upstream 条目每个阶段都受保护，但不算挺过 R4 的条目", () => {
    const entries: ProtectEntry[] = [
      { text: "upstream-owned", until: "upstream", reason: "u" },
      { text: "kept-forever", until: "forever", reason: "f" },
      { text: "kept-to-r5", until: "R5", reason: "r5" },
    ];
    for (const phase of ["R1", "R2", "R3", "R4"] as const)
      expect(buildProtect(entries, phase).test("upstream-owned")).toBe(true);
    const lasting = buildLasting(entries);
    expect(lasting.test("upstream-owned")).toBe(false);
    lasting.lastIndex = 0;
    expect(lasting.test("kept-forever")).toBe(true);
    lasting.lastIndex = 0;
    expect(lasting.test("kept-to-r5")).toBe(true);
  });

  test("until R5 条目挺过 R4：在自己的文件里 R4 仍受保护，别处同样的文字照改", () => {
    // 内联构造：产品仓库 R5 清理后，运维仓库的真实清单里已没有 until R5 条目。
    const file = "xiongbao/shared/env-name.ts";
    const entries: ProtectEntry[] = [
      { text: 'OLD_PREFIX = "OPENBOT_"', file, until: "R5", reason: "r5" },
    ];
    const refusal = 'OLD_PREFIX = "OPENBOT_"';
    for (const phase of ["R1", "R2", "R3", "R4"] as const)
      expect(renameText(refusal, buildProtect(entries, phase, file))).toBe(
        refusal,
      );
    expect(renameText(refusal, buildProtect(entries, "R4"))).toBe(
      'OLD_PREFIX = "XIONGBAO_"',
    );
    expect(renameText(refusal, buildProtect(entries, "R4", "b/x.ts"))).toBe(
      'OLD_PREFIX = "XIONGBAO_"',
    );
  });

  test("运维仓库的真实清单只剩 forever 与 upstream（上游自有）条目", () => {
    const kinds = new Set(readProtectEntries().map((entry) => entry.until));
    expect([...kinds].sort()).toEqual(["forever", "upstream"]);
    // 真实的 forever 条目：许可证段的上游版权行，R4 照样不动。
    const copyright = "Copyright (c) 2026 CopilotKit";
    expect(renameText(copyright, loadProtect("R4"))).toBe(copyright);
    expect(
      renameText(
        copyright,
        loadProtect("R4", "xiongbao/shared/licence-paragraph.ts"),
      ),
    ).toBe(copyright);
  });

  test("每个条目的 until 与 reason 合法，pattern 能编译", () => {
    const phases = new Set([
      "R1",
      "R2",
      "R3",
      "R4",
      "R5",
      "forever",
      "upstream",
    ]);
    for (const entry of readProtectEntries()) {
      expect(phases.has(entry.until)).toBe(true);
      expect(entry.reason.length).toBeGreaterThan(0);
      expect(Boolean(entry.text) !== Boolean(entry.pattern)).toBe(true);
      if (entry.pattern)
        expect(() => new RegExp(entry.pattern as string)).not.toThrow();
    }
  });
});

describe("renamePath", () => {
  test("文件名与目录名都套变体", () => {
    expect(renamePath("xiongbao/shared/openbot-actor.ts")).toBe(
      "xiongbao/shared/xiongbao-actor.ts",
    );
    expect(renamePath("xiongbao/charts/openbot/templates/_helpers.tpl")).toBe(
      "xiongbao/charts/xiongbao/templates/_helpers.tpl",
    );
  });

  test("按路径段处理：作用域包目录与大小写变体", () => {
    expect(renamePath("a/@openbot/shared/OpenBotRole.ts")).toBe(
      "a/@xiongbao/shared/XiongBaoRole.ts",
    );
  });

  test("不含旧名的路径原样返回", () => {
    expect(renamePath("xiongbao/server/src/app.ts")).toBe(
      "xiongbao/server/src/app.ts",
    );
  });
});

describe("isSkipped", () => {
  test("迁移、归档、依赖与锁文件任何阶段都不动", () => {
    expect(isSkipped("xiongbao/server/drizzle/0054_app_role.sql")).toBe(true);
    expect(isSkipped("archives/x.md")).toBe(true);
    expect(isSkipped("xiongbao/node_modules/a/b.js")).toBe(true);
    expect(isSkipped("xiongbao/bun.lock")).toBe(true);
    expect(isSkipped("xiongbao/desktop/bun.lock")).toBe(true);
  });

  test("恢复目录只跳过 sql 与 meta 子目录", () => {
    expect(
      isSkipped("xiongbao/server/recovery/recovery-1/sql/0112_x.sql"),
    ).toBe(true);
    expect(
      isSkipped("xiongbao/server/recovery/recovery-1/meta/_journal.json"),
    ).toBe(true);
    expect(isSkipped("xiongbao/server/recovery/recovery-1/index.ts")).toBe(
      false,
    );
    expect(isSkipped("xiongbao/server/recovery/readme.ts")).toBe(false);
  });

  test("普通源码不跳过，前缀相近的目录不误判", () => {
    expect(isSkipped("xiongbao/server/src/app.ts")).toBe(false);
    expect(isSkipped("xiongbao/server/drizzle-extras/a.ts")).toBe(false);
    expect(isSkipped("archives-old/a.md")).toBe(false);
  });

  test("路径写法 ./ 与反斜杠先归一", () => {
    expect(isSkipped("./archives/x.md")).toBe(true);
    expect(isSkipped("xiongbao\\server\\drizzle\\0001.sql")).toBe(true);
  });
});

describe("isGuardPath", () => {
  test("品牌护栏的代码、测试、白名单、预算与产物词表都算，按前缀匹配", () => {
    for (const path of [
      "xiongbao/scripts/brand/guard/ratchet.ts",
      "xiongbao/scripts/brand/scan-artifact.ts",
      "xiongbao/app/tests/brand-ratchet.test.ts",
      "xiongbao/app/tests/brand-budget.json",
      "xiongbao/app/tests/brand-leak-allowlist.json",
      "xiongbao/app/tests/brand-artifacts/web.json",
      "xiongbao/app/tests/product-name-allowlist.json",
      "./xiongbao/app/tests/brand-web-copy.test.tsx",
    ])
      expect(isGuardPath(path)).toBe(true);
    expect(GUARD_PATHS).toHaveLength(3);
  });

  test("同目录里不属于护栏的文件与相近的目录名不算", () => {
    for (const path of [
      "xiongbao/app/tests/branding.test.ts",
      "xiongbao/app/tests/settings-usage-data.test.tsx",
      "xiongbao/scripts/branded/x.ts",
      "xiongbao/scripts/rebrand/apply.ts",
      "xiongbao/app/src/brand-name.ts",
    ])
      expect(isGuardPath(path)).toBe(false);
  });
});

describe("isBinary", () => {
  test("含 NUL 或不是合法 UTF-8 的是二进制，普通 UTF-8 文本（含中文）不是", () => {
    expect(isBinary(Buffer.from([0x6f, 0, 0x4f]))).toBe(true);
    expect(isBinary(Buffer.from([0x6f, 0xe9, 0x4f, 0x70]))).toBe(true);
    expect(isBinary(Buffer.from("熊宝 openbot\n", "utf8"))).toBe(false);
    expect(isBinary(Buffer.alloc(0))).toBe(false);
  });
});

describe("上游自有地址", () => {
  const kept = [
    "https://github.com/CopilotKit/OpenBot/blob/main/desktop/TELEMETRY.md",
    "https://github.com/CopilotKit/OpenBot.git",
    '"CopilotKit/openbot"',
    "ghcr.io/copilotkit/openbot-server:v1",
    "ghcr.io/copilotkit/openbot-agent-langgraph-agui",
    "ghcr.io/copilotkit/charts/openbot",
    "https://downloads.copilotkit.ai/latest/OpenBot-mac-arm64.dmg",
    "https://dashboard.operations.copilotkit.ai/early-access/openbot?platform=web&utm_campaign=openbot-early-access",
  ];

  test("每个阶段都原样保留（同步上游时也不改），同一行里别的旧名照改", () => {
    for (const phase of ["R1", "R2", "R3", "R4"] as const) {
      const protect = loadProtect(phase);
      for (const url of kept) {
        expect(renameText(url, protect)).toBe(url);
        expect(renameText(`${url} openbotRoot`, protect)).toBe(
          `${url} xiongbaoRoot`,
        );
      }
    }
  });

  test("不是上游地址的同名片段不受保护", () => {
    const protect = loadProtect("R1");
    expect(renameText("toolkit/openbot-x", protect)).toBe("toolkit/xiongbao-x");
    expect(renameText("copilotkit-openbot-bucket", protect)).toBe(
      "copilotkit-xiongbao-bucket",
    );
  });
});

describe("常量", () => {
  test("VARIANTS 顺序固定：包作用域先于大写，大写先于混合写法", () => {
    expect(VARIANTS.map(([from]) => from)).toEqual([
      "@openbot/",
      "OPENBOT",
      "OpenBot",
      "Openbot",
      "openBot",
      "openbot",
    ]);
    expect(SKIP_PATHS).toContain("archives/");
  });
});

// 工具已搬到运维仓库：这组检查对着产品仓库跑，设 PRODUCT_REPO=<产品仓库路径> 才跑，不设就跳过。
const PRODUCT_REPO = process.env.PRODUCT_REPO;

describe.skipIf(!PRODUCT_REPO)("保护清单与产品仓库源码一致", () => {
  const root = PRODUCT_REPO as string;
  // 排除的地方都会"自证"这些文字：设计文档、归档、本工具自己、品牌护栏的白名单与产物词表。
  const excluded = [
    ":(exclude)archives",
    ":(exclude)docs",
    ":(exclude)xiongbao/scripts/rebrand",
    ":(exclude)xiongbao/app/tests/brand-leak-allowlist.json",
    ":(exclude)xiongbao/app/tests/brand-artifacts",
  ];
  const textEntries = readProtectEntries().filter(
    (entry): entry is ProtectEntry & { text: string } =>
      typeof entry.text === "string",
  );

  // 带作用域的条目只在它的文件里找（文件被改名后也认新路径）；全仓条目在整棵树里找。
  const scopeOf = (entry: ProtectEntry) =>
    entry.file ? [entry.file, renamePath(entry.file)] : [];

  async function grep(args: string[], scope: string[]) {
    const proc = Bun.spawn(
      [
        "git",
        "grep",
        ...args,
        "--",
        ...(scope.length > 0 ? scope : [".", ...excluded]),
      ],
      { cwd: root, stdout: "ignore", stderr: "ignore" },
    );
    return (await proc.exited) === 0;
  }

  async function inParallel<T>(
    items: T[],
    check: (item: T) => Promise<boolean>,
  ) {
    const bad: T[] = [];
    const queue = [...items];
    const worker = async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        if (!(await check(item))) bad.push(item);
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
    return bad;
  }

  test("every protect text exists verbatim in the tree", async () => {
    expect(textEntries.length).toBeGreaterThan(0);
    const missing = await inParallel(textEntries, (entry) =>
      grep(["-F", "-q", "-e", entry.text], scopeOf(entry)),
    );
    expect(missing.map((entry) => entry.text)).toEqual([]);
  }, 120_000);

  // upstream 条目不在此列：上游自有地址在产品里该删，它们保护的是同步进来的上游代码。
  test("带作用域的 pattern 条目在自己的文件里有命中", async () => {
    const scopedPatterns = readProtectEntries().filter(
      (entry): entry is ProtectEntry & { pattern: string; file: string } =>
        typeof entry.pattern === "string" && typeof entry.file === "string",
    );
    expect(scopedPatterns.length).toBeGreaterThan(0);
    const missing = await inParallel(scopedPatterns, (entry) =>
      grep(["-P", "-q", "-e", entry.pattern], scopeOf(entry)),
    );
    expect(missing.map((entry) => `${entry.file}: ${entry.pattern}`)).toEqual(
      [],
    );
  }, 120_000);

  test("text 条目不拆名：以单词字符结尾的文字，树里每个命中处后面都不紧跟单词字符", async () => {
    const ending = textEntries.filter((entry) => /\w$/.test(entry.text));
    expect(ending.length).toBeGreaterThan(0);
    const splitting = await inParallel(ending, async (entry) => {
      const source = entry.text.replace(/[^\w]/g, (c) => `\\${c}`);
      return !(await grep(["-P", "-q", "-e", `${source}\\w`], scopeOf(entry)));
    });
    expect(splitting.map((entry) => entry.text)).toEqual([]);
  }, 120_000);

  test("带作用域的条目指向的文件都存在", async () => {
    const scoped = readProtectEntries().filter((entry) => entry.file);
    expect(scoped.length).toBeGreaterThan(0);
    const gone = await inParallel(scoped, (entry) =>
      grep(["-q", "-e", "", "-I"], scopeOf(entry)).then(
        (found) => found || existsSync(join(root, entry.file as string)),
      ),
    );
    expect(gone.map((entry) => entry.file)).toEqual([]);
  });
});
