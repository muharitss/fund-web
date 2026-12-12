-- CreateEnum
CREATE TYPE "OrganizerType" AS ENUM ('INDIVIDUAL', 'INSTITUTION');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "VerificationDocumentType" AS ENUM ('ID_CARD', 'LEGAL_DOC', 'SUPPORTING');

-- CreateEnum
CREATE TYPE "FundraiserApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "programs"
ADD COLUMN "supporting_doc_url" TEXT,
ADD COLUMN "rejection_reason" TEXT;

-- AlterTable
ALTER TABLE "program_updates"
ADD COLUMN "image_urls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "image_public_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "organizer_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "OrganizerType" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "website_url" TEXT,
    "logo_url" TEXT,
    "logo_public_id" TEXT,
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'DRAFT',
    "rejection_reason" TEXT,
    "verified_at" TIMESTAMP(3),
    "verified_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_documents" (
    "id" TEXT NOT NULL,
    "organizer_id" TEXT NOT NULL,
    "doc_type" "VerificationDocumentType" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "resource_type" TEXT NOT NULL DEFAULT 'image',
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fundraiser_applications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "motivation" TEXT NOT NULL,
    "social_media_url" TEXT,
    "status" "FundraiserApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "rejection_reason" TEXT,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fundraiser_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fundraiser_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "referral_code" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fundraiser_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fundraiser_referrals" (
    "id" TEXT NOT NULL,
    "fundraiser_id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "click_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fundraiser_referrals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fundraiser_attributions" (
    "id" TEXT NOT NULL,
    "donation_id" TEXT NOT NULL,
    "referral_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fundraiser_attributions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizer_profiles_user_id_key" ON "organizer_profiles"("user_id");

-- CreateIndex
CREATE INDEX "organizer_profiles_user_id_idx" ON "organizer_profiles"("user_id");

-- CreateIndex
CREATE INDEX "organizer_profiles_verification_status_idx" ON "organizer_profiles"("verification_status");

-- CreateIndex
CREATE INDEX "verification_documents_organizer_id_idx" ON "verification_documents"("organizer_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_idx" ON "notifications"("user_id", "read_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "fundraiser_applications_user_id_status_idx" ON "fundraiser_applications"("user_id", "status");

-- CreateIndex
CREATE INDEX "fundraiser_applications_status_created_at_idx" ON "fundraiser_applications"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "fundraiser_profiles_user_id_key" ON "fundraiser_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "fundraiser_profiles_referral_code_key" ON "fundraiser_profiles"("referral_code");

-- CreateIndex
CREATE INDEX "fundraiser_profiles_referral_code_idx" ON "fundraiser_profiles"("referral_code");

-- CreateIndex
CREATE INDEX "fundraiser_profiles_is_active_idx" ON "fundraiser_profiles"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "fundraiser_referrals_code_key" ON "fundraiser_referrals"("code");

-- CreateIndex
CREATE INDEX "fundraiser_referrals_code_idx" ON "fundraiser_referrals"("code");

-- CreateIndex
CREATE INDEX "fundraiser_referrals_program_id_idx" ON "fundraiser_referrals"("program_id");

-- CreateIndex
CREATE UNIQUE INDEX "fundraiser_referrals_fundraiser_id_program_id_key" ON "fundraiser_referrals"("fundraiser_id", "program_id");

-- CreateIndex
CREATE UNIQUE INDEX "fundraiser_attributions_donation_id_key" ON "fundraiser_attributions"("donation_id");

-- CreateIndex
CREATE INDEX "fundraiser_attributions_referral_id_created_at_idx" ON "fundraiser_attributions"("referral_id", "created_at");

-- CreateIndex
CREATE INDEX "programs_organizer_id_idx" ON "programs"("organizer_id");

-- CreateIndex
CREATE INDEX "donations_fundraiser_referral_id_idx" ON "donations"("fundraiser_referral_id");

-- AddForeignKey
ALTER TABLE "programs" ADD CONSTRAINT "programs_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "organizer_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_fundraiser_referral_id_fkey" FOREIGN KEY ("fundraiser_referral_id") REFERENCES "fundraiser_referrals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_profiles" ADD CONSTRAINT "organizer_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_profiles" ADD CONSTRAINT "organizer_profiles_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fundraiser_applications" ADD CONSTRAINT "fundraiser_applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fundraiser_applications" ADD CONSTRAINT "fundraiser_applications_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fundraiser_profiles" ADD CONSTRAINT "fundraiser_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fundraiser_referrals" ADD CONSTRAINT "fundraiser_referrals_fundraiser_id_fkey" FOREIGN KEY ("fundraiser_id") REFERENCES "fundraiser_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fundraiser_referrals" ADD CONSTRAINT "fundraiser_referrals_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fundraiser_attributions" ADD CONSTRAINT "fundraiser_attributions_donation_id_fkey" FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fundraiser_attributions" ADD CONSTRAINT "fundraiser_attributions_referral_id_fkey" FOREIGN KEY ("referral_id") REFERENCES "fundraiser_referrals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
