ALTER TABLE `order_attachments` ADD `added_by` text DEFAULT 'customer' NOT NULL;--> statement-breakpoint
ALTER TABLE `order_attachments` ADD `added_by_name` text;--> statement-breakpoint
ALTER TABLE `order_attachments` ADD `shared_with_customer` integer DEFAULT true NOT NULL;