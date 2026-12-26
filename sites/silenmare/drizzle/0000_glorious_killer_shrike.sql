CREATE TABLE `captains` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`flag` text NOT NULL,
	`containers` integer DEFAULT 0 NOT NULL,
	`updated` integer DEFAULT 0 NOT NULL,
	`receipt` text
);
--> statement-breakpoint
CREATE INDEX `captains_ranking` ON `captains` (`containers`,`updated`,`id`);