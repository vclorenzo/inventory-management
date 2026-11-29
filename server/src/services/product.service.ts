import {
  MARKETPLACE_PRODUCT_STATUS,
  PRODUCT_STATUS,
  resolveProductStatus,
} from "#src/constants/productStatus.ts";
import { AppError } from "#error/AppError.ts";
import { assertOwnedProductImageUrls } from "#utils/s3.ts";
import logger from "#config/logger.ts";
import {
  notifyMarketplacePriceDrop,
  notifyMarketplaceSoldOut,
} from "#services/notification.service.ts";
import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const getAllProducts = async ({
  search,
  userId,
  excludeUserId,
  category,
  brand,
  condition,
  status,
  minPrice,
  maxPrice,
  minRating,
  maxRating,
  minStock,
  maxStock,
  sortBy = "relevance",
  sortOrder = "desc",
  page = 1,
  limit,
  marketplace = false,
}: {
  search?: string;
  userId?: string;
  excludeUserId?: string;
  category?: string[];
  brand?: string[];
  condition?: string[];
  status?: string[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  maxRating?: number;
  minStock?: number;
  maxStock?: number;
  sortBy?: "relevance" | "name" | "price" | "rating" | "stockQuantity";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
  marketplace?: boolean;
} = {}) => {
  try {
    const whereParts: Prisma.Sql[] = [Prisma.sql`1=1`];
    const normalizedSearch = search?.trim();
    const hasSearch = Boolean(normalizedSearch);
    const safeSortOrder =
      sortOrder?.toLowerCase() === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;

    if (userId?.trim()) {
      whereParts.push(Prisma.sql`p."userId" = ${userId.trim()}`);
    }

    if (excludeUserId?.trim()) {
      whereParts.push(Prisma.sql`p."userId" <> ${excludeUserId.trim()}`);
    }

    if (category?.length) {
      whereParts.push(
        Prisma.sql`p."productCategory" IN (${Prisma.join(category)})`,
      );
    }

    if (brand?.length) {
      whereParts.push(Prisma.sql`p."brand" IN (${Prisma.join(brand)})`);
    }

    if (condition?.length) {
      whereParts.push(Prisma.sql`p."condition" IN (${Prisma.join(condition)})`);
    }

    if (marketplace) {
      whereParts.push(
        Prisma.sql`p."status" = CAST(${MARKETPLACE_PRODUCT_STATUS} AS "ProductStatus")`,
      );
    } else if (status?.length) {
      whereParts.push(Prisma.sql`p."status"::text IN (${Prisma.join(status)})`);
    }

    if (typeof minPrice === "number") {
      whereParts.push(Prisma.sql`p."price" >= ${minPrice}`);
    }

    if (typeof maxPrice === "number") {
      whereParts.push(Prisma.sql`p."price" <= ${maxPrice}`);
    }

    if (typeof minRating === "number") {
      whereParts.push(Prisma.sql`COALESCE(p."rating", 0) >= ${minRating}`);
    }

    if (typeof maxRating === "number") {
      whereParts.push(Prisma.sql`COALESCE(p."rating", 0) <= ${maxRating}`);
    }

    if (typeof minStock === "number") {
      whereParts.push(Prisma.sql`p."stockQuantity" >= ${minStock}`);
    }

    if (typeof maxStock === "number") {
      whereParts.push(Prisma.sql`p."stockQuantity" <= ${maxStock}`);
    }

    if (hasSearch) {
      const likeTerm = `%${normalizedSearch}%`;
      whereParts.push(Prisma.sql`
        (
          to_tsvector(
            'simple',
            concat_ws(
              ' ',
              p."name",
              p."description",
              p."brand",
              p."productCategory"
            )
          ) @@ plainto_tsquery('simple', ${normalizedSearch})
          OR p."name" ILIKE ${likeTerm}
          OR p."description" ILIKE ${likeTerm}
          OR p."brand" ILIKE ${likeTerm}
          OR p."productCategory" ILIKE ${likeTerm}
        )
      `);
    }

    const whereSql = Prisma.sql`${Prisma.join(whereParts, " AND ")}`;

    let orderBySql = Prisma.sql`p."name" ASC`;
    if (sortBy === "price") {
      orderBySql = Prisma.sql`p."price" ${safeSortOrder}, p."name" ASC`;
    } else if (sortBy === "rating") {
      orderBySql = Prisma.sql`COALESCE(p."rating", 0) ${safeSortOrder}, p."name" ASC`;
    } else if (sortBy === "stockQuantity") {
      orderBySql = Prisma.sql`p."stockQuantity" ${safeSortOrder}, p."name" ASC`;
    } else if (sortBy === "name") {
      orderBySql = Prisma.sql`p."name" ${safeSortOrder}`;
    } else if (hasSearch) {
      orderBySql = Prisma.sql`
        ts_rank(
          to_tsvector(
            'simple',
            concat_ws(
              ' ',
              p."name",
              p."description",
              p."brand",
              p."productCategory"
            )
          ),
          plainto_tsquery('simple', ${normalizedSearch})
        ) DESC,
        p."name" ASC
      `;
    }

    const paginationSql =
      limit !== undefined
        ? Prisma.sql`LIMIT ${limit} OFFSET ${(page - 1) * limit}`
        : Prisma.empty;

    const [countRows, products] = await prisma.$transaction([
      prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*)::bigint AS count
        FROM "Products" p
        WHERE ${whereSql}
      `,
      prisma.$queryRaw<
        (Prisma.ProductsGetPayload<object> & { userName: string })[]
      >`
        SELECT p.*
        FROM "Products" p
        INNER JOIN "Users" u ON p."userId" = u."userId"
        WHERE ${whereSql}
        ORDER BY ${orderBySql}
        ${paginationSql}
      `,
    ]);

    const totalCount = Number(countRows[0]?.count ?? BigInt(0));
    return { products, totalCount };
  } catch (error) {
    throw error;
  }
};

export const getProductById = async (
  id: string,
  { listedOnly = false }: { listedOnly?: boolean } = {},
) => {
  try {
    const product = await prisma.products.findFirst({
      where: {
        productId: id,
        ...(listedOnly ? { status: MARKETPLACE_PRODUCT_STATUS } : {}),
      },
      include: {
        productReviews: {
          select: { rating: true },
        },
      },
    });

    if (!product) return null;

    const ratings = product.productReviews.map((review) => review.rating);
    const reviewCount = ratings.length;
    const rating =
      reviewCount === 0
        ? null
        : ratings.reduce((sum, value) => sum + value, 0) / reviewCount;

    const { productReviews: _productReviews, ...productData } = product;

    return {
      ...productData,
      rating,
      reviewCount,
    };
  } catch (error) {
    throw error;
  }
};

export const createProduct = async ({
  name,
  userId,
  productCategory,
  brand,
  condition,
  price,
  rating,
  stockQuantity,
  status,
  description,
  paymentMethods = [],
  meetupLocations = [],
  shippingDetails,
  images,
}: {
  name: string;
  userId: string;
  productCategory: string;
  brand: string;
  condition: string;
  price: number;
  rating: number;
  stockQuantity: number;
  status?: string;
  description: string;
  paymentMethods?: string[];
  meetupLocations?: Prisma.InputJsonValue;
  shippingDetails?: string | null;
  images?: string[];
}) => {
  try {
    const productImages =
      images === undefined ? [] : assertOwnedProductImageUrls(images, userId);

    return await prisma.products.create({
      data: {
        name,
        userId,
        productCategory,
        brand,
        condition,
        price,
        rating,
        stockQuantity,
        status: resolveProductStatus({
          status,
          stockQuantity,
        }),
        description,
        paymentMethods,
        meetupLocations,
        shippingDetails,
        images: productImages,
      },
    });
  } catch (error) {
    throw error;
  }
};

type ProductUpdatePayload = {
  name?: string;
  productCategory?: string;
  brand?: string;
  condition?: string;
  description?: string;
  price?: number;
  rating?: number | null;
  stockQuantity?: number;
  status?: string;
  paymentMethods?: string[];
  meetupLocations?: Prisma.InputJsonValue;
  shippingDetails?: string | null;
  images?: string[];
};

export const updateProduct = async (id: string, data: ProductUpdatePayload) => {
  try {
    const { predecessor, successor } = await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`
          SELECT "productId" FROM "Products"
          WHERE "productId" = ${id}
          FOR UPDATE
        `;

        const lockedProduct = await tx.products.findUnique({
          where: { productId: id },
        });
        if (!lockedProduct) {
          throw new AppError("Product does not exist", 404);
        }

        const shouldWriteStatus =
          data.stockQuantity !== undefined || data.status !== undefined;

        const updateData: Prisma.ProductsUpdateInput = {
          name: data.name,
          productCategory: data.productCategory,
          brand: data.brand,
          condition: data.condition,
          description: data.description,
          price: data.price,
          rating: data.rating,
          stockQuantity: data.stockQuantity,
          paymentMethods: data.paymentMethods,
          meetupLocations: data.meetupLocations,
          shippingDetails: data.shippingDetails,
        };

        if (data.images !== undefined) {
          updateData.images = assertOwnedProductImageUrls(
            data.images,
            lockedProduct.userId,
          );
        }

        if (shouldWriteStatus) {
          updateData.status = resolveProductStatus({
            status: data.status ?? lockedProduct.status,
            stockQuantity:
              data.stockQuantity ?? lockedProduct.stockQuantity,
          });
        }

        const updatedProduct = await tx.products.update({
          where: { productId: id },
          data: updateData,
        });

        return {
          predecessor: lockedProduct,
          successor: updatedProduct,
        };
      },
    );

    publishMarketplaceProductNotifications(predecessor, successor);
    return successor;
  } catch (error) {
    throw error;
  }
};

const publishMarketplaceProductNotifications = (
  existingProduct: {
    productId: string;
    userId: string;
    name: string;
    price: number;
    status: string;
  },
  updatedProduct: {
    productId: string;
    name: string;
    price: number;
    status: string;
  },
) => {
  const excludeUserIds = [existingProduct.userId];

  if (updatedProduct.price < existingProduct.price) {
    notifyMarketplacePriceDrop({
      productId: updatedProduct.productId,
      productName: updatedProduct.name,
      previousPrice: existingProduct.price,
      newPrice: updatedProduct.price,
      excludeUserIds,
    }).catch((error) => {
      logger.error("Failed to notify marketplace price drop", error);
    });
  }

  if (
    existingProduct.status !== PRODUCT_STATUS.SoldOut &&
    updatedProduct.status === PRODUCT_STATUS.SoldOut
  ) {
    notifyMarketplaceSoldOut({
      productId: updatedProduct.productId,
      productName: updatedProduct.name,
      excludeUserIds,
    }).catch((error) => {
      logger.error("Failed to notify marketplace sold out", error);
    });
  }
};

export const deleteProduct = async (id: string) => {
  try {
    const existingProduct = await getProductById(id);
    if (!existingProduct) {
      throw new AppError("Product does not exist", 404);
    }
    return await prisma.$transaction(async (tx) => {
      await tx.sales.deleteMany({ where: { productId: id } });
      await tx.purchases.deleteMany({ where: { productId: id } });
      return tx.products.delete({
        where: { productId: id },
      });
    });
  } catch (error) {
    throw error;
  }
};
