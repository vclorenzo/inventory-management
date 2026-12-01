import { Request, Response } from "express";
export declare const presignProductImages: (req: Request, res: Response) => Promise<void>;
export declare const downloadProductTemplate: (_req: Request, res: Response) => void;
export declare const bulkCreateProducts: (req: Request, res: Response) => Promise<void>;
