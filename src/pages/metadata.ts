import type { Page } from './navigation'
export const siteDescription = 'お気に入りのサイトを整理して、どの端末からでも、すぐにアクセス。カテゴリー、並び替え、利用履歴で、いつものリンクをもっと身近に。'
export function updateMetadata(page: Page) {
  const title = page === '/' ? 'Link Dashboard — 大切なリンクを、ひとつに。' : page === '/login' ? 'ログイン | Link Dashboard' : page === '/dashboard' ? 'ダッシュボード | Link Dashboard' : 'ページが見つかりません | Link Dashboard'
  document.title = title
  document.querySelector('meta[name="description"]')?.setAttribute('content', page === '/' ? siteDescription : page === '/login' ? '管理者登録済みのアカウントでLink Dashboardへログイン。端末内データは確認なしにアップロードしません。' : 'Link Dashboardのワークスペース。')
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', title)
  document.querySelector('meta[name="robots"]')?.setAttribute('content', page === '/' ? 'index,follow' : 'noindex,nofollow')
}
