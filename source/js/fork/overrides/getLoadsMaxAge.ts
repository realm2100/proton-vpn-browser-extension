import {getLogicalLoadsRefreshInterval} from '../../intervals';
import {getElapsedMillisecondsSinceLastActivity} from '../../tools/activity';
import {milliSeconds} from '../../tools/milliSeconds';

/**
 * Shorter active load cache TTL: getLoads.ts subtracts 1 minute from this value,
 * so returning 2 minutes yields an effective 60-second cache on normal opens
 * instead of bypassing the cache on every popup open.
 */
export const getLoadsMaxAge = async () => {
	const baseInterval = getLogicalLoadsRefreshInterval();
	const idleDuration = await getElapsedMillisecondsSinceLastActivity();

	if (idleDuration < milliSeconds.fromHours(3)) {
		return Math.min(milliSeconds.fromMinutes(2), baseInterval / 2);
	}

	if (idleDuration < milliSeconds.fromHours(24)) {
		return baseInterval;
	}

	return baseInterval * 2;
};
