import z from 'zod';
export declare const placeOrderSchema: z.ZodObject<{
    cartItemIds: z.ZodArray<z.ZodString>;
    addressId: z.ZodString;
    paymentMethod: z.ZodEnum<{
        cod: "cod";
    }>;
}, z.core.$strip>;
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
