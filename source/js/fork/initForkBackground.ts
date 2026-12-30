'use background';
import {initAutoHop} from './autoHop';
import {initKillSwitch} from './killSwitch';

export const initForkBackground = (): void => {
	initKillSwitch();
	initAutoHop();
};
