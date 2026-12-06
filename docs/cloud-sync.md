# Supabase連携の実装・本番適用計画

## 状態と作業範囲

ブランチ：`feature/supabase-auth-sync`。最新origin/mainとの差分なしを確認して作成しました。

既存プロジェクト `link-dashboard` / `pzwpasmildzayttzjkfv` / 東京を継続使用します。本番SQLはユーザーにより適用済みです。今回の認証変更ではDB構造・SQL・適用履歴を変更しません。認証設定変更、Vercel環境変数変更は未実施です。最終レビュー後のfeatureブランチへのコミット・Push・main宛PR作成は承認済みです。mainへのマージと本番適用は別途承認を待ちます。

現在の方式：メールアドレスとパスワードによる `signInWithPassword()`。一般ユーザーの新規登録は実装しません。管理者がSupabase管理画面から登録します。開発段階はConfirm email = OFFの方針ですが、設定変更は承認後に行います。公開サインアップ停止はAuthサーバー側でも必要です。

## 実装構成

- `src/cloud/supabaseClient.ts`：SDKの単一生成・公開環境変数検証。設定されるまでSDK本体は読み込まない。
- `src/auth/`：パスワードログイン、セッション復元と監視、この端末からのログアウト。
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

URL・キー未設定なら既存の端末内モードを維持します。片方だけの設定も接続無効です。設定済みの場合、SDK本体は別チャンクで読み込みます。パスワードログインのみを使うため、URLからセッションを取り込む機能は無効です。ログイン・ログアウトは現在のブラウザーのセッションを対象とし、他端末を一括ログアウトしません。

## データベース設計

URL自動取得の追加SQLは `20261206123052_url_metadata_support.sql`（未適用）です。任意Favicon列と共有クォータを追加します。リンク保存RPCのinvoker・RLS・競合制御を維持し、クォータ表の直接リセットを防ぐprivate専用definer関数だけを例外追加します。承認・権限・互換性・ロールバックは `docs/url-metadata.md` を参照してください。元SQLの再適用はしません。

GitHub上のSQL：`supabase/migrations/20261206022710_dashboard_cloud_sync.sql`。本番SQLは適用済みで、今回はこのファイルの変更・再実行をしません。以下は既存設計の説明です。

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

`npm run lint` / `npm run build` / `npm test`（34件）で検証します。アプリテストはSDK呼び出し引数、操作キュー、保存応答待ち、競合、オフライン、応答喪失時の再試行、移行、アカウント分離を含みます。これらはモックであり、実アカウントのログイン試験ではありません。

Dockerが起動していないため、SQLはTEMPに置いたPostgreSQL WASM実行環境PGliteで実行します。これはアプリの依存関係ではなく、既存プロジェクトへは接続しません。

PowerShellでの再実行例：

```powershell
$sqlTestPrefix = Join-Path $env:TEMP 'link-dashboard-sql-tests'
npm.cmd install --prefix $sqlTestPrefix --no-audit --no-fund @electric-sql/pglite@0.6.1
$env:PGLITE_MODULE = Join-Path $sqlTestPrefix 'node_modules/@electric-sql/pglite/dist/index.js'
node tests/database.mjs
```

SQLテストは隔離したメモリーDBにAuthスキーマ・JWT関数を模したテスト用定義を作り、既存SQLをローカルのテストDBだけへ適用してから2ユーザー・anon・Auth匿名ユーザーのロールで検証します。確認内容：CRUD、所有者分離、他人へのUPDATE/DELETE・INSERT拒否、複合FK、user_id変更拒否、不正URL、移行再実行、クリック再試行、加算、並び順、CAS競合、失敗時ロールバックです。実際のAuth署名検証・ネットワーク・Supabase構成まで代替する試験ではありません。PGliteは接続内でクエリを直列化するので、本物の複数コネクション間のロック競合や端末間同期は別途ステージングで確認してください。

### 未確認

- 実プロジェクトの既存スキーマ・Data API設定・RLSアドバイザー
- 実アカウントでのパスワードログイン/ログアウト、セッション復元/期限切れ、表示切り替えの実操作
- 本番での2ユーザー・anon権限、実際の複数端末・同時クリック
- ブラウザー操作ホストに接続できないため、PC/スマートフォン表示・フォーカス・ドラッグの実操作とコンソール
- Vercelの環境変数とデプロイ先

### ビルドサイズ（今回の変更前後）

| 成果物 | 前 | 後 | gzip前 | gzip後 |
|---|---:|---:|---:|---:|
| メインチャンク | 365.35 kB | 379.41 kB | 115.24 kB | 119.54 kB |
| Supabase SDK遅延チャンク | なし | 218.90 kB | なし | 56.75 kB |
| CSS | 26.36 kB | 26.74 kB | 5.82 kB | 5.92 kB |

Supabase設定時はセッション確認にSDKチャンクが必要です。Realtime機能の呼び出しは追加していませんが、公式SDKの依存としてRealtimeのコードは含まれます。

## 本番適用チェックリスト（承認後）

SQL適用は完了済みです。再適用・DB構造変更・migration履歴変更は行いません。以降のAuth設定、Vercel環境変数、mainへのマージ、本番リリースは個別に承認を待ちます。具体的な手順は下記です。

## ロールバック

- アプリは以前のVercelデプロイへ戻すか、Supabaseの公開環境変数を外して再デプロイする（これも承認が必要）。元のLocalStorageを残しているため端末内モードへ戻せます。認証後のクラウド変更は元のローカルへ自動反映していないことに注意してください。
- DBのテーブル・RLS・操作台帳は削除しない。緊急停止はレビュー・承認後に新RPCのauthenticated EXECUTEをrevokeし、データは保持する。
- クラウドの最新データが必要な場合は削除前に管理者がエクスポート・復旧計画を準備する。無断のDROP、truncate、Authユーザー削除はしない。
- 未確定の書き込みは、同じ操作IDで成功確認するかサーバーの状態を確認してからロールバックする。

## 担当者向けの具体的な適用手順（承認後のみ）

### SQL適用履歴と読み取り確認

2026-12-06に既存プロジェクトのmigration履歴だけを読み取り、以下を確認しました。versionは履歴識別子であり、実際の適用時刻を証明するものではありません。

| 場所 | version / ファイル | name |
|---|---|---|
| GitHub | `20261206022710_dashboard_cloud_sync.sql` | dashboard_cloud_sync |
| 本番適用履歴 | `20261206073539` | dashboard_cloud_sync |

タイムスタンプ部分が異なります。ユーザーからSQL適用済みとの申告があり、同名の本番履歴も確認できています。ただし履歴一覧だけではSQL本文の完全一致までは確認できません。ファイル名変更、履歴repair、SQL再適用は行いません。将来CLIでDB変更を行う前に、管理者が承認した手順で本文・履歴の対応を照合してください。名前・versionの差だけを理由に再実行しないでください。

必要に応じて承認範囲内で次の読み取り専用SQLでRLSとRPC権限を確認する。RLSは4行すべてtrue、RPCはinvoker=true / anon_execute=false / authenticated_execute=trueが期待値。ポリシーと外部キーもmigrationと照合する。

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

### パスワード認証と管理者登録

以下は管理者向け手順で、今回設定変更・アカウント作成は行いません。

1. AuthenticationのEmail providerを有効にし、Confirm emailをOFFにする。Allow new users to sign upと匿名サインインはOFFを維持する。Confirm email OFFは公開登録許可を意味しません。
2. Authentication → Users → Add user → Create new userで、指定したメールアドレスとパスワードを管理者が登録する。確認済み扱い（Auto Confirm User等）の選択がある場合は有効にする。Invite userやOTPテンプレートは今回のログインに不要。
3. 以前のOTPユーザーを再作成しない。パスワード未設定の場合は管理者が承認済みの安全な手段で既存ユーザーへ設定する。削除・再作成によるuser_id変更は既存クラウドデータを別ユーザー扱いにするので避ける。アプリ内のパスワード変更・再設定・新規登録は対象外。
4. 認証情報はソース、チャット、ログ、独自LocalStorageへ記載しない。管理者から利用者への受け渡しは安全な経路で行う。ログインフォームは送信時にパスワード欄を空にし、失敗時も再入力する。メールは前後空白を除去するが、パスワードの空白は変更しない。
5. Supabase SDKのセッション保存・自動更新は維持する。SDK管理のトークンによるログイン維持であり、パスワードを独自保存する処理はない。ブラウザーのパスワードマネージャーは利用者が管理する。
6. 登録済みアカウントでログイン→クラウド取得→バックアップ→必要なら移行→CRUD・履歴・並び替え→再読み込み→他端末確認を行う。未登録・誤パスワードは一般的なエラーを表示し、登録APIは呼ばない。今回のPreview確認では本番DBへの書き込みをしないため、この一連の実環境試験は未確認として残る。

### Vercelとリリース

1. 既存 `link-dashboard` のSettings → Environment Variablesで次の2項目を **Productionのみ** に設定する。対象環境を全選択しない。
   - `VITE_SUPABASE_URL` = `https://pzwpasmildzayttzjkfv.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = 管理者が同プロジェクトのPublishable Keyを直接入力する。Secret / service_role / DBパスワードは不可。
2. Previewには本番のSupabase接続情報を追加しない。今回のPreview確認はデプロイのコミット・環境・ビルドログのみを対象とし、アプリを起動して本番へ書き込む試験をしない。環境変数の変更はこの手順の承認後に行う。
3. 認証設定・管理者登録・同期テスト結果を報告してから、mainへのマージと本番リリースの承認を別途得る。承認したコミットがProduction対象であることを確認する。
4. 初回ログイン→JSONバックアップ→移行確認→再読み込み→別端末で確認する。既存クラウドがある場合は移行せずそのデータを読む。失敗したら再試行または再取得し、LocalStorageを消去しない。

### 問題発生時

1. 新しい編集・移行を停止し、未確定操作の状態を確認する。最新クラウドデータは管理者が安全な場所にエクスポートする。
2. 承認後、記録済みの変更前Production deploymentへ戻す。公開環境変数を外す場合も承認後に再ビルドする。ビルド時に埋め込まれた設定は環境変数を削除するだけでは変わらない。
3. DBは削除せず保持する。新機能の停止が必要なら承認後に3つのRPCのauthenticated EXECUTEを取り消す。ただしテーブル直接CRUD権限は別なので、これはRPC経由の停止であり全API遮断ではない。全API停止が必要なら別途権限変更をレビューする。
4. ローカルへの復帰は移行前データであることを利用者に説明する。クラウドでの変更をローカルへ戻す機能は未実装。旧データでクラウドを上書きしない。

最終レビューでは、公開キー以外のキー混入、RPCの実効EXECUTE、invokerとsearch_path、4テーブルのRLS、2ユーザーの所有権・複合FK、移行・クリックの重複排除とロールバックをローカルで確認します。認証済みユーザーは自身のテーブルを直接CRUDできるため、revision/CASはアプリのRPC経由の同期プロトコルです。管理SQLや独自クライアントが直接行った自身の変更までは競合制御できません。操作台帳の自動削除は実装していません。

### 最終レビュー実績（2026-12-06）

- `npm run lint` / `npm run build`：成功。
- `npm test`：34件成功、失敗・スキップ0。パスワードログイン引数、パスワード空白保持、SDKエラーと通信例外、ログアウト範囲、ログインフォーム・表示切り替えボタンのアクセシブルな初期状態を含む。
- `node tests/database.mjs`：PGlite 0.6.1で成功。RPC3関数の実効権限・invoker・空search_path、RLS4テーブル、台帳のUPDATE/DELETE/TRUNCATE拒否も確認。
- ソース・テスト・ドキュメント・SQL・環境変数例・依存定義53ファイルの秘密キー/JWT/秘密鍵/DB接続文字列パターン検査：該当なし。実環境変数の値は取得していない。パターン検査は全種類の秘密情報が存在しないことの証明ではない。
- 既存依存バージョン変更なし。認証変更時もDB構造とmigrationファイルに差分なし。重大なコード上の問題は見つからなかった。
- 実環境のパスワード認証・RLSアドバイザー・複数接続競合・UI実操作は上記の未確認事項として残る。本番適用の承認とは区別する。

## 参照した公式資料

- https://supabase.com/changelog.md （2026-12-06確認。関連する最近の変更にCLI v3とData API JWT検証改善があり、JS v2の今回の認証APIに直結する破壊的変更は見つかりませんでした）
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/reference/javascript/auth-signinwithpassword
- https://supabase.com/docs/reference/javascript/auth-onauthstatechange
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/database/functions
- https://supabase.com/docs/guides/database/testing

最終確認：開発サーバー起動とトップページ・アカウントUI・認証/同期モジュールのHTTP 200を確認しました。検証用サーバーは停止済みです。SDK未設定時の実ブラウザー操作は上記の接続制限により未確認で、HTTP応答確認とは区別しています。
