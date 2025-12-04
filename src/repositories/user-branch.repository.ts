import dataSource from '@src/db/data-source';
import { UserBranch } from '@src/db/entities/user_branch.entity';

const userBranchRepository = dataSource.getRepository(UserBranch).extend({});

export default userBranchRepository;
