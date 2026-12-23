import nodemailer from 'nodemailer'
import { logger } from './logger'

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
})

interface EmailOptions {
  to: string
  subject: string
  html: string
}

export async function sendEmail(options: EmailOptions): Promise<void> {
  logger.debug({ to: options.to, subject: options.subject }, 'sending email')

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    ...options,
  })
}

export async function sendInviteEmail(email: string, token: string, role: string): Promise<void> {
  const url = `${process.env.FRONTEND_URL}/accept-invite?token=${token}`
  await sendEmail({
    to: email,
    subject: 'You have been invited to AgencyOS',
    html: `
      <h2>Welcome to AgencyOS</h2>
      <p>You've been invited to join as a <strong>${role}</strong>.</p>
      <p><a href="${url}">Click here to set up your account</a></p>
      <p>This link expires in 72 hours.</p>
    `,
  })
}

export async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  const url = `${process.env.FRONTEND_URL}/reset-password?token=${token}`
  await sendEmail({
    to: email,
    subject: 'Reset your AgencyOS password',
    html: `
      <h2>Password Reset</h2>
      <p><a href="${url}">Click here to reset your password</a></p>
      <p>This link expires in 1 hour. If you didn't request this, ignore this email.</p>
    `,
  })
}
