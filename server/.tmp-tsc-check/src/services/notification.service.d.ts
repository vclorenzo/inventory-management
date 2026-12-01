import { type NotificationListingType, type NotificationType } from "#src/constants/notification.ts";
export type NotificationResponse = {
    notificationId: string;
    type: NotificationType;
    listingType: NotificationListingType;
    productId: string;
    /** First uploaded product image; null for auctions or when none exists. */
    image: string | null;
    title: string;
    message: string;
    metadata: Record<string, unknown>;
    readAt: string | null;
    createdAt: string;
};
export type NotificationListResponse = {
    notifications: NotificationResponse[];
    unreadCount: number;
};
export declare const getNotificationsByUserId: (userId: string) => Promise<NotificationListResponse>;
export declare const markNotificationRead: (notificationId: string, userId: string) => Promise<NotificationResponse | null>;
export declare const markAllNotificationsRead: (userId: string) => Promise<NotificationListResponse>;
export declare const notifyOutbid: ({ userId, productId, auctionName, currentHighestBid, }: {
    userId: string;
    productId: string;
    auctionName: string;
    currentHighestBid: number;
}) => Promise<NotificationResponse>;
export declare const notifyAuctionEnded: ({ productId, auctionName, recipientUserIds, winnerUserId, winningOfferPrice, }: {
    productId: string;
    auctionName: string;
    recipientUserIds: string[];
    winnerUserId: string | null;
    winningOfferPrice: number | null;
}) => Promise<void>;
export declare const notifyMarketplaceSoldOut: ({ productId, productName, excludeUserIds, }: {
    productId: string;
    productName: string;
    excludeUserIds?: string[];
}) => Promise<void>;
export declare const notifyMarketplacePriceDrop: ({ productId, productName, previousPrice, newPrice, excludeUserIds, }: {
    productId: string;
    productName: string;
    previousPrice: number;
    newPrice: number;
    excludeUserIds?: string[];
}) => Promise<void>;
