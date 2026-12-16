DROP INDEX "account_user_idx";--> statement-breakpoint
DROP INDEX "addresses_user_idx";--> statement-breakpoint
DROP INDEX "colors_name_unique";--> statement-breakpoint
DROP INDEX "materials_slug_unique";--> statement-breakpoint
DROP INDEX "order_events_order_idx";--> statement-breakpoint
DROP INDEX "order_items_order_idx";--> statement-breakpoint
DROP INDEX "orders_reference_idx";--> statement-breakpoint
DROP INDEX "orders_user_idx";--> statement-breakpoint
DROP INDEX "orders_email_idx";--> statement-breakpoint
DROP INDEX "orders_status_idx";--> statement-breakpoint
DROP INDEX "orders_created_idx";--> statement-breakpoint
DROP INDEX "qualities_name_unique";--> statement-breakpoint
DROP INDEX "session_token_unique";--> statement-breakpoint
DROP INDEX "session_user_idx";--> statement-breakpoint
DROP INDEX "user_email_unique";--> statement-breakpoint
DROP INDEX "verification_identifier_idx";--> statement-breakpoint
ALTER TABLE `order_items` ALTER COLUMN "grams" TO "grams" integer;--> statement-breakpoint
CREATE INDEX `account_user_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE INDEX `addresses_user_idx` ON `addresses` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `colors_name_unique` ON `colors` (`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `materials_slug_unique` ON `materials` (`slug`);--> statement-breakpoint
CREATE INDEX `order_events_order_idx` ON `order_events` (`order_id`);--> statement-breakpoint
CREATE INDEX `order_items_order_idx` ON `order_items` (`order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `orders_reference_idx` ON `orders` (`reference`);--> statement-breakpoint
CREATE INDEX `orders_user_idx` ON `orders` (`user_id`);--> statement-breakpoint
CREATE INDEX `orders_email_idx` ON `orders` (`email`);--> statement-breakpoint
CREATE INDEX `orders_status_idx` ON `orders` (`status`);--> statement-breakpoint
CREATE INDEX `orders_created_idx` ON `orders` (`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `qualities_name_unique` ON `qualities` (`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `session_user_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);--> statement-breakpoint
ALTER TABLE `order_items` ALTER COLUMN "line_total" TO "line_total" integer;--> statement-breakpoint
ALTER TABLE `order_items` ALTER COLUMN "volume" TO "volume" real;--> statement-breakpoint
ALTER TABLE `order_items` ALTER COLUMN "area" TO "area" real;--> statement-breakpoint
ALTER TABLE `order_items` ALTER COLUMN "size_x" TO "size_x" real;--> statement-breakpoint
ALTER TABLE `order_items` ALTER COLUMN "size_y" TO "size_y" real;--> statement-breakpoint
ALTER TABLE `order_items` ALTER COLUMN "size_z" TO "size_z" real;--> statement-breakpoint
ALTER TABLE `order_items` ALTER COLUMN "triangles" TO "triangles" integer;--> statement-breakpoint
ALTER TABLE `order_items` ADD `source_url` text;