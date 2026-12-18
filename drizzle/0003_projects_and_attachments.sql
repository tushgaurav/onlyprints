CREATE TABLE `order_attachments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`file_id` text,
	`name` text NOT NULL,
	`content_type` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `order_attachments_order_idx` ON `order_attachments` (`order_id`);--> statement-breakpoint
ALTER TABLE `orders` ADD `kind` text DEFAULT 'print' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `service` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `project_title` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `brief` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `details` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `company` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `quoted_total` integer;--> statement-breakpoint
CREATE INDEX `orders_kind_idx` ON `orders` (`kind`);