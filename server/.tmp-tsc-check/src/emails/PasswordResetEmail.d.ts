export type PasswordResetEmailProps = {
    name: string;
    resetUrl: string;
    expiresInMinutes: number;
};
export default function PasswordResetEmail({ name, resetUrl, expiresInMinutes, }: PasswordResetEmailProps): import("react").JSX.Element;
