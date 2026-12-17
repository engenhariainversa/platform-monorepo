import { Module } from "@nestjs/common";
import { UploadController } from "./upload.controller";

// The controller keeps uploads in memory (multer memoryStorage), checks the bytes and writes
// them to UPLOADS_DIR itself; it also creates that folder. Nothing else touches the disk.
@Module({
  controllers: [UploadController],
})
export class UploadModule {}
