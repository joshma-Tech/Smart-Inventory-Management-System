-- Create Supplier Service Schema
CREATE DATABASE IF NOT EXISTS supplier_service;
USE supplier_service;

-- Drop tables if make new one
DROP TABLE IF EXISTS supplier_performance;
DROP TABLE IF EXISTS delivery_logs;
DROP TABLE IF EXISTS po_items;
DROP TABLE IF EXISTS purchase_orders;
DROP TABLE IF EXISTS contracts;
DROP TABLE IF EXISTS suppliers;

-- 1. Suppliers Table
CREATE TABLE suppliers (
    supplier_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    contact_info VARCHAR(255),
    address TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    rating DECIMAL(3,2),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Contracts Table
CREATE TABLE contracts (
    contract_id INT AUTO_INCREMENT PRIMARY KEY,
    supplier_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    terms TEXT,
    pricing_rules TEXT,
    renewal_status ENUM('pending', 'renewed', 'terminated') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 3. Purchase Orders Table
CREATE TABLE purchase_orders (
    po_id INT AUTO_INCREMENT PRIMARY KEY,
    supplier_id INT NOT NULL,
    branch_id INT NOT NULL, -- Stored as plain INT, validated via API
    order_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status ENUM('draft', 'sent', 'confirmed', 'received', 'cancelled') DEFAULT 'draft',
    expected_delivery DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. PO Items Table
CREATE TABLE IF NOT EXISTS po_items (
    po_item_id INT AUTO_INCREMENT PRIMARY KEY,
    po_id INT NOT NULL,
    product_id INT NOT NULL, -- No FK, validated via API
    qty INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (po_id) REFERENCES purchase_orders(po_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;


-- 5. Delivery Logs Table
CREATE TABLE delivery_logs (
    delivery_id INT AUTO_INCREMENT PRIMARY KEY,
    po_id INT NOT NULL,
    received_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    condition_notes VARCHAR(255),
    batch_id VARCHAR(50),
    FOREIGN KEY (po_id) REFERENCES purchase_orders(po_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 6. Supplier Performance Table
CREATE TABLE supplier_performance (
    performance_id INT AUTO_INCREMENT PRIMARY KEY,
    supplier_id INT NOT NULL,
    on_time_delivery_rate DECIMAL(5,2),
    quality_score DECIMAL(3,2),
    last_review_date DATE,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;
