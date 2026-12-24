import { requireNativeModule } from 'expo'

export const snapshotSaver = requireNativeModule<{ save(viewTag: number): Promise<void> }>('SnapshotSaver')
