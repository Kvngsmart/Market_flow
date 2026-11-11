import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant";

export async function GET() {
  const context = await getTenantContext();
  if (!context) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!context.branch) return NextResponse.json({ alerts: [] });
  const balances = await prisma.inventoryBalance.findMany({ where: { branchId: context.branch.id, quantity: { lte: 100000 }, product: { businessId: context.business.id, active: true } }, include: { product: { include: { category: true } } }, orderBy: { quantity: "asc" } });
  const alerts = balances.filter((balance) => balance.quantity <= balance.product.reorderLevel).map((balance) => ({ productId: balance.productId, name: balance.product.name, sku: balance.product.sku, quantity: balance.quantity, reorderLevel: balance.product.reorderLevel, category: balance.product.category?.name ?? null }));
  return NextResponse.json({ branchId: context.branch.id, alerts });
}
