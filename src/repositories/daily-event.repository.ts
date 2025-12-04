import dataSource from '@src/db/data-source';
import { DailyEvent } from '@src/db/entities/daily_event.entity';
import ResponseError from '@src/error';

const dailyEventRepository = dataSource.getRepository(DailyEvent).extend({
  async getByIdAndBranch(id: number, branch_id: number) {
    if (Number.isNaN(id) || Number.isNaN(branch_id)) throw new ResponseError(404, 'Event is not found');
    const dailyEvent = await this.findOne({
      relations: {
        branch: true
      },
      where: {
        id,
        branch: {
          id: branch_id
        }
      }
    });

    if (!dailyEvent) throw new ResponseError(404, 'Event is not found');

    return dailyEvent;
  }
});

export default dailyEventRepository;
