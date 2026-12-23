import { Navigate, useLocation, useParams } from 'react-router'
import { getLegacyMeetingRedirectPath } from './meeting-video-navigation'

export function LegacyMeetingRedirect() {
  const { id = '' } = useParams()
  const location = useLocation()

  return <Navigate replace to={getLegacyMeetingRedirectPath(id, location.search)} />
}
