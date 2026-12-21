<a id="markdown-issues-static-checks"></a>
# Markdown の問題 (静的チェック)

**Markdown issues** タブには `markdown_source_issues` SQLite テーブルの行が一覧表示されます。各行は **pre-translation** の検出結果です。例として、`translate-docs` がマスキングに使用する CommonMark 形式のルール下で強調や取り消し線としてペアにならない区切り文字の連続、バッククォートで開始されたものの閉じられていないインラインコードスパン、または `STRONG_OUTSIDE_LINK` が `**` / `__` で `[text](url)` リンクを囲んでいる場合（`**` を `[]` の中に `[**text**](url)` として配置してください）などがあります。

これは、ロケールごとのモデル出力と翻訳後の検証の問題 (`AST mismatch`、プレースホルダーの漏洩など) を記録する**失敗**とは**異なります**。

<a id="when-to-use-it"></a>
## 使用するタイミング

このタブは、トークンを消費する前に**ソース Markdown** を修正したい場合、特に [失敗](/ja/guide/translation-dashboard/failures) タブで品質チェックが構造に関する失敗を繰り返す場合に使用します。

<a id="how-to-use-the-tab"></a>
## タブの使用方法

1. **概要**ストリップ（問題の総行数および問題コードごとの件数）を確認します。
2. ラベル付きの**フィルター**カードを使用します。ファイルパス（`doc-block:{index}:`プレフィックスを含むキャッシュキーとの部分一致）、**問題コード**、並び替え、または**ソースハッシュ**を指定し、**適用**、**Enter**、または**クリア**を押します。
3. **ファイルパス + 行**（デフォルト）または**最新のスキャン時刻**で並び替えます。
4. 🔗リンクボタンを押すと、`ai-i18n-tools dashboard`が実行されているターミナルにファイル/行のヒントが記録されます。

ソースファイルを修正してから、翻訳を再実行します。

<a id="refreshing-rows"></a>
## 行の更新

| コマンド / イベント | 効果 |
| --- | --- |
| `ai-i18n-tools check-markdown` | 設定されたドキュメントを再スキャンします。オプションの `-p` / `--path` スコープ、`--no-cache`、`--json` |
| `translate-docs` (デフォルト) | `docs[].warnMarkdownSourceIssues` が `false` でない場合、各 Markdown ファイルの行を再スキャンして置き換えます |
| ファイルパスのすべての翻訳を削除する | そのファイルパスの Markdown の問題の行を削除します (失敗と同じクリーンアップ) |
| `cleanup` | `markdown_source_issues` テーブル全体をクリアし、`sync --force-update` を実行して行を再入力します |

<a id="common-issue-codes"></a>
## 一般的な問題コード

| コード | 意味 |
| --- | --- |
| ペアになっていない強調 / 取り消し線 | CommonMark ルールで閉じられない区切り文字の連続 |
| 閉じられていないインライン コード | バックティック スパンが開いているが閉じられていない |
| `STRONG_OUTSIDE_LINK` | 太字マーカーがマークダウンリンクを囲んでいます。`**` を `[]` の中に `[**text**](url)` として配置してください |

以下も参照してください: [複雑な Markdown と品質チェックの失敗](/ja/guide/documents/#complex-markdown-and-failed-quality-checks)。
