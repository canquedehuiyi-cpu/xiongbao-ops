# 导出到新仓库的去留清单（请过目）

这份清单对应 `export/manifest.txt`，是去品牌最后一期把产品仓库导出成干净新仓库时的去留方案。依据的是产品仓库 `origin/main` 的 `256dca9b5`（2026-11-30）。**你确认之前，不导出、不推送。**

你要定的事：

1. 第 2 节 `docs/` 逐文件的去留，尤其是标了「请你定」的条目。
2. 第 3 节：保留的文档里有 17 处旧词。导出前要在产品仓库里改掉，否则这些文件要改成排除。
3. 第 4 节 `CONTEXT.md` 的改写稿。
4. 第 5 节：README 链到了要排除的两份文档，链接怎么处理。

判定口径：

- **保留**：说明现行产品是什么、为什么这样设计的文档，包括设计规格、架构决策记录和设计效果图。
- **排除**：
  - 过程文件：实施计划、交接、验收记录与截图。它们引用旧仓库的提交号和 PR 号，新仓库只有一个提交，这些引用全部失效。
  - 讲上游或去品牌本身的文档。
  - 竞品复刻的参照材料。
  - 旧词多到要重写才能留下的文档。
- 按规则，文档里只要出现验收搜索词 `openbot|open-bot|open_bot|open.bot|copilotkit`（不分大小写）就拦下导出。依赖库名写在文档里也算，文档没有放行。

`docs/` 共 275 个文件：**保留 43 个，排除 232 个**。manifest 要求 `docs/` 下每个文件都登记去留，以后新加的文件没登记，导出会直接失败。

## 1. 根目录与其他目录按规则排除的文件

| 路径 | 文件数 | 理由 |
| --- | --- | --- |
| `CLOUD-SOURCE-RECOVERY-REPORT.md` | 1 | 一次性的源码恢复报告（规则 `*-REPORT.md`），含 3 处旧目录名 |
| `THREAD-RECOVERY-REPORT.md` | 1 | 一次性的会话恢复报告（规则 `*-REPORT.md`） |
| `TWO-TARGET-SYNC-REPORT.md` | 1 | 一次性的双目标同步报告（规则 `*-REPORT.md`） |
| `MIGRATION-RECOVERY.md` | 1 | 迁移恢复记录（规则点名） |
| `xiongbao/.github/` | 6 | 嵌套的工作流副本（`ci.yml`、`publish-release.yml`、`actions/test-shard/`、`CODEOWNERS`、`published-images.json`、PR 模板），看得出是从别处搬来的；新仓库只用根目录 `.github/` 下的工作流（用户裁定） |
| `xiongbao/docs/delivery-acceptance-2026-11-23-deliverables.md` | 1 | 一次性的验收记录，链接指向旧仓库的 CI 记录（用户裁定） |
| `archives/20261018/` | 219 | 2026-10-18 的旧仓库存档（39M，含旧词）（规则 `archives/`） |
| `archives/ci-workflows/` | 2 | 退役的诊断工作流原文（规则 `archives/`） |
| `archives/recovery-20261028/` | 178 | 2026-10-28 的恢复存档（规则 `archives/`） |

合计排除 410 个；加上 `docs/` 的 232 个，整个导出共排除 642 个文件（按产品清理分支 `816e4a73a` 实算，与此一致）。其余目录（`xiongbao/` 除上面两项、根目录 `.github/`、根目录的 `README.md`、`CONTEXT.md`、`CLAUDE.md`、`.gitignore`）整体保留。

`xiongbao/shared/fixtures/releases/provenance.sigstore.json` 曾经排除过，因为原件是上游发版的签名证明，解码后能看到上游仓库地址和镜像名。产品侧已经把它换成自造的占位夹具：明文与 base64 解码后都没有旧名，载荷里只有 `xiongbao-source.tar.gz` 和 `github.com/example/xiongbao`。所以现在**改为保留**，让依赖它的两个用例在新仓库里真正跑起来。万一原件回来，导出时的 base64 解码扫描会拦下。

另外按用户裁定，有两处按「路径 + 精确文本」放行，写在 manifest 的 `allow` 行里：

- `xiongbao/biome.json` 的 `"@copilotkit/**"`；
- `xiongbao/shared/licence-paragraph.ts` 的 `Copyright (c) 2026 CopilotKit`。

每条只放行文件里唯一的那一处。

<details><summary>archives/ 下的全部文件</summary>

- `archives/20261018/CREDENTIAL-SCAN.json`
- `archives/20261018/SHA256SUMS.txt`
- `archives/20261018/chat-recovery/.keep`
- `archives/20261018/chat-recovery/01-s4-windows-security-verification-receipt.json`
- `archives/20261018/chat-recovery/01-s4-windows-security-verified-archive.tar.gz`
- `archives/20261018/chat-recovery/02-s3-wakerflow-native-verification-receipt.json`
- `archives/20261018/chat-recovery/02-s3-wakerflow-native-verified-archive.tar.gz`
- `archives/20261018/chat-recovery/03-s5-sourceos-toolchain-verification-receipt.json`
- `archives/20261018/chat-recovery/03-s5-sourceos-toolchain-verified-archive.tar.gz`
- `archives/20261018/chat-recovery/04-observer-resolver-verification-receipt.json`
- `archives/20261018/chat-recovery/04-observer-resolver-verified-archive.tar.gz`
- `archives/20261018/chat-recovery/05-native-launcher-session-verification-receipt.json`
- `archives/20261018/chat-recovery/05-native-launcher-session-verified-archive.tar.gz`
- `archives/20261018/chat-recovery/06-migration-image-diagnostic-verification-receipt.json`
- `archives/20261018/chat-recovery/06-migration-image-diagnostic-verified-archive.tar.gz`
- `archives/20261018/chat-recovery/six-pack-verified-index.json`
- `archives/20261018/development-base-20261018.zip`
- `archives/20261018/source-manifest.json`
- `archives/20261018/thread-recovery/acceptance-checklist-77-plus-7.json`
- `archives/20261018/thread-recovery/historical-evidence/C88-image-record.json`
- `archives/20261018/thread-recovery/historical-evidence/C88-source-os-record.json`
- `archives/20261018/thread-recovery/history-scan-summary.json`
- `archives/20261018/thread-recovery/old-snapshot-compatibility.json`
- `archives/20261018/thread-recovery/unpublished-c89/provider-observer/RECOVERY-VERIFICATION.json`
- `archives/20261018/thread-recovery/unpublished-c89/provider-observer/literal-recipe.json`
- `archives/20261018/thread-recovery/unpublished-c89/wakerflow-card/RECOVERY-VERIFICATION.json`
- `archives/20261018/thread-recovery/unpublished-c89/wakerflow-card/change.patch`
- `archives/20261018/thread-recovery/unpublished-c89/wakerflow-card/package.json`
- `archives/20261018/thread-recovery/unpublished-c89/wakerflow-card/transport-original.json.gz`
- `archives/20261018/thread-recovery/unpublished-c89/wakerflow-card/wakerflows.integration.test.after.ts`
- `archives/20261018/thread-recovery/unpublished-c89/wakerflow-card/wakerflows.integration.test.before.ts`
- `archives/20261018/two-target-sessions/LINKED-REPAIR-SESSIONS.json`
- `archives/20261018/two-target-sessions/SHA256SUMS.txt`
- `archives/20261018/two-target-sessions/SYNC-SUMMARY.json`
- `archives/20261018/two-target-sessions/TARGETS.json`
- `archives/20261018/two-target-sessions/cloud-history/child-session-records.json`
- `archives/20261018/two-target-sessions/cloud-history/published-and-unpublished-records.json`
- `archives/20261018/two-target-sessions/literal-recipes/00814388e7cd28c52c19c823bbc950475126052f058f97f782203343e67059cd.json`
- `archives/20261018/two-target-sessions/literal-recipes/0199a31253374123f5c7bac63af65d6c1c6914a8616c83a2773a3c0cb1dcdaca.json`
- `archives/20261018/two-target-sessions/literal-recipes/02b06522bb6fbd0f58466130ed341c491589333dc15a3ae3bc5cd785b32808ea.json`
- `archives/20261018/two-target-sessions/literal-recipes/03ff6cc2fef20480f8cd502dfd027cde03c4ec251983769335d3acfe8a386ff8.json`
- `archives/20261018/two-target-sessions/literal-recipes/045e592580b51d3adb30eed6befbf04bf00982163c859b421df809f93674857c.json`
- `archives/20261018/two-target-sessions/literal-recipes/060a7926135e38885e8139d2cccbf6974e1e82e0e5721f761181542e9ae46659.json`
- `archives/20261018/two-target-sessions/literal-recipes/07cdcd7b8fd576b3643e4f168f36322ffd60ed951ba2aab7c3b86848327b20cd.json`
- `archives/20261018/two-target-sessions/literal-recipes/0960952b6a715a204f9e8ddf07cd91b2021e529d33f37642625965aa072d55e9.json`
- `archives/20261018/two-target-sessions/literal-recipes/0985e358667219619efd8fd10622bc1e31e39b0020e8ec087216c8397293fd62.json`
- `archives/20261018/two-target-sessions/literal-recipes/0a8345491fcd4af81a9173d5303cf2b9f6d22f103c56ea17c59b75f4afafd179.json`
- `archives/20261018/two-target-sessions/literal-recipes/0ad6d8967940b16bbb11820fbd546aa5a2dc45c296c961531534b42dc4d1dd81.json`
- `archives/20261018/two-target-sessions/literal-recipes/0b084eeb64840a6b5b9986bd544906520e6f5126e38c666fd71f27c2041f9af1.json`
- `archives/20261018/two-target-sessions/literal-recipes/0b0d9e2079d8f52035b221f5badbe887ff777d7db701f4f99d04fbc057a2bf88.json`
- `archives/20261018/two-target-sessions/literal-recipes/0bdee0eefc7e1f9df77fa7ab3bdaf0eab068a9cdeeb75f17eb6fed847c7fc9fa.json`
- `archives/20261018/two-target-sessions/literal-recipes/0d7f65222fefd9e1043cae2824865d9442bf81c6e8cfd456ab6eff17a43996e1.json`
- `archives/20261018/two-target-sessions/literal-recipes/0eeba731b031809a0210db446dd842511d8de82d94b96148b2457fdbdf193e76.json`
- `archives/20261018/two-target-sessions/literal-recipes/0fdbb78ed697198c9da3d4fb2c8f0dd4804f8a4b09eacd4b0c506c847acb3897.json`
- `archives/20261018/two-target-sessions/literal-recipes/10a9953c05723e1b3a9a2ccd4b2fd719473ec69876d333a664a02c49fb8d1133.json`
- `archives/20261018/two-target-sessions/literal-recipes/13c41ff463deeed409f3742ebeb2d01e9137bd644eb77cceeb5102bc38e83bd8.json`
- `archives/20261018/two-target-sessions/literal-recipes/14424c3ed384f3cf10c795fbfb1f7f383ba332e69ad6af57365a9b0697348003.json`
- `archives/20261018/two-target-sessions/literal-recipes/14e0bb555be6f28e6f9dcee000cd633510d2293262d1695b4518e52e276871bf.json`
- `archives/20261018/two-target-sessions/literal-recipes/1550981f36e74e3d52646ec75966d996a2ad359a7ce6a59f834d39d16178b91b.json`
- `archives/20261018/two-target-sessions/literal-recipes/17a9457c65183e9574c2429846920765bc960a0fec9fde01120f535980a71cb6.json`
- `archives/20261018/two-target-sessions/literal-recipes/18ea469e57eb4a9af816ad175ee67cea1e593df0de0afcc45d85699c318ec261.json`
- `archives/20261018/two-target-sessions/literal-recipes/19c46373c74ca6b8e2e3bfdd2f05fad8767679baf91f0c2650f828dc58f98719.json`
- `archives/20261018/two-target-sessions/literal-recipes/1c49ef043a3b543eaee0ca959cca4fc02faaded98b7f2529cecbdc7e370a89ff.json`
- `archives/20261018/two-target-sessions/literal-recipes/1cb4083aaca45548dbc41741fd11a3dd34c85d9f0996d0b245fa5effba17fbb6.json`
- `archives/20261018/two-target-sessions/literal-recipes/201a48606d35ecd39247d858ae303902bb9739d9459f3d2037ff490332b4ba26.json`
- `archives/20261018/two-target-sessions/literal-recipes/207a9f903e839828b9c131339846a7a13d432d45a79ce0300c3cdf6bb733c34c.json`
- `archives/20261018/two-target-sessions/literal-recipes/21ff8288697745796691cf2ab1d12ded7b0f4fa9ac583601d7a9465f0cd635a3.json`
- `archives/20261018/two-target-sessions/literal-recipes/22558db440ecb5ed80acf7bded6881b264cef0c5236603030262bf7d7a9f81e0.json`
- `archives/20261018/two-target-sessions/literal-recipes/226b1b6aca14efcf132529e689ccbf5c9512fc4796e45df362a4fef185f765a9.json`
- `archives/20261018/two-target-sessions/literal-recipes/2306d02351a303e20ff6d5b6f96bdadbce69299ee2bb076ef71d4ee812026097.json`
- `archives/20261018/two-target-sessions/literal-recipes/24b35e0034d6a60acc0d565b02e53dfc7d3a2f3949d3e963458fffc458962691.json`
- `archives/20261018/two-target-sessions/literal-recipes/25df7469e72f19f60424e1ccef9cdfa925c60c0a6cc37257acda0f7e2d907a37.json`
- `archives/20261018/two-target-sessions/literal-recipes/2819b570d6b6671a15fb99b9b8d5b8020b5fd1a0b09fcb1b72f46b5c50daf889.json`
- `archives/20261018/two-target-sessions/literal-recipes/28fc5e86b6517b606c773dff39899c8235b3779f90ca6d71e2258d542660e7d0.json`
- `archives/20261018/two-target-sessions/literal-recipes/2d0be13f9ecffbd78fbfc0196e2492357f6403f4e7b68f431353624e97f5ab89.json`
- `archives/20261018/two-target-sessions/literal-recipes/2d6796b27a1c516b40120213ce5dfa70562926a1a2320c50b62b01ce8dacd383.json`
- `archives/20261018/two-target-sessions/literal-recipes/2f8ad6f4ba9e33814f2fd9bb6f603f327df08655f687aece4b9b1e21d871ac7d.json`
- `archives/20261018/two-target-sessions/literal-recipes/305a2bf437f8edda84e6e4ae14dad3dbcbe5b61bddcea2c26680724f79d7dbe7.json`
- `archives/20261018/two-target-sessions/literal-recipes/30940175f506b4deda153e57e9d3d6e055fe8e132229a928244d0864fcd86d77.json`
- `archives/20261018/two-target-sessions/literal-recipes/31f05724d0dd9ab3a95930f6d6990cd9eadf53cb0b67a65bcc433e21643832f0.json`
- `archives/20261018/two-target-sessions/literal-recipes/3241a7aaa83715c6716a8398ffa450934a60107899e2eb8d9cce11800bd3d635.json`
- `archives/20261018/two-target-sessions/literal-recipes/325dcb962c9c36e63d0b4539af943523fa578a003a781db99090da7e357f50eb.json`
- `archives/20261018/two-target-sessions/literal-recipes/32617eeee3a73b900a0eac459f3a50297756aa0cd23dfb306f6097d5d1a7cbe5.json`
- `archives/20261018/two-target-sessions/literal-recipes/339a16b4ba49f32c4eb60073ef4efe9a469c1431e3495671e17b68aeab442913.json`
- `archives/20261018/two-target-sessions/literal-recipes/3520b705b59f94699095b95049f70aaac1dbf11a33685480d851a4e45055ceca.json`
- `archives/20261018/two-target-sessions/literal-recipes/3619732c11bfc13ae2179ea6e9395513481e5055b51c9a9d12c54fe839a33673.json`
- `archives/20261018/two-target-sessions/literal-recipes/3a894030a113c7ae16549d54e82dc8460ea185b6417f490d979b1c3b40892906.json`
- `archives/20261018/two-target-sessions/literal-recipes/3bd26656019116ae32ba27e04830d0cf0a880e60e27aba94ec9118bc62976a45.json`
- `archives/20261018/two-target-sessions/literal-recipes/3e08983359f2d32a2cef629662ab426f2df949f09d669a19cc9264d6177eabfe.json`
- `archives/20261018/two-target-sessions/literal-recipes/3f144073b1476c9e0355dfb7ba60425ccf11774b31c9a4be9dff3d76fcfc485d.json`
- `archives/20261018/two-target-sessions/literal-recipes/41b46036ac871e0ffe2c18a2a6b71d6160ad92d8d9980dfac898f6c49ccccb12.json`
- `archives/20261018/two-target-sessions/literal-recipes/42ab4b0904a3e47e904990c77ce0bbf98ad03c082b1baf2264cbb54dcbb50e9c.json`
- `archives/20261018/two-target-sessions/literal-recipes/43cbde0d83061488ad28969b1cd4b8a48cc6d8345ab906749427c1408d0d35b1.json`
- `archives/20261018/two-target-sessions/literal-recipes/450aa8f0c1fc7ccbd5386de699bd363355a2fdcaf6af5642b2a719115051cba6.json`
- `archives/20261018/two-target-sessions/literal-recipes/46d7ddc8f5e17ba85290a299ca8befc56ee3e945e96773ebad3238770a2f07cc.json`
- `archives/20261018/two-target-sessions/literal-recipes/472333644f5209a7f9442a2f132dc6d2e3fb4a5f5d1f1fb9639e1d7039605933.json`
- `archives/20261018/two-target-sessions/literal-recipes/482bdddbc493bf8bc201674aecfe9ad7a7a224540f5bf5e453002fb72693493d.json`
- `archives/20261018/two-target-sessions/literal-recipes/498124651fed8be312e62a095d8fbd61001942dbd2da99a3d49c3b3e437a1139.json`
- `archives/20261018/two-target-sessions/literal-recipes/4b54a4523cfac6ace2b0d0f6f47b8b8d9de3b16413f421c7501b371c28eceda7.json`
- `archives/20261018/two-target-sessions/literal-recipes/4bb2c244c710f3e3a9aa34a98dd3453632467122cbcd06b2bdef3e36e850b048.json`
- `archives/20261018/two-target-sessions/literal-recipes/4c5d4db33cfd36e1c8aa9897941dd6f73c1a31f6e759feaa4129fbbb2bda513f.json`
- `archives/20261018/two-target-sessions/literal-recipes/4c6e050812e384b4be327edf8ae59426090217ca073fda29f7d2d45c959d8073.json`
- `archives/20261018/two-target-sessions/literal-recipes/4e511b051e1ba03de62c0b9f224a0a1eadded14510423a58d686f26b15de82a8.json`
- `archives/20261018/two-target-sessions/literal-recipes/52bd45011f6c3491ede364446237ec4622c377f9bdcfc31a4e15c54b4441d6d5.json`
- `archives/20261018/two-target-sessions/literal-recipes/5400197a45202d6334e12088913bca867de9a2b7996973d62821175b364b502a.json`
- `archives/20261018/two-target-sessions/literal-recipes/544fbe3457f65c2d709f5b10f24aa2213357577b68bfed806860de07d60d26ac.json`
- `archives/20261018/two-target-sessions/literal-recipes/5597921f1916997a2f82b800d5dfe0d7723fabc5cef8fdc9a890d66bbfac0c64.json`
- `archives/20261018/two-target-sessions/literal-recipes/55f98cf06a29c54cd5c010beeaa755a30be31b8db91733eb4dbff83f8c429078.json`
- `archives/20261018/two-target-sessions/literal-recipes/56d1cc0c579fe8cbac0af7bde35e7296a1f1581ab9f170d2fb48c4964a482a54.json`
- `archives/20261018/two-target-sessions/literal-recipes/57472a8eca6f0f7fadc3dcc92e56352bedb4d972c42d6faa12d1d58aa5a79067.json`
- `archives/20261018/two-target-sessions/literal-recipes/57ce08889a0490ba9ff6be8edbff27111a58e406ba4311abb6300331de2e1b58.json`
- `archives/20261018/two-target-sessions/literal-recipes/57d9ea8ca840604ccec2c77c9cc0b81b27234d5d4eadc2c1e741d8089d688670.json`
- `archives/20261018/two-target-sessions/literal-recipes/58a41f55e32cffae3a46fa3c279e414b3481efaf86bb0e845f16530761c570cf.json`
- `archives/20261018/two-target-sessions/literal-recipes/5a07343eb13bd29c3b6fc1bc6f6837d68b18bccb3246e5ef7347fd3c82f56bd0.json`
- `archives/20261018/two-target-sessions/literal-recipes/5b28a668b0e1888965188fef59da0b5c49eb2b83eb3af54f78a93b85b1b6b4df.json`
- `archives/20261018/two-target-sessions/literal-recipes/5dfd099b52c15d0dd539287122094755a6f945f2d7ec691995702bb5faed9b65.json`
- `archives/20261018/two-target-sessions/literal-recipes/5e01313506404dcc95e41200660618d10918464185c7724e810c0f00bbd7fe58.json`
- `archives/20261018/two-target-sessions/literal-recipes/5e72fee9626968791d6f90c06bb74a6e78664daa1fbd147025eb600546a948d6.json`
- `archives/20261018/two-target-sessions/literal-recipes/6046c079add72b3d61cf5978f2f178df03a496aaf4c47a776e33ce947fbfcaeb.json`
- `archives/20261018/two-target-sessions/literal-recipes/6284f4aa4be082407a94cd8aeb0f5d407ae63ca8cd39f52fa720bde22825b4aa.json`
- `archives/20261018/two-target-sessions/literal-recipes/63396b0f6ce61647ff53e1f3697fd02d54dc11e0d2ec7e153ef01e587d6da19a.json`
- `archives/20261018/two-target-sessions/literal-recipes/6452c8f09378f12b88b34557fda9d8d04588dad5366f1d680ed6dfd7c9833034.json`
- `archives/20261018/two-target-sessions/literal-recipes/64b56a06651717067e635d46088eeebe1d135417cccd582f126932c76dc3ea4d.json`
- `archives/20261018/two-target-sessions/literal-recipes/661c1628abaa7ab38145fe4148a8ea2b21e4ad9197f66a6e5fe71edcfe975082.json`
- `archives/20261018/two-target-sessions/literal-recipes/666dc9219151919bb5311d073029ef307c79538a2844d8682234149775cb214b.json`
- `archives/20261018/two-target-sessions/literal-recipes/677438160aa939ccf55626ef400da6d2931f084343373e281febb2d639f89aa3.json`
- `archives/20261018/two-target-sessions/literal-recipes/68ee38a6664b48fcfc84dac3641305f73d207a627225afeeca054bd3f30bb901.json`
- `archives/20261018/two-target-sessions/literal-recipes/6ba866022b5378290d57f96d591833cdae6b7b4f965f40debb8d92bd935cb2fa.json`
- `archives/20261018/two-target-sessions/literal-recipes/6ca7e585d17fd77f2bc7aaa505a8de1a4aa80ad502883a84c14bb25de34b408d.json`
- `archives/20261018/two-target-sessions/literal-recipes/6ffd80ca6ae356067e26279a1ce5d16d0a688f97a6768eb3938d0abea0511ede.json`
- `archives/20261018/two-target-sessions/literal-recipes/70e6f0255a33d7d3346e725a7ff94166b6f75ffe7d038cf5cf0b33da495a39b8.json`
- `archives/20261018/two-target-sessions/literal-recipes/70f3aeccf7f3045ee10d39b3f6b9cafec7af638dc39b1aa8e5294f7c15b07865.json`
- `archives/20261018/two-target-sessions/literal-recipes/78397b83f229ab2cfabeeb24762a35ca9879a7f16cfb6950fdfcfdfef41f3bf5.json`
- `archives/20261018/two-target-sessions/literal-recipes/7863326e025079f1f589e9d3a7f1f609e3dc1a53c0274cc78810572d25ffaeb9.json`
- `archives/20261018/two-target-sessions/literal-recipes/7d4cf8c8c72d39edac09858c9c2d50b2b1b392f901a76efb5aa060a5a2f846c3.json`
- `archives/20261018/two-target-sessions/literal-recipes/81294d0035f6dd29b901991ed9a3f5e92e21d0c7332b65edfe66664ee120efc3.json`
- `archives/20261018/two-target-sessions/literal-recipes/87019350843aa659e23fc3548feb08669f1828a2d0aa180baf5d56a0e92efdbd.json`
- `archives/20261018/two-target-sessions/literal-recipes/87f25f5823ca52090c368409b70a90b09de6ce0dd6d9a5a707a898259fa67ed5.json`
- `archives/20261018/two-target-sessions/literal-recipes/89fda17f874ef2bde88fbf9facf77e1b94fb8da256708a3a9ec8e78469174021.json`
- `archives/20261018/two-target-sessions/literal-recipes/8b85e94fe2cdc7de2aa2ae2fecb3eac9335c1ea05840c7f3adde96c9d71a0908.json`
- `archives/20261018/two-target-sessions/literal-recipes/8c5da8285b71bb5a8abebde8f1ee598927dde66e6a803fc7aae2d78cd44ed279.json`
- `archives/20261018/two-target-sessions/literal-recipes/8cff1a4ab6c0119be8802faa00dc2b64ad9a840f43160623e9fe74270a5f1b22.json`
- `archives/20261018/two-target-sessions/literal-recipes/8f04d2cc682471af60a2479fc330535684d92f0662c9784c4de477358f7a047d.json`
- `archives/20261018/two-target-sessions/literal-recipes/904cf035a9b922594e735251e46408c84e8131bc031a0957b0ab826e7960f647.json`
- `archives/20261018/two-target-sessions/literal-recipes/9120762a380f1843b8fbcfc31d13c87ff9ceeff698c51d977add8c6ab54aeb33.json`
- `archives/20261018/two-target-sessions/literal-recipes/914c1cdacd34d54c717b161bcc4730548b3d928f255fcf5a74c458be0ea057f5.json`
- `archives/20261018/two-target-sessions/literal-recipes/9353210225036b3a3c1371154c4138f6c49aadbe6825413e1d478883b68829cd.json`
- `archives/20261018/two-target-sessions/literal-recipes/93d26d384aad61444a39ac6d7af33305f0345badd282d329562973c193ea067d.json`
- `archives/20261018/two-target-sessions/literal-recipes/9491733fec3ab856f9204dbe3bbd7072ec8749c6e20de557247c397f387ac755.json`
- `archives/20261018/two-target-sessions/literal-recipes/949b337108fab7ea0c86a26ab89fd6e7dd14416cd74a85b346bfdb9d71c65eac.json`
- `archives/20261018/two-target-sessions/literal-recipes/9674679cf4cfc08d1d23e545ae06c84d924ddd754c3a8b01ba0a94a278bd8504.json`
- `archives/20261018/two-target-sessions/literal-recipes/9851db9808622c6c86aceb8585bb12ff253de467a183464312509111adf8b68f.json`
- `archives/20261018/two-target-sessions/literal-recipes/9c760237d26d968083a7470034b3471bef316acb3f3ddd598f4d5cc3a3f85323.json`
- `archives/20261018/two-target-sessions/literal-recipes/a0e6118824a2664a77d9df61577e42b96592b6b2c82d5821e9be269e5151238c.json`
- `archives/20261018/two-target-sessions/literal-recipes/a2b2921838b831dd759195bb7da7a0caeffe981607203399b5e84879aa37a6a9.json`
- `archives/20261018/two-target-sessions/literal-recipes/a37ba346fe45e4c0dac916e28762826d4863021653484d36dbd014d523b10b55.json`
- `archives/20261018/two-target-sessions/literal-recipes/a3db35e2f5a813cf055cce2ae6d541fbb9801bd6132cea2f4a8b3806690b9fd2.json`
- `archives/20261018/two-target-sessions/literal-recipes/a4132891b3b3dfc6abc77626f21d28427a8a4b56cc21549cf9441a24536b7c1b.json`
- `archives/20261018/two-target-sessions/literal-recipes/a986f34649f583f6252e4fc4593bf444f0082ad293c22faf7138bae5d1a57dc5.json`
- `archives/20261018/two-target-sessions/literal-recipes/a9aa3568291277a8e13ed0e651e8aba311dd500c4d645117160e6a6402de9fca.json`
- `archives/20261018/two-target-sessions/literal-recipes/abd06ff0c2129d7b46b1a3c1dc99d72416100d181e4e9e2cafb000af9c79cbdb.json`
- `archives/20261018/two-target-sessions/literal-recipes/ae7c5c80440f18ab0f119f42872e7a08c26c185e29fa2fa26287d4940ff80a01.json`
- `archives/20261018/two-target-sessions/literal-recipes/aed262c292c14c2c99024e0773d9eae7042e98da1109aca73451526a8bf388e7.json`
- `archives/20261018/two-target-sessions/literal-recipes/b018a7132e23b9e0f1d8a1373267a36d2e8a468f4c94635b3738b659bb9ef1ee.json`
- `archives/20261018/two-target-sessions/literal-recipes/b2a123d676a9d71bdb3bab418942c7b62e48d6ffcfcc21e0ba41f3d0c26cd65f.json`
- `archives/20261018/two-target-sessions/literal-recipes/b3e120d2515080feb763fbed9c0bd186018d12c37f644769b6374096318b494b.json`
- `archives/20261018/two-target-sessions/literal-recipes/b5e99fbc6602a3675e5100c783e7fe5d625f561f8d6af38c60c15c70f1590fe8.json`
- `archives/20261018/two-target-sessions/literal-recipes/b639671f2b2cf983c1e0143fd1cb21b2b8c5adbf4abfc88b65345b15f3fa9a0a.json`
- `archives/20261018/two-target-sessions/literal-recipes/b7d7496c7219fedc348c5207c3a685232bcb75e7b3fc741417051393210d3a48.json`
- `archives/20261018/two-target-sessions/literal-recipes/b83d253e906b8414ba691906520224969f53f0670392657d32bff5d8a633fd48.json`
- `archives/20261018/two-target-sessions/literal-recipes/b8500680f3093735f6d7fe1f086f5cea1fb5fd5133715a9f19725030e2574aa3.json`
- `archives/20261018/two-target-sessions/literal-recipes/b8e14c9ef16d30b8f23a5992016fa5d6cfbee7bbc9654be52f1705568e7325f7.json`
- `archives/20261018/two-target-sessions/literal-recipes/bc0d3ed141f3937061f7d1b11c5a36e4387d60db74032d5a9404edffda8ea616.json`
- `archives/20261018/two-target-sessions/literal-recipes/bf11814cc6c132b8c9db3039fa942b4dfbfef188fe36935bf8848a24d5f834ce.json`
- `archives/20261018/two-target-sessions/literal-recipes/bf223d27beafe456c0f8ab862356f6c9934cfa74562f2d96a4ed649b8d9de7d6.json`
- `archives/20261018/two-target-sessions/literal-recipes/c204d48a18453bca11e0ed18e46b7593a68a9d715cbd5794f4fa71e915080bfa.json`
- `archives/20261018/two-target-sessions/literal-recipes/c272fbec08df04e6da8153e2a86bd58c7132d9be56b0cc437a2b56e2975fff91.json`
- `archives/20261018/two-target-sessions/literal-recipes/c34c6051254cba22bd4edfa3e86b5eb73fb2129cc985d2d95b071354e6676e06.json`
- `archives/20261018/two-target-sessions/literal-recipes/c47d503e1236f8242fc35af1d1239706ae5f86fff6d244190f8c312979339337.json`
- `archives/20261018/two-target-sessions/literal-recipes/c6b34a7093af7ab1001cde2c3f7f55eeb3b31888fa98a2aa3227a8e35f2d3db6.json`
- `archives/20261018/two-target-sessions/literal-recipes/c9db29b094428096ed91522ada729061303993ff4fd147a1d7f79dd21892b985.json`
- `archives/20261018/two-target-sessions/literal-recipes/ca1d47331e34feda9f49f0beb131b275df1bb8112cd5704e01514184a626ca27.json`
- `archives/20261018/two-target-sessions/literal-recipes/cc32a729b8a99008bab289fd3463e0ec10e382bcc9bd2b170e553c9f2e4a06e9.json`
- `archives/20261018/two-target-sessions/literal-recipes/ccbd638ed3f2098f897a13c3270fd71c3b561f9f779b99c31a363003b2821688.json`
- `archives/20261018/two-target-sessions/literal-recipes/d1509feec814154ebccc7120fc12514a859d8b9dfab9acacd8f6df01480d65a6.json`
- `archives/20261018/two-target-sessions/literal-recipes/d5689d040f635feae3d7d8d5b5cbecfa2ed0da6a07b85c2cf860deb3e63ca165.json`
- `archives/20261018/two-target-sessions/literal-recipes/d5b56f141ab6098fa18e4a3e4c21d190f4c4b9c17582cca534a68e142e974133.json`
- `archives/20261018/two-target-sessions/literal-recipes/d63ebc7552cc5bc0cc4abb12768118241318f5831d4f23bdb7c76b71cd2328f1.json`
- `archives/20261018/two-target-sessions/literal-recipes/d7d76b62f2793e36574d941d4a36d22d4f57b502a9cde94a147c315f4cd07044.json`
- `archives/20261018/two-target-sessions/literal-recipes/d7edcaf0933de16e0d9c9426ed074edcf062d8bc6d80fc73955e52f4dfa8a737.json`
- `archives/20261018/two-target-sessions/literal-recipes/d98e977734d7df169fcf51c6fc999ac1ddabb4c83c3eabfb2506606fb4367df3.json`
- `archives/20261018/two-target-sessions/literal-recipes/daafac7bddc6dace09a62b79aa00b597744b74c0295136fba318c4c36d3284c6.json`
- `archives/20261018/two-target-sessions/literal-recipes/dfc1d47ab9369d630e80c82d0d17d2169fc03b51e1b5e783185ff09368b4c345.json`
- `archives/20261018/two-target-sessions/literal-recipes/e66c8ccec3c15643f38790ce706f911d89005510481b8ae98ab24d746107178c.json`
- `archives/20261018/two-target-sessions/literal-recipes/e8dd3815eb99b66146fc623f13e942e79923d1e9fee7fc06c01274573130270a.json`
- `archives/20261018/two-target-sessions/literal-recipes/e8f8ac4c2fa496056d26d522b98fbd0c71126089db9a855ee2c1eb367f193aa5.json`
- `archives/20261018/two-target-sessions/literal-recipes/e9765c5428a1984818fcc11a25ed8e9e1034a9fd918925ff4e6184243b10e936.json`
- `archives/20261018/two-target-sessions/literal-recipes/eb3aff7d9c58b161be0e10772397bee6fa4a22dbd78cda741370d52c5314f744.json`
- `archives/20261018/two-target-sessions/literal-recipes/ec6b5fc0e9d80f18285f28bebf75c250d6baee6919f3fb910b0cbb1ec51af8ab.json`
- `archives/20261018/two-target-sessions/literal-recipes/ecb547f94263e2ba7bd56aa6861d76773c92e492bad7c4bd5a372e27651786a9.json`
- `archives/20261018/two-target-sessions/literal-recipes/ed3e7be273271fad0279bbd9d1bc0abad2b5466b38b98da350db52433d456590.json`
- `archives/20261018/two-target-sessions/literal-recipes/edf82f260273c0d9ceea17c0b0be0b1da5c7c13a79da16bbe0153ac3c449d5b2.json`
- `archives/20261018/two-target-sessions/literal-recipes/eedd00cf1b0798daed684b05564988b5a039ea4d7dff2ace3f9ceb302ce95f3d.json`
- `archives/20261018/two-target-sessions/literal-recipes/f1762fa50d734414debcde7c5cf50d0298b228a4b2722db28c32df6fcc9b507b.json`
- `archives/20261018/two-target-sessions/literal-recipes/f21fa513a95b5aff67c18c9ae928350e7c8eaa640b17a8a2a2c5cc08c4ef81d1.json`
- `archives/20261018/two-target-sessions/literal-recipes/f392707acc69a247a27e95a54df0cd9193e6b3b6d49bd184a5f6f6084a77104f.json`
- `archives/20261018/two-target-sessions/literal-recipes/f686c37701698b101e85a61c54c4bed426ea353e66e73d7fc83b84b62dcf73e6.json`
- `archives/20261018/two-target-sessions/literal-recipes/f68de6f6554b2d182fe657da9308f3fb24c4f5ad29766ee9352b700c44d4221c.json`
- `archives/20261018/two-target-sessions/literal-recipes/f6c52025812513735a966c1d00d6e95498f99119f0fb29a736b4d4375e627fed.json`
- `archives/20261018/two-target-sessions/literal-recipes/f874a2290a29f213a6fc56f78a679503b8ff62cee5d022d9f490d949d934f827.json`
- `archives/20261018/two-target-sessions/literal-recipes/f89689362812bccabee809a16e86b8925f7edeacd61cce33f6e07aa25caaf044.json`
- `archives/20261018/two-target-sessions/literal-recipes/f979b753ae616f6048eb3d4cbdd5c43eedc188c1adc9e8e8eff24fe5d0006f49.json`
- `archives/20261018/two-target-sessions/literal-recipes/fa8ffebd33692b2c9d4a1d69a89bb2859fefe38d6dc8dd1af06b26dd1d452d03.json`
- `archives/20261018/two-target-sessions/literal-recipes/fabe5fbc93069c0e3e68c97416b5baf4694faf239c3a2561cf2c98b0d455e70c.json`
- `archives/20261018/two-target-sessions/literal-recipes/fcbce48109b74f69afe31519a5374566429c5356e546a96ee83283bb46081ade.json`
- `archives/20261018/two-target-sessions/literal-recipes/fdfd9e18119ce70789f62f8e5f67b7a2b002ce614f82e38a3e74eb9f560e92c4.json`
- `archives/20261018/two-target-sessions/recipe-catalog.json`
- `archives/20261018/two-target-sessions/recorded-add-files/2d92f686896bd819185bf06a04e70adb0ada23158256636725c059953478fada-supervise.py`
- `archives/20261018/xiongbao-source-recovered-20261010-11.zip`
- `archives/ci-workflows/README.md`
- `archives/ci-workflows/source-recovery-verify.yml`
- `archives/recovery-20261028/AP-INPUT-BUN-ADOPTED.json`
- `archives/recovery-20261028/AP-INPUT-BUN-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/AP-INPUT-BUN-INTEGRATED-64.json`
- `archives/recovery-20261028/AP-LOCAL-COMPOSITION-ADOPTED.json`
- `archives/recovery-20261028/AP-LOCAL-COMPOSITION-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/AP-LOCAL-COMPOSITION-R1-GUARD-REJECTED.json`
- `archives/recovery-20261028/AP-LOCAL-COMPOSITION-R2-VALIDATION.json`
- `archives/recovery-20261028/AP-SCHEMA-RUNTIME-ADOPTED.json`
- `archives/recovery-20261028/AP-SCHEMA-RUNTIME-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/AP-SCHEMA-RUNTIME-INTEGRATED-54.json`
- `archives/recovery-20261028/APP-2GiB-FIRST-AUTHORIZED-RESULT.json`
- `archives/recovery-20261028/APP-2GiB-HUMAN-AUTHORIZATION.json`
- `archives/recovery-20261028/APP-2GiB-RESOURCE-PROPOSAL.json`
- `archives/recovery-20261028/APPROVAL-BYTE-COMPONENTS-105.json`
- `archives/recovery-20261028/APPROVAL-FRESH-PRODUCER-ADOPTED.json`
- `archives/recovery-20261028/APPROVAL-FRESH-PRODUCER-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/APPROVAL-FRESH-PRODUCER-R1-REJECTED.json`
- `archives/recovery-20261028/APPROVAL-FRESH-PRODUCER-R2-VALIDATION.json`
- `archives/recovery-20261028/APPROVAL-GUARD-LINT-ADOPTED.json`
- `archives/recovery-20261028/APPROVAL-GUARD-LINT-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/APPROVAL-GUARD-LINT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/AUTOMATION-FK-ASSERTION-ADOPTED.json`
- `archives/recovery-20261028/AUTOMATION-FK-CANDIDATE-109.json`
- `archives/recovery-20261028/AUTOMATION-FK-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/AUTOMATION-FK-INTEGRATED-109.json`
- `archives/recovery-20261028/CLOUD-CHROME-ATTEMPT-HISTORY.json`
- `archives/recovery-20261028/CLOUD-CHROME-PROBE1-FAILED.json`
- `archives/recovery-20261028/CLOUD-CHROME-PROBE2-512-PLAN.json`
- `archives/recovery-20261028/CLOUD-CHROME-PROBE4-RESULT.json`
- `archives/recovery-20261028/CLOUD-RECOVERY-STATUS.md`
- `archives/recovery-20261028/COMBINED-SOURCE17-VALIDATION.json`
- `archives/recovery-20261028/CONTINUATION-PROTOCOL-22.json`
- `archives/recovery-20261028/CONTROLLER-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/CURRENT-GATE-SUMMARY.json`
- `archives/recovery-20261028/CURRENT-SOURCE-EXPECTED-MANIFEST.json`
- `archives/recovery-20261028/CURRENT-TEST-FILE-EVIDENCE-LEDGER.json`
- `archives/recovery-20261028/D06-C1-C4-autonomous-summary-private4-R2.manifest.json`
- `archives/recovery-20261028/D09-K4-quota-error-contract-private4-R1.manifest.json`
- `archives/recovery-20261028/DELIVERY-SCOPE-77-18-7.json`
- `archives/recovery-20261028/DESKTOP-TELEMETRY-TYPES-RESULT.json`
- `archives/recovery-20261028/DESKTOP-VIEW-CI-FIXTURE-RESULT.json`
- `archives/recovery-20261028/ELEVEN-OVERLAYS-APP-512MiB-RESOURCE-STOP.json`
- `archives/recovery-20261028/FOUNDATION-GROUP3-CANDIDATE-67.json`
- `archives/recovery-20261028/FRONTEND-BUNDLE-2GIB-AUTHORIZED-PLAN.json`
- `archives/recovery-20261028/FRONTEND-BUNDLE-2GIB-PROPOSAL.json`
- `archives/recovery-20261028/FRONTEND-BUNDLE-2GIB-RESOURCE-STOP.json`
- `archives/recovery-20261028/FRONTEND-BUNDLE-4GIB-AUTHORIZED-PLAN.json`
- `archives/recovery-20261028/FRONTEND-BUNDLE-512-RESOURCE-STOP.json`
- `archives/recovery-20261028/FRONTEND-BUNDLE-ARTIFACT-MANIFEST.json`
- `archives/recovery-20261028/FRONTEND-BUNDLE-NODE2GIB-RESOURCE-STOP.json`
- `archives/recovery-20261028/FRONTEND-BUNDLE-NODE4GIB-RESULT.json`
- `archives/recovery-20261028/FRONTEND-BUNDLE-SMOL2GIB-RESOURCE-STOP.json`
- `archives/recovery-20261028/FULL-APP-ONE-PROCESS-RESOURCE-STOP.json`
- `archives/recovery-20261028/GITEE-ROOT-README-0089682.md`
- `archives/recovery-20261028/INPUT-PROVENANCE-BASELINE-FAILURE.json`
- `archives/recovery-20261028/INTEGRATED-COMPONENTS-576.json`
- `archives/recovery-20261028/K106-CURRENT-ADOPTED.json`
- `archives/recovery-20261028/K106-CURRENT-BASELINE-12P7F.json`
- `archives/recovery-20261028/K106-CURRENT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/K106-CURRENT-INTEGRATED-80.json`
- `archives/recovery-20261028/K106-HISTORICAL-NOT-ADOPTED/RECOVERY-RECEIPT.json`
- `archives/recovery-20261028/K106-HISTORICAL-NOT-ADOPTED/after-29.source.txt`
- `archives/recovery-20261028/K106-HISTORICAL-NOT-ADOPTED/after-30.source.txt`
- `archives/recovery-20261028/K106-HISTORICAL-NOT-ADOPTED/after-31.source.txt`
- `archives/recovery-20261028/K106-HISTORICAL-NOT-ADOPTED/after-32.source.txt`
- `archives/recovery-20261028/K106-HISTORICAL-NOT-ADOPTED/after-33.source.txt`
- `archives/recovery-20261028/K106-HISTORICAL-NOT-ADOPTED/after-34.source.txt`
- `archives/recovery-20261028/K106-REVISION2-CANDIDATE-22P0F.json`
- `archives/recovery-20261028/KNOWLEDGE-RESOURCE-INTEGRATED-58.json`
- `archives/recovery-20261028/KNOWLEDGE-RESOURCE-R2-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/KNOWLEDGE-RESOURCE-RUNTIME-ADOPTED.json`
- `archives/recovery-20261028/LINEAGE-TEST-2GIB-AUTHORIZED.json`
- `archives/recovery-20261028/LINEAGE-TEST-2GIB-PROPOSAL.json`
- `archives/recovery-20261028/LINEAGE-TEST-2GIB-RESULT.json`
- `archives/recovery-20261028/LINUX-SHELL-WORKSPACE-ACCEPTANCE-RESULT.json`
- `archives/recovery-20261028/LOCAL-FIXTURE-ACCEPTANCE-RESULT.json`
- `archives/recovery-20261028/MASTRA-EXISTING-FROZEN-SDK-RESULT.json`
- `archives/recovery-20261028/MASTRA-STANDALONE-FROZEN-COHORT-ADOPTED.json`
- `archives/recovery-20261028/MASTRA-STANDALONE-FROZEN-COHORT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/MASTRA-STANDALONE-FROZEN-COHORT-VALIDATION.json`
- `archives/recovery-20261028/MOCK-AGENT-DECLARED-BOT-RESULT.json`
- `archives/recovery-20261028/OFFLINE-RUNNER-POLICY-RESULT.json`
- `archives/recovery-20261028/OFFLINE-TEST-ENTRY-INVENTORY.json`
- `archives/recovery-20261028/ORIGINAL-PRELOAD-SUBSET-37.json`
- `archives/recovery-20261028/ORIGINAL-PRELOAD-SUBSET-38.json`
- `archives/recovery-20261028/ORIGINAL-PRELOAD-SUBSET-621.json`
- `archives/recovery-20261028/OWNED-HTTP-CONTROL-DOWNLOAD-RESET-RESULT.json`
- `archives/recovery-20261028/PRODUCTION-LOADER-READINESS-ADOPTED.json`
- `archives/recovery-20261028/PRODUCTION-LOADER-READINESS-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/PRODUCTION-LOADER-READINESS-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/PROPOSED-TYPECHECK-2GiB.json`
- `archives/recovery-20261028/PTX-CURRENT-ADOPTED.json`
- `archives/recovery-20261028/PTX-CURRENT-CANDIDATE-SOURCE-PROOF.json`
- `archives/recovery-20261028/PTX-CURRENT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/PTX-CURRENT-INTEGRATED-SOURCE-PROOF.json`
- `archives/recovery-20261028/PTX-HISTORICAL-NOT-ADOPTED/RECOVERY-RECEIPT.json`
- `archives/recovery-20261028/PTX-HISTORICAL-NOT-ADOPTED/after-store.source.txt`
- `archives/recovery-20261028/PTX-HISTORICAL-NOT-ADOPTED/after-test.source.txt`
- `archives/recovery-20261028/RECOVERY-PARSER-LINT-ADOPTED.json`
- `archives/recovery-20261028/RECOVERY-PARSER-LINT-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/RECOVERY-PARSER-LINT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/RECOVERY-PARSER-LINT-R1-REJECTED-REVIEW.json`
- `archives/recovery-20261028/REMAINING-OFFLINE-ACCEPTANCE-RESULT.json`
- `archives/recovery-20261028/REMAINING-PROTOCOL-FIXTURE-RESULT.json`
- `archives/recovery-20261028/REMAINING3-CANDIDATE-22.json`
- `archives/recovery-20261028/REMAINING3-CURRENT-ADOPTED.json`
- `archives/recovery-20261028/REMAINING3-CURRENT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/REMAINING3-CURRENT-INTEGRATED-22.json`
- `archives/recovery-20261028/REMAINING3-INPUT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/REMAINING3-SNAPSHOT-INPUT/HISTORICAL-FLOW-TOKENS-CARD.md`
- `archives/recovery-20261028/REMAINING3-SNAPSHOT-INPUT/INPUT-RECEIPT.json`
- `archives/recovery-20261028/REMAINING3-SNAPSHOT-INPUT/flow_import_proposals.json`
- `archives/recovery-20261028/REMAINING3-SNAPSHOT-INPUT/model_token_calls.json`
- `archives/recovery-20261028/REMAINING3-SNAPSHOT-INPUT/proactive_runs.json`
- `archives/recovery-20261028/RESTORED-SCHEMA-FAILURE-52.json`
- `archives/recovery-20261028/ROUTE-TREE-GENERATOR-DATA-NOT-ADOPTED.json`
- `archives/recovery-20261028/RUNNER-CHROMIUM-TYPE-IMPORT-ADOPTED.json`
- `archives/recovery-20261028/RUNNER-CHROMIUM-TYPE-IMPORT-CANDIDATE-EVIDENCE.json`
- `archives/recovery-20261028/RUNNER-CHROMIUM-TYPE-IMPORT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/RUNNER-PROBE-COMPATIBILITY-ADOPTED.json`
- `archives/recovery-20261028/RUNNER-PROBE-COMPATIBILITY-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/RUNNER-PROBE-COMPATIBILITY-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/RUNNER-PROBE-FRAME-REF-ADOPTED.json`
- `archives/recovery-20261028/RUNNER-PROBE-FRAME-REF-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/RUNNER-PROBE-FRAME-REF-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/RUNNER-PROBE-LIFECYCLE-ADOPTED.json`
- `archives/recovery-20261028/RUNNER-PROBE-LIFECYCLE-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/RUNNER-PROBE-LIFECYCLE-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/RUNNER-PROBE-PENDING-ADOPTED.json`
- `archives/recovery-20261028/RUNNER-PROBE-PENDING-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/RUNNER-PROBE-PENDING-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/RUNNER-PROBE-SCROLL-OBSERVATION-ADOPTED.json`
- `archives/recovery-20261028/RUNNER-PROBE-SCROLL-OBSERVATION-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/RUNNER-PROBE-SCROLL-OBSERVATION-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/SECURITY-FK-ASSERTION-ADOPTED.json`
- `archives/recovery-20261028/SECURITY-FK-CANDIDATE-97.json`
- `archives/recovery-20261028/SECURITY-FK-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/SERVER-CI-TEST-MANIFEST-ADOPTED.json`
- `archives/recovery-20261028/SERVER-CI-TEST-MANIFEST-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/SERVER-CI-TEST-MANIFEST-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/SERVER-TYPE-CONTRACT-ADOPTED.json`
- `archives/recovery-20261028/SERVER-TYPE-CONTRACT-CANDIDATE-EVIDENCE.json`
- `archives/recovery-20261028/SERVER-TYPE-CONTRACT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/SERVER-TYPE-CONTRACT-INTEGRATED-RESULT.json`
- `archives/recovery-20261028/SERVER-TYPES-2GiB-AUX1408-RESOURCE-STOP.json`
- `archives/recovery-20261028/SERVER-TYPES-BUN-TIMEOUT.json`
- `archives/recovery-20261028/SERVER-TYPES-NODE-DEFAULT-RESOURCE-STOP.json`
- `archives/recovery-20261028/SERVER-TYPES-NODE384-RESOURCE-STOP.json`
- `archives/recovery-20261028/SOURCE-BYTES-VERIFICATION.json`
- `archives/recovery-20261028/SOURCE-RECOVERY-RECEIPT.json`
- `archives/recovery-20261028/START-HEALTH-ORDER-ASSERTION-ADOPTED.json`
- `archives/recovery-20261028/START-HEALTH-ORDER-ASSERTION-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/START-HEALTH-ORDER-ASSERTION-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/TASK-BOARD-APP-58.json`
- `archives/recovery-20261028/TASK-INFLIGHT-TYPE-GUARD-ADOPTED.json`
- `archives/recovery-20261028/TASK-INFLIGHT-TYPE-GUARD-CANDIDATE-EVIDENCE.json`
- `archives/recovery-20261028/TASK-INFLIGHT-TYPE-GUARD-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/TASKS-ATTENTION-FIXTURE-ADOPTED.json`
- `archives/recovery-20261028/TASKS-ATTENTION-FIXTURE-CANDIDATE-EVIDENCE.json`
- `archives/recovery-20261028/TASKS-ATTENTION-FIXTURE-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/TASKS-READ-LINK-FIXTURES-ADOPTED.json`
- `archives/recovery-20261028/TASKS-READ-LINK-FIXTURES-CANDIDATE-EVIDENCE.json`
- `archives/recovery-20261028/TASKS-READ-LINK-FIXTURES-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/TEST-FIXTURE-LINT-ADOPTED.json`
- `archives/recovery-20261028/TEST-FIXTURE-LINT-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/TEST-FIXTURE-LINT-INDEPENDENT-REVIEW.json`
- `archives/recovery-20261028/THIRTEEN-OVERLAYS-INTEGRATED-RESULT.json`
- `archives/recovery-20261028/TYPECHECK-2GiB-HUMAN-AUTHORIZATION.json`
- `archives/recovery-20261028/V57-MANIFEST.json`
- `archives/recovery-20261028/WORKER-TYPECHECK-2GIB-AUTHORIZED.json`
- `archives/recovery-20261028/WORKER-TYPECHECK-2GIB-RESULT.json`
- `archives/recovery-20261028/WORKSPACE-INSTALL-512MiB-HUMAN-AUTHORIZATION.json`
- `archives/recovery-20261028/WORKSPACE-INSTALL-512MiB-TIMEOUT.json`
- `archives/recovery-20261028/WORKSPACE-INSTALL-FROZEN-PASS.json`
- `archives/recovery-20261028/WORKSPACE-INSTALL-RESOURCE-STOP.json`
- `archives/recovery-20261028/WORKSPACE-RUNNER-ASSERTION-ADOPTED.json`
- `archives/recovery-20261028/WORKSPACE-RUNNER-ASSERTION-CANDIDATE-VALIDATION.json`
- `archives/recovery-20261028/WORKSPACE-RUNNER-ASSERTION-INDEPENDENT-REVIEW.json`

</details>

## 2. `docs/` 逐文件去留

「旧词」列是验收搜索词的命中次数，`—` 表示二进制文件（二进制文件导出时也按原始字节查过，全部 0 处）。

### 保留（43 个）

| 文件 | 旧词 | 理由 |
| --- | --- | --- |
| `docs/decisions/0001-组团流水线的执行通道.md` | 0 | 架构决策记录，CONTEXT.md 引用它；无旧词 |
| `docs/decisions/0002-连接器行的身份.md` | 1 | 架构决策记录；第 23 行的旧数据库角色名 `openbot_app` 要先改成 `xiongbao_app` |
| `docs/deployment-xiongbao.md` | 0 | 部署文档入口，指向 xiongbao/docs 下的部署手册；无旧词 |
| `docs/design/ios-studio/01-任务看板.png` | — | 现行界面的设计效果图 |
| `docs/design/ios-studio/02-Waker.png` | — | 现行界面的设计效果图 |
| `docs/design/ios-studio/03-自主工作.png` | — | 现行界面的设计效果图 |
| `docs/design/ios-studio/04-员工管理.png` | — | 现行界面的设计效果图 |
| `docs/design/ios-studio/05-能力与资源.png` | — | 现行界面的设计效果图 |
| `docs/design/ios-studio/IMPLEMENTATION.zh-CN.md` | 0 | 设计稿配套的实现说明，README 链到它；无旧词 |
| `docs/design/ios-studio/README.md` | 0 | 设计参考入口；无旧词 |
| `docs/design/ios-studio/index.html` | 0 | 可点开的设计预览页；无旧词 |
| `docs/design/ios-studio/preview.js` | 1 | 设计预览脚本；第 214 行示例数据里的 'OpenBot' 要先改成熊宝的示例名 |
| `docs/design/ios-studio/theme.css` | 0 | 设计预览样式；无旧词 |
| `docs/design/ios-studio/熊宝-logo.png` | — | 品牌标志原图 |
| `docs/design/ios-studio/熊宝-头像.png` | — | 品牌头像原图 |
| `docs/research/2026-11-15-solo-to-team-skills.md` | 0 | 影响了产品设计的调研结论，短，无旧词 |
| `docs/specs/2026-11-02-f1-avatar-info-sources.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-02-sec1-employee-tool-permissions.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-04-deferred-stories-overview.md` | 0 | 现行功能的排期总览；无旧词 |
| `docs/specs/2026-11-04-res2-resource-projects.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-04-role1-role-templates.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-04-wf7-flow-graph-nodes.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-04-wf8-flow-inputs-confirm-events-versions.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-04-wf9-flow-sessions-sharing.md` | 1 | 现行功能的设计规格；第 86 行旧函数名前缀 `openbot_team_*` 要先改 |
| `docs/specs/2026-11-07-desktop-control.md` | 0 | 现行功能的设计规格；无旧词（文中「上游」指前序文档，不是上游项目） |
| `docs/specs/2026-11-07-device-mcp-bridge.md` | 0 | 现行功能的设计规格；无旧词（文中「上游」指前序文档） |
| `docs/specs/2026-11-08-device-app-discovery.md` | 0 | 现行功能的设计规格；无旧词（文中「上游」指前序文档） |
| `docs/specs/2026-11-09-per-employee-computer-user.md` | 3 | 现行功能的设计规格；3 处旧请求头名 `x-openbot-bot-id` 要先改，第 9 行讲上游 #871 的一段建议删掉 |
| `docs/specs/2026-11-11-staffing-by-conversation.md` | 4 | 现行功能的设计规格；4 处旧词（上游工具对比、旧路径、旧授予人与旧角色名）要先改 |
| `docs/specs/2026-11-12-desktop-write-agent-desktop.md` | 1 | 现行功能的设计规格；第 139 行旧 sidecar 名 `openbot-runner` 要先改 |
| `docs/specs/2026-11-14-chat-workbench.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-14-summon-employees.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-15-conversation-sidebar.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-15-delivery-loop.md` | 1 | 现行功能的设计规格；第 174 行旧目录名 `openbot/mobile` 要先改 |
| `docs/specs/2026-11-15-external-agents.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-16-im-channels.md` | 1 | 现行功能的设计规格；第 168 行第三方投递地址 `/openbot/deliver` 要先改写（见第 3 节） |
| `docs/specs/2026-11-19-codex-grade-employee.md` | 3 | 现行功能的修复方案；3 处依赖名与旧目录 `toolkit/src/copilotkit/` 要先改 |
| `docs/specs/2026-11-19-employee-background-runs.md` | 1 | 现行功能的设计规格；第 152 行旧属性名 `openbotComputerTools` 要先改 |
| `docs/specs/2026-11-19-external-coding-employees-model-proxy.md` | 0 | 现行功能的设计规格；无旧词（文中「上游」指模型服务商） |
| `docs/specs/2026-11-20-employee-depth-optimization.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-23-deliverables-ready.md` | 0 | 现行功能的设计规格；无旧词 |
| `docs/specs/2026-11-27-settings-consolidation-design.md` | 0 | 现行功能的设计稿；无旧词，但第 21、260–261 行用「上游」「fork」指上游项目，建议顺手改成「早期界面」 |
| `docs/specs/assets/2026-11-14-chat-workbench-mock.html` | 0 | 聊天工作台规格的设计稿附件；无旧词 |

### 排除（232 个）

| 文件 | 旧词 | 理由 |
| --- | --- | --- |
| `docs/acceptance/2026-11-19-background-runs.md` | 0 | 一期功能的验收记录，证据是旧仓库的提交与 PR |
| `docs/acceptance/2026-11-20-employee-depth-optimization.md` | 1 | 一期功能的验收记录，证据是旧仓库的提交与 PR（1 处旧配置名） |
| `docs/acceptance/BASELINE-FAILURES.md` | 5 | 首轮 CI 失败记录，引用旧仓库的运行号与旧角色名（4 行有旧词） |
| `docs/acceptance/HUMAN-STEPS.md` | 17 | 人工步骤手册（发版、签名、真机验收），写的是旧仓库名、旧配置名（14 行有旧词）。README 第 156、200 行与 CI 注释链到它：建议搬进运维仓库，README 改链（见第 5 节） |
| `docs/acceptance/PENDING-MERGE.md` | 1 | 2026-11-02 的待合并对照表，已过时（1 处旧配置名） |
| `docs/acceptance/QODERWAKE-CN-PARITY-MATRIX.md` | 0 | 竞品复刻的参照清单 |
| `docs/acceptance/STORIES.md` | 5 | 功能验收表，证据全是旧仓库的提交号，新仓库只有一个提交，全部失效（4 行有旧词）。README 第 201 行链到它 |
| `docs/acceptance/qoderwake-parity-shots/data-autonomous.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/data-reachability.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/data-resources.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/data-tasks.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/data-wakers-groups.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/data-wakers.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/empty-autonomous.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/empty-reachability.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/empty-resources.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/empty-tasks.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/empty-wakers-groups.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/empty-wakers.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/reference-compare/diff-autonomous.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/reference-compare/diff-reachability.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/reference-compare/diff-tasks.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/reference-compare/diff-wakers.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/reference-compare/ours-autonomous.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/reference-compare/ours-reachability.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/reference-compare/ours-tasks.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/reference-compare/ours-wakers.png` | — | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/reference-compare/report.md` | 0 | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-parity-shots/summary-1440x900.md` | 0 | 竞品复刻对照截图与记录（过程证据） |
| `docs/acceptance/qoderwake-reference/autonomous.png` | — | 竞品界面截图：第三方产品界面，不宜放进新仓库 |
| `docs/acceptance/qoderwake-reference/reachability.png` | — | 竞品界面截图：第三方产品界面，不宜放进新仓库 |
| `docs/acceptance/qoderwake-reference/tasks.png` | — | 竞品界面截图：第三方产品界面，不宜放进新仓库 |
| `docs/acceptance/qoderwake-reference/wakers.png` | — | 竞品界面截图：第三方产品界面，不宜放进新仓库 |
| `docs/acceptance/wechat-probe.md` | 0 | 一次实测的操作记录 |
| `docs/align/x-series-interfaces.md` | 32 | 对齐上游的接口说明（26 行有旧词、96 行提到「上游」） |
| `docs/design/ios-studio/acceptance/README.md` | 0 | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/channel-channel-analyst-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/channel-channel-analyst.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/channel-channel-support.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/group-channel-team.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/onboarding-0-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/onboarding-2-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/sign-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/sign-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/sign-in-signin-crm.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/conversations/sign-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous-agents/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous-agents/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous-agents/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous-agents/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous-agents/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous-agents/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/autonomous/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/reachability/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/reachability/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/reachability/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/reachability/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/reachability/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/reachability/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-knowledge/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-knowledge/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-knowledge/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-knowledge/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-knowledge/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-knowledge/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-skills/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-skills/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-skills/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-skills/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-skills/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-skills/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-wakerflows/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-wakerflows/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-wakerflows/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-wakerflows/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-wakerflows/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources-wakerflows/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/resources/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks-lanes/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks-lanes/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks-lanes/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks-lanes/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks-lanes/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks-lanes/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/tasks/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers-groups/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers-groups/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers-groups/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers-groups/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers-groups/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers-groups/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers/data-dark-1024x768.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers/data-dark-1280x800.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers/data-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers/data-dark-390x844.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers/data-light-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/core/wakers/empty-dark-1440x900.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-audit.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-boundaries.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-components.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-computers.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-credentials.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-enterprise.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-identity-providers.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-people.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-plugins.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin-skills.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/admin.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/approvals.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/assemble-agent-analyst.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/bot.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/channel-new-analyst.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/channel-new.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/group-new.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/home.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/pipelines.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/plans.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/platform.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/responsibilities.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/role-templates.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/settings-components-gallery.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/settings-connected-accounts.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/settings-passwords.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/settings.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/team-bots.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/wakerflows-flow-weekly.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/wakerflows-new.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/wakerflows.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes-empty/wakers-agent-analyst.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-audit.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-boundaries.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-components.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-computers.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-credentials.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-enterprise.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-identity-providers.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-people.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-plugins.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin-skills.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/admin.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/approvals.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/assemble-agent-analyst.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/bot.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/channel-new-analyst.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/channel-new.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/group-new.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/home.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/pipelines.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/plans.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/platform.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/responsibilities.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/role-templates.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/settings-components-gallery.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/settings-connected-accounts.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/settings-passwords.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/settings.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/team-bots.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/wakerflows-flow-weekly.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/wakerflows-new.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/wakerflows.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/routes/wakers-agent-analyst.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/01.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/02.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/03.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/04.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/05.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/06.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/07.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/08.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/09.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/10.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/11.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/12.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/13.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/14.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/15.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/16.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/17.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/18.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/19.webp` | — | 改版验收截图与走查记录（过程证据） |
| `docs/design/ios-studio/acceptance/walkthrough/report.txt` | 0 | 改版验收截图与走查记录（过程证据） |
| `docs/handoff/2026-11-16-handoff.md` | 11 | 智能体工作交接，引用旧目录名与旧角色名（6 行有旧词） |
| `docs/plans/2026-10-09-三线并行分工.md` | 45 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-10-09-交付执行方案.md` | 68 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-10-10-完整仿制接手.md` | 2 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-10-10-给A线的两张单.md` | 11 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-10-10-给A线的第三张单.md` | 2 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-07-device-mcp-bridge.md` | 42 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-07-qoderwake-cn-frontend-parity.md` | 6 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-08-desktop-control.md` | 80 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-08-device-app-discovery.md` | 98 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-09-per-employee-computer-user.md` | 27 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-11-staffing-by-conversation.md` | 6 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-12-brand-removal.md` | 116 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-12-desktop-write.md` | 188 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-12-gradual-rewrite.md` | 496 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-12-能力资源移植方案.md` | 33 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-13-group-unify.md` | 99 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-14-chat-workbench.md` | 3 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-14-summon-employees.md` | 50 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-15-conversation-sidebar.md` | 28 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-15-delivery-loop.md` | 54 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-15-external-agents.md` | 72 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-16-im-channels-wechat.md` | 1 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-20-employee-depth-optimization.md` | 4 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-23-deliverables-ready.md` | 3 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-24-full-rebrand.md` | 181 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-25-borrowed-improvements.md` | 14 | 实施计划，过程文件（简报点名排除） |
| `docs/plans/2026-11-27-settings-consolidation.md` | 0 | 实施计划，过程文件（简报点名排除） |
| `docs/specs/2026-10-06-qoderwake-replica.md` | 23 | 初版产品规格，写明是复刻另一家产品（QoderWake），19 行有旧词；D/A/J 编号决策的出处，排除后 CONTEXT.md 去掉编号（见第 4 节）。也可改掉这些旧词、换掉标题后保留，请你定 |
| `docs/specs/2026-11-02-f2-runner-desktop-client.md` | 12 | 通篇在讲上游桌面应用的结构与签名身份（8 行有旧词），改写后不剩多少内容 |
| `docs/specs/2026-11-11-brand-removal.md` | 117 | 去品牌本身的设计稿（74 行有旧词） |
| `docs/specs/2026-11-12-gradual-rewrite.md` | 380 | 讲怎样从上游代码逐步重写（178 行有旧词），是过程设计 |
| `docs/specs/2026-11-13-group-unify.md` | 47 | 群组设计，但通篇与上游实现对照（40 行有旧词、41 行提到「上游」），改写量接近重写 |
| `docs/specs/2026-11-24-full-rebrand-recon.md` | 323 | 本次去品牌的摸底（简报点名排除） |
| `docs/specs/2026-11-24-full-rebrand.md` | 54 | 本次去品牌的设计稿（简报点名排除） |
| `docs/specs/2026-11-25-borrowed-improvements.md` | 15 | 主体是一次依赖升级的设计（12 行写着依赖库名），按规则文档里不放行依赖名，改写后失去意义 |

## 3. 保留的文档里要先改掉的旧词（17 处，产品仓库里改）

这几份文档描述的是现行功能，建议保留。旧词都是改名前的名字，换成现名就行。改不了的话，就把对应文件在 manifest 里改成排除。

| 位置 | 原文 | 建议改成 |
| --- | --- | --- |
| `docs/decisions/0002-连接器行的身份.md:23` | `openbot_app` 角色 | `xiongbao_app` 角色 |
| `docs/design/ios-studio/preview.js:214` | 示例数据 `'OpenBot'` | `'熊宝'`（或别的示例员工名） |
| `docs/specs/2026-11-04-wf9-flow-sessions-sharing.md:86` | `openbot_team_*` 函数 | `xiongbao_team_*` 函数 |
| `docs/specs/2026-11-09-per-employee-computer-user.md:19、57、111` | `x-openbot-bot-id` | `x-xiongbao-bot-id` |
| `docs/specs/2026-11-11-staffing-by-conversation.md:13` | `openbot/docs/staffing.md` | `xiongbao/docs/staffing.md` |
| `docs/specs/2026-11-11-staffing-by-conversation.md:25` | 「上游 OpenBot 的服务端工具里没有创建员工或组群组的工具。」 | 「服务端原来没有创建员工或组群组的工具。」 |
| `docs/specs/2026-11-11-staffing-by-conversation.md:82` | 授予人 `openbot:staffing-default` | `xiongbao:staffing-default` |
| `docs/specs/2026-11-11-staffing-by-conversation.md:98` | GRANT `openbot_app` | GRANT `xiongbao_app` |
| `docs/specs/2026-11-12-desktop-write-agent-desktop.md:139` | `openbot-runner` | `xiongbao-runner` |
| `docs/specs/2026-11-15-delivery-loop.md:174` | 原生 App（`openbot/mobile`） | 原生 App（`xiongbao/mobile`） |
| `docs/specs/2026-11-16-im-channels.md:168` | 走 OpenTag 的 `/openbot/deliver` | 走 OpenTag 的投递接口（服务器这边已经是 `/xiongbao/deliver`） |
| `docs/specs/2026-11-19-codex-grade-employee.md:21` | 部署级模型走 CopilotKit `resolveModel` | 部署级模型走对话运行时的 `resolveModel` |
| `docs/specs/2026-11-19-codex-grade-employee.md:22、23` | `toolkit/src/copilotkit/last-step.ts`、`…/unkept-promise.ts` | `toolkit/src/runtime/last-step.ts`、`…/unkept-promise.ts`（目录已改名） |
| `docs/specs/2026-11-19-employee-background-runs.md:152` | `forwardedProps.openbotComputerTools = "server"` | `forwardedProps.computerTools = "server"`（现行写法） |

另外两处不是验收搜索词，但讲的是上游，建议一起改：

- `docs/specs/2026-11-09-per-employee-computer-user.md` 第 9 行，「上游 #871 的方向与需求相反，不移植……」一段：删掉。
- `docs/specs/2026-11-27-settings-consolidation-design.md` 第 21、260–261 行的「上游」「fork」：改成「早期界面」。

## 4. `CONTEXT.md` 讲上游的段落与改写稿

**结论：`origin/main` 上的 `CONTEXT.md` 已经没有讲上游的段落。** 全文搜「上游、upstream、fork、派生、OpenBot、CopilotKit」都是 0 处，验收搜索词也是 0 处。历史上提到上游的那一行（2026-11-11 的 `2a38c1706`）之后改写过，现在不剩。

它的问题是引用了新仓库里不存在的东西。决策编号 D4、D10、D11、D12、D15、A7、C3、J5 出自要排除的初版规格 `docs/specs/2026-10-06-qoderwake-replica.md`。`tickets/` 目录现在就不在仓库里。`docs/deployment-xiongbao.md` 第 5 节也不是它说的内容。下面是改写稿（只给稿子，产品仓库没改）：

| 行 | 现在 | 改写稿 |
| --- | --- | --- |
| 7 | 一个人即一个租户（决策 D12） | 一个人即一个租户 |
| 8 | 应用层比对 `currentTenant()` 是副防线（`waker-groups/store.ts` 仍留着，理由见工单 026） | 应用层比对 `currentTenant()` 是副防线（`waker-groups/store.ts` 仍留着） |
| 12 | 不是安装：平台控制目录，租户控制装配（D11） | 不是安装：平台控制目录，租户控制装配 |
| 19 | 也没有"活动 run"那列（spec D4 原话与本实现的差异是**已知偏离**，见 `tickets/023`） | 也没有"活动 run"那列（最初的设计按"有没有活动 run"判在线，本实现按任务状态派生，这是**已知偏离**） |
| 23 | spec A7 那块固定区：**问人的**都在这儿——`needs_action` 与 C3 的 `failed` | 看板上方那块固定区：**问人的**都在这儿——`needs_action` 与失败的 `failed` |
| 24 | routine/responsibility 触发记 `skipped`（J5） | routine/responsibility 触发记 `skipped` |
| 25 | 例：`cardIsHere()` 先问存在性，再判泳道（D15） | 例：`cardIsHere()` 先问存在性，再判泳道 |
| 30 | 组团流水线因此不能按 spec D10 字面复用 `message_bot` | 组团流水线因此不能直接复用 `message_bot` |
| 34 | 方法在 `docs/deployment-xiongbao.md` §5。 | 方法在 `xiongbao/docs/development-environment-xiongbao.md` §5b。 |

如果你决定保留初版规格（第 2 节里「请你定」的那条），第 7、12、19、23、24、25、30 行的编号可以不删。第 8、19 行的 `tickets/` 和第 34 行的指向照样要改。

## 5. 导出树里指向被排除文件的链接（不拦导出，但会断）

保留下来的文件里，有 93 处引用指向被排除的文件，分布在 78 个文件里。大多数是代码注释里的 `docs/plans/...`，不影响运行。下面这几处是给人看的入口，建议导出前改：

- `README.md` 第 156、200 行链到 `docs/acceptance/HUMAN-STEPS.md`，第 201 行链到 `docs/acceptance/STORIES.md`，第 203 行链到 `docs/plans/`。建议：
  - `HUMAN-STEPS.md` 搬进运维仓库，README 改成一句「发版与真机验收的人工步骤在运维仓库」；
  - 删掉 `STORIES.md` 与 `docs/plans/` 两条链接。
- `.github/workflows/ci.yml` 第 1000、1051、1088 行的注释，以及 `xiongbao/CHANGELOG.md` 第 425、495 行，引用的也是 `HUMAN-STEPS.md` 和计划。改成指向运维仓库，或者删掉出处。
