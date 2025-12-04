import dataSource from '@src/db/data-source';
import { Branch } from '@src/db/entities/branch.entity';
import ResponseError from '@src/error';

const branchRepository = dataSource.getRepository(Branch).extend({
  async getById(id: number): Promise<Branch> {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Branch is not found');
    const branch = await this.findOne({
      where: { id }
    });

    if (!branch) throw new ResponseError(404, 'Branch is not found');

    return branch;
  }
});

export default branchRepository;
