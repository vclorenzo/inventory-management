import {
	Column,
	Hr,
	Img,
	Link,
	Row,
	Section,
	Text,
} from 'react-email';
import {
	APP_NAME,
	Layout,
	buttonStyle,
	paragraphStyle,
} from './components/Layout.tsx';

export type OrderConfirmationItem = {
	productName: string;
	sellerName: string;
	imageUrl?: string;
	quantity: number;
	unitPrice: number;
	totalAmount: number;
};

export type OrderConfirmationAddress = {
	recipientName: string;
	contactNumber?: string | null;
	shippingAddress?: string | null;
};

export type OrderConfirmationEmailProps = {
	customerName: string;
	orderId: string;
	orderDate: string;
	items: OrderConfirmationItem[];
	subtotal: number;
	shippingFee: number;
	total: number;
	currency: string;
	paymentMethodLabel: string;
	delivery: OrderConfirmationAddress;
	orderHistoryUrl: string;
};

const sectionHeadingStyle = {
	color: '#111827',
	fontSize: '13px',
	fontWeight: 700,
	letterSpacing: '0.04em',
	margin: '0 0 12px',
	textTransform: 'uppercase' as const,
};

const labelCellStyle = {
	color: '#4b5563',
	fontSize: '14px',
	lineHeight: '22px',
	paddingBottom: '4px',
	verticalAlign: 'top' as const,
	width: '42%',
};

const valueCellStyle = {
	color: '#111827',
	fontSize: '14px',
	lineHeight: '22px',
	paddingBottom: '4px',
	verticalAlign: 'top' as const,
	width: '58%',
};

const dividerStyle = {
	borderColor: '#e5e7eb',
	margin: '20px 0',
};

const formatMoney = (amount: number, currency: string) =>
	`${currency}${amount.toLocaleString('en-PH', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	})}`;

export default function OrderConfirmationEmail({
	customerName,
	orderId,
	orderDate,
	items,
	subtotal,
	shippingFee,
	total,
	currency,
	paymentMethodLabel,
	delivery,
	orderHistoryUrl,
}: OrderConfirmationEmailProps) {
	const uniqueSellers = [...new Set(items.map((item) => item.sellerName).filter(Boolean))];

	return (
		<Layout preview={`Order #${orderId} confirmed`}>
			<Text style={paragraphStyle}>Hi {customerName},</Text>
			<Text style={paragraphStyle}>
				Your order <strong>#{orderId}</strong> has been placed. We have notified
				the seller to prepare your item(s).
			</Text>

			<Hr style={dividerStyle} />

			<Section>
				<Text style={sectionHeadingStyle}>Order Details</Text>
				<Row>
					<Column style={labelCellStyle}>Order ID:</Column>
					<Column style={valueCellStyle}>#{orderId}</Column>
				</Row>
				<Row>
					<Column style={labelCellStyle}>Order Date:</Column>
					<Column style={valueCellStyle}>{orderDate}</Column>
				</Row>
				{uniqueSellers.length > 0 ? (
					<Row>
						<Column style={labelCellStyle}>
							{uniqueSellers.length === 1 ? 'Seller:' : 'Sellers:'}
						</Column>
						<Column style={valueCellStyle}>{uniqueSellers.join(', ')}</Column>
					</Row>
				) : null}
			</Section>

			<Section style={{ marginTop: '16px' }}>
				{items.map((item, index) => (
					<Section
						key={`${item.productName}-${index}`}
						style={{ marginBottom: '16px' }}
					>
						{item.imageUrl ? (
							<Img
								src={item.imageUrl}
								alt={item.productName}
								width="72"
								height="72"
								style={{
									border: '1px solid #e5e7eb',
									borderRadius: '4px',
									marginBottom: '8px',
									objectFit: 'cover',
								}}
							/>
						) : null}
						<Text
							style={{
								color: '#111827',
								fontSize: '14px',
								fontWeight: 600,
								margin: '0 0 6px',
							}}
						>
							{index + 1}. {item.productName}
						</Text>
						{uniqueSellers.length > 1 && item.sellerName ? (
							<Row>
								<Column style={labelCellStyle}>Seller:</Column>
								<Column style={valueCellStyle}>{item.sellerName}</Column>
							</Row>
						) : null}
						<Row>
							<Column style={labelCellStyle}>Quantity:</Column>
							<Column style={valueCellStyle}>{item.quantity}</Column>
						</Row>
						<Row>
							<Column style={labelCellStyle}>Price:</Column>
							<Column style={valueCellStyle}>
								{formatMoney(item.unitPrice, currency)}
							</Column>
						</Row>
					</Section>
				))}
			</Section>

			<Hr style={dividerStyle} />

			<Section>
				<Row>
					<Column style={labelCellStyle}>Subtotal:</Column>
					<Column style={valueCellStyle}>
						{formatMoney(subtotal, currency)}
					</Column>
				</Row>
				<Row>
					<Column style={labelCellStyle}>Shipping Fee:</Column>
					<Column style={valueCellStyle}>
						{formatMoney(shippingFee, currency)}
					</Column>
				</Row>
				<Row>
					<Column style={{ ...labelCellStyle, color: '#111827', fontWeight: 600 }}>
						Total Payment:
					</Column>
					<Column style={{ ...valueCellStyle, fontWeight: 700 }}>
						{formatMoney(total, currency)}
					</Column>
				</Row>
			</Section>

			<Hr style={dividerStyle} />

			<Section>
				<Text style={sectionHeadingStyle}>Delivery Details</Text>
				<Row>
					<Column style={labelCellStyle}>Recipient Name:</Column>
					<Column style={valueCellStyle}>{delivery.recipientName}</Column>
				</Row>
				{delivery.contactNumber ? (
					<Row>
						<Column style={labelCellStyle}>Phone Number:</Column>
						<Column style={valueCellStyle}>{delivery.contactNumber}</Column>
					</Row>
				) : null}
				{delivery.shippingAddress ? (
					<Row>
						<Column style={labelCellStyle}>Shipping Address:</Column>
						<Column style={valueCellStyle}>{delivery.shippingAddress}</Column>
					</Row>
				) : null}
			</Section>

			<Hr style={dividerStyle} />

			<Section>
				<Text style={sectionHeadingStyle}>Payment Details</Text>
				<Row>
					<Column style={labelCellStyle}>Payment Method:</Column>
					<Column style={valueCellStyle}>{paymentMethodLabel}</Column>
				</Row>
				<Row>
					<Column style={labelCellStyle}>Total Amount:</Column>
					<Column style={valueCellStyle}>
						{formatMoney(total, currency)}
					</Column>
				</Row>
			</Section>

			<Hr style={dividerStyle} />

			<Section>
				<Link href={orderHistoryUrl} style={buttonStyle}>
					View Your Orders
				</Link>
				<Text style={{ ...paragraphStyle, marginTop: '20px', marginBottom: 0 }}>
					Cheers,
					<br />
					{APP_NAME} Team
				</Text>
			</Section>
		</Layout>
	);
}
