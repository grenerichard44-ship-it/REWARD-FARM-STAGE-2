import { db } from '../firebase';
import { collection, doc, writeBatch, getDocs } from 'firebase/firestore';

export async function isDatabaseEmpty(): Promise<boolean> {
  try {
    const adminSnap = await getDocs(collection(db, 'admin_users'));
    return adminSnap.empty;
  } catch (e) {
    console.error('Error checking if db is empty:', e);
    return true;
  }
}

export async function seedDummyData() {
  const batch = writeBatch(db);

  // Seed Admin Users only - no mock farms, no mock campaigns, no mock data!
  const admins = [
    {
      id: 'admin_1',
      user_id: 'owner_user_id',
      role: 'super_admin',
      invited_by: null,
      disabled_at: null,
      last_login_at: new Date().toISOString(),
      created_at: new Date('2026-06-20T08:00:00Z').toISOString(),
      email: 'owner@rewardfarm.com'
    },
    {
      id: 'admin_2',
      user_id: 'staff_user_id',
      role: 'admin',
      invited_by: 'admin_1',
      disabled_at: null,
      last_login_at: new Date().toISOString(),
      created_at: new Date('2026-07-10T12:00:00Z').toISOString(),
      email: 'staff.alex@rewardfarm.com'
    },
    {
      id: 'admin_chessney',
      user_id: 'chessney_user_id',
      role: 'super_admin',
      invited_by: null,
      disabled_at: null,
      last_login_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      email: 'chessneythekenny@gmail.com'
    }
  ];

  admins.forEach(a => {
    const ref = doc(db, 'admin_users', a.user_id);
    batch.set(ref, a);
  });

  await batch.commit();
}
