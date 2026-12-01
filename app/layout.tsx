import type { Metadata, Viewport } from 'next'
import './globals.css'
import './typography.css'
import { OG_IMAGE, SITE_URL } from '@/lib/site'
import SessionProviderWrapper from '@/components/SessionProviderWrapper'
import KakaoInit from '@/components/KakaoInit'
import KakaoInAppRedirect from '@/components/KakaoInAppRedirect'

const DESCRIPTION = '태어난 정보로 나의 기질과 일·돈·관계를 읽어보는 사주보살. 네 안내자가 쉬운 말로 풀어드려요.'
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: '사주보살 — 나를 읽는 사주 풀이', template: '%s | 사주보살' },
  description: DESCRIPTION,
  keywords: ['사주', '사주팔자', '사주풀이', '일일운세', '오늘의 운세', '사주보살'],
  openGraph: {
    title: '사주보살 — 나를 읽는 사주 풀이',
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: '사주보살',
    locale: 'ko_KR',
    type: 'website',
    images: [OG_IMAGE],
  },
  twitter: { card: 'summary_large_image', title: '사주보살 — 나를 읽는 사주 풀이', description: DESCRIPTION, images: [OG_IMAGE.url] },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#141a24',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="palace-theme">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: '사주보살', url: SITE_URL, inLanguage: 'ko' }) }} />
        <KakaoInAppRedirect />
        <KakaoInit />
        <SessionProviderWrapper>
          {children}
        </SessionProviderWrapper>
      </body>
    </html>
  )
}
