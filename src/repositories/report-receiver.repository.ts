import dataSource from '@src/db/data-source';
import { ReportReceiver } from '@src/db/entities/report_receiver.entity';
import ResponseError from '@src/error';

const reportReceiverRepository = dataSource.getRepository(ReportReceiver).extend({
  async getByIdAndBranch(id: number, branch_id: number) {
    if (!id || !branch_id || Number.isNaN(id) || Number.isNaN(branch_id))
      throw new ResponseError(404, 'Receiver is not found');
    const receiver = await this.findOne({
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

    if (!receiver) throw new ResponseError(404, 'Receiver is not found');

    return receiver;
  }
});

export default reportReceiverRepository;
