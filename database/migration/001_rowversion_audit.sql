SET @schema_name = DATABASE();

SET @statement = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'customer_tbl' AND COLUMN_NAME = 'rowversion'
    ),
    'SELECT 1',
    'ALTER TABLE customer_tbl ADD COLUMN rowversion INT NOT NULL DEFAULT 1'
  )
);
PREPARE alter_customer_rowversion FROM @statement;
EXECUTE alter_customer_rowversion;
DEALLOCATE PREPARE alter_customer_rowversion;

SET @statement = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'service_transaction_tbl' AND COLUMN_NAME = 'rowversion'
    ),
    'SELECT 1',
    'ALTER TABLE service_transaction_tbl ADD COLUMN rowversion INT NOT NULL DEFAULT 1'
  )
);
PREPARE alter_service_transaction_rowversion FROM @statement;
EXECUTE alter_service_transaction_rowversion;
DEALLOCATE PREPARE alter_service_transaction_rowversion;

SET @statement = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'service_transaction_dtl_tbl' AND COLUMN_NAME = 'rowversion'
    ),
    'SELECT 1',
    'ALTER TABLE service_transaction_dtl_tbl ADD COLUMN rowversion INT NOT NULL DEFAULT 1'
  )
);
PREPARE alter_service_transaction_dtl_rowversion FROM @statement;
EXECUTE alter_service_transaction_dtl_rowversion;
DEALLOCATE PREPARE alter_service_transaction_dtl_rowversion;

SET @statement = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'service_transaction_dtl_photo_tbl' AND COLUMN_NAME = 'rowversion'
    ),
    'SELECT 1',
    'ALTER TABLE service_transaction_dtl_photo_tbl ADD COLUMN rowversion INT NOT NULL DEFAULT 1'
  )
);
PREPARE alter_service_transaction_dtl_photo_rowversion FROM @statement;
EXECUTE alter_service_transaction_dtl_photo_rowversion;
DEALLOCATE PREPARE alter_service_transaction_dtl_photo_rowversion;

SET @statement = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'user_tbl' AND COLUMN_NAME = 'rowversion'
    ),
    'SELECT 1',
    'ALTER TABLE user_tbl ADD COLUMN rowversion INT NOT NULL DEFAULT 1'
  )
);
PREPARE alter_user_rowversion FROM @statement;
EXECUTE alter_user_rowversion;
DEALLOCATE PREPARE alter_user_rowversion;

SET @statement = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'service_transaction_tbl' AND COLUMN_NAME = 'customer_id' AND DATA_TYPE IN ('varchar', 'char', 'text')
    ),
    'ALTER TABLE service_transaction_tbl MODIFY COLUMN customer_id BIGINT NOT NULL',
    'SELECT 1'
  )
);
PREPARE alter_customer_id_type FROM @statement;
EXECUTE alter_customer_id_type;
DEALLOCATE PREPARE alter_customer_id_type;

CREATE TABLE IF NOT EXISTS audit_trail_tbl (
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
