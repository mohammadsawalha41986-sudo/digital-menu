CREATE TABLE "branch_memberships" (
    "userId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "role" "BusinessRole" NOT NULL DEFAULT 'VIEWER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "branch_memberships_pkey" PRIMARY KEY ("userId", "branchId")
);

CREATE INDEX "branch_memberships_branchId_idx" ON "branch_memberships"("branchId");

ALTER TABLE "branch_memberships" ADD CONSTRAINT "branch_memberships_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "branch_memberships" ADD CONSTRAINT "branch_memberships_branchId_fkey"
    FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
