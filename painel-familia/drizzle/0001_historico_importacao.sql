CREATE TABLE `import_history` (
	`id` text PRIMARY KEY NOT NULL,
	`recorded` integer NOT NULL,
	`payload` text NOT NULL
);
