import { BookmarkListingType } from "@prisma/client";
export type BookmarkListingTypeValue = "Marketplace" | "Auction";
export type MarketplaceBookmark = {
    bookmarkId: string;
    bookmarkedAt: Date;
    listingType: BookmarkListingTypeValue;
    item: {
        productId: string;
        userId: string;
        name: string;
        productCategory: string;
        brand: string;
        condition: string;
        price: number;
        rating: number | null;
        stockQuantity: number;
        status: string;
        description: string;
        paymentMethods: string[];
        meetupLocations: unknown;
        shippingDetails: string | null;
    };
};
export type AuctionBookmark = {
    bookmarkId: string;
    bookmarkedAt: Date;
    listingType: BookmarkListingTypeValue;
    item: {
        productId: string;
        userId: string;
        name: string;
        productCategory: string;
        brand: string;
        condition: string;
        price: number;
        status: string;
        description: string;
        paymentMethods: string[];
        meetupLocations: unknown;
        shippingDetails: string | null;
        biddingEndsAt: Date;
        bidCount: number;
        revision: number;
        settledAt: Date | null;
        winningBidId: string | null;
        currentHighestBid: number | null;
        isOpen: boolean;
    };
};
export type BookmarkCollection = {
    marketplace: MarketplaceBookmark[];
    auctions: AuctionBookmark[];
};
export declare const addBookmark: ({ userId, itemId, listingType, }: {
    userId: string;
    itemId: string;
    listingType: BookmarkListingType;
}) => Promise<{
    bookmarkId: string;
    userId: string;
    itemId: string;
    listingType: import(".prisma/client").$Enums.BookmarkListingType;
    created_at: Date;
    updated_at: Date;
}>;
export declare const getBookmarksByUserId: (userId: string) => Promise<BookmarkCollection>;
export declare const removeBookmark: (bookmarkId: string, userId: string) => Promise<BookmarkCollection>;
