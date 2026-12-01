import { NextFunction, Request, Response } from "express";
export declare const getProfileById: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const updateProfile: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const createAddress: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const updateAddress: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const deleteAddress: (req: Request, res: Response, next: NextFunction) => Promise<void>;
