# 上游同步工具

熊宝的产品代码最初从一个开源上游项目分出来。去品牌之后，产品仓库里不再保存上游的地址、同步点和同步脚本，这些都放在这里。

上游以后发了新版本，如果想把其中的改动收进熊宝，就用这个工具。它会把上游的新代码按改名表改好名，再和熊宝现有的代码合并，结果放到产品仓库的一个新分支里，交给你审阅。

## 文件

| 文件 | 作用 |
| --- | --- |
| `sync-upstream.ts` | 同步工具本身 |
| `state.json` | 上游仓库地址（`upstream`）和上次同步到的上游提交（`commit`） |
| `sync-upstream.test.ts` | 测试：用临时目录里的夹具仓库模拟三棵树：上游旧点、上游新点、已改名的产品 |
| `../rebrand/` | 改名表、保护清单、改名工具、剩余旧词报告。同步工具和它们用的是同一张改名表 |
| `../reference/upstream/` | 从产品仓库搬来的旧版同步说明与脚本（`UPSTREAM.md`、`integrate-upstream.ts` 等），只作参考，不再使用 |

## 准备

- 装好 [bun](https://bun.sh)，不需要 `bun install`：本仓库只用 bun 和 node 自带的模块。
- 需要 git 2.40 或更新的版本，因为用到了 `git merge-tree --write-tree --merge-base`。
- 产品仓库在本机有一份克隆，并且已经 `git fetch` 到最新。

## 一、同步

```bash
bun sync/sync-upstream.ts \
  --upstream https://github.com/<上游所有者>/<上游仓库>.git \
  --target <上游的目标提交或标签> \
  --product <产品仓库路径>
```

可选参数：

- `--dirs app,extension,shared,mobile,agent-*,api,tokens,management-agent,docs`：要同步的上游顶层目录，用逗号分隔，支持 `*` 通配。不给就是左边这一组。范围外的目录不读、不合并，产品里对应的目录原样保留。
- `--branch <分支名>`：结果分支的名字，默认 `sync/upstream-<目标提交前 12 位>`。如果这个分支已经存在，工具会拒绝运行，不会覆盖它。
- `--base <引用>`：在产品仓库的哪个提交上合并，默认 `HEAD`。
- `--state <路径>`：另用一个 `state.json`，默认是本目录里的那个。
- `--upstream` 不给时，用 `state.json` 里记的地址。

工具按下面的顺序工作：

1. 在一个临时仓库里取上游的两个提交：`state.json` 里的旧同步点和 `--target`。上游的原始代码只放在这个临时仓库里，不会进入产品仓库。
2. 从两棵树里取出 `--dirs` 范围内的文件，套用同一张改名表，文件内容和路径都改。例如上游的 `app/src/openbot-x.ts` 会变成产品里的 `xiongbao/app/src/xiongbao-x.ts`。上游的仓库根对应产品仓库的 `xiongbao/` 目录。
3. 以改名后的旧同步点为共同祖先，用 `git merge-tree` 把改名后的目标树和产品仓库对应的目录做三方合并。git 能认出文件改名：上游改了名的文件，产品里的那一份会跟着改名，熊宝自己加的内容也会保留。
4. 把合并结果作为产品当前提交的子提交，写到产品仓库的新分支。产品的工作区和当前分支都不会被改动。
5. 打印报告：
   - **冲突文件**：两边改了同一处的文件。分支照常建出来，冲突标记留在文件里，等你手动解决。
   - **改名表漏掉的新词**：上游新增的行里，改名之后仍然留着的旧词，例如 `open-bot`、`open_bot` 这类改名表不认识的写法。要么手动改掉，要么补进改名表。
   - **上游自有地址**：上游的仓库、镜像、下载地址。改名表不会改它们，因为机械改名会指向一个不存在的地址。在产品里应该删掉，或者换成熊宝自己的地址。

退出码：

| 退出码 | 含义 |
| --- | --- |
| 0 | 合并干净，没有冲突 |
| 1 | 有冲突，分支照常建出来 |
| 2 | 参数错误或运行出错，例如分支已存在、上游取不到提交 |

## 二、审阅并合并

1. 在产品仓库检出 `sync/upstream-…` 分支。
2. 解决冲突，处理报告里列出的旧词。
3. 跑产品仓库自己的检查：lint、类型检查、测试、品牌护栏。
4. 开 PR，审阅后合并。

请特别留意以下几类改动：

- **数据库迁移**：上游新增的迁移不能直接照收。要按熊宝的迁移规则改编，补上 `tenant_id` 和 RLS。迁移目录属于跳过路径，工具不会改它的内容，也不会改它的文件名。
- **品牌文案**：界面上的品牌名要走熊宝的品牌出口，不要把句子里的上游品牌名机械替换掉。

## 三、确认同步点

同步提交合进产品主线之后，才推进 `state.json` 里的同步点：

```bash
bun sync/sync-upstream.ts --confirm --target <上游目标提交> --product <产品仓库路径> [--into origin/main]
```

工具会在主线历史里找一条带 `Upstream-Sync-Target: <目标提交>` 的提交。这一行写在同步提交的说明末尾。用压缩合并时，要保留这一行。工具还会核对同一条提交里的 `Upstream-Sync-From`，它必须和 `state.json` 当前记的同步点一致。

确认之后，把 `state.json` 的改动提交到本仓库。

如果还没有合进主线，`--confirm` 会以退出码 1 结束，`state.json` 不会被改动。

如果压缩合并时没有保留那一行，就手动把 `state.json` 的 `commit` 改成目标提交的完整对象名，再提交。

## 改名规则

改名规则全部来自 `../rebrand/rename-map.ts` 和 `../rebrand/protect.json`，和去品牌时用的是同一套：

- 有六种写法，按顺序做子串替换，区分大小写：`@openbot/`→`@xiongbao/`、`OPENBOT`→`XIONGBAO`、`OpenBot`→`XiongBao`、`Openbot`→`Xiongbao`、`openBot`→`xiongBao`、`openbot`→`xiongbao`。
- 跳过路径的内容和文件名都不改：`archives/`、`xiongbao/server/drizzle/`、`xiongbao/server/recovery/**/sql/`、`xiongbao/server/recovery/**/meta/`、`node_modules/`、`bun.lock`。二进制文件也不改。
- 保护清单只剩两类条目（R5 之后产品仓库里已没有任何写法的旧名，必须继续认的旧值都编码存放在产品的 `shared/legacy-names.ts`，`until: "R5"` 条目随之全部删掉）：
  - `forever` 条目：许可证署名和依赖包路径（`@copilotkit/*` 等），对着新产品仓库核实过。
  - `upstream` 条目：上游自有地址。同步时不改名，但它们留在产品里会被报出来。
- 上游补丁里如果出现旧值的明文（例如旧的移动端回调 scheme、旧的工具引用前缀），改名会把它们改成新名；产品里这些地方读的是编码后的旧值，合并时以产品现有代码为准。

## 测试

```bash
bun test                            # 全部测试（rebrand/ 与 sync/）
bun test sync/sync-upstream.test.ts # 只跑同步工具的测试
```

测试会在系统临时目录里建夹具仓库，跑完就删掉，不联网，也不碰真实的产品仓库。
