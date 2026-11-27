# xiongbao-ops

熊宝的运维仓库（私有）：放不该出现在产品仓库里的运维工具与记录。

| 目录 | 内容 |
| --- | --- |
| `rebrand/` | 去品牌改名表（`rename-map.ts`）、保护清单（`protect.json`，只剩 `forever` 与 `upstream` 上游自有地址两类）、改名工具（`apply.ts`）、剩余旧词报告（`report.ts`）。从产品仓库 `xiongbao/scripts/rebrand/` 搬来 |
| `sync/` | 上游同步工具、上游地址与同步点（`state.json`），用法见 [`sync/README.md`](sync/README.md) |
| `reference/upstream/` | 产品仓库里删掉的旧同步说明、脚本与工作流原文，只作参考 |

只需要 [bun](https://bun.sh)，不需要 `bun install`：本仓库只用 bun 与 node 自带的模块。

## 常用命令

对产品仓库跑剩余旧词报告（R4 关口：除 `forever` 条目保护的之外，任何旧词都算失败）：

```bash
bun rebrand/report.ts --phase R4 --fail-on-any --product <产品仓库路径>
```

在产品仓库里按改名表改名（路径相对产品仓库根）：

```bash
bun rebrand/apply.ts --phase R4 --product <产品仓库路径> [--dry-run] <路径...>
```

## 测试

```bash
bun test
```

`rebrand/rename-map.test.ts` 里「保护清单与产品仓库源码一致」一组要对着产品仓库跑，设了环境变量才跑：

```bash
PRODUCT_REPO=<产品仓库路径> bun test rebrand/rename-map.test.ts
```

可选的类型检查（借用产品仓库已装好的 TypeScript 与 bun 类型，本仓库不装依赖）：

```bash
<产品仓库>/xiongbao/node_modules/.bin/tsc -p tsconfig.json --typeRoots <产品仓库>/xiongbao/node_modules/@types
```
