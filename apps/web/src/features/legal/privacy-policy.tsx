import type { ReactNode } from 'react'
import { AGENCY_NAME, SUPPORT_EMAIL } from '@/shared/lib/agency'

const contact = (
  <a className="text-accent underline" href={`mailto:${SUPPORT_EMAIL}`}>
    {SUPPORT_EMAIL}
  </a>
)

const sections = [
  {
    title: 'Information we process',
    body: 'This workspace processes account and profile details, assigned client and project information, tasks, documents, chat messages and attachments, notification preferences and diagnostic information needed to operate and secure the service.',
  },
  {
    title: 'How information is used',
    body: 'Information is used to authenticate authorized users, provide collaboration features, deliver notifications, protect accounts, troubleshoot errors and keep the service reliable.',
  },
  {
    title: 'Camera, photos, and microphone',
    body: 'Camera, photo and microphone access is requested only when a user chooses to attach media, join a call or record a voice note.',
  },
  {
    title: 'Sharing and service providers',
    body: 'Information may be processed by the infrastructure, storage, email, notification and AI providers that the operator of this workspace has configured. Access inside the workspace is limited by assigned roles, projects, channels and chat permissions.',
  },
  {
    title: 'Retention and deletion',
    body: (
      <>
        Information is retained while an account is active and as required for security, contractual
        and legal obligations. To request correction or deletion, email {contact}.
      </>
    ),
  },
  {
    title: 'Contact',
    body: <>For privacy questions or account-data requests, contact {contact}.</>,
  },
] satisfies { title: string; body: ReactNode }[]

export function PrivacyPolicy() {
  return (
    <main className="min-h-screen bg-surface text-ink px-5 py-12">
      <article className="max-w-3xl mx-auto bg-white border border-border rounded-xl p-6 md:p-10">
        <p className="text-xs uppercase tracking-wider text-muted">{AGENCY_NAME}</p>
        <h1 className="text-3xl mt-2">Privacy Policy</h1>
        <p className="mt-6 text-sm leading-6">
          This is a template. The organisation running this deployment must replace it with its own
          policy before giving users access.
        </p>
        <div className="mt-8 space-y-7">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-medium">{section.title}</h2>
              <p className="text-sm leading-6 text-muted mt-2">{section.body}</p>
            </section>
          ))}
        </div>
      </article>
    </main>
  )
}
