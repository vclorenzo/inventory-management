import type { ReactElement } from 'react';
import type { Attachment } from 'nodemailer/lib/mailer/index.js';
export type SendEmailOptions = {
    to: string | string[];
    subject: string;
    template: ReactElement;
    from?: string;
    replyTo?: string;
    cc?: string | string[];
    bcc?: string | string[];
    attachments?: Attachment[];
};
export type SendEmailResult = {
    messageId: string;
    accepted: string[];
    rejected: string[];
};
/**
 * Renders a React Email template (HTML + plain text) and sends it through SES.
 */
export declare const sendEmail: ({ to, subject, template, from, replyTo, cc, bcc, attachments, }: SendEmailOptions) => Promise<SendEmailResult>;
export declare const sendWelcomeEmail: (to: string, name: string) => Promise<SendEmailResult>;
export declare const sendPasswordResetEmail: (to: string, name: string, resetUrl: string, expiresInMinutes?: number) => Promise<SendEmailResult>;
