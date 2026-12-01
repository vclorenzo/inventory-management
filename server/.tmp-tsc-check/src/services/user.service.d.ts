import { Users } from "@prisma/client";
export declare const getAllUsers: ({ page, limit, }: {
    page?: number;
    limit?: number;
}) => Promise<{
    users: {
        userId: string;
        name: string;
        email: string;
        cognitoSub: string | null;
        passwordSetAt: Date | null;
        password: string;
        role: string;
        created_at: Date;
        updated_at: Date;
    }[];
    totalCount: number;
}>;
export declare const getUserById: (id: string) => Promise<{
    name: string;
    role: string;
    email: string;
    userId: string;
    created_at: Date;
} | null>;
/** The signed-in user's own record, plus whether a password has been set. */
export declare const getCurrentUser: (id: string) => Promise<{
    hasPassword: boolean;
    name: string;
    role: string;
    email: string;
    userId: string;
    created_at: Date;
} | null>;
export declare const updateUser: (id: string, data: Partial<Users>) => Promise<{
    userId: string;
    name: string;
    email: string;
    cognitoSub: string | null;
    passwordSetAt: Date | null;
    password: string;
    role: string;
    created_at: Date;
    updated_at: Date;
}>;
/**
 * Full account deletion: Cognito sign-in is removed first so a later sign-in
 * cannot recreate the row, then the local user is deleted. If Cognito was
 * already removed by a prior partial attempt, local deletion still proceeds.
 */
export declare const deleteUser: (id: string) => Promise<{
    userId: string;
    name: string;
    email: string;
    cognitoSub: string | null;
    passwordSetAt: Date | null;
    password: string;
    role: string;
    created_at: Date;
    updated_at: Date;
}>;
