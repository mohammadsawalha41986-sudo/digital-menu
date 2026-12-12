ALTER TABLE "branches" ADD COLUMN "workspaceBusinessId" TEXT;
CREATE UNIQUE INDEX "branches_workspaceBusinessId_key" ON "branches"("workspaceBusinessId");
ALTER TABLE "branches" ADD CONSTRAINT "branches_workspaceBusinessId_fkey"
  FOREIGN KEY ("workspaceBusinessId") REFERENCES "businesses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
