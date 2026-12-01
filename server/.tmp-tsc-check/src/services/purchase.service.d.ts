export type PlaceOrderParams = {
    userId: string;
    cartItemIds: string[];
    addressId: string;
    paymentMethod: string;
};
export type PlaceOrderItem = {
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    totalAmount: number;
    saleId: string;
    purchaseId: string;
};
export type PlaceOrderResult = {
    orderId: string;
    paymentMethod: string;
    addressId: string;
    itemCount: number;
    subtotal: number;
    shippingFee: number;
    total: number;
    currency: string;
    items: PlaceOrderItem[];
    placedAt: string;
};
export type PurchaseItem = {
    purchaseId: string;
    orderId: string | null;
    productId: string;
    productName: string;
    image: string;
    brand: string;
    condition: string;
    quantity: number;
    unitCost: number;
    totalCost: number;
    timestamp: string;
    isReviewed: boolean;
    seller: {
        userId: string;
        name: string;
    };
};
export declare const getPurchasesByUserId: (userId: string) => Promise<PurchaseItem[]>;
export declare const placeOrder: ({ userId, cartItemIds, addressId, paymentMethod, }: PlaceOrderParams) => Promise<PlaceOrderResult>;
