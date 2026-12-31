/** The old «بستان العادات» screen (`/garden`): the garden lives in «عاداتي › سجلّي» only (owner round 10). Kept for older links. */

import React from 'react';
import { Redirect } from 'expo-router';

export default function GardenRedirect() {
  return <Redirect href="/habits?tab=record" />;
}
