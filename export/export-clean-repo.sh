#!/usr/bin/env bash
# 把产品仓库导出成一个干净的新仓库（去品牌 R5）。
#
#   export/export-clean-repo.sh <旧仓库路径> <输出目录> --author-name <名> --author-email <邮箱>
#     [--ref <提交，默认 main>] [--manifest <去留清单，默认同目录的 manifest.txt>] [--message <提交信息>]
#
# 1. 取旧仓库 <ref> 的树（git archive，只有被跟踪的文件，没有历史），解到临时目录；
# 2. 按去留清单删掉排除的文件；清单要求逐个登记的目录（docs/）下有漏登记的文件就退出 3；
# 3. 对剩下的树跑验收搜索词（export-tree.ts scan，连 base64 串解码后的内容一起查），有命中就逐条列出、退出 1；
#    清单里 allow 登记的「路径 + 精确文本」放行；
# 4. 复核树里不剩该排除的文件（export-tree.ts verify），没过退出 2；
# 5. 全部通过才建 <输出目录>：git init（分支 main），以参数给的作者与提交者做唯一一个提交。
#
# 作者名与邮箱只从参数来：脚本不读也不写任何 git 身份配置，环境里的 GIT_AUTHOR_* / GIT_COMMITTER_* 被参数覆盖。
# 只在本地建仓库，不加远端、不推送。旧仓库只读：不切分支、不改工作区。
# 退出码：0 成功；1 验收搜索词有命中；2 参数或环境不对，或复核发现该排除的文件还在；3 去留清单漏登记。

set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  echo "用法: export-clean-repo.sh <旧仓库路径> <输出目录> --author-name <名> --author-email <邮箱> [--ref <提交>] [--manifest <清单>] [--message <提交信息>]" >&2
  exit 2
}

fail() {
  echo "$1" >&2
  exit "${2:-2}"
}

positional=()
author_name=""
author_email=""
ref="main"
manifest="$here/manifest.txt"
message="初始提交"

while [ $# -gt 0 ]; do
  case "$1" in
    --author-name | --author-email | --ref | --manifest | --message)
      [ $# -ge 2 ] || usage
      case "$1" in
        --author-name) author_name="$2" ;;
        --author-email) author_email="$2" ;;
        --ref) ref="$2" ;;
        --manifest) manifest="$2" ;;
        --message) message="$2" ;;
      esac
      shift 2
      ;;
    -*) usage ;;
    *)
      positional+=("$1")
      shift
      ;;
  esac
done

[ "${#positional[@]}" -eq 2 ] || usage
old="${positional[0]}"
out="${positional[1]}"

[ -n "$author_name" ] || fail "缺 --author-name（作者名只从参数给）"
[[ "$author_email" == *?@?* ]] || fail "缺 --author-email，或不像邮箱：$author_email"
[ -f "$manifest" ] || fail "去留清单不存在：$manifest"
command -v bun >/dev/null || fail "需要 bun"
commit="$(git -C "$old" rev-parse --verify --quiet "$ref^{commit}")" ||
  fail "$old 里找不到提交 $ref"
if [ -e "$out" ] && { [ ! -d "$out" ] || [ -n "$(ls -A "$out")" ]; }; then
  fail "输出目录已存在且不空：$out"
fi

staging="$(mktemp -d "${TMPDIR:-/tmp}/export-clean-repo.XXXXXX")"
trap 'rm -rf "$staging"' EXIT

echo "旧仓库 $old 的 $ref（$commit）"
git -C "$old" archive --format=tar "$commit" | tar -x -C "$staging"

bun "$here/export-tree.ts" apply --manifest "$manifest" --dir "$staging" || exit $?

count="$(find "$staging" \( -type f -o -type l \) | wc -l | tr -d ' ')"
bytes="$(find "$staging" \( -type f -o -type l \) -printf '%s\n' | awk '{ s += $1 } END { print s + 0 }')"
echo "导出树：$count 个文件，$bytes 字节"

if ! bun "$here/export-tree.ts" scan --manifest "$manifest" --dir "$staging"; then
  echo "验收搜索词有命中，没有建仓库：$out" >&2
  exit 1
fi

# 复核要放进新仓库的那棵树：按清单该排除的一个都不能在（与 apply 分开算，防它漏删）。没过就不建仓库。
bun "$here/export-tree.ts" verify --manifest "$manifest" --dir "$staging" || exit $?

mkdir -p "$out"
cp -a "$staging/." "$out/"

export GIT_AUTHOR_NAME="$author_name" GIT_AUTHOR_EMAIL="$author_email"
export GIT_COMMITTER_NAME="$author_name" GIT_COMMITTER_EMAIL="$author_email"
gitc() {
  git -C "$out" -c core.hooksPath=/dev/null -c commit.gpgsign=false \
    -c core.autocrlf=false -c core.safecrlf=false "$@"
}
gitc init -q -b main
# -f：旧仓库里被强制加入、但又匹配 .gitignore 的文件也要进来，导出的就是旧树的全部。
gitc add -A -f .
gitc commit -q --no-verify -m "$message"

tracked="$(gitc ls-files | wc -l | tr -d ' ')"
[ "$tracked" = "$count" ] || fail "提交里有 $tracked 个文件，导出树有 $count 个，对不上" 2
echo "已在 $out 建仓库：分支 main，1 个提交 $(gitc rev-parse --short HEAD)，作者 $author_name <$author_email>"
