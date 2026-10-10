import { graphqlClient } from "../api/graphql-client";

export interface PushNotificationStatus {
  configured: boolean;
  subscribed: boolean;
  deviceCount: number;
  publicKey?: string | null;
}

interface PushSubscriptionPayload {
  endpoint: string;
  expirationTime?: string;
  keys: { p256dh: string; auth: string };
}

const statusFields = "configured subscribed deviceCount publicKey";

export async function getPushNotificationStatus() {
  return (
    await graphqlClient<{ pushNotificationStatus: PushNotificationStatus }>(
      `query PushNotificationStatus { pushNotificationStatus { ${statusFields} } }`,
      undefined,
      undefined,
      { cacheTimeMs: 0 },
    )
  ).pushNotificationStatus;
}

export async function registerPushSubscription(input: PushSubscriptionPayload) {
  return (
    await graphqlClient<
      { registerPushSubscription: PushNotificationStatus },
      { input: PushSubscriptionPayload }
    >(
      `mutation RegisterPushSubscription($input: RegisterPushSubscriptionInput!) { registerPushSubscription(input: $input) { ${statusFields} } }`,
      { input },
    )
  ).registerPushSubscription;
}

export async function removePushSubscription(endpoint: string) {
  return (
    await graphqlClient<{ removePushSubscription: PushNotificationStatus }, { endpoint: string }>(
      `mutation RemovePushSubscription($endpoint: String!) { removePushSubscription(endpoint: $endpoint) { ${statusFields} } }`,
      { endpoint },
    )
  ).removePushSubscription;
}

export async function sendTestPushNotification(endpoint: string) {
  return (
    await graphqlClient<
      { sendTestPushNotification: { delivered: number; failed: number; removed: number } },
      { endpoint: string }
    >(
      `mutation SendTestPushNotification($endpoint: String!) { sendTestPushNotification(endpoint: $endpoint) { delivered failed removed } }`,
      { endpoint },
    )
  ).sendTestPushNotification;
}
