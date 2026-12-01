import { Request, Response } from 'express';
interface CookieOptions {
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: boolean | 'strict' | 'lax' | 'none';
    maxAge?: number;
}
export declare const cookies: {
    getOptions: () => CookieOptions;
    set: (res: Response, name: string, value: string, options?: Partial<CookieOptions>) => void;
    clear: (res: Response, name: string, options?: Partial<CookieOptions>) => void;
    get: (req: Request, name: string) => string | undefined;
};
export {};
