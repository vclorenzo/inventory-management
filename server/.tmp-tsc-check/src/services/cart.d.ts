export type CartItemResponse = {
    id: string;
    image: string;
    title: string;
    unitPrice: number;
    quantity: number;
    stockLeft: number;
    currency: string;
};
export type CartGroupResponse = {
    shop: {
        name: string;
    };
    items: CartItemResponse[];
};
export declare const getCartByUserId: (userId: string) => Promise<CartGroupResponse[]>;
export declare const getCartItemById: (cartItemId: string, userId: string) => Promise<({
    product: {
        owner: {
            name: string;
            userId: string;
        };
    } & {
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
        meetupLocations: import("@prisma/client/runtime/library").JsonValue;
        shippingDetails: string | null;
        images: string[];
    };
} & {
    cartItemId: string;
    userId: string;
    productId: string;
    quantity: number;
    currency: string;
    created_at: Date;
    updated_at: Date;
}) | null>;
export declare const addCartItem: ({ userId, productId, quantity, currency, }: {
    userId: string;
    productId: string;
    quantity?: number;
    currency?: string;
}) => Promise<CartGroupResponse[]>;
export declare const updateCartItemQuantity: ({ cartItemId, userId, quantity, }: {
    cartItemId: string;
    userId: string;
    quantity: number;
}) => Promise<CartGroupResponse[]>;
export declare const removeCartItem: (cartItemId: string, userId: string) => Promise<CartGroupResponse[]>;
