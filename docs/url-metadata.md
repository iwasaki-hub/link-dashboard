# URL自動解析・サイト情報取得

**現行の変更：ロゴはLogo.devだけを使用します。以下のFavicon取得・表示の説明は旧実装記録です。現在はHTMLのサイト名・説明だけを取得し、Favicon通信・表示を停止しています。保存済みFaviconは削除しません。新しい構成は `docs/logo-dev.md` を参照してください。**

## 状態と変更対象

`feature/url-metadata-auto-fill`、起点は最新main `0fafb90`。未追跡の `docs/HANDOFF_2026-12-06.md` は変更・コミット対象に含めません。

本番DBの適用、mainマージ、本番デプロイ、環境変数・認証・課金設定変更は未実施です。**追加SQLの承認・適用までは自動取得APIが503で停止し、手動登録を継続します。** Previewから本番DBへの取得回数更新やリンク保存試験は行いません。

| 場所 | 責務 |
|---|---|
| `api/url-metadata.ts` | Vercel Node Functionの入口 |
| `server/metadata/handler.ts` | 入力制限、サーバーでの認証確認、共有クォータ、エラー/フォールバック |
| `server/metadata/safeFetch.ts` | URL/IP/DNS/リダイレクト検証、接続先IP固定、通信制限 |
| `server/metadata/extract.ts` | HTML非実行パース、タイトル/説明、同じ安全経路によるFavicon取得 |
| `src/utils/MetadataController.ts` | debounce、AbortControllerと世代番号、手入力保護、取得状態 |
| `src/utils/urlMetadata.ts` | 認証付きAPI呼び出しと応答検証、重複URL判定 |
| `src/utils/favicon.ts` / `components/Favicon.tsx` | 小さなラスターdata URL検証、カード/プレビュー表示、描画失敗時の汎用アイコン |
| `ManagementForms` / `App` | URL先頭の共通フォーム、取得状態と編集、カテゴリー、重複確認 |
| `types/link` / `dashboardActions` / `dashboardStorage` | optionalなFavicon、既存履歴と保存形式の維持 |
| `vite.config.ts` / `tsconfig*.json` / `vercel.json` | 同じAPIのローカル提供、サーバー型検査、Vercel向けroot設定、Function最大15秒 |
| `tests/metadata.test.mjs` / `tests/database.mjs` | API・SSRF・入力競合・移行/同期互換・共有制限の検証 |

既存の `safeUrl.ts` をフォーム・重複判定で再利用します。ブラウザー向けの安全なリンク判定と、非公開ネットワークを拒否するサーバー側判定は役割が違うため後者だけを追加しています。

## 利用とデータ保護

- 新規・編集フォームともURLが先頭。入力から600msで取得し、URL欄からフォーカスが外れた場合は待ち時間を短縮します。貼り付けも通常の入力イベントで処理します。既存リンクを編集画面に表示するだけでは自動取得しません。
- 新しいURLでは古いタイマーと通信を中止します。応答にも世代番号を照合し、通信中止に応じない古い応答を採用しません。
- 手入力済みのサイト名・説明、既存の非空フィールドは上書きしません。手動で空にした場合もその意図を維持します。自動値だけは新しいURLに合わせて更新できます。URL変更時は古いアイコンを破棄します。
- 取得待ち・取得中・失敗・フォールバックを読み上げ可能な状態欄に表示。取得中・失敗時でも手動入力・保存できます。API失敗時はドメイン名と汎用アイコンを使います。
- URLは標準URL解析で正規化し、fragmentを除いて重複を判定します。検索パラメーターの順序や `www`、意味の異なるパス末尾スラッシュを勝手に同一化しません。編集対象自身は除外します。重複時は既存名を通知し、確認チェック後にだけ重複登録できます。
- 未ログインの端末内モードでは自動取得APIを使わず、従来どおり手動登録できます。既存のLocalStorageキーとversion 2を維持し、追加フィールドは任意です。破損データ保護・明示的移行・既存データ保持は継続します。
- HTML title / og:title、description / og:descriptionを読み、OG値が有効なら優先。文字列は長さ制限付きのテキストとしてReactで表示します。OGP画像・AI分類・外部フォント・外部アイコンサービスは使いません。

## SSRFと認証

1. POST JSONのみ。入力4KiB、URL2,048文字、Bearer8,192文字まで。単一Functionインスタンスでは同時処理4件まで。
2. Supabase公式SDK `getUser(token)` でサーバーへ照会してトークンを検証。クライアントのuser_idやJWTの未検証decodeを信用せず、匿名Authも拒否します。既存のPublishable Keyのみ使用し、Secret/service_role/DBパスワードは不要です。
3. 認証後、DBの `consume_metadata_quota()` が許可した場合だけ外部へ接続。未適用・RPC失敗・認証失敗時に制限を無視するフォールバックはありません。
4. HTTP/HTTPSと標準ポート80/443だけ。認証情報、制御文字、localhost系、`.local`、単一ラベル名を拒否。URL解析で短縮/10進/16進IPv4も正規化します。
5. IPv4は非公開・loopback・共有アドレス・link-local・文書用・benchmark・multicast・予約範囲等を拒否。IPv6は2000::/3の通常global unicastに限定し、IETF特殊範囲、文書用、6to4等も拒否。IPv4-mapped・NAT64・zone IDも通しません。将来の新しい公開IPv6割り当ても保守的に拒否する場合があります。
6. DNSのA/AAAA結果をすべて検証し、1件でも非公開なら拒否。CNAMEの最終解決結果も対象です。検証済みIPをNode http/httpsのlookupへ固定し、明示的なfamily・agent:falseで再解決や接続再利用を避けます。接続後もremoteAddressを照合します。Host/SNIとTLS証明書検証は元ホスト名のまま維持し、証明書チェックを無効にしません。
7. 自動リダイレクトは使わず最大3回。毎回URL・DNS・IPを再検証して固定。Faviconの宣言先・相対URL・`/favicon.ico`・リダイレクトも同じ取得関数を使います。HTMLのbaseタグやJavaScriptは実行しません。
8. リクエスト全体は10秒。HTML512KiB、アイコン16KiB、応答ヘッダー16KiB。長さ宣言とストリーム実サイズを制限。圧縮は要求せず、圧縮応答は解凍せず拒否して展開爆弾を避けます。
9. 外部へ送るのは固定User-Agent/Accept/Accept-EncodingとGETのみ。Supabaseトークン、Cookie、Authorization、Referer、受信ヘッダーを転送しません。外部URLや認証情報のアプリログ出力も行いません。ブラウザーのAPI fetchは同一origin、redirect:error。CORSの公開許可は追加しません。
10. PNGまたはICOでMIMEとマジック、サイズ、PNG寸法（最大256px）、ICOディレクトリー範囲を検証します。SVG/HTMLは採用しません。完全な画像デコーダーではないため壊れた画像はブラウザーのonErrorで汎用アイコンへ戻します。

SSRF保護はアプリ内で行いますが、一般インターネット取得機能のため継続的な依存更新・IP特殊範囲の見直しが必要です。HTTPは対象サイト側の通信が暗号化されません。対象サイトが認証必須、JS生成、bot拒否、圧縮のみ、大きなfavicon/SVGしか提供しない場合は手動フォールバックになります。

## DB追加（未適用）

追加マイグレーション：`supabase/migrations/20261206123052_url_metadata_support.sql`。公式CLIのmigration newで生成。旧SQL `20261206022710_dashboard_cloud_sync.sql` は変更・再適用しません。本番側の旧履歴version `20261206073539` との違いもそのままです。

本番スキーマを読み取りだけで確認し、現状linksにはFavicon列がないことを確認しました。既存read/save/click RPCの本文MD5もリポジトリの旧定義と一致しています。これは本文照合であり、本番の認可試験を行ったという意味ではありません。

- `links.favicon_data_url`：nullable text。PNG/ICO data URLだけを検証するCHECKとサイズ上限。取得した小さなバイナリーをinline保存し、端末間でそのまま共有。Storage bucketや公開画像プロキシは追加しません。
- `read_dashboard` / `save_dashboard`：既存SECURITY INVOKER・revision・UUID重複排除・所有者FK・RLSを維持したまま任意フィールドを読み書き。URLが変わらず旧クライアントがフィールドを省略した場合は既存アイコンを維持。URL変更時は古いアイコンを破棄。`record_link_access` は変更なし。
- `dashboard_private.metadata_quota`：1ユーザー1行、UTCの固定分窓20回・日窓200回。行ロック下で更新するためFunctionが複数でも共有。失敗したサイト取得も1回として消費します。固定窓の境界では短時間に前後の枠を使える点に注意してください。
- クォータ表はRLS有効、PUBLIC/anon/authenticatedへの直接権限なし。公開RPCはinvoker wrapper、privateの専用関数だけを **SECURITY DEFINER** にします。これは利用者がカウンターをリセットできないようにするための限定的な権限です。引数なし、auth.uid()必須、匿名拒否、空search_path、UTC、対象テーブル限定、PUBLIC/anon実行禁止。アプリのリンク保存RPCをdefinerに変更しません。
- 認証前の不正トークンに対する全Function共通のIPレート制限やDDoS対策は実装していません。同時処理制限はインスタンス内、共有クォータは検証済みユーザー単位です。公開運用前に実際の負荷を監視し、必要なVercel Firewall設定は別途承認で検討してください。

## 開発・運用コスト

`npm run dev` で `/api/url-metadata` も同じhandlerを動かします。既存 `.env.local` の `VITE_SUPABASE_URL` と `VITE_SUPABASE_PUBLISHABLE_KEY` を再利用し、実値はGit/チャットに出しません。ローカルAPIも同じSupabaseを参照するため、実ユーザーで取得すると承認・適用後は本番クォータを消費します。破壊的テストや本番リンク更新はしないでください。`vite preview` は静的配信だけで、このローカルAPIは提供しません。

VercelのFunctionコンパイルはProject Referencesを利用しないため、rootのtsconfigにもNode型・NodeNext・rewriteRelativeImportExtensionsを明示しています。ブラウザー用tsconfig.app.jsonは独立したまま維持します。初回PreviewではREADYでもFunction側の型エラーがログに出たため修正しました。

追加パッケージはサーバー専用 `ipaddr.js@2.5.0` と `htmlparser2@12.0.0`（正確なバージョン固定、間接依存を含め8追加）。既存依存バージョンは更新しません。ブラウザーへIP/HTMLパーサーをバンドルしません。

1回の解析はAuth照会1回・共有クォータRPC1回・HTML1件・Favicon最大3候補です。各リソースで最大3redirect。DNS・外部取得・Function実行・Supabase通信と保存容量が増えます。ユーザー1日200回の上限は課金額の上限保証ではありません。プラン変更・課金設定変更・有料サービス追加はしていません。

アイコンはbase64で約4/3に増え、1リンク最大約22KBです。既存のスナップショット同期で毎回含まれるため、多数リンクでは転送量・LocalStorage容量・DB容量に影響します。数百～数千件の画像付きリンクでの負荷は未測定。将来必要ならStorage分離を別途設計します。描画のたびの外部Favicon通信はありません。

## 検証

- Lint / Build / 自動テスト54件：成功。既存42件を維持。
- URL/IP各種、DNS混在・rebinding・redirect先、上限・失敗・タイムアウト、HTML/OG/エンティティ、アイコン欠落/危険形式、Auth SDK照会・匿名拒否、認証/クォータより先に取得しないこと、制限/RPC失敗時の停止をテスト。
- debounce・旧応答・手入力保護・空にした入力・手動フォールバック・重複判定・カードと保存のroundtripをテスト。
- ローカルViteサーバーを一時起動し、APIが未認証POSTにJSON 401を返すことを確認。テストサーバーは停止。ユーザーが使用中の5173番サーバーは操作しません。
- 公開 `https://example.com/` へ実際の固定IP/TLS経路で取得し、Example Domainを確認。Faviconなしのフォールバックも確認。この試験でSupabaseやユーザーデータへ接続していません。
- PGlite 0.6.1の隔離DBへ旧SQL＋新SQLを適用し、既存RLS/FK/CAS/利用履歴/並び順/冪等性/rollbackに加え、Favicon保存・旧クライアント維持・不正形式拒否・URL変更、クォータの直接リセット拒否・分/日上限・ユーザー分離・anon拒否を確認。

サイズ比較（ローカルビルド、環境設定差を含む）：初期JS gzip約76.55KBは据え置き。Dashboard別チャンク49.57→51.75KB。CSS 6.83KBは据え置き。サーバー用パーサーはブラウザーチャンクに含みません。

未確認：実Vercel Functionからの実サイト取得・実Authとクォータの通し操作、新SQLの実Supabase適用/アドバイザー/複数接続同時更新、実端末・スクリーンリーダー・フォーカス、320～1920px表示・コンソール。ブラウザー操作ホストが利用できないためスクリーンショット未取得。モック・PGliteは本番環境E2Eの代わりではありません。

## 承認後の適用順とロールバック

1. 管理者が本番バックアップと既存RPC本文・ACLを再確認。今回の追加SQLをレビューし、適用承認を得る。旧migration履歴の時刻差を理由に旧SQLを再適用しない。
2. **追加SQLだけ**をトランザクションで適用。favicon列・CHECK、RLS/ACL、privateスキーマ非公開、definer所有者・search_path・引数なし、quota wrapper権限、アドバイザーを確認。
3. 開発用DBまたは承認済みテストユーザーで認証・取得成功/失敗・クォータ・Favicon往復・旧UI互換を検証。Previewから本番へ無断で書き込まない。
4. mainマージ・本番リリースを別途承認し、対象コミットを確認してリリース。既存公開環境変数がFunction側にも設定されていることを担当者が確認。追加Secretキーは不要。
5. 不具合時は承認後に以前のアプリへ戻す。追加列・クォータ・データは削除しない。停止が必要なら承認後にpublicとprivateのconsume_metadata_quotaのauthenticated EXECUTEを取り消し、APIをfail closedにする。旧クライアントは追加フィールドを無視できるが、新しいfaviconを表示しない。

## 参考資料

- https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
- https://nodejs.org/api/http.html#httprequesturl-options-callback
- https://vercel.com/docs/functions/runtimes/node-js
- https://supabase.com/docs/reference/javascript/auth-getuser
- https://supabase.com/docs/guides/database/functions
