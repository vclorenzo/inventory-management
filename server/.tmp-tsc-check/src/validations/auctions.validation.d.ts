import z from "zod";
export declare const createAuctionSchema: z.ZodObject<{
    name: z.ZodString;
    productCategory: z.ZodString;
    brand: z.ZodString;
    condition: z.ZodString;
    price: z.ZodNumber;
    status: z.ZodOptional<z.ZodEnum<{
        Available: "Available";
        Unsold: "Unsold";
        SoldOut: "SoldOut";
        Unlisted: "Unlisted";
    }>>;
    description: z.ZodString;
    paymentMethods: z.ZodOptional<z.ZodArray<z.ZodString>>;
    meetupLocations: z.ZodOptional<z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        address: z.ZodString;
        mapLink: z.ZodString;
    }, z.core.$strip>>>;
    shippingDetails: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    biddingEndsAt: z.ZodCoercedDate<unknown>;
}, z.core.$strip>;
export declare const updateAuctionSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    productCategory: z.ZodOptional<z.ZodString>;
    brand: z.ZodOptional<z.ZodString>;
    condition: z.ZodOptional<z.ZodString>;
    price: z.ZodOptional<z.ZodNumber>;
    status: z.ZodOptional<z.ZodEnum<{
        Available: "Available";
        Unsold: "Unsold";
        SoldOut: "SoldOut";
        Unlisted: "Unlisted";
    }>>;
    description: z.ZodOptional<z.ZodString>;
    paymentMethods: z.ZodOptional<z.ZodArray<z.ZodString>>;
    meetupLocations: z.ZodOptional<z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        address: z.ZodString;
        mapLink: z.ZodString;
    }, z.core.$strip>>>;
    shippingDetails: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    biddingEndsAt: z.ZodOptional<z.ZodCoercedDate<unknown>>;
}, z.core.$strip>;
