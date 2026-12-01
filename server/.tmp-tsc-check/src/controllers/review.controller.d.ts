import { Request, Response } from 'express';
export declare const getReviewById: (req: Request, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const getAllReviews: (req: Request, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const getProductReviews: (req: Request, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const createReview: (req: Request, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const createOrderReview: (req: Request, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const updateReview: (req: Request, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const deleteReview: (req: Request, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
