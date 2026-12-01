import { Request, Response } from "express";
export declare const getBookmarks: (req: Request, res: Response) => Promise<void>;
export declare const createBookmark: (req: Request, res: Response) => Promise<void>;
export declare const deleteBookmark: (req: Request, res: Response) => Promise<void>;
