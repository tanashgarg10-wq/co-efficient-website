CREATE TABLE `community_records` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`data` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_records_owner_idx` ON `community_records` (`user_id`);--> statement-breakpoint
CREATE TABLE `saved_roadmaps` (
	`user_id` text PRIMARY KEY NOT NULL,
	`plan` text NOT NULL,
	`updated_at` integer NOT NULL
);
