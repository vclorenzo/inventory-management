'use client'
import { useState } from 'react'
import { setIsDropdownExpanded, setIsSidebarCollapsed } from '@/state'
import { useAppDispatch, useAppSelector } from '@/state/redux'
import {
	Archive,
	Bookmark,
	ChevronDown,
	ChevronUp,
	Gavel,
	History,
	KeyRound,
	Layout,
	LucideIcon,
	MapPin,
	Menu,
	ShoppingCart,
	SlidersHorizontal,
	UserRound,
	UserRoundPen,
} from 'lucide-react'
import Image from 'next/image'
import Link from '@/components/i18n/LocalizedLink'
import { useLocalePath } from '@/hooks/useLocalePath'
import { useMe } from '@/hooks/useMe'

type SidebarLinkProps = {
	href?: string
	icon: LucideIcon
	label: string
	isCollapsed: boolean
	subLinks?: {
		href: string
		label: string
		subLinkIcon: LucideIcon
	}[]
	dropdownIcon?: LucideIcon
	isSubLinkExpanded?: boolean

	toggleDropdown?: () => void
}

const SidebarLink = ({
	href,
	icon: Icon,
	dropdownIcon: DropdownIcon,
	label,
	isCollapsed,
	subLinks,
	isSubLinkExpanded,
	toggleDropdown,
}: SidebarLinkProps) => {
	const { pathname } = useLocalePath()
	const dispatch = useAppDispatch()
	const handleMobileClose = () => {
		if (typeof window !== 'undefined' && window.innerWidth < 768) {
			dispatch(setIsSidebarCollapsed(true))
		}
	}
	let isActive =
		href !== undefined &&
		(pathname === href || (pathname === '/' && href === '/dashboard'))

	const linkContent = (
		<div
			className={`flex cursor-pointer items-center ${
				isCollapsed ? 'justify-center gap-0 py-4' : 'justify-start px-8 py-4'
			} gap-3 transition-colors hover:bg-blue-100 hover:text-blue-500 ${
				isActive ? 'bg-blue-200 text-white' : ''
			}`}
			onClick={!href ? toggleDropdown : undefined}
			role={!href ? 'button' : undefined}
			tabIndex={!href ? 0 : undefined}
			onKeyDown={
				!href && toggleDropdown
					? (e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault()
								toggleDropdown()
							}
						}
					: undefined
			}
		>
			<Icon className="h-6 w-6 !text-gray-700" />

			<span
				className={`${
					isCollapsed ? 'sr-only' : 'block'
				} font-medium text-gray-700`}
			>
				{label}
			</span>
			{DropdownIcon && (
				<DropdownIcon
					className={`h-4 w-4 !text-gray-700 ${isCollapsed ? '' : 'ml-auto'}`}
					onClick={
						href && toggleDropdown
							? (e) => {
									e.preventDefault()
									e.stopPropagation()
									toggleDropdown()
								}
							: undefined
					}
				/>
			)}
		</div>
	)

	return (
		<>
			{href ? (
				<Link href={href} onClick={handleMobileClose}>
					{linkContent}
				</Link>
			) : (
				linkContent
			)}
			{subLinks &&
				isSubLinkExpanded &&
				subLinks.map((subLink, index) => {
					const SubLinkIcon = subLink.subLinkIcon || null
					isActive = pathname === subLink.href
					return (
						<Link
							href={subLink.href}
							key={index}
							onClick={handleMobileClose}
						>
							<div
								className={`flex cursor-pointer items-center ${
									isCollapsed
										? 'justify-center py-4'
										: 'justify-start py-3 pl-14 pr-8'
								} gap-3 transition-colors hover:bg-blue-100 hover:text-blue-500 ${isActive ? 'bg-blue-200 text-white' : ''}`}
							>
								<SubLinkIcon className="h-6 w-6 !text-gray-700" />

								<span
									className={`${
										isCollapsed ? 'sr-only' : 'block'
									} font-medium text-gray-700`}
								>
									{subLink.label}
								</span>
							</div>
						</Link>
					)
				})}
		</>
	)
}

const Sidebar = () => {
	const dispatch = useAppDispatch()
	const isSidebarCollapsed = useAppSelector(
		(state) => state.global.isSidebarCollapsed,
	)

	const isDropdownExpanded = useAppSelector(
		(state) => state.global.isDropdownExpanded,
	)
	const [isShoppingExpanded, setIsShoppingExpanded] = useState(false)

	const { me } = useMe()
	const role = me?.data.role
	const isAdmin = role === 'admin'

	const sidebarClassNames = `fixed flex flex-col ${
		isSidebarCollapsed ? 'w-0 invisible md:visible md:w-16' : 'w-72 md:w-64'
	} bg-white transition-all duration-300 overflow-hidden h-full shadow-md z-40`

	const toggleSidebar = () => {
		dispatch(setIsSidebarCollapsed(!isSidebarCollapsed))
	}

	const toggleDropdown = () => {
		dispatch(setIsDropdownExpanded(!isDropdownExpanded))
	}
	return (
		<div className={sidebarClassNames}>
			{/* TOP LOGO */}
			<div
				className={`flex items-center justify-between gap-3 pt-8 md:justify-normal ${
					isSidebarCollapsed ? 'px-5' : 'px-8'
				}`}
			>
				<div>
					<Image
						src={
							'https://s3-inventory-management-img-bucket.s3.ap-southeast-2.amazonaws.com/logo.png'
						}
						alt="Logo"
						width={27}
						height={27}
						className="w-8 rounded"
					/>
				</div>
				<h1
					className={`${
						isSidebarCollapsed ? 'hidden' : 'block'
					} text-2xl font-extrabold`}
				>
					OKSHN
				</h1>

				<button
					type="button"
					aria-label="Close sidebar"
					className="rounded-full bg-gray-100 px-3 py-3 hover:bg-blue-100 md:hidden"
					onClick={toggleSidebar}
				>
					<Menu className="h-4 w-4" aria-hidden="true" />
				</button>
			</div>
			{/* LINKS */}
			<div className="mt-8 flex-grow">
				{isAdmin ? (
					<>
						<SidebarLink
							href="/dashboard"
							icon={Layout}
							label="Dashboard"
							isCollapsed={isSidebarCollapsed}
						/>
						<SidebarLink
							href="/inventory"
							icon={Archive}
							label="Inventory"
							isCollapsed={isSidebarCollapsed}
						/>
						<SidebarLink
							href="/account"
							icon={UserRound}
							label="Account"
							isCollapsed={isSidebarCollapsed}
							isSubLinkExpanded={isDropdownExpanded}
							toggleDropdown={toggleDropdown}
							dropdownIcon={isDropdownExpanded ? ChevronUp : ChevronDown}
							subLinks={[
								{
									href: '/account/profile',
									subLinkIcon: UserRoundPen,
									label: 'Profile',
								},
								{
									href: '/account/address',
									subLinkIcon: MapPin,
									label: 'Address',
								},
								{
									href: '/account/changePassword',
									subLinkIcon: KeyRound,
									label: 'Change Password',
								},
								{
									href: '/account/settings',
									subLinkIcon: SlidersHorizontal,
									label: 'Settings',
								},
							]}
						/>
						<div className="md:hidden">
							<SidebarLink
								icon={ShoppingCart}
								label="Shopping"
								isCollapsed={isSidebarCollapsed}
								isSubLinkExpanded={isShoppingExpanded}
								toggleDropdown={() => setIsShoppingExpanded((prev) => !prev)}
								dropdownIcon={isShoppingExpanded ? ChevronUp : ChevronDown}
								subLinks={[
									{
										href: '/bookmarks',
										subLinkIcon: Bookmark,
										label: 'Bookmarks',
									},
									{
										href: '/bids',
										subLinkIcon: Gavel,
										label: 'Bids',
									},
									{
										href: '/cart',
										subLinkIcon: ShoppingCart,
										label: 'Cart',
									},
								]}
							/>
						</div>
						<SidebarLink
							href="/history"
							icon={History}
							label="History"
							isCollapsed={isSidebarCollapsed}
						/>
					</>
				) : (
					<>
						<SidebarLink
							href="/account"
							icon={UserRound}
							label="Account"
							isCollapsed={isSidebarCollapsed}
							isSubLinkExpanded={isDropdownExpanded}
							toggleDropdown={toggleDropdown}
							dropdownIcon={isDropdownExpanded ? ChevronUp : ChevronDown}
							subLinks={[
								{
									href: '/account/profile',
									subLinkIcon: UserRoundPen,
									label: 'Profile',
								},
								{
									href: '/account/changePassword',
									subLinkIcon: KeyRound,
									label: 'Change Password',
								},
								{
									href: '/account/settings',
									subLinkIcon: SlidersHorizontal,
									label: 'Settings',
								},
							]}
						/>
						<div className="md:hidden">
							<SidebarLink
								icon={ShoppingCart}
								label="Shopping"
								isCollapsed={isSidebarCollapsed}
								isSubLinkExpanded={isShoppingExpanded}
								toggleDropdown={() => setIsShoppingExpanded((prev) => !prev)}
								dropdownIcon={isShoppingExpanded ? ChevronUp : ChevronDown}
								subLinks={[
									{
										href: '/bookmarks',
										subLinkIcon: Bookmark,
										label: 'Bookmarks',
									},
									{
										href: '/bids',
										subLinkIcon: Gavel,
										label: 'Bids',
									},
									{
										href: '/cart',
										subLinkIcon: ShoppingCart,
										label: 'Cart',
									},
								]}
							/>
						</div>
					</>
				)}
			</div>
			{/* FOOTER */}
			<div className={`${isSidebarCollapsed ? 'hidden' : 'block'} mb-10`}>
				<p className="text-center text-xs text-gray-500">&copy; 2024 OKSHN</p>
			</div>
		</div>
	)
}

export default Sidebar

//* ${isActive ? 'bg-blue-200 text-white' : ''}
