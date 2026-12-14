import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  Get,
  Param,
  Res,
  BadRequestException,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { join } from "path";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import type { Response } from "express";
import { v4 as uuid } from "uuid";
import { HttpJwtOrApiKeyGuard } from "../auth/jwt-or-api-key.guard";
import { IMAGE_TYPES, sniffImageType } from "./sniff";

// Absolute path, not one derived from cwd: dev runs the server from the package
// directory while the production image runs it from the repo root, so a relative
// path resolves to two different places — and only one of them is the mounted
// volume. UPLOADS_DIR is set explicitly in both compose files.
const UPLOADS_DIR = process.env.UPLOADS_DIR ?? join(process.cwd(), "uploads");

// A fresh volume mounts empty.
mkdirSync(UPLOADS_DIR, { recursive: true });

const NOT_ALLOWED = "Tipo de arquivo não permitido. Use: JPG, PNG, WebP ou GIF.";

/**
 * Files are served from the API's origin, so they must never act as a page:
 * no MIME sniffing, and a CSP that blocks script and sandboxes the document
 * (an <img> that points here is unaffected). Covers SVGs stored before uploads
 * were restricted to raster images.
 */
function setInertHeaders(res: Response) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox");
}

@Controller("uploads")
export class UploadController {
  @Post()
  @UseGuards(HttpJwtOrApiKeyGuard)
  @UseInterceptors(
    FileInterceptor("file", {
      // In memory (5 MB cap) so the bytes are checked before anything is written.
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
      // Cheap early refusal by the declared type; the bytes decide below.
      fileFilter: (_req, file, cb) => {
        if (file.mimetype in IMAGE_TYPES) cb(null, true);
        else cb(new BadRequestException(NOT_ALLOWED), false);
      },
    }),
  )
  uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException("Nenhum arquivo enviado");
    }

    const type = sniffImageType(file.buffer);
    if (!type) throw new BadRequestException(NOT_ALLOWED);

    // Name and extension come from the real type, never from the sent name.
    const filename = `${uuid()}.${IMAGE_TYPES[type]}`;
    mkdirSync(UPLOADS_DIR, { recursive: true });
    writeFileSync(join(UPLOADS_DIR, filename), file.buffer, { flag: "wx" });

    return {
      url: `/uploads/${filename}`,
      filename,
      size: file.size,
      mimetype: type,
    };
  }

  @Get(":filename")
  serveFile(@Param("filename") filename: string, @Res() res: Response) {
    // Sanitize filename to prevent directory traversal
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "");
    const filePath = join(UPLOADS_DIR, safeName);

    setInertHeaders(res);
    if (!existsSync(filePath)) {
      return res.status(404).json({ message: "Arquivo não encontrado" });
    }

    return res.sendFile(filePath);
  }
}
