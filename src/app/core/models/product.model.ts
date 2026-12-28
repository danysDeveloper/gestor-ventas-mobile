/**
 * Modelo de producto y mapeo puro snake_case (Postgres) ↔ camelCase (app).
 * La app móvil lee la réplica local y crea productos en Supabase.
 */

export type ProductStatus = 'draft' | 'published' | 'paused';
export type CommissionType = 'percent' | 'fixed';

export const STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Borrador',
  published: 'Publicado',
  paused: 'Pausado',
};

export interface Product {
  id: string;
  sku: string;
  name: string;
  description?: string;
  /** Paths dentro del bucket privado `product-images` (no son URLs). */
  images: string[];
  price: number;
  supplierId?: string;
  supplierCost?: number;
  commissionType: CommissionType;
  commissionValue: number;
  stock?: number;
  status: ProductStatus;
  channelIds: string[];
  createdAt: string;
  updatedAt: string;
}

/** Fila cruda de la tabla `products`. */
export interface ProductRow {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  images: string[] | null;
  price: number | string;
  supplier_id: string | null;
  supplier_cost: number | string | null;
  commission_type: CommissionType;
  commission_value: number | string;
  stock: number | null;
  status: ProductStatus;
  created_at: string;
  updated_at: string;
}

/** Datos que pide el formulario de alta. */
export interface ProductInput {
  name: string;
  description?: string;
  price: number;
  supplierId?: string;
  supplierCost?: number;
  commissionType: CommissionType;
  commissionValue: number;
  stock?: number;
  status: ProductStatus;
  channelIds: string[];
}

/** Fila que se inserta en `products`. El SKU y las imágenes los pone la base. */
export interface ProductWriteRow {
  name: string;
  description: string | null;
  price: number;
  supplier_id: string | null;
  supplier_cost: number | null;
  commission_type: CommissionType;
  commission_value: number;
  stock: number | null;
  status: ProductStatus;
}

/** Convierte la entrada del formulario en la fila de Postgres. Función pura. */
export function toProductRow(input: ProductInput): ProductWriteRow {
  return {
    name: input.name.trim(),
    description: input.description?.trim() || null,
    price: input.price,
    supplier_id: input.supplierId ?? null,
    supplier_cost: input.supplierCost ?? null,
    commission_type: input.commissionType,
    commission_value: input.commissionValue,
    stock: input.stock ?? null,
    status: input.status,
  };
}

function orUndefined(value: string | null): string | undefined {
  return value === null || value === '' ? undefined : value;
}

function toNumber(value: number | string | null): number | undefined {
  return value === null ? undefined : Number(value);
}

/** Mapea una fila de Supabase a la entidad de la app. Función pura. */
export function mapProduct(row: ProductRow, channelIds: string[] = []): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    description: orUndefined(row.description),
    images: row.images ?? [],
    price: Number(row.price),
    supplierId: orUndefined(row.supplier_id),
    supplierCost: toNumber(row.supplier_cost),
    commissionType: row.commission_type,
    commissionValue: Number(row.commission_value),
    stock: row.stock ?? undefined,
    status: row.status,
    channelIds,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Precio en dólares con dos decimales, o «—» si no hay valor. */
export function money(value?: number): string {
  return value === undefined ? '—' : `$${value.toFixed(2)}`;
}

/** Comisión legible: «10%» o «$5.00». */
export function commissionLabel(product: Pick<Product, 'commissionType' | 'commissionValue'>): string {
  return product.commissionType === 'percent'
    ? `${product.commissionValue}%`
    : money(product.commissionValue);
}
