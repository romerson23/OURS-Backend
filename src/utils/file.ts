import fs, { createWriteStream } from 'fs';
import path, { join } from 'path';
import { Writable } from 'stream';
import wkhtmltopdf from 'wkhtmltopdf';
import * as csv from 'fast-csv';
import type { AnyType } from '@src/types';
import type { ParserOptionsArgs } from 'fast-csv';

export function parseFileToString(urlPath: string, encoding?: any): Promise<string> {
  return new Promise((resolve) => {
    fs.readFile(join(process.cwd(), urlPath), encoding, (err, data) => {
      if (err) return resolve('');
      resolve(data.toString());
    });
  });
}

export async function htmlToPdfBuffer(html: string): Promise<Buffer> {
  const chunks: Uint8Array[] = [];

  return new Promise((resolve, reject) => {
    const writableStream = new Writable({
      write(chunk, encoding, callback) {
        chunks.push(chunk);
        callback();
      }
    });

    wkhtmltopdf(html, { pageSize: 'A4' }).pipe(writableStream);

    writableStream.on('finish', () => resolve(Buffer.concat(chunks)));
    writableStream.on('error', reject);
  });
}

export async function htmlToPdfFile(html: string, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const stream = wkhtmltopdf(html, { pageSize: 'A4' }).pipe(createWriteStream(outputPath));

    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

export async function parseCSV<T extends AnyType = AnyType>(
  file: Express.Multer.File,
  opts?: ParserOptionsArgs
): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const rows: T[] = [];

    fs.createReadStream(path.resolve(file?.path as string)).pipe(
      csv
        .parse(opts)
        .on('error', (err) => reject(err))
        .on('data', (row) => rows.push(row))
        .on('end', () => {
          resolve(rows);
          fs.unlinkSync(path.resolve(file?.path as string));
        })
    );
  });
}
