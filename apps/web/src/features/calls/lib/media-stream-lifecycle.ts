type TrackLike = Pick<MediaStreamTrack, 'stop'>
type StreamLike = { getTracks(): TrackLike[] }

export function stopMediaStream(stream: StreamLike | null | undefined): void {
  stream?.getTracks().forEach((track) => track.stop())
}

export function settleCapturedMediaStream<T extends StreamLike>(
  stream: T,
  active: boolean,
  setStream: (stream: T) => void,
): T | null {
  if (!active) {
    stopMediaStream(stream)
    return null
  }

  setStream(stream)
  return stream
}
