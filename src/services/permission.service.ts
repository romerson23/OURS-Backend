import permissionRepository from '@src/repositories/permission.repository';
import { PermissionCategory } from '@src/types/permission';
import { ucFirst } from '@src/utils/helpers';

async function getList() {
  const permissions = await permissionRepository.createQueryBuilder('permissions').cache(3000).getMany();
  const names = permissions.map((v) => v.name);

  const data = PermissionCategory.reduce((prev: Record<string, any>[], curr) => {
    const regex = new RegExp(`^([a-z]+)-(${curr})$`);
    prev.push({
      title: ucFirst(curr.replace(/-/, ' ')),
      permissions: names
        .filter((v) => regex.test(v))
        .map((val) => {
          const matches = val.match(regex);

          return {
            label: matches ? matches[1] : '',
            value: val
          };
        })
    });
    return prev;
  }, []);

  return data;
}

export default {
  getList
};
