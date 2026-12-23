import { logger } from './logger'

export interface LinkPreview {
  url: string
  title: string
  description: string
  image?: string
  siteName?: string
}

const URL_REGEX = /https?:\/\/[^\s<>"']+/gi

export function extractUrls(text: string): string[] {
  return (text.match(URL_REGEX) || []).slice(0, 3)
}

export async function fetchLinkPreview(url: string): Promise<LinkPreview | null> {
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AgencyOS-Bot/1.0' },
      redirect: 'follow',
    })
    clearTimeout(timeout)

    if (!res.ok) return null

    const contentType = res.headers.get('content-type') || ''
    if (!contentType.includes('text/html')) return null

    const html = await res.text()

    const getMetaContent = (property: string): string => {
      const patterns = [
        new RegExp(`<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i'),
        new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${property}["']`, 'i'),
        new RegExp(`<meta[^>]+name=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i'),
        new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${property}["']`, 'i'),
      ]
      for (const pattern of patterns) {
        const match = html.match(pattern)
        if (match?.[1]) return match[1].trim()
      }
      return ''
    }

    const title =
      getMetaContent('og:title') ||
      getMetaContent('twitter:title') ||
      (html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || '').trim()
    const description =
      getMetaContent('og:description') ||
      getMetaContent('twitter:description') ||
      getMetaContent('description')
    const image = getMetaContent('og:image') || getMetaContent('twitter:image')
    const siteName = getMetaContent('og:site_name')

    if (!title && !description) return null

    return {
      url,
      title: title.slice(0, 200),
      description: description.slice(0, 500),
      image: image || undefined,
      siteName: siteName || undefined,
    }
  } catch (err) {
    logger.debug({ url, err }, 'Failed to fetch link preview')
    return null
  }
}
