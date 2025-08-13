import { z } from "zod";

export const productLine = z.object({
  productId: z.string().min(1, "Product is required"),
  batchNo: z.string().optional(),
  expiryDate: z.string().optional(), // or z.coerce.date() if you prefer real Date
  quantity: z.coerce.number().int().positive("Qty must be > 0"),
});

export const receiveSchema = z.object({
  purchaseOrderId: z.string().min(1, "PO is required"),
  supplierId: z.string().optional(),
  receivingDate: z.string().optional(),
  receivedBy: z.string().optional(),
  notes: z.string().optional(),
  products: z.array(productLine).min(1, "Add at least one line"),
});

export const defaultValues = {
  purchaseOrderId: "",
  supplierId: "",
  receivingDate: new Date().toISOString().slice(0, 10),
  receivedBy: "",
  notes: "",
  products: [{ productId: "", batchNo: "", expiryDate: "", quantity: 1 }],
};
