-- CreateTable
CREATE TABLE "patient_status_changes" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "from_status" "PatientStatus",
    "to_status" "PatientStatus" NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_status_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "patient_status_changes_patient_id_changed_at_idx" ON "patient_status_changes"("patient_id", "changed_at");

-- AddForeignKey
ALTER TABLE "patient_status_changes" ADD CONSTRAINT "patient_status_changes_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill: every existing patient gets its initial status as the first history entry
INSERT INTO "patient_status_changes" (id, patient_id, from_status, to_status, changed_at)
SELECT gen_random_uuid(), id, NULL, status, created_at FROM "patients";
