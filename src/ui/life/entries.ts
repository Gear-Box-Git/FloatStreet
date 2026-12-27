import { Registry } from '@/core/registry';
import type { View } from '../extend';

/** More buttons for the row at the foot of the harbour map, beside the switch between picture and chart. */
export const harbourEntries = new Registry<{ id: string; view: View }>('harbourEntries');
