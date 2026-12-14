import { adminRoute, readJson } from '@/lib/api';
import { addMember } from '@/lib/team';

export const POST = adminRoute(async (request, { user }) => ({ member: addMember(user, await readJson(request)) }));
