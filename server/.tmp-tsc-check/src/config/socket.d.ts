import { Server as HttpServer } from "http";
import { Server } from "socket.io";
export declare const SOCKET_EVENTS: {
    readonly JOIN_AUCTION: "joinAuction";
    readonly LEAVE_AUCTION: "leaveAuction";
    readonly AUCTION_BID_UPDATE: "auction:bidUpdate";
    readonly NOTIFICATION_CREATED: "notification:created";
};
export type AuctionBidUpdatePayload = {
    productId: string;
    bidCount: number;
    currentHighestBid: number | null;
    revision: number;
};
export declare const initSocket: (httpServer: HttpServer, corsOrigins: string[]) => Server<import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, any>;
export declare const emitAuctionBidUpdate: (payload: AuctionBidUpdatePayload) => void;
export declare const emitUserNotification: (userId: string, payload: unknown) => void;
