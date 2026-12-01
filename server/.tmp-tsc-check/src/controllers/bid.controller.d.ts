import { Request, Response } from "express";
export declare const getBids: (req: Request, res: Response) => Promise<void>;
export declare const addBid: (req: Request, res: Response) => Promise<void>;
export declare const updateBid: (req: Request, res: Response) => Promise<void>;
export declare const removeBid: (req: Request, res: Response) => Promise<void>;
