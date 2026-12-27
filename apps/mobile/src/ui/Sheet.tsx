import React from 'react';
import { BaseSheet, type SheetProps } from './BaseSheet';
import { ConfirmHost } from './Confirm';
import { ToastHost } from './Toast';

export type { SheetProps };

/** Bottom sheet used for every dialog in the app. Messages and confirmations raised while it is open appear above it. */
export const Sheet = (props: SheetProps) => <BaseSheet {...props} overlay={<><ConfirmHost /><ToastHost /></>} />;
