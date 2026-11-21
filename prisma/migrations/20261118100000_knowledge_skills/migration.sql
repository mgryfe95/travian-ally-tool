ALTER TABLE "AiChat" ADD COLUMN "skillId" INTEGER;

CREATE TABLE "KnowledgeTable" (
    "id" SERIAL NOT NULL,
    "ownerId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'private',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "createdByAi" BOOLEAN NOT NULL DEFAULT false,
    "proposalNote" TEXT NOT NULL DEFAULT '',
    "proposedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "KnowledgeTable_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "KnowledgeTable_ownerId_idx" ON "KnowledgeTable"("ownerId");
CREATE INDEX "KnowledgeTable_status_idx" ON "KnowledgeTable"("status");

CREATE TABLE "KnowledgeColumn" (
    "id" SERIAL NOT NULL,
    "tableId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'text',
    "options" JSONB NOT NULL DEFAULT '[]',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "KnowledgeColumn_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "KnowledgeColumn_tableId_name_key" ON "KnowledgeColumn"("tableId", "name");
ALTER TABLE "KnowledgeColumn" ADD CONSTRAINT "KnowledgeColumn_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "KnowledgeTable"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "KnowledgeRow" (
    "id" SERIAL NOT NULL,
    "tableId" INTEGER NOT NULL,
    "cells" JSONB NOT NULL DEFAULT '{}',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "KnowledgeRow_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "KnowledgeRow_tableId_sortOrder_idx" ON "KnowledgeRow"("tableId", "sortOrder");
ALTER TABLE "KnowledgeRow" ADD CONSTRAINT "KnowledgeRow_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "KnowledgeTable"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "KnowledgeDoc" (
    "id" SERIAL NOT NULL,
    "ownerId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'private',
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "tableId" INTEGER,
    "rowId" INTEGER,
    "columnId" INTEGER,
    "createdByAi" BOOLEAN NOT NULL DEFAULT false,
    "proposalNote" TEXT NOT NULL DEFAULT '',
    "proposedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "KnowledgeDoc_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "KnowledgeDoc_rowId_columnId_key" ON "KnowledgeDoc"("rowId", "columnId");
CREATE INDEX "KnowledgeDoc_ownerId_idx" ON "KnowledgeDoc"("ownerId");
CREATE INDEX "KnowledgeDoc_tableId_idx" ON "KnowledgeDoc"("tableId");

CREATE TABLE "AiSkill" (
    "id" SERIAL NOT NULL,
    "ownerId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'private',
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "instructions" TEXT NOT NULL DEFAULT '',
    "tableIds" INTEGER[],
    "proposalNote" TEXT NOT NULL DEFAULT '',
    "proposedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AiSkill_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AiSkill_ownerId_idx" ON "AiSkill"("ownerId");

-- Neues Recht: Wissen/Skills für die Allianz freigeben (Moderatoren standardmäßig, sofern die Matrix schon angelegt ist)
INSERT INTO "RolePermission" ("role", "permission")
SELECT 'MODERATOR', 'knowledge.manage' WHERE EXISTS (SELECT 1 FROM "RolePermission")
ON CONFLICT DO NOTHING;
