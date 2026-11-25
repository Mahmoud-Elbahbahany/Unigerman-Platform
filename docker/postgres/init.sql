-- ==============================================================================
-- UniGerman PostgreSQL Database Initialization Script
-- ==============================================================================

-- Enable standard extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- Set default timezone to Africa/Cairo per Constitution Principle I
ALTER DATABASE unigerman SET timezone TO 'Africa/Cairo';
