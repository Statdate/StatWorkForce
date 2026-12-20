CREATE TABLE "StaffDeadline" (
 "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "item" TEXT NOT NULL,
 "due" DATE NOT NULL,
 "updatedBy" TEXT NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 PRIMARY KEY ("workerId","item")
);
