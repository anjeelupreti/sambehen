import type { Metadata } from 'next';

import { Money } from '@/components/money';
import { ProfileEditor } from '@/components/customer/profile-editor';
import { NotificationSettings } from '@/components/notifications/notification-settings';
import { ActivityList, type MyTransaction } from '@/components/portal/activity-list';
import { Badge } from '@/components/ui/badge';
import { customerGet } from '@/lib/customer-api';
import { formatDateTime } from '@/lib/money';
import type { components } from '@/lib/api-schema';
import { CUSTOMER_STATUS_VARIANT } from '@/lib/status';

type CustomerProfile = components['schemas']['CustomerProfileDto'];

export const metadata: Metadata = { title: 'Your profile' };

/** Statuses worth telling the player about; "active" and "inactive" are staff bookkeeping. */
const SHOWN_STATUSES = new Set(['suspended', 'banned']);

/**
 * The player's own profile. They can change their photo, name, phone and
 * location; email and username are how they sign in, so staff change
 * those. Their full history lives here rather than on Home.
 */
export default async function CustomerProfilePage() {
  const [profile, history] = await Promise.all([
    customerGet<CustomerProfile>('/me/profile'),
    customerGet<MyTransaction[]>('/me/transactions', { limit: 30 }).catch(() => []),
  ]);
  const bonus = Number(profile.bonusBalance) > 0;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3d-white text-[1.75rem] leading-tight">Your profile</h1>

      <ProfileEditor profile={profile} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Figure label="Balance" value={<Money value={profile.balance} />} />
        {bonus && <Figure label="Bonus" value={<Money value={profile.bonusBalance} />} />}
        {SHOWN_STATUSES.has(profile.status) && (
          <Figure
            label="Account"
            value={
              <Badge
                variant={CUSTOMER_STATUS_VARIANT[profile.status] ?? 'outline'}
                className="capitalize"
              >
                {profile.status}
              </Badge>
            }
          />
        )}
      </div>

      <ActivityList title="History" items={history} emptyText="Nothing recorded yet." />

      <section id="notifications" className="game-panel scroll-mt-20 rounded-2xl p-5">
        <h2 className="mb-2 font-semibold">Notifications</h2>
        <NotificationSettings realm="customer" />
      </section>

      <p className="text-muted-foreground text-xs">
        Last signed in {profile.lastLoginAt ? formatDateTime(profile.lastLoginAt) : 'this session'}.
      </p>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="game-panel rounded-2xl p-5">
      <p className="text-muted-foreground text-sm">{label}</p>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
