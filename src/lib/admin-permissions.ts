export const permissions = [
  "admin.users.read", "admin.users.manage", "admin.roles.manage", "admin.settings.manage", "audit.read",
  "support.read", "support.respond", "support.assign", "support.resolve", "support.notes.manage",
  "content.read", "content.create", "content.update", "content.publish", "content.media.manage", "newsletter.read", "newsletter.export", "newsletter.manage",
  "marketplace.products.read", "marketplace.products.manage", "marketplace.products.publish", "marketplace.orders.read", "marketplace.orders.manage",
  "partners.read", "partners.manage", "partners.tiers.read", "partners.tiers.manage", "partners.promocodes.read", "partners.promocodes.manage", "partners.payments.read",
  "agro.clients.read", "agro.clients.create", "agro.clients.manage", "agro.clients.activate", "agro.properties.manage", "agro.investments.manage", "agro.withdrawals.review", "agro.documents.manage",
  "clients.services.read", "clients.services.manage", "savings.read", "savings.plans.manage", "savings.offers.manage", "savings.offers.publish", "savings.enrollments.manage", "savings.enrollments.review", "savings.accounts.activate", "savings.fulfillment.manage", "savings.withdrawals.review",
  "savings.cash.read", "savings.cash.claim", "savings.cash.receive", "savings.cash.reconcile",
  "finance.transactions.read", "finance.transactions.reconcile", "finance.refunds.review", "finance.refunds.execute", "finance.withdrawals.approve", "finance.withdrawals.execute", "finance.balances.manage", "finance.reports.read"
] as const;
export type Permission = typeof permissions[number];
export const rolePermissions = {
  super_admin: [...permissions],
  customer_support_admin: ["support.read", "support.respond", "support.assign", "support.resolve", "support.notes.manage"],
  media_admin: ["content.read", "content.create", "content.update", "content.publish", "content.media.manage", "newsletter.read", "newsletter.export", "newsletter.manage"],
  marketplace_admin: ["marketplace.products.read", "marketplace.products.manage", "marketplace.products.publish"],
  partner_programme_admin: ["partners.read", "partners.manage", "partners.tiers.read", "partners.tiers.manage", "partners.payments.read"],
  agro_real_estate_admin: ["agro.clients.read", "agro.clients.create", "agro.clients.manage", "agro.clients.activate", "agro.properties.manage", "agro.investments.manage", "agro.withdrawals.review", "agro.documents.manage"],
  finance_admin: ["finance.transactions.read", "finance.transactions.reconcile", "finance.refunds.review", "finance.withdrawals.approve", "finance.reports.read"],
  cashier: ["savings.cash.read", "savings.cash.receive"],
  field_representative: ["agro.clients.read", "clients.services.read", "savings.read", "savings.enrollments.manage", "savings.cash.claim"],
  content_editor: ["content.read", "content.create", "content.update", "content.media.manage"],
  content_publisher: ["content.read", "content.publish"]
} satisfies Record<string, Permission[]>;
export type DepartmentRole = keyof typeof rolePermissions;
export const departmentLabel = (role: DepartmentRole) => role === "partner_programme_admin" ? "Partnership Program admin" : role.replaceAll("_", " ");
export type ResourceScope = { clients: "all" | string[]; partners: "all" | string[] };
export type AdminPrincipal = { id: string; email: string; name: string; roles: DepartmentRole[]; permissions: Permission[]; scope: ResourceScope; sessionId: string; authenticatedAt: number };
export function effectivePermissions(roles: DepartmentRole[], grants: Permission[], denied: Permission[]) {
  const superAdmin = roles.includes("super_admin");
  const allowed = [...new Set(roles.flatMap((role) => rolePermissions[role] as Permission[]).concat(grants))].filter((permission) =>
    !(permission.startsWith("savings.cash.") && denied.includes("savings.cash.read")) &&
    (permission !== "savings.cash.receive" || roles.includes("cashier")) &&
    (permission !== "savings.cash.reconcile" || roles.includes("finance_admin")) &&
    (permission !== "savings.cash.claim" || roles.includes("field_representative")) &&
    !denied.includes(permission) && (!(permission === "admin.roles.manage" || permission === "partners.promocodes.manage") || superAdmin) &&
    (!permission.startsWith("finance.") || !permission.endsWith(".execute") || superAdmin || roles.includes("finance_admin")));
  if (!denied.includes("savings.cash.read") && allowed.some(p => p.startsWith("savings.cash.")) && !allowed.includes("savings.cash.read")) allowed.push("savings.cash.read");
  return allowed;
}
export const can = (admin: AdminPrincipal | null, permission: Permission) => Boolean(admin?.permissions.includes(permission));
export const inScope = (admin: AdminPrincipal, kind: keyof ResourceScope, id: string) => admin.scope[kind] === "all" || admin.scope[kind].includes(id);
