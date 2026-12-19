'use client'
import { ToastProvider } from '@/components/providers/ToastProvider'
import StoreProvider, { useAppSelector } from '@/state/redux'
import React, { useEffect } from 'react'

type Props = {
	children: React.ReactNode
}

function ThemeSync({ children }: Props) {
	const isDarkMode = useAppSelector((state) => state.global.isDarkMode)

	useEffect(() => {
		if (isDarkMode) {
			document.documentElement.classList.add('dark')
			document.documentElement.classList.remove('light')
		} else {
			document.documentElement.classList.add('light')
			document.documentElement.classList.remove('dark')
		}
	}, [isDarkMode])

	return <>{children}</>
}

const ProviderWrapper = ({ children }: Props) => {
	return (
		<StoreProvider>
			<ThemeSync>
				<ToastProvider>{children}</ToastProvider>
			</ThemeSync>
		</StoreProvider>
	)
}

export default ProviderWrapper
