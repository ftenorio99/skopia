CREATE TABLE "productivity_timers" (
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"mode" text,
	"status" text NOT NULL,
	"duration_ms" integer NOT NULL,
	"ends_at" timestamp with time zone,
	"remaining_ms" integer,
	"completed_focus" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "productivity_timers_user_id_kind_pk" PRIMARY KEY("user_id","kind")
);
--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "pomodoro_durations" jsonb;--> statement-breakpoint
ALTER TABLE "productivity_timers" ADD CONSTRAINT "productivity_timers_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;