function installAgencyosMeetLayout() {
  if (window.agencyosMeetLayout) {
    window.agencyosMeetLayout.update()
    return
  }
  const style = document.createElement('style')
  style.id = 'agencyos-native-tile-layout'
  document.head.appendChild(style)
  const markAncestors = (tile) => {
    for (
      let parent = tile.parentElement;
      parent && parent !== document.body;
      parent = parent.parentElement
    ) {
      if (parent.hasAttribute('data-participant-id')) break
      parent.setAttribute('data-agencyos-tile-ancestor', '')
    }
    for (const video of tile.querySelectorAll('video')) {
      for (
        let parent = video.parentElement;
        parent && parent !== tile;
        parent = parent.parentElement
      ) {
        parent.setAttribute('data-agencyos-video-fill', '')
      }
    }
  }
  const clearMarkers = () => {
    document
      .querySelectorAll(
        '[data-agencyos-capture-tile], [data-agencyos-tile-ancestor], [data-agencyos-video-fill]',
      )
      .forEach((element) => {
        for (const name of [
          'data-agencyos-capture-tile',
          'data-agencyos-tile-ancestor',
          'data-agencyos-video-fill',
        ])
          element.removeAttribute(name)
      })
  }
  const update = () => {
    clearMarkers()
    const tiles = Array.from(document.querySelectorAll('[data-participant-id]')).filter(
      (tile) =>
        !tile.parentElement.closest('[data-participant-id]') &&
        tile.getBoundingClientRect().width > 0,
    )
    if (!tiles.length) {
      style.textContent = ''
      return
    }
    const width = window.initialData.videoFrameWidth
    const height = window.initialData.videoFrameHeight
    const gap = 12
    const shares = tiles.filter(
      (tile) =>
        window.userManager?.getUserByDeviceId?.(tile.getAttribute('data-participant-id'))
          ?.parentDeviceId,
    )
    const cameras = tiles.filter((tile) => !shares.includes(tile))
    const ordered = shares.length ? [...shares, ...cameras] : tiles
    const shareWidth = cameras.length ? width * 0.75 : width
    const columns = Math.min(tiles.length, Math.ceil(Math.sqrt((tiles.length * width) / height)))
    const rows = Math.ceil(tiles.length / columns)
    const rects = ordered.map((tile, index) => {
      if (shares.length && index < shares.length) {
        return [
          10,
          10 + (index * (height + gap)) / shares.length,
          shareWidth,
          (height - gap * (shares.length - 1)) / shares.length,
        ]
      }
      if (shares.length) {
        const row = index - shares.length
        return [
          10 + shareWidth + gap,
          10 + (row * (height + gap)) / cameras.length,
          width - shareWidth - gap,
          (height - gap * (cameras.length - 1)) / cameras.length,
        ]
      }
      const tileWidth = (width - gap * (columns - 1)) / columns
      const tileHeight = (height - gap * (rows - 1)) / rows
      return [
        10 + (index % columns) * (tileWidth + gap),
        10 + Math.floor(index / columns) * (tileHeight + gap),
        tileWidth,
        tileHeight,
      ]
    })
    const rules = ordered.map((tile, index) => {
      tile.setAttribute('data-agencyos-capture-tile', String(index))
      markAncestors(tile)
      const [left, top, width, height] = rects[index]
      return `[data-agencyos-capture-tile="${index}"] {
        left:${left}px !important;top:${top}px !important;width:${width}px !important;height:${height}px !important;
      }`
    })
    const css = `
      [data-agencyos-tile-ancestor] { overflow:visible !important;contain:none !important;transform:none !important; }
      [data-agencyos-capture-tile] {
        position:fixed !important;inset:auto;
        margin:0 !important;min-width:0 !important;min-height:0 !important;
        max-width:none !important;max-height:none !important;box-sizing:border-box !important;
        overflow:hidden !important;border-radius:12px;background:#1a1a1a;z-index:100;
      }
      [data-agencyos-video-fill] {
        position:absolute !important;inset:0 !important;width:100% !important;height:100% !important;
        max-width:none !important;max-height:none !important;transform:none !important;
      }
      [data-agencyos-capture-tile] video {
        position:absolute !important;inset:0 !important;width:100% !important;height:100% !important;
        object-fit:contain !important;transform:none !important;
      }
      ${rules.join('\n')}`
    if (style.textContent !== css) style.textContent = css
  }
  const observer = new MutationObserver(update)
  observer.observe(document.body, { childList: true, subtree: true })
  const timer = setInterval(update, 1000)
  window.agencyosMeetLayout = {
    update,
    stop() {
      observer.disconnect()
      clearInterval(timer)
      style.remove()
      clearMarkers()
      delete window.agencyosMeetLayout
    },
  }
  update()
}
