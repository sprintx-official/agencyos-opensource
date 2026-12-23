const WAIT_SECONDS = 25
const MAX_BACKOFF_MS = 60_000

function log(message) {
  process.stderr.write(`agencyos-mac-bridge: ${message}\n`)
}

export function createOrdersClient({ apiUrl, token, fetchImpl = fetch, sleep = defaultSleep }) {
  const headers = { authorization: `Bearer ${token}` }

  async function next(signal) {
    const res = await fetchImpl(
      `${apiUrl}/api/v1/computer-orders/next?waitSeconds=${WAIT_SECONDS}`,
      {
        headers,
        signal,
      },
    )
    if (res.status === 401 || res.status === 403) {
      const err = new Error('token rejected; create a new Mac add-on token in AgencyOS settings')
      err.fatal = true
      throw err
    }
    if (!res.ok) throw new Error(`orders request failed with ${res.status}`)
    const body = await res.json()
    return body.data ?? null
  }

  async function report(orderId, status, summary) {
    if (typeof orderId !== 'string' || !['done', 'failed'].includes(status) || !summary?.trim()) {
      return 'order_id, status (done or failed) and summary are required'
    }
    const res = await fetchImpl(
      `${apiUrl}/api/v1/computer-orders/${encodeURIComponent(orderId)}/result`,
      {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ status, result: summary.trim().slice(0, 20_000) }),
      },
    )
    if (res.ok) return 'reported'
    if (res.status === 404) return 'order not found'
    if (res.status === 409) return 'order was already finished or cancelled'
    return `report failed with ${res.status}`
  }

  async function pollForever(onOrder, signal) {
    let backoff = 1_000
    while (!signal.aborted) {
      try {
        const order = await next(signal)
        backoff = 1_000
        if (order) await onOrder(order)
      } catch (err) {
        if (signal.aborted) return
        if (err.fatal) {
          log(err.message)
          return
        }
        log(`${err.message}; retrying in ${Math.round(backoff / 1000)}s`)
        await sleep(backoff, signal)
        backoff = Math.min(backoff * 2, MAX_BACKOFF_MS)
      }
    }
  }

  return { next, report, pollForever }
}

function defaultSleep(ms, signal) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}
