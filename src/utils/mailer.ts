import env from '@config/index';
import ResponseError from '@src/error';
import { createTransport, type SendMailOptions } from 'nodemailer';
import mustache from 'mustache';
import { parseFileToString } from './file';
import logger from './logger';
import { retryRequest } from './batch-request';

type MailTemplate = 'reset-password' | 'send-credential' | 'report-pnl';

interface MailOptions extends SendMailOptions {
  from: string;
  to: string;
  subject: string;
  template: MailTemplate;
  context: Record<string, any>;
}

const transporter = createTransport({
  host: env.MAILER_HOST,
  port: env.MAILER_PORT,
  secure: true,
  auth: {
    user: env.MAILER_USER,
    pass: env.MAILER_PASSWORD
  },
  connectionTimeout: 10000, // 10 seconds
  greetingTimeout: 10000, // 10 seconds
  socketTimeout: 10000 // 10 seconds
});

export async function useMailer(options: MailOptions) {
  try {
    const template = await parseFileToString(`./src/views/${options.template}.html`, 'utf8');

    const MAILER_TIMEOUT_DELAY = 3000; // 3 seconds
    const MAILER_MAX_RETRY = 3;
    await retryRequest(
      async () => {
        const res = await transporter.sendMail({
          html: mustache.render(template, { ...options.context, url: env.WEBSITE_URL }),
          ...options
        });

        if (res.rejected.length > 0) {
          throw new Error(`Email rejected: ${res.rejected.join(', ')}`);
        }

        logger.info(`Email accepted by SMTP server: ${res.messageId}`);
        return res;
      },
      MAILER_MAX_RETRY,
      MAILER_TIMEOUT_DELAY
    );
  } catch (error: any) {
    logger.fatal(error);
    throw new ResponseError(500, error);
  }
}
