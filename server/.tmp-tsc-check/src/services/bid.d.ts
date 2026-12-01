import { Prisma } from "@prisma/client";
export type BidOutcome = "leading" | "outbid" | "won" | "lost";
export type BidItemResponse = {
    id: string;
    productId: string;
    image: string;
    title: string;
    startingPrice: number;
    offerPrice: number;
    currency: string;
    isAuctionOpen: boolean;
    currentHighestBid: number | null;
    endedAt: string;
    outcome: BidOutcome;
};
export type BidGroupResponse = {
    shop: {
        userId: string;
        name: string;
    };
    items: BidItemResponse[];
};
export declare const getBidsByUserId: (userId: string) => Promise<BidGroupResponse[]>;
export declare const getBidById: (bidId: string, userId: string) => Promise<({
    auction: {
        owner: {
            name: string;
            userId: string;
        };
    } & {
        productId: string;
        userId: string;
        name: string;
        price: number;
        productCategory: string;
        brand: string;
        condition: string;
        status: import(".prisma/client").$Enums.AuctionStatus;
        description: string;
        paymentMethods: string[];
        meetupLocations: Prisma.JsonValue;
        shippingDetails: string | null;
        biddingEndsAt: Date;
        bidCount: number;
        revision: number;
        winningBidId: string | null;
        settledAt: Date | null;
    };
} & {
    bidId: string;
    userId: string;
    productId: string;
    offerPrice: number;
    currency: string;
    created_at: Date;
    updated_at: Date;
}) | null>;
export declare const addBid: ({ userId, productId, offerPrice, currency, }: {
    userId: string;
    productId: string;
    offerPrice: number;
    currency?: string;
}) => Promise<BidGroupResponse[]>;
export declare const updateBidOffer: ({ bidId, userId, offerPrice, }: {
    bidId: string;
    userId: string;
    offerPrice: number;
}) => Promise<BidGroupResponse[]>;
export declare const removeBid: (bidId: string, userId: string) => Promise<BidGroupResponse[]>;
