import dataSource from '@src/db/data-source';
import { ReportReceiver } from '@src/db/entities/report_receiver.entity';
import { pnlQueue } from '@src/queues';
import type { BulkJobOptions } from 'bullmq';
import { IsNull, Not } from 'typeorm';

interface Job {
  name: string;
  data: Record<string, any>;
  opts?: BulkJobOptions;
}

const reportReceiverRepository = dataSource.getRepository(ReportReceiver);

async function sendReport() {
  const receivers = await reportReceiverRepository.find({
    relations: {
      branch: true
    },
    where: {
      branch: {
        id: Not(IsNull())
      }
    }
  });

  if (receivers.length <= 0) return;

  const jobs: Job[] = receivers.map((item) => ({
    name: `report:receiver:${item.id}`,
    data: item,
    opts: {
      removeOnComplete: true,
      removeOnFail: true,
      attempts: 2,
      backoff: {
        type: 'fixed',
        delay: 5000
      }
    }
  }));

  pnlQueue.addBulk(jobs);
}

export { sendReport };
