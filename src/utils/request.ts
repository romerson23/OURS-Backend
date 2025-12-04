import axios from 'axios';
import type { RawAxiosRequestHeaders } from 'axios';
import { createUrlParams } from './helpers';

export type HTTP_METHOD = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

interface RequestOptions {
  url: string;
  method: HTTP_METHOD;
  body?: Record<string, any>;
  query?: Record<string, any>;
  headers?: RawAxiosRequestHeaders;
  timeout?: number;
  isRawData?: boolean;
}

/**
 * Create HTTP Request
 * @param opts - RequestOptions
 */
export async function doRequest<T = any>(opts: RequestOptions): Promise<T> {
  try {
    const url = opts.url + (opts.query ? '?' + createUrlParams(opts.query) : '');
    const result = await axios({
      url,
      method: opts.method,
      headers: opts.headers,
      data: opts.body,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: opts.timeout ?? 2 * 60000
    });

    return (opts.isRawData ? result : result.data) as T;
  } catch (error) {
    throw error;
  }
}
