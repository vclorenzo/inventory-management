import z from "zod";
export declare const addBookmarkSchema: z.ZodObject<{
    itemId: z.ZodString;
    listingType: z.ZodEnum<{
        Auction: "Auction";
        Marketplace: "Marketplace";
    }>;
}, z.core.$strip>;
