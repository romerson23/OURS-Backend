export const PermissionCategory = [
  'user',
  'branch',
  'role',
  'financial-category',
  'financial-record',
  'revenue',
  'expense',
  'product-category',
  'product',
  'promotion',
  'sale',
  'supplier',
  'inventory',
  'daily-event',
  'report-receiver',
  'financial-percentage',
  'esb-record'
] as const;

const PermissionType = ['create', 'read', 'update', 'delete'] as const;

export type TPermission = `${(typeof PermissionType)[number]}-${(typeof PermissionCategory)[number]}`;

export const PERMISSIONS: TPermission[] = PermissionCategory.flatMap((category) =>
  PermissionType.map((t) => `${t}-${category}` as const)
);
