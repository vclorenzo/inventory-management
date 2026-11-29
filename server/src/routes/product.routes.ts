import { Router } from 'express';
import {
	createProduct,
	getProductById,
	getAllProducts,
	updateProduct,
	deleteProduct,
} from '../controllers/product.controller';
import {
	bulkCreateProducts,
	downloadProductTemplate,
	presignProductImages,
} from '../controllers/upload.controller';
import { csvUpload } from '../services/upload.service';
import { authenticateToken } from '#middleware/auth.middleware.ts';
import { validate } from '#middleware/validate.middleware.ts';
import { presignProductImagesSchema } from '#validations/products.validation.ts';

const router = Router();

router.get('/template', authenticateToken, downloadProductTemplate);
router.post('/bulk', authenticateToken, csvUpload, bulkCreateProducts);
router.post(
	'/images/presign',
	authenticateToken,
	validate(presignProductImagesSchema),
	presignProductImages,
);
router.get('/:id', getProductById);
router.get('/', getAllProducts);
router.post('/', authenticateToken, createProduct);
router.put('/:id', updateProduct);
router.delete('/:id', deleteProduct);

export default router;
