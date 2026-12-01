import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '사주보살', short_name: '사주보살', description: '나를 읽는 사주 풀이', lang: 'ko', start_url: '/', display: 'standalone',
    background_color: '#141a24', theme_color: '#141a24',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
  }
}
