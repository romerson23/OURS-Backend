import { Store } from '@src/db/entities/store.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import storeRepository from '@src/repositories/store.repository';
import type { TStore } from '@src/types/store';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z.object<Record<keyof TStore, any>>({
  name: z.string().trim().min(1, 'Is required')
});

async function create(req: Request) {
  const parsedBody = useValidator<TStore>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(Number(req.params.branch_id));

  const store = new Store();
  store.name = String(parsedBody?.name);
  store.branch = branch;
  const result = await storeRepository.save(store);

  const data = {
    id: result.id,
    name: result.name,
    created_at: result.created_at,
    updated_at: result.updated_at
  };

  return data;
}

async function getList(req: Request) {
  const { page, limit, offset, col, direction, search } = buildPaginationParams(req);
  const branch = await branchRepository.getById(Number(req.params.branch_id));

  const [stores, count] = await storeRepository
    .createQueryBuilder('store')
    .where('store.branch_id = :id AND store.name LIKE :name', { id: branch.id, name: `%${search}%` })
    .orderBy(col, direction)
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: stores.map((v) => ({
      id: v.id,
      name: v.name,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return {
    data
  };
}

async function getDetail(req: Request) {
  const branch = await branchRepository.getById(Number(req.params.branch_id));

  const store = await storeRepository.findOneBy({
    id: parseInt(req.params.store_id, 10),
    branch: {
      id: branch.id
    }
  });

  if (!store) throw new ResponseError(404, 'Store is not found');

  return store;
}

async function update(req: Request) {
  const parsedBody = useValidator<TStore>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(Number(req.params.branch_id));

  const store = await storeRepository.findOneBy({
    id: parseInt(req.params.store_id, 10),
    branch: {
      id: branch.id
    }
  });

  if (!store) throw new ResponseError(404, 'Store is not found');

  store.name = String(parsedBody?.name);
  await storeRepository.save(store);

  return true;
}

async function destroy(req: Request) {
  const branch = await branchRepository.getById(Number(req.params.branch_id));

  const store = await storeRepository.findOneBy({
    id: parseInt(req.params.store_id, 10),
    branch: {
      id: branch.id
    }
  });

  if (!store) throw new ResponseError(404, 'Store is not found');

  await storeRepository.remove(store);

  return true;
}

export default {
  create,
  getList,
  update,
  destroy,
  getDetail
};
