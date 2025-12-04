import dataSource from '@src/db/data-source';
import { Branch } from '@src/db/entities/branch.entity';
import { weatherQueue } from '@src/queues';
import type { BulkJobOptions } from 'bullmq';
import { Not } from 'typeorm';

interface Job {
  name: string;
  data: Record<string, any>;
  opts?: BulkJobOptions;
}

const branchRepository = dataSource.getRepository(Branch);

async function syncWeather() {
  const branches = await branchRepository.find({
    where: {
      latitude: Not(parseFloat('0.0000000')),
      longitude: Not(parseFloat('0.0000000'))
    }
  });

  if (branches.length <= 0) return;

  const jobs: Job[] = branches.map((item) => ({
    name: `weather:branch:${item.id}`,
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

  weatherQueue.addBulk(jobs);
}

export { syncWeather };
