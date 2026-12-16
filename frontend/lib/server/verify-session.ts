import 'server-only';

import { apiRequest } from '@/lib/api';
import { customerRequest } from '@/lib/customer-api';

/*
 * Session checks for route handlers that write files.
 *
 * Middleware only looks at whether a session cookie is there and not yet
 * expired; it can't check a token's signature. A route that stores a file
 * without ever calling the API would trust that alone, so these ask the
 * API who the caller is, and the API verifies the token for real.
 */

export async function verifiedStaff(): Promise<{ id: string; role: string } | null> {
  try {
    const envelope = await apiRequest<{ id: string; role: string }>('/auth/team/me', {
      redirectOnUnauthorized: false,
    });
    return envelope.data ?? null;
  } catch {
    return null;
  }
}

export async function verifiedCustomer(): Promise<{ id: string } | null> {
  try {
    const envelope = await customerRequest<{ id: string }>('/auth/customer/me', {
      redirectOnUnauthorized: false,
    });
    return envelope.data ?? null;
  } catch {
    return null;
  }
}
