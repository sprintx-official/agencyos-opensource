// Postgres BIGINT counters (msgSeq, serverSeq) are small, so serialize as number to match the socket wire shape
;(BigInt.prototype as unknown as { toJSON: () => number }).toJSON = function (this: bigint) {
  return Number(this)
}

export {}
