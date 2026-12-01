import { type Transporter } from 'nodemailer';
/** Lazily-created nodemailer transport backed by AWS SES (v2). */
export declare const getTransporter: () => Transporter;
