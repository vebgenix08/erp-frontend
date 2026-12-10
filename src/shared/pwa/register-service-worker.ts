import { registerSW } from "virtual:pwa-register";

export type UpdateServiceWorker = ReturnType<typeof registerSW>;

export const registerPwaServiceWorker = registerSW;
