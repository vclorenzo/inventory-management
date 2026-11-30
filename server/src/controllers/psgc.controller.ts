import * as psgcService from "#services/psgc.service.ts";
import type { NextFunction, Request, Response } from "express";

const respondWith =
  (load: (req: Request) => Promise<psgcService.PsgcItem[]>) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await load(req);
      res.status(200).json({ data });
    } catch (error) {
      next(error);
    }
  };

export const getRegions = respondWith(() => psgcService.getRegions());

export const getProvincesByRegion = respondWith((req) =>
  psgcService.getProvincesByRegion(req.params.regionCode),
);

export const getCitiesByRegion = respondWith((req) =>
  psgcService.getCitiesByRegion(req.params.regionCode),
);

export const getCitiesByProvince = respondWith((req) =>
  psgcService.getCitiesByProvince(req.params.provinceCode),
);

export const getBarangaysByCity = respondWith((req) =>
  psgcService.getBarangaysByCity(req.params.cityCode),
);
