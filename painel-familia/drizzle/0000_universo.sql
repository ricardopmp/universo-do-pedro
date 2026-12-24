CREATE TABLE `guests` (
	`id` text PRIMARY KEY NOT NULL,
	`updated` integer NOT NULL,
	`version` integer NOT NULL,
	`ref` text NOT NULL,
	`name` text NOT NULL,
	`group` text NOT NULL,
	`review` integer NOT NULL,
	`adults` integer NOT NULL,
	`kids` integer NOT NULL,
	`stage` text NOT NULL,
	`sent` integer NOT NULL,
	`note` text NOT NULL,
	CONSTRAINT "guest_review" CHECK(review IN (0,1)),
	CONSTRAINT "guest_adults" CHECK(adults BETWEEN 0 AND 200),
	CONSTRAINT "guest_kids" CHECK(kids BETWEEN 0 AND 200),
	CONSTRAINT "guest_status" CHECK(stage IN ('pending','yes','no')),
	CONSTRAINT "guest_sent" CHECK(sent IN (0,1)),
	CONSTRAINT "guest_confirmation" CHECK(stage!='yes' OR adults+kids>0)
);
--> statement-breakpoint
CREATE TABLE `limits` (
	`bucket` text PRIMARY KEY NOT NULL,
	`attempts` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`updated` integer NOT NULL,
	`version` integer NOT NULL,
	`name` text NOT NULL,
	`message` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `parents` (
	`id` integer PRIMARY KEY NOT NULL,
	`salt` text NOT NULL,
	`verifier` text NOT NULL,
	`created` integer NOT NULL,
	CONSTRAINT "one_parent" CHECK(id=1)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`digest` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`updated` integer NOT NULL,
	`version` integer NOT NULL,
	`title` text NOT NULL,
	`intro` text NOT NULL,
	`date` text NOT NULL,
	`time` text NOT NULL,
	`deadline` text NOT NULL,
	`venue` text NOT NULL,
	`city` text NOT NULL,
	`map` text NOT NULL,
	`instructions` text NOT NULL,
	`signature` text NOT NULL,
	`pix` text NOT NULL,
	`gift` text NOT NULL,
	CONSTRAINT "one_event" CHECK(id='festa')
);
--> statement-breakpoint
CREATE TABLE `suppliers` (
	`id` text PRIMARY KEY NOT NULL,
	`updated` integer NOT NULL,
	`version` integer NOT NULL,
	`name` text NOT NULL,
	`service` text NOT NULL,
	`total` integer NOT NULL,
	`paid` integer NOT NULL,
	CONSTRAINT "supplier_balance" CHECK(total>=0 AND paid>=0 AND paid<=total)
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`updated` integer NOT NULL,
	`version` integer NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`done` integer NOT NULL,
	CONSTRAINT "task_done" CHECK(done IN (0,1))
);
