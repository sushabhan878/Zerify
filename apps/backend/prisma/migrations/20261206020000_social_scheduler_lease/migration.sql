CREATE TABLE "social_scheduler_leases" (
    "name" TEXT NOT NULL PRIMARY KEY,
    "owner" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL
);
