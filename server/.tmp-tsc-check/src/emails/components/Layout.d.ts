import type { ReactNode } from 'react';
export declare const APP_NAME = "Inventory Management";
type LayoutProps = {
    preview: string;
    children: ReactNode;
};
export declare const buttonStyle: {
    readonly backgroundColor: "#2563eb";
    readonly borderRadius: "6px";
    readonly color: "#ffffff";
    readonly display: "inline-block";
    readonly fontSize: "15px";
    readonly fontWeight: 600;
    readonly padding: "12px 24px";
    readonly textDecoration: "none";
};
export declare const headingStyle: {
    readonly color: "#111827";
    readonly fontSize: "22px";
    readonly fontWeight: 700;
    readonly margin: "0 0 16px";
};
export declare const paragraphStyle: {
    readonly color: "#374151";
    readonly fontSize: "15px";
    readonly lineHeight: "24px";
    readonly margin: "0 0 16px";
};
export declare function Layout({ preview, children }: LayoutProps): import("react").JSX.Element;
export {};
