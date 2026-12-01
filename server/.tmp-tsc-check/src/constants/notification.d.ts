export declare const NOTIFICATION_TYPE: {
    readonly OUTBID: "OUTBID";
    readonly AUCTION_ENDED: "AUCTION_ENDED";
    readonly MARKETPLACE_SOLD_OUT: "MARKETPLACE_SOLD_OUT";
    readonly MARKETPLACE_PRICE_DROP: "MARKETPLACE_PRICE_DROP";
};
export declare const NOTIFICATION_LISTING_TYPE: {
    readonly Auction: "Auction";
    readonly Marketplace: "Marketplace";
};
export type NotificationListingType = (typeof NOTIFICATION_LISTING_TYPE)[keyof typeof NOTIFICATION_LISTING_TYPE];
export type NotificationType = (typeof NOTIFICATION_TYPE)[keyof typeof NOTIFICATION_TYPE];
