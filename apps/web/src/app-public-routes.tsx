import { Route } from 'react-router'
import { PublicOnlyRoute } from './app-route-guards'
import {
  Login,
  ForgotPassword,
  AcceptInvite,
  ResetPassword,
  PublicDoc,
  PublicFile,
  OAuthConsent,
} from './lazy-pages'
import { PrivacyPolicy } from './features/legal/privacy-policy'

export function publicRoutes() {
  return (
    <>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/accept-invite" element={<AcceptInvite />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>
      <Route path="/docs/public/:slug" element={<PublicDoc />} />
      <Route path="/files/public/:slug" element={<PublicFile />} />
      <Route path="/oauth/consent" element={<OAuthConsent />} />
      <Route path="/privacy" element={<PrivacyPolicy />} />
    </>
  )
}
