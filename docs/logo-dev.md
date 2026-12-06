# Logo.dev連携

## 状態と構成

最新main `50c19de` を起点に `feature/logo-dev-integration` で実装しました。同名の既存ブランチはありませんでした。Logo.devだけでブランドロゴを表示し、Faviconへフォールバックしません。既存Faviconが表示されない原因の調査・修正は行っていません。

| 変更ファイル | 内容 |
|---|---|
| `vite.config.ts` / `.env.example` | 登録済みLOGO_DEV_PUBLISHABLE_KEYを明示的に選択し、pk_公開キーだけをVite defineで公開 |
| `src/utils/logoDomain.ts` | ホスト抽出・内部名/IP除外・CDN URL生成・現URL/失敗状態の照合 |
| `api/logo-domain.ts` / `server/metadata/logoDomain.ts` | 公開DNSの確認だけを行う独立Function。DB・認証情報・サイトHTML・画像は扱わない |
| `src/utils/logoApproval.ts` | 同一ホストのDNS確認を重複抑止・短期キャッシュ |
| `src/components/BrandLogo.tsx` | 表示範囲に近づいたときの取得、入力時600ms待機、固定領域、遅延読み込み、失敗時汎用アイコン |
| `LinkCard` / `ManagementForms` | 保存済みリンクと新規/編集プレビューをURL由来のロゴ表示へ切り替え |
| `LogoAttribution` / `LandingPage` / `Sidebar` | 公開LPとアプリ内に可視クレジット |
| `server/metadata/extract.ts` | HTMLのサイト名・説明だけを維持し、Favicon探索・取得を削除 |
| `MetadataController` / `urlMetadata` / `dashboardActions` | Favicon取得結果を利用せず、既存保存データは維持 |
| `tests/*.test.mjs` | Logo.dev・DNSゲート・Favicon通信停止を検証。並列ViteテストのcacheDirをプロセス別に分離 |
| `vercel.json` | DNS確認Functionの最大5秒を指定 |

DB、マイグレーション、RLS、保存RPC、認証設定、課金設定は変更しません。新しいロゴURL・画像・キーをSupabase/LocalStorageへ保存しません。既存 `faviconDataUrl` とDBカラム、旧データの検証処理は残します。ロゴは保存済みURLからその都度導出するため、既存リンクにもデータ移行なしで適用されます。

## 公開キーとCDN

Vercelに登録済みの `LOGO_DEV_PUBLISHABLE_KEY` をビルド時に読みます。Viteは通常VITE_接頭辞だけを自動公開するため、envPrefixを広げず、この1項目だけを明示選択します。`pk_` 形式を検証し、未設定・プレースホルダー・`sk_`等では空文字にして汎用アイコンへ戻します。他の環境変数やSecret Keyは公開しません。

ローカルは同名を `.env.local` に管理者が設定してViteを再起動します。今回はローカルキーが未設定であることだけを確認し、値の取得・転記・環境変数変更はしていません。既存VercelキーのProduction/Preview適用先は勝手に変更しません。公開キーはブラウザーバンドルと画像URLに現れる前提です。

画像URLは `https://img.logo.dev/{hostname}?token=公開キー&size=128&format=png&fallback=404`。パス・クエリ・fragment・認証情報・ポートは送信しません。ロゴの128px取得はCSS表示サイズとは独立し、固定した既存のアイコン領域内でobject-fit:containを使います。画像のwidth/height・loading:lazy・decoding:asyncで配置を安定させ、キャッシュ無効化用の時刻や乱数は付けません。

CDNの404・401・429・通信/デコード失敗はonErrorで汎用リンクアイコンへ戻します。CDNのモノグラムを成功と誤認しないよう公式fallback=404を使います。URL変更でホストが変わると、以前のDNS承認と画像を直ちに不採用にします。古い非同期結果は採用しません。

画像のreferrerPolicyはorigin。Logo.devのAllowed domains制限と両立し、アプリのパス・クエリはRefererに含めません。Logo.devに送られる情報は対象ホスト名、公開キー、画像パラメーター、アプリのorigin、および通常のネットワーク情報（IP等）です。Supabaseトークンや入力したサイト名・説明を送りません。

## 内部URLを送らない仕組み

ブラウザーでHTTP/HTTPS・認証情報なしのURLを解析し、localhost、単一ラベル名、内部用/予約TLD（local/internal/lan/home/corp/test等）、IPv4/IPv6リテラルをすべて除外します。公開IPもブランドドメインではないためロゴ対象外です。

さらに、CDNへ渡す前に同一originの `/api/logo-domain?domain=ホスト名` を呼び、既存のSSRF用resolvePublicで全A/AAAA結果を確認します。非公開IP混在・名前解決失敗・2.5秒のタイムアウトは拒否し、Logo.devへの通信を開始しません。サイトHTMLや画像へのアクセスはなく、DBやSupabaseにも接続しません。

DNS確認は公開情報のbooleanだけを返す非認証APIです。インスタンスあたり120回/分・同時32件・キャッシュ512ホストまで。成功5分、失敗30秒。クライアントも同じホストの確認をまとめて短期キャッシュします。この制限は分散環境全体のDDoS/課金上限保証ではありません。split-horizonなど利用者側DNSとサーバー側DNSが異なる構成の全判別まではできません。疑わしい場合は取得を失敗させ汎用アイコンへ戻す設計です。

ロゴ本体はブラウザーからLogo.dev CDNへ直接要求します。画像プロキシ、スクリプト/クローラーによるCDN取得、画像の複製・保存、別ロゴサービス、旧Favicon取得への切り替えは実装しません。

## 通信・無料枠・利用条件

2026-12-06の公式情報を確認しました。Communityは月500,000 CDNリクエスト、ハード上限、毎分500/account・100/IP。商用の無料利用では公開ページの可視リンクが必要です。個人利用でも今回の指示に従いLPフッターに `Logos provided by Logo.dev` を置きます。アプリ内にも表示します。本番公開後のクレジットURL検証は管理者が行う手順で、今回は送信・設定変更しません。

CDN画像はブラウザーでの通常表示だけを行い、有料Brand/Search API・Secret Key・API creditsは使いません。Logo.devはロゴの権利を移転するサービスではないため、ブランドの識別用途だけに使い、提携・推奨を主張しません。料金・利用条件は変更され得るため継続確認してください。

表示付近のドメインごとに、自前のDNS確認（キャッシュ時は省略）＋CDN画像要求が増えます。同じホスト/128px/PNG/公開キーでURLが一定なのでブラウザー/CDNキャッシュを利用できます。請求上の実リクエスト数はキャッシュ動作と他アプリからの利用にも依存し、アプリだけで無料枠の残量は分かりません。実アカウントのプラン・残量・Allowed domainsは未確認です。追加契約・購入・自動アップグレード・課金設定変更は行っていません。

既存サイト情報APIはHTML1回だけになり、最大3候補のFavicon取得通信がなくなります。サイト名・説明のAuth/クォータ/SSRF制限は従来どおりです。

## 検証と未確認

- Lint・Build・全自動テスト60件：成功。CRUD・検索・dnd-kit・利用履歴・競合・移行テストを維持。
- GitHub/YouTube/Notion/Vercel/SupabaseのCDN URL生成、128px、fallback=404、ホストだけの送信を検証。
- 内部名/全IP/認証情報/未設定・Secretキー拒否、URL変更/失敗画像の不採用、DNS失敗時の停止・キャッシュ・上限、クレジット、旧Favicon保存維持と非表示を検証。
- 5ブランドの公開DNS承認とlocalhost/IP拒否は実ネットワークで確認。Logo.dev CDNへはスクリプト取得していません。
- サイト情報取得は、HTMLのicon宣言や/favicon.icoへ一切追加取得しないことをテスト。
- テスト用Viteの共有キャッシュ競合（EPERM）が一度発生したため、既存開発サーバーと並列テストをプロセス別cacheDirで分離。再実行は警告なく60件成功。
- ブラウザー操作ホストが利用できず、5ブランドの実画像・404/通信障害時の実DOM切り替え、入力プレビュー・URL変更の実操作、PC/スマートフォン・フォーカス・コンソール・スクリーンショットは未確認。ローカルキーも未設定です。URL生成/状態判定テストを実画像確認とは扱いません。
- CDNの利用条件がスクリプト取得を認めていないため、ブラウザー検証をサーバーやcurlによる画像取得で代替しません。

gzipサイズは初期JS 76.55→76.66KB、Dashboard別チャンク51.75→52.62KB、CSS6.83→6.85KB。追加パッケージなし。旧SQLを使うPGlite回帰テストも成功しており、マイグレーション・DBカラム・RLS/RPCのソース差分はありません。

ロールバックは承認後に前のアプリへ戻すだけで、DB変更や保存データ削除は不要です。ただし前のアプリへ戻すと旧Favicon取得が再開するため、今回の方針を維持したまま止める場合は公開キーを未設定にして再ビルドする方法を承認後に検討します。

## 公式資料

- https://www.logo.dev/docs/logo-images/introduction
- https://www.logo.dev/docs/logo-images/get
- https://www.logo.dev/docs/platform/api-keys
- https://www.logo.dev/docs/platform/attribution
- https://www.logo.dev/docs/platform/fair-use
- https://www.logo.dev/legal/terms （2026-10-29更新）
- https://www.logo.dev/pricing
