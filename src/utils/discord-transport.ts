import { Writable } from 'stream';
import { doRequest } from './request';
import env from '@config/index';

interface LogObject {
  level: number;
  time: number;
  pid?: number;
  hostname?: string;
  msg: string;
  [key: string]: any;
}

class DiscordTransport extends Writable {
  constructor() {
    super({ objectMode: true });
  }

  private async sendToDiscord(content: string): Promise<void> {
    try {
      doRequest({
        method: 'POST',
        url: env.DISCORD_WEBHOOK_URL,
        headers: {
          'Content-Type': 'application/json'
        },
        body: { content }
      });
    } catch (error: any) {
      console.error('Failed to send log to Discord', error.message);
    }
  }

  async _write(chunk: any, _encoding: BufferEncoding, callback: (error?: Error | null) => void) {
    try {
      const log: LogObject = JSON.parse(chunk.toString());

      if (log.level > 50) {
        const formattedLog = `**[🔴ERROR]: ${log.msg}**\n\`\`\`json\n${JSON.stringify(log, null, 2)}\n\`\`\``;

        await this.sendToDiscord(formattedLog);
      }
    } catch (error: any) {
      callback(error);
    }
  }
}

const discordTransport = () => new DiscordTransport();

export default discordTransport;
