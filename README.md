# xiongbao-ops

熊宝的运维仓库（私有）：放不该出现在产品仓库里的运维工具与记录。

| 目录 | 内容 |
| --- | --- |
| `rebrand/` | 去品牌改名表（`rename-map.ts`）、保护清单（`protect.json`，对着现在的产品仓库核对；产品仓库 R5 清理后只剩 `forever` 与 `upstream` 上游自有地址两类，`until: "R5"` 条目已随旧名改为编码存放而删除）、改名工具（`apply.ts`）、剩余旧词报告（`report.ts`）。从产品仓库 `xiongbao/scripts/rebrand/` 搬来 |
| `sync/` | 上游同步工具、上游地址与同步点（`state.json`），用法见 [`sync/README.md`](sync/README.md) |
| `reference/upstream/` | 产品仓库里删掉的旧同步说明、脚本与工作流原文，只作参考 |
| `export/` | 把产品仓库导出成干净新仓库的脚本（`export-clean-repo.sh`）、去留清单（`manifest.txt`）与给用户过目的 `docs/` 去留说明（`docs-review.md`） |
| `human-steps/` | 人工步骤清单 `HUMAN-STEPS.md`（要管理员在网页上做、或要真机和密钥的步骤，含京东云 v0.2.17 升级单），从旧产品仓库 `docs/acceptance/` 搬来；`human-steps.test.ts` 把清单对着产品仓库代码核对 |

只需要 [bun](https://bun.sh)，不需要 `bun install`：本仓库只用 bun 与 node 自带的模块。

## 常用命令

对产品仓库跑剩余旧词报告（R4 关口：除 `forever` 与 `until: "R5"` 条目保护的之外，任何旧词都算失败）：

```bash
bun rebrand/report.ts --phase R4 --fail-on-any --product <产品仓库路径>
```

在产品仓库里按改名表改名（路径相对产品仓库根）：

```bash
bun rebrand/apply.ts --phase R4 --product <产品仓库路径> [--dry-run] <路径...>
```

把产品仓库某个提交的树导出成只有一个提交的新仓库（只在本地建，不加远端、不推送；作者名与邮箱只从参数给）：

```bash
export/export-clean-repo.sh <产品仓库路径> <输出目录> --author-name <名> --author-email <邮箱> [--ref <提交，默认 main>]
```

按 `export/manifest.txt` 排除文件，对剩下的树跑验收搜索词。有命中就逐条列出、退出 1，不建仓库。

## 测试

```bash
bun test
```

`rebrand/rename-map.test.ts` 里「保护清单与产品仓库源码一致」一组要对着现在的产品仓库（新仓库 main 或文件树相同的检出）跑，设了环境变量才跑。它核对 `text` 条目原样在树里、带作用域的 `pattern` 条目在自己的文件里有命中、带作用域的条目指向的文件都存在；`upstream` 条目不核对（上游自有地址在产品里该删，它们保护的是同步进来的上游代码）：

```bash
PRODUCT_REPO=<产品仓库路径> bun test rebrand/rename-map.test.ts
```

`human-steps/human-steps.test.ts` 把人工步骤清单对着产品仓库 `canquedehuiyi-cpu/xiongbao` 的检出核对（v0.2.17 升级单里的哈希与撤销 SQL、设备端发布的仓库级变量）。检出位置用 `XIONGBAO_REPO` 给（仓库根目录），不设就找本仓库旁边的 `../xiongbao`，那里也没有就跳过；设了却不是产品仓库算失败。产品仓库要先在 `xiongbao/` 下 `bun install --frozen-lockfile`（核对要导入服务端源码）：

```bash
XIONGBAO_REPO=<产品仓库路径> bun test human-steps
```

可选的类型检查（借用产品仓库已装好的 TypeScript 与 bun 类型，本仓库不装依赖）：

```bash
<产品仓库>/xiongbao/node_modules/.bin/tsc -p tsconfig.json --typeRoots <产品仓库>/xiongbao/node_modules/@types
```

## 已知缺口

产品仓库 `xiongbao/scripts/rebrand/` 里有两个工具没有搬过来：

- `refresh-guards.ts`：把产品仓库品牌护栏的预算、白名单与产物词表同步到改名后的状态。这些护栏文件由 Task 27 删除或重写，搬过来也用不上。
- `prod-inspect.sh`：R0 阶段的现网只读核对脚本。去品牌的现网核对已经做完。

需要时可从产品仓库 R4 之前的历史里取原文（例如提交 `28bd45bd2` 的 `xiongbao/scripts/rebrand/`）。

品牌护栏的代码、数据与夹具（`GUARD_PATHS`）仍被报告与改名工具跳过。Task 27 重写护栏之后再决定：继续跳过，还是为护栏夹具登记 `forever` 条目。
