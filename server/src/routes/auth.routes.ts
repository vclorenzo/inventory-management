import {
	changePassword,
	confirmForgotPassword,
	confirmSignup,
	forgotPassword,
	googleCallback,
	googleStart,
	me,
	newPassword,
	resendSignup,
	setInitialPassword,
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
	resendSignupSchema,
	setInitialPasswordSchema,
	signinSchema,
	signupSchema,
} from '#validations/auth.validations.ts';
import express, { type Request } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const router = express.Router();

// Each limiter instance keeps its own counter, so one flow (for example
// sign-in) can never use up another flow's (for example password recovery's)
// allowance.
const createLimiter = (
	limit: number,
	keyGenerator?: (req: Request) => string,
) =>
	rateLimit({
		windowMs: 15 * 60 * 1000,
		limit,
		standardHeaders: 'draft-8',
		legacyHeaders: false,
		message: { message: 'Too many attempts, please try again later' },
		// Per-account caps only count failures, so normal use is unaffected.
		...(keyGenerator ? { keyGenerator, skipSuccessfulRequests: true } : {}),
	});

// Per client IP and submitted email: a tighter cap on guessing one account's
// password or code without letting other clients lock that account out.
const ipAndEmailKey = (req: Request) => {
	const email = (req.body as { email?: unknown } | undefined)?.email;
	const normalized =
		typeof email === 'string' ? email.trim().toLowerCase().slice(0, 255) : '';
	return `${ipKeyGenerator(req.ip ?? '')}|${normalized}`;
};

const signupLimiter = createLimiter(50);
const signInLimiter = createLimiter(50);
const signInAccountLimiter = createLimiter(10, ipAndEmailKey);
const newPasswordLimiter = createLimiter(50);
const forgotPasswordLimiter = createLimiter(20);
const confirmForgotPasswordLimiter = createLimiter(50);
const confirmForgotPasswordAccountLimiter = createLimiter(10, ipAndEmailKey);
const setInitialPasswordLimiter = createLimiter(50);

router.post('/sign-up', signupLimiter, validate(signupSchema), signup);
router.post(
	'/confirm',
	signupLimiter,
	validate(confirmSignupSchema),
	confirmSignup,
);
router.post(
	'/resend-confirmation',
	signupLimiter,
	validate(resendSignupSchema),
	resendSignup,
);
router.post(
	'/sign-in',
	signInLimiter,
	signInAccountLimiter,
	validate(signinSchema),
	signin,
);
router.post(
	'/new-password',
	newPasswordLimiter,
	validate(newPasswordSchema),
	newPassword,
);
router.post(
	'/forgot-password',
	forgotPasswordLimiter,
	validate(forgotPasswordSchema),
	forgotPassword,
);
router.post(
	'/confirm-forgot-password',
	confirmForgotPasswordLimiter,
	confirmForgotPasswordAccountLimiter,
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
router.post(
	'/set-initial-password',
	authenticateToken,
	setInitialPasswordLimiter,
	validate(setInitialPasswordSchema),
	setInitialPassword,
);
router.get('/google', googleStart);
router.get('/google/callback', googleCallback);

export default router;
