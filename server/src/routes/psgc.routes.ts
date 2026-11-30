import {
  getBarangaysByCity,
  getCitiesByProvince,
  getCitiesByRegion,
  getProvincesByRegion,
  getRegions,
} from "#controllers/psgc.controller.ts";
import { Router } from "express";

const router = Router();

router.get("/regions", getRegions);
router.get("/regions/:regionCode/provinces", getProvincesByRegion);
router.get("/regions/:regionCode/cities", getCitiesByRegion);
router.get("/provinces/:provinceCode/cities", getCitiesByProvince);
router.get("/cities/:cityCode/barangays", getBarangaysByCity);

export default router;
