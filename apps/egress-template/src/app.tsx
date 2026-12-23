import { useRecordingRoom } from './lib/use-recording-room'
import { RecordingStage } from './components/recording-stage'
import { RecordingAudio } from './components/recording-audio'

export default function App() {
  const { room, participants, activeSpeakerId, screenShareIdentity, mediaEpoch, error } =
    useRecordingRoom()

  if (error) {
    return (
      <div className="flex h-full items-center justify-center bg-[#18181b] text-sm text-red-400">
        {error}
      </div>
    )
  }

  return (
    <>
      <RecordingStage
        room={room}
        participants={participants}
        activeSpeakerId={activeSpeakerId}
        screenShareIdentity={screenShareIdentity}
        mediaEpoch={mediaEpoch}
      />
      <RecordingAudio room={room} mediaEpoch={mediaEpoch} />
    </>
  )
}
