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
