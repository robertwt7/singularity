CREATE TABLE `pack_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pack_slug` text NOT NULL,
	`client_id` text NOT NULL,
	`name` text NOT NULL,
	`correct` integer NOT NULL,
	`total` integer NOT NULL,
	`score` integer NOT NULL,
	`duration_ms` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`pack_slug`) REFERENCES `packs`(`slug`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pack_attempts_first` ON `pack_attempts` (`pack_slug`,`client_id`);--> statement-breakpoint
CREATE INDEX `pack_attempts_rank` ON `pack_attempts` (`pack_slug`,`score`);--> statement-breakpoint
CREATE TABLE `pack_flags` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pack_slug` text NOT NULL,
	`item_id` text NOT NULL,
	`client_id` text NOT NULL,
	`reason` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`pack_slug`) REFERENCES `packs`(`slug`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pack_flags_once` ON `pack_flags` (`pack_slug`,`item_id`,`client_id`);--> statement-breakpoint
CREATE TABLE `packs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`pack` text NOT NULL,
	`author` text DEFAULT '' NOT NULL,
	`client_id` text NOT NULL,
	`parent_slug` text,
	`featured` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `packs_slug_unique` ON `packs` (`slug`);--> statement-breakpoint
CREATE INDEX `packs_created` ON `packs` (`created_at`);