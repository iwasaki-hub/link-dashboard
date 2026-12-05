# Link Dashboard

カテゴリー別にWebサイトを一覧表示する、React・TypeScript・Tailwind CSSのパーソナルダッシュボードです。カードは新しいタブで開きます。

## 開発

- `npm run dev`：開発サーバー
- `npm run lint`：ESLint
- `npm run build`：型チェックと本番ビルド

サンプルリンクは `src/data/links.ts`、データ型は `src/types/link.ts`、表示は `src/components/` に分けています。将来の保存処理はデータ取得部分に追加できます。保存・登録・編集・削除機能は未実装です。

リンク先は `src/utils/safeUrl.ts` でHTTP・HTTPSに限定し、認証情報を含むURLも拒否します。

GitHub Pagesへのデプロイ設定は未実施です。リポジトリ配下で公開する際はViteの `base` 設定を確認してください。

## 同じWi-Fiの端末から開く

`npm run dev` で起動し、表示される `Network` のURL（例: `http://192.168.1.10:5173/`）を、同じWi-Fiに接続した端末のブラウザーで開いてください。起動中のPCはそのまま稼働させておきます。

Windowsのファイアウォールで確認が表示された場合は、信頼できる自宅などのプライベートネットワークでNode.jsの通信を許可してください。接続できない場合は、Wi-Fiのゲストネットワークや端末間通信の制限も確認してください。

`npm run preview` も同じようにLAN内からアクセスできます。

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
