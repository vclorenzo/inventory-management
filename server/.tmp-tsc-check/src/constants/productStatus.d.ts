import { ProductStatus } from "@prisma/client";
export declare const PRODUCT_STATUS: {
    Available: "Available";
    Reserved: "Reserved";
    SoldOut: "SoldOut";
    Unlisted: "Unlisted";
};
export declare const MARKETPLACE_PRODUCT_STATUS: "Available";
export declare function isProductStatus(value: string): value is ProductStatus;
export declare function resolveProductStatus({ status, stockQuantity, }: {
    status?: string | null;
    stockQuantity: number;
}): ProductStatus;
export declare function isPurchasableProductStatus(status: string): boolean;
