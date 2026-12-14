CREATE TABLE `study_cards` (
	`user_id` text NOT NULL,
	`pack_id` text NOT NULL,
	`item_id` text NOT NULL,
	`card` text NOT NULL,
	`due` integer NOT NULL,
	PRIMARY KEY(`user_id`, `pack_id`, `item_id`),
	FOREIGN KEY (`user_id`,`pack_id`) REFERENCES `study_packs`(`user_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `study_cards_due` ON `study_cards` (`user_id`,`due`);--> statement-breakpoint
CREATE TABLE `study_packs` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`pack` text NOT NULL,
	`pages` text,
	`origin` text NOT NULL,
	`slug` text,
	`parent_slug` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`) REFERENCES `auth_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `study_packs_updated` ON `study_packs` (`user_id`,`updated_at`);--> statement-breakpoint
CREATE TABLE `study_reviews` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`pack_id` text NOT NULL,
	`item_id` text NOT NULL,
	`entry` text NOT NULL,
	`reviewed_at` integer NOT NULL,
	FOREIGN KEY (`user_id`,`pack_id`) REFERENCES `study_packs`(`user_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `study_reviews_pack` ON `study_reviews` (`user_id`,`pack_id`);--> statement-breakpoint
CREATE TABLE `user_prefs` (
	`user_id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `auth_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `challenges` ADD `user_id` text REFERENCES auth_user(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `packs` ADD `user_id` text REFERENCES auth_user(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `rituals` ADD `user_id` text REFERENCES auth_user(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `sessions` ADD `user_id` text REFERENCES auth_user(id) ON DELETE cascade;--> statement-breakpoint
CREATE INDEX `sessions_user_kind` ON `sessions` (`user_id`,`kind`,`created_at`);--> statement-breakpoint
ALTER TABLE `voices` ADD `user_id` text REFERENCES auth_user(id) ON DELETE cascade;