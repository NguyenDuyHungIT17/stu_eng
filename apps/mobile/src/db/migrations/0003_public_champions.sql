CREATE TABLE `custom_scenarios` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`level` text NOT NULL,
	`ai_role` text NOT NULL,
	`user_role` text NOT NULL,
	`goal_vi` text NOT NULL,
	`setting` text NOT NULL,
	`keywords_json` text NOT NULL,
	`opener` text NOT NULL,
	`created_at` integer NOT NULL
);
