import {
	changePassword,
	confirmForgotPassword,
	confirmSignup,
	forgotPassword,
	googleCallback,
	googleStart,
	me,
	newPassword,
	signin,
	signout,
	signup,
} from '#controllers/auth.controller.ts';
import { authenticateToken } from '#middleware/auth.middleware.ts';
import { validate } from '#middleware/validate.middleware.ts';
import {
	changePasswordSchema,
	confirmForgotPasswordSchema,
	confirmSignupSchema,
	forgotPasswordSchema,
	newPasswordSchema,
	signinSchema,
	signupSchema,
} from '#validations/auth.validations.ts';
import express from 'express';
import rateLimit from 'express-rate-limit';

const router = express.Router();

// Shared bucket for the endpoints that accept a password or a one-time code.
const credentialLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 50,
	standardHeaders: 'draft-8',
	legacyHeaders: false,
	message: { message: 'Too many attempts, please try again later' },
});

router.post('/sign-up', credentialLimiter, validate(signupSchema), signup);
router.post(
	'/confirm',
	credentialLimiter,
	validate(confirmSignupSchema),
	confirmSignup,
);
router.post('/sign-in', credentialLimiter, validate(signinSchema), signin);
router.post(
	'/new-password',
	credentialLimiter,
	validate(newPasswordSchema),
	newPassword,
);
router.post(
	'/forgot-password',
	credentialLimiter,
	validate(forgotPasswordSchema),
	forgotPassword,
);
router.post(
	'/confirm-forgot-password',
	credentialLimiter,
	validate(confirmForgotPasswordSchema),
	confirmForgotPassword,
);
router.post('/sign-out', signout);
router.get('/me', authenticateToken, me);
router.put(
	'/change-password',
	authenticateToken,
	validate(changePasswordSchema),
	changePassword,
);
router.get('/google', googleStart);
router.get('/google/callback', googleCallback);

export default router;
