import { LucideIcon } from 'lucide-react'
import React from 'react'

type StatDetail = {
	title: string
	amount: string
	changePercentage: number
	IconComponent: LucideIcon
}

type StatCardProps = {
	title: string
	primaryIcon: JSX.Element
	details: StatDetail[]
	dateRange: string
}

const StatCard = ({
	title,
	primaryIcon,
	details,
	dateRange,
}: StatCardProps) => {
	const formatPercentage = (value: number) => {
		const signal = value >= 0 ? '+' : ''
		return `${signal}${value.toFixed()}%`
	}

	const getChangeColor = (value: number) =>
		value >= 0 ? 'text-green-500' : 'text-red-500'

	return (
		<div className="md:row-span-1 xl:row-span-2 self-start h-auto bg-white col-span-1 shadow-md rounded-2xl flex flex-col justify-between min-w-0 w-full">
			{/* HEADER */}
			<div className="min-w-0">
				<div className="flex flex-wrap justify-between items-center gap-2 mb-2 px-4 sm:px-5 pt-4">
					<h2 className="font-semibold text-base sm:text-lg text-gray-700 break-words">
						{title}
					</h2>
					<span className="text-xs text-gray-400 shrink-0">{dateRange}</span>
				</div>
				<hr />
			</div>

			{/* BODY */}
			<div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 px-4 sm:px-5 py-4 min-w-0">
				<div className="rounded-full p-3 sm:p-5 bg-blue-50 border-sky-300 border-[1px] shrink-0">
					{primaryIcon}
				</div>
				<div className="flex-1 w-full min-w-0">
					{details.map((detail, index) => (
						<React.Fragment key={index}>
							<div className="grid grid-cols-3 items-center gap-x-2 my-3 sm:my-4">
								<span className="text-gray-500 text-sm break-words min-w-0">
									{detail.title}
								</span>
								<span className="font-bold text-gray-800 text-center min-w-0">
									{detail.amount}
								</span>
								<div className="flex items-center justify-end min-w-0">
									<detail.IconComponent
										className={`w-4 h-4 mr-1 shrink-0 ${getChangeColor(
											detail.changePercentage
										)}`}
									/>
									<span
										className={`font-medium whitespace-nowrap ${getChangeColor(
											detail.changePercentage
										)}`}
									>
										{formatPercentage(detail.changePercentage)}
									</span>
								</div>
							</div>
							{index < details.length - 1 && <hr />}
						</React.Fragment>
					))}
				</div>
			</div>
		</div>
	)
}

export default StatCard
