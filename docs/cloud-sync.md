# Supabase連携の実装・本番適用計画

## 状態と作業範囲

ブランチ：`feature/supabase-auth-sync`。最新origin/mainとの差分なしを確認して作成しました。

既存プロジェクト `link-dashboard` / `pzwpasmildzayttzjkfv` / 東京を継続使用します。Supabaseへの実データ照会・マイグレーション適用・認証設定変更、Vercel環境変数変更は未実施です。最終レビュー後のfeatureブランチへのコミット・Push・main宛PR作成は承認済みです。mainへのマージと本番適用は別途承認を待ちます。

決定した方式：メールOTP、招待済みの本人・指定ユーザーのみ。公開サインアップを許可しません。`shouldCreateUser: false` はクライアントでの自動登録を抑止するだけで、Authサーバー側の公開登録停止の代わりにはなりません。本番のAuth設定を確認・承認するまでは招待制が有効になったとは扱わないでください。

## 実装構成

- `src/cloud/supabaseClient.ts`：SDKの単一生成・公開環境変数検証。設定されるまでSDK本体は読み込まない。
- `src/auth/`：OTP送信・検証、セッション復元と監視、この端末からのログアウト。
- `src/cloud/repository.ts`：3つのRPCに集約。各呼び出しを確認済みユーザーのアクセストークンへ固定し、別アカウントのセッションへ取り違えない。
- `src/cloud/CloudWorkspace.ts`：読み書きの直列化、保存確定・未確定の区別、競合・再試行。
- `src/hooks/useCloudDashboard.ts`：ユーザー別の状態と接続監視。
- `src/hooks/useWorkspace.ts`：既存LocalStorage管理とクラウド管理の切り替え。
- `src/components/AccountPanel.tsx`：サイドバーのアカウント・同期状態、ログイン、バックアップ、移行確認、再試行。
- 管理フォームとdnd-kitは保存結果を非同期で待ち、成功時だけフォームを閉じる。既存デザイントークンとタイルを維持。

`@supabase/supabase-js` は **2.120.0に固定**。その他の既存依存は更新しません。RealtimeチャンネルやEdge Functionsは使いません。

## 環境変数

`.env.example` は変数名とプレースホルダーのみです。ローカルでは利用者が `.env.local` を作成し、本番では承認後にVercelへ設定します。

- `VITE_SUPABASE_URL`：既存プロジェクトのAPI URL
- `VITE_SUPABASE_PUBLISHABLE_KEY`：同プロジェクトのPublishable Key

フロントエンドへ渡す値は公開されます。service_role、Secretキー、DBパスワード、アクセストークンを環境変数やソースへ追加しないでください。`.env*` とSupabaseの生成状態はGit対象外で、`.env.example` のみ例外です。実際のキーは今回取得していません。

URL・キー未設定なら既存の端末内モードを維持します。片方だけの設定も接続無効です。設定済みの場合、SDK本体は別チャンクで読み込みます。メールOTPを採用するため、URLからセッションを取り込む機能は無効です。ログイン・ログアウトは現在のブラウザーのセッションを対象とし、他端末を一括ログアウトしません。

## データベース設計

未適用SQL：`supabase/migrations/20261206022710_dashboard_cloud_sync.sql`。公式CLIの `migration new` でファイルを生成しています。DDLはトランザクション内で実行し、既存テーブルと衝突した場合はエラーにして中断します。既存スキーマを推測して置き換えません。

| テーブル | キー・主な内容 |
|---|---|
| `public.categories` | PK `(user_id,id)`、名前、説明、sort_order、created_at、updated_at |
| `public.links` | PK `(user_id,id)`、カテゴリー、名前、URL、説明、順序、利用回数、最終利用、登録・更新日時 |
| `public.user_preferences` | PK user_id、sort_mode、selected_view、revision、initialized、updated_at |
| `dashboard_private.operations` | PK `(user_id,request_id)`、操作のフィンガープリント、作成日時。重複排除用 |

既存のNotion等のテキストIDと `user-*` IDをそのまま保存します。ユーザー間で同じIDを使っても分離されます。`links(user_id,category_id)` → `categories(user_id,id)` の複合外部キーで、他ユーザーのカテゴリーへ登録できません。カテゴリー単体の削除はリンクが残るとFKで拒否されます。Authユーザー削除は既存のデータを伴う破壊操作なので今回実施しません。

NOT NULL、文字数、URL、非負順序、0以上の安全な整数範囲の回数、利用回数と最終日時の整合性、表示モード・選択先のCHECK制約を設けています。RPCはカテゴリー1,000件・リンク10,000件を上限とし、型と全IDの一意性を検証します。DBのURL制約もHTTP・HTTPSと認証情報の不在を確認し、フロントでは引き続き `safeUrl.ts` の完全なURL解析を併用します。

所有者・カテゴリー・順序を先頭にしたインデックスを設けています。更新トリガーはupdated_atを更新し、user_idの変更を拒否します。カテゴリーの登録日時はDB初回挿入時刻、リンクの登録日時は既存値を保持します。

## RLS・権限

ユーザーデータと操作台帳の全テーブルでRLSを有効にしています。公開テーブルのSELECT / INSERT / UPDATE / DELETEは個別ポリシーで、`auth.uid() = user_id` を必須とします。UPDATEはUSINGとWITH CHECKの両方を使います。Supabase Authの匿名サインインも除外します。user_metadataを権限判断に使いません。

PUBLIC・anonの権限を明示的に取り消し、authenticatedへ必要なCRUDだけを許可します。private台帳はSELECT・INSERTだけで、UPDATE・DELETE権限とポリシーはありません。台帳スキーマをData APIのexposed schemasへ追加しないでください。

全RPCは **SECURITY INVOKER**、空のsearch_path、完全修飾テーブル名です。SECURITY DEFINERやRLS無効化は使いません。関数のPUBLIC / anon EXECUTEを取り消し、認証済みユーザーに限定しています。RPC内部でも認証状態を検証します。DBの所有者やservice_roleによる運用操作はRLSを迂回し得るため、アプリへその権限を渡しません。

## 移行

ログイン前とログアウト後は既存LocalStorageを使います。クラウドのデータをこの共有キーへ書き戻さないため、別アカウントのデータで元のローカルデータが上書きされません。アカウントが切り替わるとクラウド状態を新規にし、以前のアカウントの編集ダイアログも引き継ぎません。

初回ログインではクラウドを先に読みます。

1. 未作成：バックアップボタンでローカルJSONをダウンロードしてから「端末内データを移行」を選ぶか、「移行せず空で開始」を選択。
2. 既存データあり：クラウドを使用し、ローカルは残す。自動マージ・上書きはしない。
3. 読み取り失敗：編集・移行を停止し、再取得を案内。
4. ローカルデータ破損：移行とバックアップ操作を停止し、元データを保護。

移行は1つのRPCトランザクションで、カテゴリー・リンク・関連・順序・回数・最終日時・リンク登録日時・表示モードを引き継ぎます。読み返した応答を検証して成功にします。元のLocalStorageは成功後も削除しません。DB側は未初期化・空であることをロック下で再確認します。別端末が先に初期化した場合は競合で停止します。

操作IDによる重複排除で、応答が失われた移行を同じIDで再試行しても重複しません。再読み込み後に操作IDが失われても、initializedとrevisionにより既存クラウドへ再インポートできません。クラウドへのJSONファイル復元や任意のマージは今回の範囲外です。

## 同期と競合

- ログイン、起動、オンライン復帰、ウィンドウへの復帰・可視化、手動再取得で最新のクラウドを読みます。常時プッシュやRealtimeは使いません。
- `read_dashboard()` はDB内の一貫したスナップショットを返します。
- `save_dashboard()` はデータ・表示モード・選択先を一括処理。ユーザー設定行をFOR UPDATEでロックし、期待revisionを確認して保存します。
- 他端末と競合した場合はSQLSTATE 40001でトランザクションを取り消します。勝手にlast-write-winsへ変更せず、再取得後に操作をやり直します。フォーム入力は失敗時に保持します。
- `record_link_access()` は同じロック下でDB内の `click_count + 1` と最終日時の更新を行います。端末の古い回数を送って上書きしません。通常編集も既存リンクの履歴・登録日時を書き換えません。
- 全書き込みは操作UUIDを持ちます。応答不明のタイムアウト等は同じ操作を保持し「再試行」を表示します。再試行では同じUUIDを使い、重複登録・二重加算を防止します。
- ドラッグ中は保存せず、完了時に1回保存します。
- 通信処理中は同期中、オフラインはオフライン、失敗は同期エラー。サーバー応答確認後のみ同期済みと表示します。未初期化状態はアカウント画面で移行確認が必要です。

初期段階ではオフライン編集や書き込みキューの永続化は行いません。未確定操作はメモリー内だけなので、ページを閉じる前に再試行してください。保存失敗中は元の表示を維持します。サイト遷移は妨げませんが、失敗した利用回数は記録されません。複数回のクリックは同一タブでは直列化し、各ネイティブイベントを一度だけ数えます。

複数端末で画面を開いたままの場合は自動更新までに差があります。即時に合わせる場合は手動再取得を使います。未確定操作がある間の自動取得・追加書き込みは止めて、未同期状態を隠しません。サイドバー折りたたみ・検索文字は端末内の一時UI状態で、同期しません。

## テスト

`npm run lint` / `npm run build` / `npm test`（32件）で検証します。アプリテストはSDK呼び出し引数、操作キュー、保存応答待ち、競合、オフライン、応答喪失時の再試行、移行、アカウント分離を含みます。これらはモックであり、実メールのログイン試験ではありません。

Dockerが起動していないため、SQLはTEMPに置いたPostgreSQL WASM実行環境PGliteで実行します。これはアプリの依存関係ではなく、既存プロジェクトへは接続しません。

PowerShellでの再実行例：

```powershell
$sqlTestPrefix = Join-Path $env:TEMP 'link-dashboard-sql-tests'
npm.cmd install --prefix $sqlTestPrefix --no-audit --no-fund @electric-sql/pglite@0.6.1
$env:PGLITE_MODULE = Join-Path $sqlTestPrefix 'node_modules/@electric-sql/pglite/dist/index.js'
node tests/database.mjs
```

SQLテストは隔離したメモリーDBにAuthスキーマ・JWT関数を模したテスト用定義を作り、未適用SQLを適用してから2ユーザー・anon・Auth匿名ユーザーのロールで検証します。確認内容：CRUD、所有者分離、他人へのUPDATE/DELETE・INSERT拒否、複合FK、user_id変更拒否、不正URL、移行再実行、クリック再試行、加算、並び順、CAS競合、失敗時ロールバックです。実際のAuth署名検証・ネットワーク・Supabase構成まで代替する試験ではありません。PGliteは接続内でクエリを直列化するので、本物の複数コネクション間のロック競合や端末間同期は別途ステージングで確認してください。

### 未確認

- 実プロジェクトの既存スキーマ・Data API設定・RLSアドバイザー
- 実メール送受信、OTPログイン/ログアウト、招待・セッション復元/期限切れ
- 本番での2ユーザー・anon権限、実際の複数端末・同時クリック
- ブラウザー操作ホストに接続できないため、PC/スマートフォン表示・フォーカス・ドラッグの実操作とコンソール
- Vercelの環境変数とデプロイ先

### ビルドサイズ（今回の変更前後）

| 成果物 | 前 | 後 | gzip前 | gzip後 |
|---|---:|---:|---:|---:|
| メインチャンク | 365.35 kB | 379.64 kB | 115.24 kB | 119.62 kB |
| Supabase SDK遅延チャンク | なし | 218.90 kB | なし | 56.75 kB |
| CSS | 26.36 kB | 26.74 kB | 5.82 kB | 5.92 kB |

Supabase設定時はセッション確認にSDKチャンクが必要です。Realtime機能の呼び出しは追加していませんが、公式SDKの依存としてRealtimeのコードは含まれます。

## 承認後の本番適用チェックリスト

以下は **未実施** で、操作ごとに内容を提示して承認後に行います。新しいSupabaseプロジェクトは作成しません。

1. 既存 `pzwpasmildzayttzjkfv` の対象テーブル名・スキーマ・バックアップ状態を管理者が確認。既存と衝突するならSQLを再設計し、DROP/置換で回避しない。
2. `20261206022710_dashboard_cloud_sync.sql` をレビューして、既存プロジェクトに適用することを承認。
3. SQL適用後にRLS・権限・RPC・Data APIの公開スキーマを確認し、アドバイザーを実行する。`dashboard_private` は公開しない。
4. Authのメールログインを有効にし、Allow new users to sign upを無効化。匿名サインインも無効のままにする。ユーザーの追加は管理画面から対象者のみ招待する。
5. メールのMagic link or OTPとConfirm sign upテンプレートでOTP `{{ .Token }}` を送る設定を承認・適用。招待フローの初回確認とOTPのtype=emailでの検証を実送信で確認する。メール配信制限は既存プラン内で確認し、有料変更はしない。
6. Site URLと許可URLをレビュー。対象は `https://link-dashboard-psi.vercel.app`、必要なローカルURLだけを追加。不要なワイルドカードや外部ドメインを許可しない。
7. Vercelで2つの公開環境変数を設定することを承認し、担当者が実際のPublishable Keyを入力。秘密情報をチャットやGitに貼らない。
8. ユーザー承認の上でfeatureブランチをレビュー・マージ・デプロイ。既存VercelのURLでログイン・バックアップ・移行をユーザー操作で確認。
9. 2ユーザー・未認証・スマートフォンでアクセス制御と同期を検証してから通常利用へ移す。

キーやプロジェクト設定を取得しなくてもローカルモードと準備物の検証はできます。環境変数を設定するだけで、SQLや認証設定を未適用のまま本番利用可能になるわけではありません。

## ロールバック

- アプリは以前のVercelデプロイへ戻すか、Supabaseの公開環境変数を外して再デプロイする（これも承認が必要）。元のLocalStorageを残しているため端末内モードへ戻せます。認証後のクラウド変更は元のローカルへ自動反映していないことに注意してください。
- DBのテーブル・RLS・操作台帳は削除しない。緊急停止はレビュー・承認後に新RPCのauthenticated EXECUTEをrevokeし、データは保持する。
- クラウドの最新データが必要な場合は削除前に管理者がエクスポート・復旧計画を準備する。無断のDROP、truncate、Authユーザー削除はしない。
- 未確定の書き込みは、同じ操作IDで成功確認するかサーバーの状態を確認してからロールバックする。

## 担当者向けの具体的な適用手順（承認後のみ）

### SQLと確認

1. 既存プロジェクトのバックアップ・スキーマを確認し、対象名が未使用であることを確認する。変更前のAuth設定、環境変数の適用先、現行Production deployment IDも管理者の安全な記録先へ残す。
2. Supabase管理画面のSQL Editorで、承認した `supabase/migrations/20261206022710_dashboard_cloud_sync.sql` を全文実行する。BEGIN/COMMITを含む1トランザクション。エラーなら継続せずロールバック結果を確認する。適用済みSQLの再実行や既存オブジェクトのDROPは行わない。
3. 次の読み取り専用SQLでRLSとRPC権限を確認する。RLSは4行すべてtrue、RPCはinvoker=true / anon_execute=false / authenticated_execute=trueが期待値。ポリシーと外部キーもmigrationと照合する。

```sql
select n.nspname, c.relname, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where (n.nspname='public' and c.relname in ('categories','links','user_preferences'))
   or (n.nspname='dashboard_private' and c.relname='operations');

select p.oid::regprocedure as rpc, not p.prosecdef as invoker, p.proconfig,
 has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('read_dashboard','save_dashboard','record_link_access');

select schemaname, tablename, policyname, cmd, roles, qual, with_check
from pg_policies where schemaname in ('public','dashboard_private')
and tablename in ('categories','links','user_preferences','operations');
```

4. Data APIのexposed schemasから `dashboard_private` が除外されていることを確認する。RLSアドバイザーを確認し、許可したテストユーザー2名と未認証で実環境の権限試験を行う。本番利用者のデータを試験で変更しない。

### OTPと招待

1. Authenticationのサインアップ設定で **Allow new users to sign up = OFF**、匿名サインイン = OFFを確認する。Email providerのみ必要に応じて有効化する。クライアントの `shouldCreateUser:false` だけでは登録制限は完成しない。
2. Email TemplatesのMagic Link / OTPにコード `{{ .Token }}` を含める。Confirm sign upもコードが分かる文面を用意し、OTP期限・長さと再送制限を確認する。アプリは6〜10桁の数値コードに対応する。
3. URL ConfigurationのSite URLを `https://link-dashboard-psi.vercel.app` にする。Redirect URLsは必要なURLだけを許可する。Preview用のワイルドカードは追加しない。
4. Authentication → Users → Add user → Invite userで、本人が指定したメールアドレスのみ招待する。任意の公開登録UIやadmin APIをフロントへ追加しない。
5. 招待メールの確認リンクで初回確認を完了し、アプリへ戻ってメールアドレス→OTPコード入力でログインする。このアプリはURL内のセッションを取り込まない。招待未確認状態の初回OTP挙動と配信制限は実メールで確認し、確認が取れるまで通常利用へ進めない。SMTP設定変更や課金が必要なら別途承認を得る。

### Vercelとリリース

1. 既存 `link-dashboard` のSettings → Environment Variablesで次の2項目を **Productionのみ** に設定する。対象環境を全選択しない。
   - `VITE_SUPABASE_URL` = `https://pzwpasmildzayttzjkfv.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = 管理者が同プロジェクトのPublishable Keyを直接入力する。Secret / service_role / DBパスワードは不可。
2. Previewには本番のSupabase接続情報を追加しない。今回のPreview確認はデプロイのコミット・環境・ビルドログのみを対象とし、アプリを起動して本番へ書き込む試験をしない。環境変数の変更はこの手順の承認後に行う。
3. SQL・認証・招待テスト結果を報告してから、mainへのマージと本番リリースの承認を別途得る。承認したコミットがProduction対象であることを確認する。
4. 初回ログイン→JSONバックアップ→移行確認→再読み込み→別端末で確認する。既存クラウドがある場合は移行せずそのデータを読む。失敗したら再試行または再取得し、LocalStorageを消去しない。

### 問題発生時

1. 新しい編集・移行を停止し、未確定操作の状態を確認する。最新クラウドデータは管理者が安全な場所にエクスポートする。
2. 承認後、記録済みの変更前Production deploymentへ戻す。公開環境変数を外す場合も承認後に再ビルドする。ビルド時に埋め込まれた設定は環境変数を削除するだけでは変わらない。
3. DBは削除せず保持する。新機能の停止が必要なら承認後に3つのRPCのauthenticated EXECUTEを取り消す。ただしテーブル直接CRUD権限は別なので、これはRPC経由の停止であり全API遮断ではない。全API停止が必要なら別途権限変更をレビューする。
4. ローカルへの復帰は移行前データであることを利用者に説明する。クラウドでの変更をローカルへ戻す機能は未実装。旧データでクラウドを上書きしない。

最終レビューでは、公開キー以外のキー混入、RPCの実効EXECUTE、invokerとsearch_path、4テーブルのRLS、2ユーザーの所有権・複合FK、移行・クリックの重複排除とロールバックをローカルで確認します。認証済みユーザーは自身のテーブルを直接CRUDできるため、revision/CASはアプリのRPC経由の同期プロトコルです。管理SQLや独自クライアントが直接行った自身の変更までは競合制御できません。操作台帳の自動削除は実装していません。

### 最終レビュー実績（2026-12-06）

- `npm run lint` / `npm run build`：成功。
- `npm test`：32件成功、失敗・スキップ0。
- `node tests/database.mjs`：PGlite 0.6.1で成功。RPC3関数の実効権限・invoker・空search_path、RLS4テーブル、台帳のUPDATE/DELETE/TRUNCATE拒否も確認。
- ソース・テスト・ドキュメント・SQL・環境変数例・依存定義53ファイルの秘密キー/JWT/秘密鍵/DB接続文字列パターン検査：該当なし。実環境変数の値は取得していない。パターン検査は全種類の秘密情報が存在しないことの証明ではない。
- origin/mainと作業開始コミットに差分なしを再確認。既存依存バージョン変更なし。重大なコード上の問題は見つからなかった。
- 実環境のOTP・招待・RLSアドバイザー・複数接続競合・UI実操作は上記の未確認事項として残る。本番適用の承認とは区別する。

## 参照した公式資料

- https://supabase.com/changelog.md （2026-12-06確認。関連する最近の変更にCLI v3とData API JWT検証改善があり、JS v2の今回の認証APIに直結する破壊的変更は見つかりませんでした）
- https://supabase.com/docs/guides/auth/auth-email-passwordless
- https://supabase.com/docs/reference/javascript/auth-onauthstatechange
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/database/functions
- https://supabase.com/docs/guides/database/testing

最終確認：開発サーバー起動とトップページ・アカウントUI・認証/同期モジュールのHTTP 200を確認しました。検証用サーバーは停止済みです。SDK未設定時の実ブラウザー操作は上記の接続制限により未確認で、HTTP応答確認とは区別しています。
