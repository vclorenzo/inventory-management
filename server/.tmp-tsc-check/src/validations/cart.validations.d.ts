import z from "zod";
export declare const addCartItemSchema: z.ZodObject<{
    productId: z.ZodString;
    quantity: z.ZodOptional<z.ZodNumber>;
    variation: z.ZodOptional<z.ZodString>;
    image: z.ZodOptional<z.ZodString>;
    badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
    currency: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const updateCartItemSchema: z.ZodObject<{
    quantity: z.ZodNumber;
}, z.core.$strip>;
export declare const cartItemIdSchema: z.ZodObject<{
    id: z.ZodString;
}, z.core.$strip>;
