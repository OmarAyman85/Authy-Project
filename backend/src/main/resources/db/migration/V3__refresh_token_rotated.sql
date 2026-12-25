-- Tells a replayed token (used once already: possible theft) from a session the user revoked on purpose.
ALTER TABLE refresh_tokens ADD COLUMN rotated BOOLEAN NOT NULL DEFAULT FALSE;
