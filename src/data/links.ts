import type { LinkCategory, LinkDraft } from '../types/link'

export const categories: (Omit<LinkCategory, 'links'> & { links: LinkDraft[] })[] = [
  {
    id: 'everyday', name: '毎日のツール', description: '考える、書く、整理する。',
    links: [
      { id: 'notion', name: 'Notion', url: 'https://www.notion.so/', description: 'ノートとアイデアをひとまとめに。' },
      { id: 'gmail', name: 'Gmail', url: 'https://mail.google.com/', description: 'メールを確認して、一日をスタート。' },
      { id: 'calendar', name: 'Google Calendar', url: 'https://calendar.google.com/', description: '今日の予定と、これからの計画。' },
    ],
  },
  {
    id: 'development', name: '開発', description: 'つくる時間を、もっとスムーズに。',
    links: [
      { id: 'github', name: 'GitHub', url: 'https://github.com/', description: 'コードとプロジェクトのホーム。' },
      { id: 'mdn', name: 'MDN Web Docs', url: 'https://developer.mozilla.org/ja/', description: 'Webの技術を調べるリファレンス。' },
      { id: 'tailwind', name: 'Tailwind CSS', url: 'https://tailwindcss.com/docs/', description: 'スタイリングのヒントとドキュメント。' },
    ],
  },
  {
    id: 'inspiration', name: 'デザインと学び', description: '新しい視点と、次のアイデア。',
    links: [
      { id: 'figma', name: 'Figma', url: 'https://www.figma.com/', description: 'アイデアをかたちにするデザインツール。' },
      { id: 'zenn', name: 'Zenn', url: 'https://zenn.dev/', description: '開発の知識と経験に出会う。' },
      { id: 'wikipedia', name: 'Wikipedia', url: 'https://ja.wikipedia.org/', description: '気になったことを、もう少し深く。' },
    ],
  },
]
