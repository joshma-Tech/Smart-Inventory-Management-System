Supplier Service - Logical ERD Schema (Microservice-Ready)

============================================================
1. suppliers (CORE ENTITY)
------------------------------------------------------------
Purpose:
    Stores master records for all suppliers approved by HQ.
    This is the **foundation** of the supplier service, as
    all other tables reference suppliers directly.

Key Fields:
    - supplier_id (PK)
    - name
    - contact_info
    - address
    - is_active
    - rating
    - notes
    - created_at

**Justification**:
    This is **necessary** because without a supplier master table,
    HQ cannot identify vendors, manage contacts, or track performance.
    It is referenced by purchase_orders, contracts, and performance metrics.

============================================================
2. contracts
------------------------------------------------------------
Purpose:
    Holds formal agreements between HQ and each supplier.

Key Fields:
    - contract_id (PK)
    - supplier_id (FK → suppliers)
    - start_date, end_date
    - terms, pricing_rules
    - renewal_status
    - created_at

**Justification**:
    **Critical** for legal compliance and long-term supplier relationships.
    HQ needs quick access to terms & renewal statuses to avoid lapses.

============================================================
3. purchase_orders (CORE ENTITY)
------------------------------------------------------------
Purpose:
    The central link between HQ branch demand and supplier fulfillment.

Key Fields:
    - po_id (PK)
    - supplier_id (FK → suppliers)
    - branch_id (INT - validated via API)
    - order_date
    - status
    - expected_delivery
    - created_at

**Justification**:
    This is the **bridge** between inventory needs and supplier action.
    Without POs, there is no formal request to suppliers.

============================================================
4. po_items
------------------------------------------------------------
Purpose:
    Lists every product ordered within a purchase order.

Key Fields:
    - po_item_id (PK)
    - po_id (FK → purchase_orders)
    - product_id (INT - validated via API)
    - qty
    - unit_price

**Justification**:
    **Essential** for order accuracy and inventory updates.
    Allows HQ to know exactly what was ordered from each supplier.

============================================================
5. delivery_logs
------------------------------------------------------------
Purpose:
    Records each delivery against its purchase order.

Key Fields:
    - delivery_id (PK)
    - po_id (FK → purchase_orders)
    - received_date
    - condition_notes
    - batch_id

**Justification**:
    This is **important** for accountability, quality control,
    and for linking stock batches to suppliers.

============================================================
6. supplier_performance
------------------------------------------------------------
Purpose:
    Tracks performance metrics for each supplier.

Key Fields:
    - performance_id (PK)
    - supplier_id (FK → suppliers)
    - on_time_delivery_rate
    - quality_score
    - last_review_date

**Justification**:
    **Necessary** for supplier evaluation and decision-making.
    Helps HQ decide whether to renew, renegotiate, or terminate contracts.

============================================================
Relationship Summary:
------------------------------------------------------------
suppliers 1---* contracts
suppliers 1---* purchase_orders
purchase_orders 1---* po_items
purchase_orders 1---* delivery_logs
suppliers 1---* supplier_performance

============================================================
Microservice Design Note:
------------------------------------------------------------
- All foreign keys only reference tables inside the supplier_service DB.
- Cross-service relationships (e.g., branch_id, product_id) are stored as plain integers
  and validated in the application layer (Node.js/Express API).
- This avoids SQL errors in Docker and keeps services decoupled.

============================================================
Business Importance:
------------------------------------------------------------
This schema ensures that HQ can:
    1. Maintain an **approved supplier list**
    2. Store and track **contracts**
    3. Create, track, and manage **purchase orders**
    4. Record deliveries for **quality assurance**
    5. Evaluate suppliers for **strategic decisions**
