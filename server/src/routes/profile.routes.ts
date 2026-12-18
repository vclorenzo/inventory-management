import {
  createAddress,
  deleteAddress,
  getProfileById,
  presignProfileImage,
  updateAddress,
  updateProfile,
} from "#controllers/profile.controller.ts";
import { validate } from "#middleware/validate.middleware.ts";
import {
  createAddressSchema,
  presignProfileImageSchema,
  updateAddressSchema,
  updateProfileSchema,
} from "#validations/profile.validations.ts";
import { Router } from "express";

const router = Router();

router.post(
  "/:id/image/presign",
  validate(presignProfileImageSchema),
  presignProfileImage,
);

router.get("/:id", getProfileById);
router.put("/:id", validate(updateProfileSchema), updateProfile);

router.post(
  "/:id/addresses",
  validate(createAddressSchema),
  createAddress,
);
router.put(
  "/:id/addresses/:addressId",
  validate(updateAddressSchema),
  updateAddress,
);
router.delete("/:id/addresses/:addressId", deleteAddress);

export default router;
