export interface PublicLinkFields {
  liveUrl: string | null
  appStoreUrl: string | null
  playStoreUrl: string | null
}

export function portfolioPublicLinks(row: PublicLinkFields) {
  return { liveUrl: row.liveUrl, appStoreUrl: row.appStoreUrl, playStoreUrl: row.playStoreUrl }
}
