CREATE TABLE `mailing_sends` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`mailing_id` integer NOT NULL,
	`email` text NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`html` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`error` text DEFAULT '' NOT NULL,
	`message_id` text,
	`attempted_at` integer,
	FOREIGN KEY (`mailing_id`) REFERENCES `mailings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mailing_sends_address_idx` ON `mailing_sends` (`mailing_id`,`email`);--> statement-breakpoint
CREATE INDEX `mailing_sends_status_idx` ON `mailing_sends` (`mailing_id`,`status`);--> statement-breakpoint
CREATE TABLE `mailings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`subject` text NOT NULL,
	`template` text NOT NULL,
	`test` integer DEFAULT false NOT NULL,
	`recipients` integer NOT NULL,
	`sent_by_id` text,
	`sent_by_name` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `mailings_created_idx` ON `mailings` (`created_at`);