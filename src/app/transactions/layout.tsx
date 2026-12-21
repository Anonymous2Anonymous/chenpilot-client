import type { Metadata } from "next";
import { TransactionDensityLayout } from "@/components/dashboard/TransactionDensityLayout";

export const metadata: Metadata = { title: "Transactions" };

export default function TransactionsLayout({ children }: { children: React.ReactNode }) {
    return <TransactionDensityLayout>{children}</TransactionDensityLayout>;
}