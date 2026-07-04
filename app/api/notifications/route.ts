// Lists the caller's notifications + unread count, filtered by department access.
import { isResponse, json, requireUser } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { listNotifications, unreadCount } from '@/lib/notifications';

// Returns the caller's notifications and unread count, scoped to accessible departments.
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  // Department isolation: hide notifications whose ticket is no longer accessible
  // (e.g. after a cross-department transfer).
  const scope = departmentScope(auth);
  const [items, unread] = await Promise.all([listNotifications(auth.id, scope), unreadCount(auth.id, scope)]);
  return json({ notifications: items, unread });
}
