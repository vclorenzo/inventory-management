import { AuctionStatus } from "@prisma/client";
export declare const AUCTION_STATUS: {
    Available: "Available";
    Unsold: "Unsold";
    SoldOut: "SoldOut";
    Unlisted: "Unlisted";
};
export declare const PUBLIC_AUCTION_STATUS: "Available";
export declare function isAuctionStatus(value: string): value is AuctionStatus;
export declare function resolveCreateAuctionStatus(status?: string | null): AuctionStatus;
export declare function resolveUpdatedAuctionStatus({ requestedStatus, existingStatus, biddingEndsAt, isRelisting, }: {
    requestedStatus?: string | null;
    existingStatus: AuctionStatus;
    biddingEndsAt: Date;
    isRelisting: boolean;
}): AuctionStatus;
