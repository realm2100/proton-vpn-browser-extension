import type {CacheWrappedValue} from '../../tools/storage';
import {Storage, storage} from '../../tools/storage';

export enum NotificationType {
	ICON = 0,
	SPLASH = 1,
	BANNER = 2,
	PROMINENT_BANNER = 3,
	NPS_SURVEY = 4,
	IAP_POPUP = 5,
	PAYWALL = 6,
	PADLOCK = 7,
}

export interface Notification {
	NotificationID: string;
	StartTime: number;
	EndTime: number;
	Type: NotificationType;
	Reference?: string;
	Offer: Record<string, unknown>;
}

const storedNotifications = storage.item<CacheWrappedValue<Notification[]>>(
	'notifications',
	Storage.LOCAL,
);

export const clearNotificationsCache = (): Promise<void> =>
	storedNotifications.remove();

export const getNotifications = async (): Promise<Notification[]> => [];

export const getActiveNotifications = async (): Promise<Notification[]> => [];
