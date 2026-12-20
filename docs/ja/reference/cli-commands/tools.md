<a id="cli--dashboard--glossary"></a>
# CLI — ダッシュボードと用語集

<a id="dashboard"></a>
### `dashboard`

**概要:** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

翻訳ダッシュボード（キャッシュセグメント、`strings.json`、用語集、失敗、統計、使用状況、モデルの提案のためのローカルWeb UI）を起動します。デフォルトのポートは **8675** です（使用中の場合は次のポートを試行します）。`--no-open` を指定すると、デフォルトのブラウザは自動的に開きません。`dash` は同等のエイリアスです。非推奨のエイリアス `editor` も引き続き機能しますが、警告が表示されます。ダッシュボードのヘッダーとブラウザのタブタイトルには、ダッシュボード名の後にプロジェクトフォルダが追加されます。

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
