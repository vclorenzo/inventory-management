import { useMeQuery } from '@/state/internal/authApi';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

function isUnauthorizedError(error: unknown): boolean {
	if (!error || typeof error !== 'object') return false;
	const err = error as FetchBaseQueryError;
	if (err.status === 401) return true;
	if ('originalStatus' in err && err.originalStatus === 401) return true;
	return false;
}

export const useMe = () => {
	const query = useMeQuery();
	const isUnauthorized = query.isError && isUnauthorizedError(query.error);

	return {
		me: isUnauthorized ? null : (query.data ?? null),
		isLoading: query.isLoading,
		error: query.error,
	};
};