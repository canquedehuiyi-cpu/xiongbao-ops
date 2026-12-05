import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/*
 * 人工步骤清单（HUMAN-STEPS.md）对着产品仓库代码的核对。清单从产品仓库搬到了这里，核对也跟着搬来：
 * 清单里手写的哈希、撤销 SQL、仓库变量名，必须是产品仓库代码里的那些。
 *
 * 产品仓库检出的位置：环境变量 XIONGBAO_REPO（仓库根目录，即含 `xiongbao/` 与 `.github/` 的那一层），
 * 不设就用本仓库旁边的 `../xiongbao`。显式设了却找不到算失败；没设且旁边也没有就跳过。产品仓库要先在
 * `xiongbao/` 下 `bun install`：v0.2.17 升级单的核对从那里导入服务端源码。
 *
 *   XIONGBAO_REPO=/path/to/xiongbao bun test human-steps
 */

const SHEET = join(import.meta.dir, "HUMAN-STEPS.md");
const given = process.env.XIONGBAO_REPO?.trim();
const root = resolve(given || join(import.meta.dir, "..", "..", "xiongbao"));
const product = join(root, "xiongbao");
const found = existsSync(join(product, "scripts", "ci", "manual-blocks.mjs"));
if (given && !found)
  throw new Error(
    `XIONGBAO_REPO=${given} 不是产品仓库检出：没有 xiongbao/scripts/ci/manual-blocks.mjs`,
  );

type ExtractBlock = (
  markdown: string,
  name: string,
) => { lang: string; body: string };
type Migration = { tag: string; hash: string };

describe.skipIf(!found)("人工步骤清单与产品仓库代码一致", () => {
  // 原在产品仓库 xiongbao/scripts/ci/manual-blocks.test.mjs。
  // The v0.2.17 upgrade sheet (HUMAN-STEPS.md, section 22) is what the JD Cloud server runs, pasted as
  // it is. Every block must extract and parse as bash, and what the blocks spell out by hand must be what
  // the code holds: the hashes of v0.2.16's two data-structure migrations the upgrade gate recognises,
  // the baseline's and 0001's hashes the start-up leaves in the ledger, and the undo of 0001 exactly as
  // scripts/rollback-after-baseline.ts reads it, with the ledger put back the way the CHANGELOG says.
  // Those files never change once released (their hashes are in deployed ledgers), so this holds after
  // later migrations are added too.
  test("every v0.2.17 upgrade-sheet block parses and carries the code's hashes and undo SQL", async () => {
    const { extractBlock } = (await import(
      join(product, "scripts", "ci", "manual-blocks.mjs")
    )) as { extractBlock: ExtractBlock };
    const sheet = readFileSync(SHEET, "utf8");
    const names = [
      ...new Set(
        [...sheet.matchAll(/^<!-- (v0217:[a-z0-9-]+):begin -->$/gm)].map(
          (match) => match[1] as string,
        ),
      ),
    ];
    expect(names.length).toBeGreaterThanOrEqual(12);
    const blocks: Record<string, string> = {};
    for (const name of names) {
      const { lang, body } = extractBlock(sheet, name);
      expect({ name, lang }).toEqual({ name, lang: "bash" });
      const parsed = spawnSync("bash", ["-n"], {
        input: body,
        encoding: "utf8",
      });
      expect({ name, status: parsed.status, stderr: parsed.stderr }).toEqual({
        name,
        status: 0,
        stderr: "",
      });
      blocks[name] = body;
    }

    const drizzle = join(product, "server", "drizzle");
    const { SCHEMA_MIGRATIONS_V0216 } = (await import(
      join(product, "server", "src", "db", "upgrade-gate.ts")
    )) as { SCHEMA_MIGRATIONS_V0216: [string, string][] };
    const { readMigrationFolder } = (await import(
      join(product, "server", "src", "db", "migration-reach.ts")
    )) as { readMigrationFolder: (folder: string) => Promise<Migration[]> };
    const { rollbackBlock } = (await import(
      join(product, "server", "scripts", "rollback-after-baseline.ts")
    )) as { rollbackBlock: (tag: string, sql: string) => string[] };
    expect(SCHEMA_MIGRATIONS_V0216.length).toBe(2);
    for (const [, hash] of SCHEMA_MIGRATIONS_V0216)
      expect(blocks["v0217:check"]).toContain(`'${hash}'`);

    const [baseline, corrections] = await readMigrationFolder(drizzle);
    expect([baseline?.tag, corrections?.tag]).toEqual([
      "0000_baseline",
      "0001_memory_corrections",
    ]);
    if (!baseline || !corrections) throw new Error("drizzle/ 少了迁移");
    expect(blocks["v0217:check"]).toContain(`hash = '${baseline.hash}'`);
    expect(sheet).toContain(
      `\`ledger=2 ${baseline.hash.slice(0, 12)},${corrections.hash.slice(0, 12)}\``,
    );

    // One transaction: 0001's own undo, as rollback-after-baseline.ts reads it from the file, then the
    // ledger put back from the rows the adoption kept.
    const statements = rollbackBlock(
      corrections.tag,
      readFileSync(join(drizzle, `${corrections.tag}.sql`), "utf8"),
    );
    expect(statements).toHaveLength(3);
    const transaction =
      /owner_sql <<'SQL'\n(BEGIN;\n[\s\S]*?\nCOMMIT;)\nSQL/.exec(
        blocks["v0217:rollback-b"] ?? "",
      )?.[1];
    expect(typeof transaction).toBe("string");
    const lines = String(transaction)
      .split("\n")
      .filter((line) => !line.startsWith("--"));
    expect(lines).toEqual([
      "BEGIN;",
      "SET LOCAL lock_timeout = '10s';",
      ...statements,
      "DELETE FROM drizzle.__drizzle_migrations;",
      "INSERT INTO drizzle.__drizzle_migrations (id, hash, created_at) SELECT id, hash, created_at FROM drizzle.__drizzle_migrations_before_baseline;",
      "COMMIT;",
    ]);
    const restore =
      "BEGIN; DELETE FROM drizzle.__drizzle_migrations; INSERT INTO drizzle.__drizzle_migrations (id, hash, created_at) SELECT id, hash, created_at FROM drizzle.__drizzle_migrations_before_baseline; COMMIT;";
    expect(readFileSync(join(product, "CHANGELOG.md"), "utf8")).toContain(
      restore,
    );
  });

  // v0.2.18-rc.1 升级单（第 23 节）同样原样在京东云服务器上执行。每一块都要能取出、按 bash 解析（还原用的一次性
  // 容器脚本在镜像里由 sh 跑，单独按 POSIX sh 解析）；手写的镜像 digest、提交号是这次发布的那些；迁移记录的 hash
  // 前缀和 0002 加的列是产品仓库 drizzle/ 里的那些（发布后不再变，所以以后加了迁移也成立）；起新容器的
  // `docker run` 和第 22 节在这台机器上跑过的一字不差；第 23 节不写产品代码里登记的旧示例目录名和旧品牌名。
  test("every v0.2.18-rc.1 upgrade-sheet block parses and carries this release's images, commit and migration", async () => {
    const JCR =
      "xiongbao-work-cn-north-1.jcr.service.jdcloud.com/xiongbao@sha256:33282c04e533d0bedde510922344553a1c7c041855e18615961567d6d2963e13";
    const GHCR =
      "ghcr.io/canquedehuiyi-cpu/xiongbao@sha256:3240f07f72db720e78cd9f7a077dca28c8b57a695afd9d517f0ceb867c7ef39a";
    const COMMIT = "0a16ab01272ccb942f7df16804a2cb1ce1298d50";
    const { extractBlock } = (await import(
      join(product, "scripts", "ci", "manual-blocks.mjs")
    )) as { extractBlock: ExtractBlock };
    const sheet = readFileSync(SHEET, "utf8");
    const start = sheet.indexOf("\n## 23. v0.2.18-rc.1 升级");
    expect(start).toBeGreaterThan(0);
    const section = sheet.slice(start);
    const names = [
      ...new Set(
        [...section.matchAll(/^<!-- (v0218:[a-z0-9-]+):begin -->$/gm)].map(
          (match) => match[1] as string,
        ),
      ),
    ];
    expect(names.length).toBeGreaterThanOrEqual(19);
    const blocks: Record<string, string> = {};
    for (const name of names) {
      const { lang, body } = extractBlock(sheet, name);
      expect({ name, lang }).toEqual({ name, lang: "bash" });
      const parsed = spawnSync("bash", ["-n"], {
        input: body,
        encoding: "utf8",
      });
      expect({ name, status: parsed.status, stderr: parsed.stderr }).toEqual({
        name,
        status: 0,
        stderr: "",
      });
      blocks[name] = body;
    }
    const inner = /<<'RESTORE'\n([\s\S]*?\n)RESTORE\n/.exec(
      blocks["v0218:rollback-b-restore"] ?? "",
    )?.[1];
    expect(typeof inner).toBe("string");
    const innerParsed = spawnSync("sh", ["-n"], {
      input: String(inner),
      encoding: "utf8",
    });
    expect({ status: innerParsed.status, stderr: innerParsed.stderr }).toEqual(
      { status: 0, stderr: "" },
    );

    // 这次发布：新仓库的发布记录、京东云那份按 digest、构建提交。
    expect(blocks["v0218:fetch"]).toContain(
      "https://github.com/canquedehuiyi-cpu/xiongbao/releases/download/v0.2.18-rc.1/container-images.json",
    );
    expect(blocks["v0218:record"]).toContain(`NEW_IMAGE=${JCR}\n`);
    expect(blocks["v0218:record"]).toContain(`WANT_GHCR=${GHCR}\n`);
    expect(blocks["v0218:record"]).toContain(`WANT_COMMIT=${COMMIT}\n`);
    expect(section).toContain(`\`revision=\` 后面应是 \`${COMMIT}\``);
    expect(section).toContain(`正是 \`${JCR.split("@")[1]}\``);

    // 起新容器：和第 22 节在这台机器上跑过的 docker run 一字不差（同一个 env 文件、端口、卷）。
    const run = (block: string | undefined) =>
      /\n( {2}docker run -d --name xiongbao [\s\S]*?"\$NEW_IMAGE"\n)/.exec(
        block ?? "",
      )?.[1];
    const v0217Run = run(extractBlock(sheet, "v0217:switch").body);
    expect(typeof v0217Run).toBe("string");
    expect(run(blocks["v0218:switch"])).toBe(v0217Run);

    // 迁移：0002 跟在基线和 0001 后面；迁移记录的 hash 前缀和 0002 加的四列是产品仓库里的。
    const drizzle = join(product, "server", "drizzle");
    const { readMigrationFolder } = (await import(
      join(product, "server", "src", "db", "migration-reach.ts")
    )) as { readMigrationFolder: (folder: string) => Promise<Migration[]> };
    const migrations = (await readMigrationFolder(drizzle)).slice(0, 3);
    expect(migrations.map((migration) => migration.tag)).toEqual([
      "0000_baseline",
      "0001_memory_corrections",
      "0002_model_last_test",
    ]);
    const prefixes = migrations.map((migration) => migration.hash.slice(0, 12));
    expect(section).toContain(`\`ledger=3 ${prefixes.join(",")}\``);
    expect(section).toContain(`\`ledger=2 ${prefixes.slice(0, 2).join(",")}\``);
    const columns = [
      ...readFileSync(join(drizzle, "0002_model_last_test.sql"), "utf8").matchAll(
        /^ALTER TABLE "public"\."model_registry" ADD COLUMN "([a-z_]+)"/gm,
      ),
    ]
      .map((match) => match[1] as string)
      .sort();
    expect(columns).toHaveLength(4);
    expect(section).toContain(`\`last_test_columns=${columns.join(",")}\``);
    const changelog = readFileSync(join(product, "CHANGELOG.md"), "utf8");
    const notes = changelog.slice(
      changelog.indexOf("\n## 0.2.18\n"),
      changelog.indexOf("\n## 0.2.17\n"),
    );
    expect(notes).toContain("**从 v0.2.17 升级。**");
    expect(notes).toContain("`0002_model_last_test` 给 `model_registry` 加四个可空列");

    // 不写旧名：产品代码登记的旧示例目录名、旧品牌名都不在第 23 节；命令里用 rot13 拼出的旧前缀就是旧品牌名加下划线。
    const { LEGACY_TENANT_PACKAGE_DIRECTORY, LEGACY_TOOL_REF_PREFIX } =
      (await import(join(product, "shared", "legacy-names.ts"))) as {
        LEGACY_TENANT_PACKAGE_DIRECTORY: string;
        LEGACY_TOOL_REF_PREFIX: string;
      };
    const oldBrand = LEGACY_TOOL_REF_PREFIX.replace(/\/$/, "");
    expect(oldBrand.length).toBeGreaterThan(3);
    expect(section.toLowerCase()).not.toContain(
      LEGACY_TENANT_PACKAGE_DIRECTORY.toLowerCase(),
    );
    expect(section.toLowerCase()).not.toContain(oldBrand.toLowerCase());
    for (const name of ["v0218:check", "v0218:verify"]) {
      const encoded = /printf '%s' ([A-Z_]+) \| tr 'A-Za-z' 'N-ZA-Mn-za-m'/.exec(
        blocks[name] ?? "",
      )?.[1];
      const decoded = spawnSync("tr", ["A-Za-z", "N-ZA-Mn-za-m"], {
        input: String(encoded),
        encoding: "utf8",
      }).stdout;
      expect({ name, decoded }).toEqual({
        name,
        decoded: `${oldBrand.toUpperCase()}_`,
      });
    }
  });

  // v0.2.19 升级单（第 24 节）：每一块能取出、按 bash 解析；手写的镜像 digest、提交号是这次发布的那些；
  // 起新容器的 `docker run` 和第 22、23 节一字不差；没有迁移，升级前后的迁移记录都是产品仓库里前三条迁移；
  // 不写旧示例目录名和旧品牌名。
  test("every v0.2.19 upgrade-sheet block parses and carries this release's images and commit", async () => {
    const JCR =
      "xiongbao-work-cn-north-1.jcr.service.jdcloud.com/xiongbao@sha256:250ed02331f8a1268c86b94d163b40436ccebf75df062924b26d5a95ebad2dc7";
    const GHCR =
      "ghcr.io/canquedehuiyi-cpu/xiongbao@sha256:38bc9858e4b09d205cf4551ece0587d28a63ad2ee86df04541ad51158202cf75";
    const COMMIT = "35b155025a1449febe0878367fbc3861e31f1e6e";
    const { extractBlock } = (await import(
      join(product, "scripts", "ci", "manual-blocks.mjs")
    )) as { extractBlock: ExtractBlock };
    const sheet = readFileSync(SHEET, "utf8");
    const start = sheet.indexOf("\n## 24. v0.2.19 升级");
    expect(start).toBeGreaterThan(0);
    const section = sheet.slice(start);
    const names = [
      ...new Set(
        [...section.matchAll(/^<!-- (v0219:[a-z0-9-]+):begin -->$/gm)].map(
          (match) => match[1] as string,
        ),
      ),
    ];
    expect(names.sort()).toEqual(
      [
        "fetch", "record", "same-build", "disk", "pull", "image-label", "check", "backup",
        "switch", "health", "summary", "verify", "cleanup", "rollback",
      ].map((name) => `v0219:${name}`).sort(),
    );
    const blocks: Record<string, string> = {};
    for (const name of names) {
      const { lang, body } = extractBlock(sheet, name);
      expect({ name, lang }).toEqual({ name, lang: "bash" });
      const parsed = spawnSync("bash", ["-n"], { input: body, encoding: "utf8" });
      expect({ name, status: parsed.status, stderr: parsed.stderr }).toEqual({
        name,
        status: 0,
        stderr: "",
      });
      blocks[name] = body;
    }

    expect(blocks["v0219:fetch"]).toContain(
      "https://github.com/canquedehuiyi-cpu/xiongbao/releases/download/v0.2.19/container-images.json",
    );
    expect(blocks["v0219:record"]).toContain(`WANT_IMAGE=${JCR}\n`);
    expect(blocks["v0219:record"]).toContain(`WANT_GHCR=${GHCR}\n`);
    expect(blocks["v0219:record"]).toContain(`WANT_COMMIT=${COMMIT}\n`);
    expect(blocks["v0219:record"]).toContain("/opt/xiongbao/upgrade-v0.2.18/images.env");
    expect(section).toContain(`应是 \`revision=${COMMIT} version=0.2.19\``);
    expect(section).toContain(`正是 \`${JCR.split("@")[1]}\``);
    // 这一节不删、不写之前几次升级留下的东西。
    for (const [name, body] of Object.entries(blocks))
      expect({ name, touchesOld: /(rm|mv|>)[^\n]*upgrade-v0\.2\.1[78]|xiongbao-v0216-rollback/.test(body) }).toEqual({
        name,
        touchesOld: false,
      });

    const run = (block: string | undefined) =>
      /\n( {2}docker run -d --name xiongbao [\s\S]*?"\$NEW_IMAGE"\n)/.exec(block ?? "")?.[1];
    const v0217Run = run(extractBlock(sheet, "v0217:switch").body);
    expect(typeof v0217Run).toBe("string");
    expect(run(blocks["v0219:switch"])).toBe(v0217Run);
    expect(blocks["v0219:switch"]).toContain("docker rename xiongbao xiongbao-v0218-rollback\n");
    expect(blocks["v0219:rollback"]).toContain("docker rename xiongbao-v0218-rollback xiongbao\n");

    // 没有迁移：迁移记录升级前后都是产品仓库里前三条（v0.2.20 起产品仓库有了第四、五条，见第 25 节）。
    const drizzle = join(product, "server", "drizzle");
    const { readMigrationFolder } = (await import(
      join(product, "server", "src", "db", "migration-reach.ts")
    )) as { readMigrationFolder: (folder: string) => Promise<Migration[]> };
    const migrations = (await readMigrationFolder(drizzle)).slice(0, 3);
    expect(migrations.map((migration) => migration.tag)).toEqual([
      "0000_baseline",
      "0001_memory_corrections",
      "0002_model_last_test",
    ]);
    const prefixes = migrations.map((migration) => migration.hash.slice(0, 12));
    expect(section).toContain(`\`ledger=3 ${prefixes.join(",")}\``);
    const changelog = readFileSync(join(product, "CHANGELOG.md"), "utf8");
    const notes = changelog.slice(
      changelog.indexOf("\n## 0.2.19\n"),
      changelog.indexOf("\n## 0.2.18\n"),
    );
    expect(notes).toContain("**从 v0.2.18 升级。**");
    for (const flag of ["XIONGBAO_ASK_ENDS_TURN", "XIONGBAO_WRAP_UP"]) {
      expect(notes).toContain(flag);
      expect(section).toContain(`\`${flag}\``);
    }

    const { LEGACY_TENANT_PACKAGE_DIRECTORY, LEGACY_TOOL_REF_PREFIX } =
      (await import(join(product, "shared", "legacy-names.ts"))) as {
        LEGACY_TENANT_PACKAGE_DIRECTORY: string;
        LEGACY_TOOL_REF_PREFIX: string;
      };
    const oldBrand = LEGACY_TOOL_REF_PREFIX.replace(/\/$/, "");
    expect(section.toLowerCase()).not.toContain(LEGACY_TENANT_PACKAGE_DIRECTORY.toLowerCase());
    expect(section.toLowerCase()).not.toContain(oldBrand.toLowerCase());
    for (const name of ["v0219:check", "v0219:verify"]) {
      const encoded = /printf '%s' ([A-Z_]+) \| tr 'A-Za-z' 'N-ZA-Mn-za-m'/.exec(blocks[name] ?? "")?.[1];
      const decoded = spawnSync("tr", ["A-Za-z", "N-ZA-Mn-za-m"], {
        input: String(encoded),
        encoding: "utf8",
      }).stdout;
      expect({ name, decoded }).toEqual({ name, decoded: `${oldBrand.toUpperCase()}_` });
    }
  });

  // v0.2.20 升级单（第 25 节）：每一块能取出、按 bash 解析（还原用的一次性容器脚本按 POSIX sh 解析）；手写的镜像
  // digest、提交号是这次发布的那些；起新容器的 `docker run` 和第 22—24 节一字不差；迁移记录的 hash 前缀、两条迁移
  // 新建的表和加的列是产品仓库 drizzle/ 里的那些；不删、不写之前几次升级留下的东西；不写旧示例目录名和旧品牌名。
  test("every v0.2.20 upgrade-sheet block parses and carries this release's images, commit and migrations", async () => {
    const JCR =
      "xiongbao-work-cn-north-1.jcr.service.jdcloud.com/xiongbao@sha256:a0df3360f80ad0fb7d29b9e2ccddf5db4b811973457f6ae00e57961f8b329ee6";
    const GHCR =
      "ghcr.io/canquedehuiyi-cpu/xiongbao@sha256:bf1cb0256ad7294de6540f50351fb647502a729bb15d529b03f8dcd3722b49f3";
    const COMMIT = "4612194fa7c107646478048f98d95a73ca637e1f";
    const { extractBlock } = (await import(
      join(product, "scripts", "ci", "manual-blocks.mjs")
    )) as { extractBlock: ExtractBlock };
    const sheet = readFileSync(SHEET, "utf8");
    const start = sheet.indexOf("\n## 25. v0.2.20 升级");
    expect(start).toBeGreaterThan(0);
    const section = sheet.slice(start);
    const names = [
      ...new Set(
        [...section.matchAll(/^<!-- (v0220:[a-z0-9-]+):begin -->$/gm)].map(
          (match) => match[1] as string,
        ),
      ),
    ];
    expect(names.sort()).toEqual(
      [
        "fetch", "record", "same-build", "disk", "pull", "image-label", "check", "backup",
        "switch", "health", "summary", "ledger", "verify", "cleanup", "rollback-a",
        "rollback-b-stop", "rollback-b-restore", "rollback-b-start",
      ].map((name) => `v0220:${name}`).sort(),
    );
    const blocks: Record<string, string> = {};
    for (const name of names) {
      const { lang, body } = extractBlock(sheet, name);
      expect({ name, lang }).toEqual({ name, lang: "bash" });
      const parsed = spawnSync("bash", ["-n"], { input: body, encoding: "utf8" });
      expect({ name, status: parsed.status, stderr: parsed.stderr }).toEqual({
        name,
        status: 0,
        stderr: "",
      });
      blocks[name] = body;
    }
    const inner = /<<'RESTORE'\n([\s\S]*?\n)RESTORE\n/.exec(
      blocks["v0220:rollback-b-restore"] ?? "",
    )?.[1];
    expect(typeof inner).toBe("string");
    const innerParsed = spawnSync("sh", ["-n"], { input: String(inner), encoding: "utf8" });
    expect({ status: innerParsed.status, stderr: innerParsed.stderr }).toEqual({
      status: 0,
      stderr: "",
    });

    expect(blocks["v0220:fetch"]).toContain(
      "https://github.com/canquedehuiyi-cpu/xiongbao/releases/download/v0.2.20/container-images.json",
    );
    expect(blocks["v0220:record"]).toContain(`WANT_IMAGE=${JCR}\n`);
    expect(blocks["v0220:record"]).toContain(`WANT_GHCR=${GHCR}\n`);
    expect(blocks["v0220:record"]).toContain(`WANT_COMMIT=${COMMIT}\n`);
    expect(blocks["v0220:record"]).toContain("/opt/xiongbao/upgrade-v0.2.19/images.env");
    expect(section).toContain(`应是 \`revision=${COMMIT} version=0.2.20\``);
    expect(section).toContain(`正是 \`${JCR.split("@")[1]}\``);
    // 这一节不删、不写之前几次升级留下的东西（v0.2.16、v0.2.18 的回滚容器，v0.2.17—v0.2.19 的升级目录）。
    for (const [name, body] of Object.entries(blocks))
      expect({
        name,
        touchesOld: /(rm|mv|>)[^\n]*upgrade-v0\.2\.1[789]|xiongbao-v021[68]-rollback/.test(body),
      }).toEqual({ name, touchesOld: false });

    const run = (block: string | undefined) =>
      /\n( {2}docker run -d --name xiongbao [\s\S]*?"\$NEW_IMAGE"\n)/.exec(block ?? "")?.[1];
    const v0217Run = run(extractBlock(sheet, "v0217:switch").body);
    expect(typeof v0217Run).toBe("string");
    expect(run(blocks["v0220:switch"])).toBe(v0217Run);
    expect(blocks["v0220:switch"]).toContain("docker rename xiongbao xiongbao-v0219-rollback\n");
    expect(blocks["v0220:rollback-a"]).toContain("docker rename xiongbao-v0219-rollback xiongbao\n");
    expect(blocks["v0220:rollback-b-stop"]).toContain("docker rename xiongbao-v0219-rollback xiongbao\n");
    // 回滚 A 只在迁移没提交时做：认的是迁移脚本提交后打印的那一行。
    const migrateScript = readFileSync(join(product, "server", "scripts", "migrate.ts"), "utf8");
    expect(migrateScript).toContain('JSON.stringify({ type: "migrations-applied", status: "ok" })');
    expect(blocks["v0220:rollback-a"]).toContain(`grep -c '"type":"migrations-applied","status":"ok"'`);

    // 两条迁移：0003、0004 跟在前三条后面；hash 前缀、新建的表和 knowledge_notebooks 加的列是产品仓库里的。
    const drizzle = join(product, "server", "drizzle");
    const { readMigrationFolder } = (await import(
      join(product, "server", "src", "db", "migration-reach.ts")
    )) as { readMigrationFolder: (folder: string) => Promise<Migration[]> };
    const migrations = (await readMigrationFolder(drizzle)).slice(0, 5);
    expect(migrations.map((migration) => migration.tag)).toEqual([
      "0000_baseline",
      "0001_memory_corrections",
      "0002_model_last_test",
      "0003_own_apps",
      "0004_project_wiki",
    ]);
    const prefixes = migrations.map((migration) => migration.hash.slice(0, 12));
    expect(section).toContain(`\`ledger=3 ${prefixes.slice(0, 3).join(",")}\``);
    expect(section).toContain(`\`ledger=5 ${prefixes.join(",")}\``);
    expect(section).toContain(`\`restored_ledger=3 ${prefixes.slice(0, 3).join(",")}\``);
    const sql = (tag: string) => readFileSync(join(drizzle, `${tag}.sql`), "utf8");
    const tables = ["0003_own_apps", "0004_project_wiki"]
      .flatMap((tag) => [...sql(tag).matchAll(/^CREATE TABLE public\.([a-z_]+) \(/gm)].map((m) => m[1] as string))
      .sort();
    expect(tables).toHaveLength(3);
    expect(section).toContain(`\`new_tables=${tables.join(",")}\``);
    for (const table of tables) {
      expect(blocks["v0220:ledger"]).toContain(`'${table}'`);
      expect(blocks["v0220:rollback-b-restore"]).toContain(`'${table}'`);
    }
    const columns = [
      ...sql("0004_project_wiki").matchAll(/^ALTER TABLE public\.knowledge_notebooks ADD COLUMN ([a-z_]+) /gm),
    ]
      .map((match) => match[1] as string)
      .sort();
    expect(columns).toHaveLength(2);
    expect(section).toContain(`\`notebook_columns=${columns.join(",")}\``);
    const changelog = readFileSync(join(product, "CHANGELOG.md"), "utf8");
    const notes = changelog.slice(
      changelog.indexOf("\n## 0.2.20\n"),
      changelog.indexOf("\n## 0.2.19\n"),
    );
    expect(notes).toContain("**从 v0.2.19 升级，带两条数据库迁移。**");
    const policy = JSON.parse(readFileSync(join(product, "release-policy.json"), "utf8"));
    expect(policy.version).toBe("v0.2.20");
    expect(policy.upgrade.fromVersions).toEqual(["v0.2.19"]);
    expect(policy.upgrade.recovery).toBe("restore-backup");
    expect(policy.compatibility.database.rollbackCompatible).toBe(false);
    expect(section).toContain("`rollbackCompatible: false`、`recovery: restore-backup`");

    const { LEGACY_TENANT_PACKAGE_DIRECTORY, LEGACY_TOOL_REF_PREFIX } =
      (await import(join(product, "shared", "legacy-names.ts"))) as {
        LEGACY_TENANT_PACKAGE_DIRECTORY: string;
        LEGACY_TOOL_REF_PREFIX: string;
      };
    const oldBrand = LEGACY_TOOL_REF_PREFIX.replace(/\/$/, "");
    expect(section.toLowerCase()).not.toContain(LEGACY_TENANT_PACKAGE_DIRECTORY.toLowerCase());
    expect(section.toLowerCase()).not.toContain(oldBrand.toLowerCase());
    for (const name of ["v0220:check", "v0220:verify"]) {
      const encoded = /printf '%s' ([A-Z_]+) \| tr 'A-Za-z' 'N-ZA-Mn-za-m'/.exec(blocks[name] ?? "")?.[1];
      const decoded = spawnSync("tr", ["A-Za-z", "N-ZA-Mn-za-m"], {
        input: String(encoded),
        encoding: "utf8",
      }).stdout;
      expect({ name, decoded }).toEqual({ name, decoded: `${oldBrand.toUpperCase()}_` });
    }
  });

  // 原在产品仓库 xiongbao/scripts/ci/release-workflow.test.mjs「device-release reads XB_DOWNLOAD_* only
  // inside the device-release Environment」，那里保留对 device-release.yml 本身的断言。
  // device-release.yml reads these at job level (macos's `if:`) or in a job without an Environment
  // (assemble), so they must be repository variables, and the sheet must say so. The names are the
  // product test's own DEVICE_REPO_LEVEL_VARS, read from its source so the two lists cannot drift.
  test("the sheet names every device-release repository-level variable as a repository variable", () => {
    const source = readFileSync(
      join(product, "scripts", "ci", "release-workflow.test.mjs"),
      "utf8",
    );
    const list = /\bconst DEVICE_REPO_LEVEL_VARS = \[([^\]]*)\]/.exec(
      source,
    )?.[1];
    if (list === undefined)
      throw new Error(
        "release-workflow.test.mjs 里找不到 DEVICE_REPO_LEVEL_VARS 数组",
      );
    const DEVICE_REPO_LEVEL_VARS = [...list.matchAll(/"([A-Z0-9_]+)"/g)].map(
      (match) => match[1] as string,
    );
    expect(DEVICE_REPO_LEVEL_VARS.length).toBeGreaterThan(0);
    const steps = readFileSync(SHEET, "utf8");
    for (const name of DEVICE_REPO_LEVEL_VARS)
      expect(steps).toContain(`仓库变量 \`${name}`);
  });
});
