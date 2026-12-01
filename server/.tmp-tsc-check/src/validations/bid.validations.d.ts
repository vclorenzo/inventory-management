import z from "zod";
export declare const addBidSchema: z.ZodObject<{
    productId: z.ZodString;
    offerPrice: z.ZodNumber;
    currency: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const updateBidSchema: z.ZodObject<{
    offerPrice: z.ZodNumber;
}, z.core.$strip>;
export declare const bidIdSchema: z.ZodObject<{
    id: z.ZodString;
}, z.core.$strip>;
