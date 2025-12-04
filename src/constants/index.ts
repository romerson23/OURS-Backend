import env from '@config/index';
import type { ESBAccount } from '@src/types/esb';

const EMAIL_REGEX = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,6})+$/;

const PASSWORD_REGEX = new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])');

export { EMAIL_REGEX, PASSWORD_REGEX };

export const esbCredentials: ESBAccount[] = [
  {
    code: 'OFB',
    username: env.ESB_USERNAME1,
    password: env.ESB_PASSWORD1,
    apiKey: env.ESB_TOKEN1
  },
  {
    code: 'OBH',
    username: env.ESB_USERNAME2,
    password: env.ESB_PASSWORD2,
    apiKey: env.ESB_TOKEN2
  },
  {
    code: 'AMAOF',
    username: env.ESB_USERNAME3,
    password: env.ESB_PASSWORD3,
    apiKey: env.ESB_TOKEN3
  },
  {
    code: '36OF',
    username: env.ESB_USERNAME4,
    password: env.ESB_PASSWORD4,
    apiKey: env.ESB_TOKEN4
  },
  {
    code: 'ODFM',
    username: env.ESB_USERNAME5,
    password: env.ESB_PASSWORD5,
    apiKey: env.ESB_TOKEN5
  }
];

export const GET_GENERAL_LEDGER_URL = 'https://core-api.esb.co.id/corev1/general-ledger';
