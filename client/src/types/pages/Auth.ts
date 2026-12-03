export type SignUpRequest = {
	name: string;
	email: string;
	password: string;
	role: 'user' | 'admin';
};

export type SignUpResponse = {
	message: string;
	data: {
		email: string;
		username: string;
		needsConfirmation: boolean;
	};
};

export type ConfirmSignUpRequest = {
	email: string;
	username: string;
	code: string;
};

export type ResendSignUpRequest = {
	email: string;
	username: string;
};

export type SignInRequest = {
	email: string;
	password: string;
};

export type SignInResponse = {
	message: string;
	data: {
		name: string;
		email: string;
		role: string;
		userId?: string;
	};
};

/** Returned with HTTP 409 when Cognito requires a new password first. */
export type NewPasswordRequiredResponse = {
	message: string;
	challenge: 'NEW_PASSWORD_REQUIRED';
};

export type NewPasswordRequest = {
	password: string;
};

export type ForgotPasswordRequest = {
	email: string;
};

export type ConfirmForgotPasswordRequest = {
	email: string;
	code: string;
	password: string;
};

export type MessageResponse = {
	message: string;
};

export type MeResponse = {
	data: {
		userId: string;
		name: string;
		email: string;
		role: string;
		created_at?: string;
		/** False until a Google-created account sets its first password. */
		hasPassword: boolean;
	};
};

export type SetInitialPasswordRequest = {
	newPassword: string;
};

export type ChangePasswordRequest = {
	oldPassword: string;
	newPassword: string;
};

export type ChangePasswordResponse = {
	message: string;
};
