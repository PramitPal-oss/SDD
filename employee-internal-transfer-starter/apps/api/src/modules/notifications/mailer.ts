import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

export interface Mail { to: string; subject: string; text: string }
export interface Mailer { send(mail: Mail): Promise<void> }

// In the demonstration, mail goes to a local catcher (Mailpit) and never to a real mailbox.
const smtp = nodemailer.createTransport({
  host: env.SMTP_HOST, port: env.SMTP_PORT, secure: false, ignoreTLS: true,
  connectionTimeout: 3000, greetingTimeout: 3000, socketTimeout: 5000
});

let current: Mailer = {
  async send(mail) {
    await smtp.sendMail({ from: env.MAIL_FROM, to: mail.to, subject: mail.subject, text: mail.text });
  }
};

export const getMailer = (): Mailer => current;
export const setMailer = (mailer: Mailer): void => { current = mailer; };
