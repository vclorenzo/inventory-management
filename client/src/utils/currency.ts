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

const compactPesoFormatter = new Intl.NumberFormat('en-PH', {
	style: 'currency',
	currency: 'PHP',
	notation: 'compact',
	compactDisplay: 'short',
	minimumFractionDigits: 0,
	maximumFractionDigits: 2,
})

export function formatCompactPeso(amount: number): string {
	return compactPesoFormatter.format(amount)
}
