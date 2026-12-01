import jwt from 'jsonwebtoken';
export declare const jwtToken: {
    sign: (payload: any) => string;
    verify: (token: string) => string | jwt.JwtPayload;
};
