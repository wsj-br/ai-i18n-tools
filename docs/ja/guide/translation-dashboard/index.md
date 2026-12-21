<a id="translation-dashboard"></a>
# 翻訳ダッシュボード

翻訳ダッシュボードは、プロジェクトの翻訳データを検査および編集するためのローカルWeb UIです。次の3つのストアから読み取ります。

- SQLiteキャッシュ (`cacheDir`) — ドキュメントセグメントの翻訳、失敗記録、Markdownの問題スキャン、請求済みAPIコール使用量
- `strings.json` — UI文字列カタログ (プレーン文字列と複数形グループ)
- **ユーザー用語集CSV** (`glossary.userGlossary`) — `translate-ui`および`proofread-ui`の用語のヒント

翻訳実行後にこれを使用して、SQLiteやJSONを手動で掘り下げることなく、問題を見つけたり、不正な出力を上書きしたり、キャッシュのカバレッジを確認したりできます。

<a id="start-the-dashboard"></a>
## ダッシュボードを起動する

```bash
ai-i18n-tools dashboard
# Optional: choose port, do not auto-open browser
# ai-i18n-tools dashboard -p 8765 --no-open
```

デフォルトのリッスンポートは**8675**です。そのポートが利用できない場合、サーバーは次のポートを試行し（最大1000回まで）、選択したポートをログに記録します。`dash`は同等のエイリアスです。非推奨のエイリアス`editor`は引き続き機能しますが、警告を出力します — `dashboard`または`dash`を優先してください。

ダッシュボードUIはCLIと同じロケール解決を使用します: `-L` / `--ui-lang` → `AI_I18N_LANG` → config `uiLanguage` → OSロケール。[ツールUI言語](/ja/guide/tool-ui-language)を参照してください。

ヘッダーおよびブラウザタブのタイトルには、ダッシュボード名の後にプロジェクトフォルダが表示されます（例: `ai-i18n-tools - Translation Dashboard - /path/to/project`）。

![「統計」タブが表示されている翻訳ダッシュボード](/translation-dashboard.png)

<a id="which-tab-should-i-use"></a>
## どのタブを使用すればよいですか？

| 実行したいこと | タブ | ガイド |
| --- | --- | --- |
| 翻訳に失敗したドキュメントセグメントを修正する | **失敗** | [失敗](/ja/guide/translation-dashboard/failures) |
| 翻訳する前にソースMarkdownを修正する | **Markdownの問題** | [Markdownの問題](/ja/guide/translation-dashboard/markdown-issues) |
| キャッシュされたドキュメント翻訳を上書きする | **ドキュメント** | [ドキュメントキャッシュ](/ja/guide/translation-dashboard/documentation-cache) |
| UIラベルを修正する | **UI文字列** | [UI文字列と複数形](/ja/guide/translation-dashboard/ui-strings) |
| 複数形を修正する (`one`、`other`、…) | **UI複数形** | [UI文字列と複数形](/ja/guide/translation-dashboard/ui-strings) |
| UI翻訳の用語をロックする | **用語集** | [用語集](/ja/guide/translation-dashboard/glossary) |
| ロックされたUIラベルの警告を確認 | **用語集レビュー** | [用語集レビュー](/ja/guide/translation-dashboard/glossary-review) |
| キャッシュのカバレッジとモデルの使用状況を確認する | **統計** | [統計](/ja/guide/translation-dashboard/statistics) |
| API呼び出しトークンとコストを参照 | **使用量とコスト** | [使用量とコスト](/ja/guide/translation-dashboard/usage) |
| 翻訳モデルを選択 | **モデル** | [モデル](/ja/guide/translation-dashboard/models) |

<a id="after-you-edit"></a>
## 編集後

| 編集したもの… | 次に実行する… | 避けるべきこと… |
| --- | --- | --- |
| ドキュメントキャッシュ行 | `sync --force-update` または `translate-docs --force-update` | — |
| UI文字列または複数形 | プレーンな `sync` または `translate-ui` | `--force` (`user-edited`行を上書きします) |
| 用語集行 | 次の `translate-ui` または `proofread-ui` | — |
| Glossary Review の承認または修正 | 修正後にドキュメントを更新するための `sync` または `translate-docs` | 修正が有効な間に Documentation キャッシュ行を編集する |

**ドキュメント (SQLite キャッシュ)** — 手動編集はキャッシュ内でモデル `user-edited` としてタグ付けされます。ロケールの表記体系チェックに失敗した編集（例：`hi` のローマ字表記ヒンディー語など）は警告を表示しますが、確認することでテキストは保存されます。変更されていないソースに対して `translate-docs` または `sync` を再実行すると、キャッシュされた翻訳が再利用されます（LLM 呼び出しは発生しません）。ディスク上のマークダウンをキャッシュから更新するには、`sync --force-update` または `translate-docs --force-update` を実行してください。すべてのファイルを書き換えることなく（確認済みの誤ったスクリプト編集を含む）すべてのロケールを再検証するには、`--check-cache` を使用してください。キャッシュをバイパスして LLM から再翻訳（手動修正を上書き）したい場合にのみ、`--force` を使用してください。

**UI 文字列 (`strings.json`)** — 手動編集は `models[locale]` 内で `user-edited` でタグ付けされます。`translate-ui` または `sync` を再実行すると、すでに翻訳があるエントリはスキップされます。手動修正を再翻訳して上書きするには、UI コマンドで `--force` を使用します。

<a id="tips"></a>
## ヒント

- **Log-link buttons** (テーブル行内の 🔗) は、`ai-i18n-tools dashboard` が実行されている **terminal** にファイルと行番号のヒントを出力します。これはブラウザからエディタへ移動する際に便利です。VS Code 派生の IDE (Cursor、Antigravity など) を使用している場合は、ターミナルウィンドウ内のファイルと行番号のリンクを `CTRL` クリックすることで、指定された行でファイルを開くことができます。
- **Close** (タブバーの右上) は、ダッシュボードサーバーを正常にシャットダウンします。新しいリリースが利用可能な場合は、その横に GitHub リリースページへのリンクが表示されます。`ai-i18n-tools upgrade` を実行してインストールしてください。フッターにはインストール済みのバージョンが表示されます。[Update check](/ja/reference/environment-variables#update-check) を参照してください。
- ブラウザのタブが開いたままサーバーが停止すると、オーバーレイが表示されます。再接続するには `ai-i18n-tools dashboard` を再起動するか、ダッシュボードの利用を終了する場合はウィンドウを閉じてください。
