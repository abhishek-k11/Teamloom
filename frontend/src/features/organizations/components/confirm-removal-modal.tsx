'use client';

import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

interface Removal {
  kind: 'member' | 'invite';
  id: string;
  name: string;
}

interface ConfirmRemovalModalProps {
  removal: Removal | null;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmRemovalModal({ removal, loading, onClose, onConfirm }: ConfirmRemovalModalProps) {
  // Keeps the text in place while the dialog closes
  const [shown, setShown] = useState(removal);
  useEffect(() => {
    if (removal) setShown(removal);
  }, [removal]);

  const isMember = shown?.kind === 'member';

  return (
    <Modal
      isOpen={!!removal}
      onClose={onClose}
      size="sm"
      title={isMember ? 'Remove member' : 'Cancel invitation'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Keep
          </Button>
          <Button variant="danger" loading={loading} onClick={onConfirm}>
            {isMember ? 'Remove member' : 'Cancel invitation'}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-neutral-600">
        {isMember ? (
          <>
            <strong className="text-neutral-900">{shown?.name}</strong> will lose access to this workspace
            right away. Their work stays, and tasks assigned to them become unassigned.
          </>
        ) : (
          <>
            The invitation for <strong className="text-neutral-900">{shown?.name}</strong> will stop working.
          </>
        )}
      </p>
    </Modal>
  );
}
