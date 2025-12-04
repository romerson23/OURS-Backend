import multer from 'multer';
import fs from 'fs';
import ResponseError from '@src/error';
import type { MIME_TYPE } from '@src/types';

type RuleOption = {
  mimes: MIME_TYPE[];
  maxSize?: number;
  required?: boolean;
};

const defaultRuleOption: RuleOption = {
  maxSize: 1000000,
  mimes: [],
  required: false
};

/* Multer storage configuration */
const storage = multer.diskStorage({
  destination: (req, res, cb) => {
    if (!fs.existsSync('uploads/')) {
      fs.mkdirSync('uploads/');
    }
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '_' + file.originalname);
  }
});

/**
 * Validate uploaded file
 * @param file - Express request file
 * @param options - RuleOption
 * @returns Validated file
 */
export const validateUploadedFile = (
  file: Express.Multer.File,
  options: RuleOption = defaultRuleOption
): Express.Multer.File => {
  if (options.required && !file) {
    throw new ResponseError(400, 'Invalid file');
  }

  const validMimes = new Set(options.mimes);
  if (!validMimes.has(file.mimetype as MIME_TYPE)) {
    throw new ResponseError(400, 'File format is not supported');
  }

  if (file.size > Number(options.maxSize)) {
    throw new ResponseError(400, 'File size is too large');
  }
  return file;
};

export const uploader = multer({ storage });
