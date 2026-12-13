-- Baseline. Hand-edited to IF NOT EXISTS so databases created before migrations existed adopt this history.
-- Never edit a migration after it has shipped; generate a new one with `make db-migration`.
CREATE TABLE IF NOT EXISTS `rituals` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`graph` text NOT NULL,
	`thumbnail` blob,
	`thumbnail_type` text,
	`parent_slug` text,
	`featured` integer DEFAULT 0 NOT NULL,
	`views` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `rituals_slug_unique` ON `rituals` (`slug`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `rituals_created` ON `rituals` (`created_at`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `voices` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`ref_audio` blob NOT NULL,
	`ref_text` text NOT NULL,
	`created_at` integer NOT NULL
);
