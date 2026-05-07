-- Enable fuzzy string matching extension
-- This is what powers our "similarity search" without needing a vector database
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Index will be created by drizzle migrations, but extension must exist first
