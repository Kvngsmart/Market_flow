import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant";

const csvCell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;

export async function GET(request: Request) {
  const context = await getTenantContext();
  if (!context) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const url = new URL(request.url);
  const requestedDays = Number(url.searchParams.get("days") ?? 30);
  const days = [7, 30, 90, 365].includes(requestedDays) ? requestedDays : 30;
  const categoryId = url.searchParams.get("categoryId") || undefined;
  const paymentMethod = url.searchParams.get("paymentMethod") || undefined;
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const sales = await prisma.sale.findMany({ where: { businessId: context.business.id, branchId: context.branch?.id, createdAt: { gte: start } }, include: { items: { include: { product: true } }, payments: true }, orderBy: { createdAt: "asc" } });
  const filtered = sales.filter((sale) => (!paymentMethod || sale.payments.some((payment) => payment.method === paymentMethod)) && (!categoryId || sale.items.some((item) => item.product.categoryId === categoryId)));
  const rows = ["date,reference,status,payment_method,total_minor,total_ngn,items"];
  for (const sale of filtered) {
    const items = categoryId ? sale.items.filter((item) => item.product.categoryId === categoryId) : sale.items;
    const totalMinor = categoryId ? items.reduce((sum, item) => sum + item.unitPriceMinor * item.quantity, 0) : sale.totalMinor;
    const method = sale.payments.map((payment) => payment.method).join("|");
    rows.push([sale.createdAt.toISOString(), sale.reference, sale.status, method, totalMinor, (totalMinor / 100).toFixed(2), items.reduce((sum, item) => sum + item.quantity, 0)].map(csvCell).join(","));
  }
  return new NextResponse(rows.join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="marketflow-sales-${days}d.csv"` } });
}
