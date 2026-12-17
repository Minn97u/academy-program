-- CreateEnum
CREATE TYPE "PaperStatus" AS ENUM ('ANALYZING', 'DONE', 'FAILED');

-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- AlterTable
ALTER TABLE "exam_results" ADD COLUMN     "comment" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "exams" ADD COLUMN     "paper_error" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "paper_status" "PaperStatus";

-- CreateTable
CREATE TABLE "exam_paper_files" (
    "id" SERIAL NOT NULL,
    "exam_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "stored_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_paper_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_questions" (
    "id" SERIAL NOT NULL,
    "exam_id" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "difficulty" "Difficulty" NOT NULL DEFAULT 'MEDIUM',
    "points" DOUBLE PRECISION,
    "remedy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "exam_questions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "exam_paper_files_exam_id_idx" ON "exam_paper_files"("exam_id");

-- CreateIndex
CREATE UNIQUE INDEX "exam_questions_exam_id_number_key" ON "exam_questions"("exam_id", "number");

-- AddForeignKey
ALTER TABLE "exam_paper_files" ADD CONSTRAINT "exam_paper_files_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_questions" ADD CONSTRAINT "exam_questions_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
