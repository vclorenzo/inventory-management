export function formatPeso(
	amount: number,
	options: { showDecimals?: boolean } = {},
): string {
	const { showDecimals = true } = options
	return `₱${amount.toLocaleString('en-PH', {
		minimumFractionDigits: showDecimals ? 2 : 0,
		maximumFractionDigits: showDecimals ? 2 : 0,
	})}`
}

export function formatCompactPeso(amount: number): string {
	const abs = Math.abs(amount)
	const sign = amount < 0 ? '-' : ''

	if (abs >= 1_000_000) {
		return `${sign}₱${(abs / 1_000_000).toLocaleString('en-PH', {
			maximumFractionDigits: 2,
		})}m`
	}

	if (abs >= 1_000) {
		return `${sign}₱${(abs / 1_000).toLocaleString('en-PH', {
			maximumFractionDigits: 1,
		})}k`
	}

	return `${sign}₱${abs.toLocaleString('en-PH', {
		maximumFractionDigits: 2,
	})}`
}
