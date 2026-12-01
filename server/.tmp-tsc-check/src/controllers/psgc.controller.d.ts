import type { NextFunction, Request, Response } from "express";
export declare const getRegions: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const getProvincesByRegion: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const getCitiesByRegion: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const getCitiesByProvince: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const getBarangaysByCity: (req: Request, res: Response, next: NextFunction) => Promise<void>;
