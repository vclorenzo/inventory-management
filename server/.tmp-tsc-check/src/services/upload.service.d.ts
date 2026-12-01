import { ProductStatus } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { AppError } from "#error/AppError.ts";
export declare const PRODUCT_CSV_COLUMNS: readonly ["name", "productCategory", "brand", "condition", "price", "stockQuantity", "status", "description", "paymentMethods", "meetupLocations", "shippingDetails"];
type MeetupLocation = {
    name: string;
    address: string;
    mapLink: string;
};
type ParsedProduct = {
    name: string;
    productCategory: string;
    brand: string;
    condition: string;
    price: number;
    stockQuantity: number;
    status: ProductStatus;
    description: string;
    paymentMethods: string[];
    meetupLocations: MeetupLocation[];
    shippingDetails: string;
};
type ParsedCsvRow = {
    row: number;
    product: ParsedProduct;
};
export type CsvRowError = {
    row: number;
    message: string;
};
export declare class CsvValidationError extends AppError {
    errors: CsvRowError[];
    constructor(errors: CsvRowError[]);
}
export declare const csvUpload: (req: Request, res: Response, next: NextFunction) => void;
export declare function buildProductCsvTemplate(): string;
export declare function parseProductCsv(csv: string): {
    products: ParsedCsvRow[];
    errors: CsvRowError[];
};
export declare function bulkCreateProducts({ userId, csv, }: {
    userId: string;
    csv: string;
}): Promise<{
    createdCount: number;
    errors: CsvRowError[];
}>;
export {};
