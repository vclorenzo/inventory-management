import z from 'zod';
export declare const createSellerReviewSchema: z.ZodObject<{
    userId: z.ZodString;
    reviewerId: z.ZodOptional<z.ZodString>;
    rating: z.ZodNumber;
    comment: z.ZodString;
    orderId: z.ZodNullable<z.ZodOptional<z.ZodString>>;
}, z.core.$strip>;
export declare const updateReviewSchema: z.ZodObject<{
    rating: z.ZodNumber;
    comment: z.ZodString;
}, z.core.$strip>;
export declare const createOrderReviewSchema: z.ZodObject<{
    sellerId: z.ZodString;
    orderId: z.ZodString;
    sellerRating: z.ZodNumber;
    sellerComment: z.ZodString;
    productReviews: z.ZodArray<z.ZodObject<{
        productId: z.ZodString;
        rating: z.ZodNumber;
        comment: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CreateOrderReviewInput = z.infer<typeof createOrderReviewSchema>;
