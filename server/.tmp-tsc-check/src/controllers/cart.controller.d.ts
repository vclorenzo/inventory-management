import { Request, Response } from "express";
export declare const getCart: (req: Request, res: Response) => Promise<void>;
export declare const addCartItem: (req: Request, res: Response) => Promise<void>;
export declare const updateCartItem: (req: Request, res: Response) => Promise<void>;
export declare const removeCartItem: (req: Request, res: Response) => Promise<void>;
