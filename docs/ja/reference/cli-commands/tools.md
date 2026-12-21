<a id="cli--dashboard--glossary"></a>
# CLI — ダッシュボードと用語集

<a id="dashboard"></a>
### `dashboard`

**概要:** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

翻訳ダッシュボード（キャッシュセグメント、`strings.json`、用語集、用語集レビュー、失敗、統計、使用状況、モデルの提案のためのローカルWeb UI）を起動します。デフォルトのポートは**8675**です（使用中の場合は次のポートを試行します）。`--no-open`を指定すると、デフォルトのブラウザは自動的に開きません。`dash`は同等のエイリアスです。非推奨のエイリアス`editor`も引き続き機能しますが、警告が表示されます。ダッシュボードのヘッダーとブラウザのタブタイトルには、ダッシュボード名の後にプロジェクトフォルダが追加されます。

アクティブなプロバイダーがAPIキーを必要とするにもかかわらず、それが設定されていない場合、コマンドは必要な環境変数名を表示し、サーバーを起動する前にステータス **1** で終了します。Ollamaのようにキーを必要としないプロバイダーは、キーなしで起動できます。

**主なオプション:** `-p` / `--port`, `--no-open`

**関連項目:** [翻訳ダッシュボード](/ja/guide/translation-dashboard/)

---

<a id="glossary-generate"></a>
### `glossary-generate`

**概要:** `ai-i18n-tools glossary-generate [-o <path>]`

空の`glossary-user.csv`テンプレートを書き出します。既存のファイルの上書きは拒否されます（終了コード**1**）。

**主なオプション:** `-o` / `--output`

`-o`: 出力パスを上書きします（デフォルト: 設定からの`glossary.userGlossary`、または`glossary-user.csv`）。

**関連項目:** [用語集](/ja/guide/glossary)、[ダッシュボード用語集](/ja/guide/translation-dashboard/glossary)

---

<a id="glossary-review"></a>
### `glossary-review`

**概要:** `ai-i18n-tools glossary-review <report|check|ack|fix|undo|attach|audit|prune>`

ロックされたUI-label警告を検査および保守します。`report`、`ack`、`fix`、`undo`、`attach`、`audit`、および`prune`はモデルを呼び出しません。`report`は`cacheDir`の下に`glossary-review-current.md`を書き込み、デフォルトでMarkdownを出力します。`--json`はエージェント用に同じスナップショットを出力します。`--locale`、`--path`、および`--status`はレポートをフィルタリングします。`--snapshot`はタイムスタンプ付きのMarkdownファイルも書き込みます。`--dry-run`はレポートや決定を書き込まずに出力します。

`check` は、設定されたモデルに対して、各オープン警告を誤検知（false positive）、真陽性（true positive）、または判定不能（unsure）に分類するよう要求します。このコマンドは `glossary-review-llm.md` を `cacheDir` に書き込み、サマリーテーブルを出力します。そのMarkdownレポートを開くと、ソーステキスト、翻訳、理由、および推奨される修正内容を確認できます。`--locale` と `--path` はチェック対象を制限します。`--model` はそのモデルのみを使用してレビューを行い、ダッシュボードの「Glossary Review」モデルメニューと一致させます。`--model` がない場合、チェックには設定済みの `translationModels` フォールバックチェーンが使用されます。`--dry-run` はモデルを呼び出さずにオープン警告の数をカウントします。`--json` は判定結果を出力します。`check` はモデルによって誤検知と確認されたものを自動的に承認します。`--no-apply-acks` はそれらの誤検知をオープン状態のままにします。`--apply-fixes` は、通常の検証に合格した場合にのみ推奨される修正を保存します。真陽性および判定不能のケースはオープン状態のままとなります。この呼び出しにはコストが発生する場合があります。

`ack <ids...>`は未解決の課題を承認します。`fix <id> --text <translation>`は1つのセグメントに対して検証済みの修正を保存します。`undo <ids...>`は保存された決定を削除します。`attach <id> --path <path> --source-hash <hash>`は保存された決定をレビュー済みのソースセグメントに添付します。`audit`は現在のソースをスキャンします。`prune`は未使用の決定をプレビューし、完全なスキャン後に`--yes`を指定した場合のみそれらを削除します。

`--revision`は古い`glossary-review.json`を拒否します。`--dry-run`は書き込みを行わずに決定を検証します。`--recheck-glossary-warnings`は翻訳フラグとして残り、モデルを呼び出すことができます。

**参照:** [用語集](/ja/guide/glossary)、[用語集レビュー](/ja/guide/translation-dashboard/glossary-review)
