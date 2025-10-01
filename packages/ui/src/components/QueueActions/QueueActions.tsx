import { STATUSES } from '@bull-board/api/constants/statuses';
import type { AppQueue, JobCleanStatus, JobRetryStatus, Status } from '@bull-board/api/typings/app';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QueueActions as QueueActionsType } from '../../../typings/app';
import { Button } from '../Button/Button';
import { PromoteIcon } from '../Icons/Promote';
import { RetryIcon } from '../Icons/Retry';
import { TrashIcon } from '../Icons/Trash';
import s from './QueueActions.module.css';
import { Root as DialogRoot, Content as DialogContent, Overlay as DialogOverlay, Title as DialogTitle, Portal as DialogPortal } from '@radix-ui/react-alert-dialog';
import modalStyles from '../Modal/Modal.module.css';

interface QueueActionProps {
  queue: AppQueue;
  actions: QueueActionsType;
  status: Status;
  allowRetries: boolean;
}

const ACTIONABLE_STATUSES = [STATUSES.failed, STATUSES.delayed, STATUSES.completed] as const;

const isStatusActionable = (status: any): boolean => ACTIONABLE_STATUSES.includes(status);

function isCleanAllStatus(status: any): status is JobCleanStatus {
  return [STATUSES.failed, STATUSES.delayed, STATUSES.completed].includes(status);
}

function isRetryAllStatus(status: any): status is JobRetryStatus {
  return [STATUSES.failed, STATUSES.completed].includes(status);
}

function isPromoteAllStatus(status: any): status is JobRetryStatus {
  return [STATUSES.delayed].includes(status);
}

export const QueueActions = ({ status, actions, queue, allowRetries }: QueueActionProps) => {
  const { t } = useTranslation();
  const [retryOpen, setRetryOpen] = useState(false);
  const [retryOrder, setRetryOrder] = useState<'asc' | 'desc'>('asc');
  const [isRetrying, setIsRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canRetry = isRetryAllStatus(status) && allowRetries;

  const openRetryModal = () => {
    setRetryOpen(true);
    setError(null);
  };
  
  const closeRetryModal = () => {
    if (!isRetrying) {
      setRetryOpen(false);
      setError(null);
    }
  };

  const handleRetryConfirm = async () => {
    setIsRetrying(true);
    setError(null);
    
    try {
      await actions.retryAll(queue.name, status as JobRetryStatus, retryOrder)();
      closeRetryModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to retry jobs');
    } finally {
      setIsRetrying(false);
    }
  };

  if (!isStatusActionable(status)) {
    return null;
  }

  return (
    <>
      <ul className={s.queueActions}>
        {canRetry && (
          <li>
            <Button onClick={openRetryModal} className={s.button}>
              <RetryIcon />
              {t('QUEUE.ACTIONS.RETRY_ALL')}
            </Button>
          </li>
        )}
        {isPromoteAllStatus(status) && (
          <li>
            <Button onClick={actions.promoteAll(queue.name)} className={s.button}>
              <PromoteIcon />
              {t('QUEUE.ACTIONS.PROMOTE_ALL')}
            </Button>
          </li>
        )}
        {isCleanAllStatus(status) && (
          <li>
            <Button onClick={actions.cleanAll(queue.name, status)} className={s.button}>
              <TrashIcon />
              {t('QUEUE.ACTIONS.CLEAN_ALL')}
            </Button>
          </li>
        )}
      </ul>

      {canRetry && retryOpen && (
        <DialogRoot open={retryOpen} onOpenChange={(o) => !o && closeRetryModal()}>
          <DialogPortal>
            <DialogOverlay className={modalStyles.overlay} />
            <DialogContent className={modalStyles.contentWrapper}>
              <div className={`${modalStyles.content} ${s.retryDialog}`}>
                <DialogTitle asChild>
                  <h3>{t('QUEUE.ACTIONS.RETRY_ALL')}</h3>
                </DialogTitle>
                <div className={s.retryDialogBody}>
                  <label className={s.retryRadioLabel}>
                    <input
                      type="radio"
                      name="retry-order"
                      value="asc"
                      checked={retryOrder === 'asc'}
                      onChange={() => setRetryOrder('asc')}
                      disabled={isRetrying}
                    />{' '}
                    {t('Oldest to newest')}
                  </label>
                  <label className={s.retryRadioLabel}>
                    <input
                      type="radio"
                      name="retry-order"
                      value="desc"
                      checked={retryOrder === 'desc'}
                      onChange={() => setRetryOrder('desc')}
                      disabled={isRetrying}
                    />{' '}
                    {t('Newest to oldest')}
                  </label>
                  {error && (
                    <div style={{ color: 'var(--status-failed-color)', marginTop: '0.5rem' }}>
                      {error}
                    </div>
                  )}
                </div>
                <div className={modalStyles.actions}>
                  <Button 
                    theme="primary" 
                    onClick={handleRetryConfirm}
                    disabled={isRetrying}
                  >
                    {isRetrying ? t('Processing...') : t('CONFIRM.CONFIRM_BTN')}
                  </Button>
                  <Button 
                    theme="basic" 
                    onClick={closeRetryModal}
                    disabled={isRetrying}
                  >
                    {t('CONFIRM.CANCEL_BTN')}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </DialogPortal>
        </DialogRoot>
      )}
    </>
  );
};
