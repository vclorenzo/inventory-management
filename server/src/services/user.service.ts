import logger from "#config/logger.ts";
import { AppError } from "#error/AppError.ts";
import * as cognitoService from "#services/cognito.service.ts";
import { PrismaClient, Users } from "@prisma/client";

const prisma = new PrismaClient();

export const getAllUsers = async ({
  page = 1,
  limit = 10,
}: {
  page?: number;
  limit?: number;
}) => {
  try {
    const [totalCount, users] = await prisma.$transaction([
      prisma.users.count(),
      prisma.users.findMany({
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { users, totalCount };
  } catch (error) {
    logger.error("Failed to load users", { error });
    throw error;
  }
};

export const getUserById = async (id: string) => {
  try {
    return await prisma.users.findUnique({
      where: {
        userId: id,
      },
      select: {
        userId: true,
        name: true,
        email: true,
        role: true,
        created_at: true,
      },
    });
  } catch (error) {
    logger.error(`Error getting user by id ${id}:`, error);
    throw error;
  }
};

/** The signed-in user's own record, plus whether a password has been set. */
export const getCurrentUser = async (id: string) => {
  const user = await prisma.users.findUnique({
    where: { userId: id },
    select: {
      userId: true,
      name: true,
      email: true,
      role: true,
      created_at: true,
      passwordSetAt: true,
    },
  });
  if (!user) return null;
  const { passwordSetAt, ...publicFields } = user;
  return { ...publicFields, hasPassword: Boolean(passwordSetAt) };
};

export const updateUser = async (id: string, data: Partial<Users>) => {
  const existingUser = await getUserById(id);
  if (!existingUser) {
    throw new AppError("User not found");
  }
  const updatedUser = await prisma.users.update({
    where: { userId: id },
    data: { name: data.name },
  });
  logger.info(`User ${updatedUser.email} updated successfully`);
  return updatedUser;
};

/**
 * Full account deletion: Cognito sign-in is removed first so a later sign-in
 * cannot recreate the row, then the local user is deleted. If Cognito was
 * already removed by a prior partial attempt, local deletion still proceeds.
 */
export const deleteUser = async (id: string) => {
  const existingUser = await prisma.users.findUnique({
    where: { userId: id },
    select: { userId: true, email: true, cognitoSub: true },
  });
  if (!existingUser) {
    throw new AppError("User not found");
  }
  if (existingUser.cognitoSub) {
    await cognitoService.deleteUserBySub(existingUser.cognitoSub);
  }
  const deletedUser = await prisma.users.delete({
    where: { userId: id },
  });
  logger.info(`User ${deletedUser.email} deleted successfully`);
  return deletedUser;
};
