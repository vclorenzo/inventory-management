import { Prisma, PrismaClient } from '@prisma/client';
type SellerReviewInput = {
    userId: string;
    reviewerId: string;
    rating: number;
    comment: string;
    orderId?: string | null;
};
type OrderReviewInput = {
    reviewerId: string;
    sellerId: string;
    orderId: string;
    sellerRating: number;
    sellerComment: string;
    productReviews: Array<{
        productId: string;
        rating: number;
        comment?: string;
    }>;
};
type ReviewUpdatePayload = {
    rating: number;
    comment: string;
};
/** Average = sum of star ratings / total ratings received. */
export declare const averageRating: (ratings: number[]) => number | null;
export declare const recalculateProductRating: (productId: string, client?: Prisma.TransactionClient | PrismaClient) => Promise<{
    productId: string;
    userId: string;
    name: string;
    price: number;
    rating: number | null;
    productCategory: string;
    brand: string;
    condition: string;
    stockQuantity: number;
    status: import(".prisma/client").$Enums.ProductStatus;
    description: string;
    paymentMethods: string[];
    meetupLocations: Prisma.JsonValue;
    shippingDetails: string | null;
    images: string[];
}>;
export declare const getAllReviews: ({ sortOrder, page, limit, userId, }: {
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
    userId?: string;
}) => Promise<{
    reviews: {
        reviewId: string;
        userId: string;
        reviewerId: string;
        orderId: string | null;
        rating: number;
        comment: string;
        userName: string;
        reviewerName: string;
    }[];
    totalCount: number;
}>;
export declare const getReviewById: (reviewId: string) => Promise<{
    reviewId: string;
    userId: string;
    reviewerId: string;
    orderId: string | null;
    rating: number;
    comment: string;
    created_at: Date;
    updated_at: Date;
} | null>;
export declare const createReview: (data: SellerReviewInput) => Promise<{
    reviewId: string;
    userId: string;
    reviewerId: string;
    orderId: string | null;
    rating: number;
    comment: string;
    created_at: Date;
    updated_at: Date;
}>;
export declare const updateReview: (reviewId: string, data: ReviewUpdatePayload) => Promise<{
    reviewId: string;
    userId: string;
    reviewerId: string;
    orderId: string | null;
    rating: number;
    comment: string;
    created_at: Date;
    updated_at: Date;
}>;
export declare const deleteReview: (id: string) => Promise<{
    reviewId: string;
    userId: string;
    reviewerId: string;
    orderId: string | null;
    rating: number;
    comment: string;
    created_at: Date;
    updated_at: Date;
}>;
export declare const getProductReviews: ({ productId, sortOrder, page, limit, }: {
    productId: string;
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
}) => Promise<{
    reviews: {
        reviewId: string;
        productId: string;
        reviewerId: string;
        reviewerName: string;
        orderId: string | null;
        rating: number;
        comment: string;
        createdAt: string;
    }[];
    totalCount: number;
}>;
export declare const createOrderReview: (data: OrderReviewInput) => Promise<{
    sellerReview: {
        reviewId: string;
        userId: string;
        reviewerId: string;
        orderId: string | null;
        rating: number;
        comment: string;
        created_at: Date;
        updated_at: Date;
    };
    productReviews: {
        productReviewId: string;
        productId: string;
        reviewerId: string;
        orderId: string | null;
        rating: number;
        comment: string;
        created_at: Date;
        updated_at: Date;
    }[];
}>;
export declare const hasReviewedOrder: (reviewerId: string, sellerId: string, orderId: string) => Promise<boolean>;
export {};
