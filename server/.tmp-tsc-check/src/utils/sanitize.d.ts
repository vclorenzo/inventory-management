import { CreateSigninInput, CreateSignupInput } from '#types/user.types.ts';
export declare const sanitizeSignupInput: (input: CreateSignupInput) => {
    name: string;
    email: string;
    password: string;
    role: "user" | "admin" | "guest";
};
export declare const sanitizeSigninInput: (input: CreateSigninInput) => {
    email: string;
    password: string;
};
