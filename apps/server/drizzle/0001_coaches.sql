CREATE TABLE `challenge_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`challenge_slug` text NOT NULL,
	`name` text NOT NULL,
	`count` integer NOT NULL,
	`form_score` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`challenge_slug`) REFERENCES `challenges`(`slug`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `attempts_challenge` ON `challenge_attempts` (`challenge_slug`,`count`);--> statement-breakpoint
CREATE TABLE `challenges` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`exercise` text NOT NULL,
	`target` integer NOT NULL,
	`name` text NOT NULL,
	`client_id` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `challenges_slug_unique` ON `challenges` (`slug`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`client_id` text NOT NULL,
	`kind` text NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`value` integer NOT NULL,
	`score` integer,
	`duration_ms` integer NOT NULL,
	`data` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sessions_client_kind` ON `sessions` (`client_id`,`kind`,`created_at`);