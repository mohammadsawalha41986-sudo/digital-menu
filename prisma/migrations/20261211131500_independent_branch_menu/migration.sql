ALTER TABLE "branches" ADD COLUMN "independentMenuId" TEXT;
CREATE UNIQUE INDEX "branches_independentMenuId_key" ON "branches"("independentMenuId");
ALTER TABLE "branches" ADD CONSTRAINT "branches_independentMenuId_fkey"
  FOREIGN KEY ("independentMenuId") REFERENCES "menus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
