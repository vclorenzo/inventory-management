import z from "zod";
export declare const productIdSchema: z.ZodObject<{
    productId: z.ZodString;
}, z.core.$strip>;
export declare const presignProductImagesSchema: z.ZodObject<{
    files: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        type: z.ZodString;
        size: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>;
export declare const createProductSchema: z.ZodObject<{
    name: z.ZodString;
    price: z.ZodNumber;
    rating: z.ZodOptional<z.ZodNumber>;
    stockQuantity: z.ZodNumber;
    status: z.ZodOptional<z.ZodEnum<{
        Available: "Available";
        Reserved: "Reserved";
        SoldOut: "SoldOut";
        Unlisted: "Unlisted";
    }>>;
}, z.core.$strip>;
export declare const updateProductSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    price: z.ZodOptional<z.ZodNumber>;
    rating: z.ZodOptional<z.ZodNumber>;
    stockQuantity: z.ZodOptional<z.ZodNumber>;
    status: z.ZodOptional<z.ZodEnum<{
        Available: "Available";
        Reserved: "Reserved";
        SoldOut: "SoldOut";
        Unlisted: "Unlisted";
    }>>;
}, z.core.$strip>;
