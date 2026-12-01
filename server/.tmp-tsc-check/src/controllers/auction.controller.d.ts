import { Request, Response } from "express";
export declare const getAuctionById: (req: Request, res: Response) => Promise<void>;
export declare const getAllAuctions: (req: Request, res: Response) => Promise<void>;
export declare const createAuction: (req: Request, res: Response) => Promise<void>;
export declare const updateAuction: (req: Request, res: Response) => Promise<void>;
export declare const deleteAuction: (req: Request, res: Response) => Promise<void>;
