import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { getLayout, updateLayout, uploadLayoutImage } from '../controllers/layoutController';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware';

const router = Router();

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, '../../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer disk storage settings
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, 'blueprint-' + uniqueSuffix + ext);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|gif|webp|svg/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);

    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Only standard image files are allowed!'));
    }
  },
});

router.get('/', getLayout);
router.put('/', authenticateToken, requireAdmin, updateLayout);
router.post('/upload', authenticateToken, requireAdmin, upload.single('image'), uploadLayoutImage);

export default router;
