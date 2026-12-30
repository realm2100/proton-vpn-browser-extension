'use popup';

/**
 * No-op ServerRotator: removes client-side cooldown delays and upgrade modals
 * when switching between free servers.
 */
export class ServerRotator {
	constructor(
		public quickConnectButtonEl: HTMLButtonElement,
		public modalEl: HTMLDivElement,
		public openModal: () => void,
	) {}

	public async isPending(): Promise<boolean> {
		return false;
	}

	public async startCountdown(_wait?: number): Promise<void> {}

	public async resumeCountdown(): Promise<void> {}

	public async refreshState(_canDisconnectOrCancel: boolean): Promise<void> {}

	public showModal(): void {}
}
