CREATE TABLE esms.customer_tbl (
	id BIGINT auto_increment NOT NULL,
	customer_name varchar(100) NOT NULL,
	customer_phone varchar(100) NULL,
	customer_address varchar(100) NULL,
	rowversion INT NOT NULL DEFAULT 1,
	created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT customer_tbl_pk PRIMARY KEY (id)
)
ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_general_ci;

CREATE TABLE esms.service_transaction_tbl (
	id BIGINT auto_increment NOT NULL,
	transaction_code VARCHAR(25) NOT NULL UNIQUE,
	customer_id BIGINT NOT NULL,
	transaction_date DATE NOT NULL,
	status VARCHAR(25) NULL,
	finished_date DATE NULL,
	invoice_date DATE NULL,
	payment_date DATE NULL,
	proof_of_payment BLOB NULL,
	total_payment DECIMAL(22,6),
	rowversion INT NOT NULL DEFAULT 1,
	created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT service_transaction_tbl_pk PRIMARY KEY (id),
	CONSTRAINT fk_service_transaction_customer FOREIGN KEY (customer_id) REFERENCES customer_tbl(id),
	INDEX idx_service_transaction_order_date (transaction_date)
)
ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_general_ci;

CREATE TABLE esms.service_transaction_dtl_tbl (
	id BIGINT auto_increment NOT NULL,
	transaction_id BIGINT NOT NULL,
	item_name VARCHAR(250) NOT NULL,
	symptom VARCHAR(500) NULL,
	breakdown VARCHAR(500) NULL,
	solution VARCHAR(500) NULL,
	price DECIMAL(22,6),
	rowversion INT NOT NULL DEFAULT 1,
	created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT service_transaction_dtl_tbl_pk PRIMARY KEY (id),
	CONSTRAINT fk_service_transaction_dtl_tbl FOREIGN KEY (transaction_id) REFERENCES service_transaction_tbl(id),
	INDEX idx_service_transaction_dtl_transaction_id (transaction_id)
)
ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_general_ci;

CREATE TABLE esms.service_transaction_dtl_photo_tbl (
	id BIGINT auto_increment NOT NULL,
	transaction_id BIGINT NOT NULL,
	transaction_dtl_id BIGINT NOT NULL,
	photo BLOB NOT NULL,
	caption VARCHAR(50) NULL,
	rowversion INT NOT NULL DEFAULT 1,
	created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT service_transaction_dtl_photo_tbl_pk PRIMARY KEY (id),
	CONSTRAINT fk_service_transaction_dtl_photo_tbl FOREIGN KEY (transaction_dtl_id) REFERENCES service_transaction_dtl_tbl(id),
	INDEX idx_service_transaction_dtl_photo_transaction_id (transaction_id)
)
ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_general_ci;

CREATE TABLE `user_tbl` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(25) NOT NULL,
  `password` text NOT NULL,
  `email` varchar(100) NOT NULL,
  `rowversion` INT NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_tbl_username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE esms.audit_trail_tbl (
	id BIGINT auto_increment NOT NULL,
	model VARCHAR(100) NOT NULL,
	service_name VARCHAR(150) NOT NULL,
	package_name VARCHAR(150) NULL,
	record_id BIGINT NOT NULL,
	action VARCHAR(50) NOT NULL,
	old_record LONGTEXT NULL,
	new_record LONGTEXT NULL,
	user_id BIGINT NULL,
	username VARCHAR(100) NULL,
	source_id BIGINT NULL,
	source_service_name VARCHAR(150) NULL,
	source_package_name VARCHAR(150) NULL,
	source_url VARCHAR(500) NULL,
	source_menu_url VARCHAR(500) NULL,
	created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT audit_trail_tbl_pk PRIMARY KEY (id),
	INDEX idx_audit_trail_model_record (model, record_id),
	INDEX idx_audit_trail_source_id (source_id)
)
ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_general_ci;

CREATE TABLE esms.payment_method_tbl (
	id BIGINT auto_increment NOT NULL,
	method_name VARCHAR(100) NOT NULL,
	account_number VARCHAR(100) NULL,
	account_holder_name VARCHAR(100) NULL,
	rowversion INT NOT NULL DEFAULT 1,
	created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT payment_method_tbl_pk PRIMARY KEY (id),
	CONSTRAINT uk_payment_method_tbl_method_name UNIQUE (method_name)
)
ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_general_ci;

CREATE TABLE esms.invoice_payment_tbl (
	id BIGINT auto_increment NOT NULL,
	invoice_code VARCHAR(25) NOT NULL UNIQUE,
	transaction_id BIGINT NOT NULL,
	payment_method_id BIGINT NOT NULL,
	date_generated DATE NOT NULL,
	payment_amount DECIMAL(22,6) NULL,
	proof_of_payment MEDIUMBLOB NULL,
	reference_code VARCHAR(100) NULL,
	status VARCHAR(25) NOT NULL,
	rowversion INT NOT NULL DEFAULT 1,
	created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT invoice_payment_tbl_pk PRIMARY KEY (id),
	CONSTRAINT fk_invoice_payment_transaction FOREIGN KEY (transaction_id) REFERENCES service_transaction_tbl(id),
	CONSTRAINT fk_invoice_payment_payment_method FOREIGN KEY (payment_method_id) REFERENCES payment_method_tbl(id),
	INDEX idx_invoice_payment_transaction_id (transaction_id)
)
ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_general_ci;
