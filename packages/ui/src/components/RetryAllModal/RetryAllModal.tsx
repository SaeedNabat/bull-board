import type { JobRetryStatus } from '@bull-board/api/typings/app';
import React, { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../Button/Button';
import { InputField } from '../Form/InputField/InputField';
import { SelectField } from '../Form/SelectField/SelectField';
import { Modal } from '../Modal/Modal';

export interface RetryAllModalProps {
  open: boolean;
  queueName: string;
  status: JobRetryStatus;
  onClose(): void;
  onConfirm(params: RetryAllParams): void;
}

export interface RetryAllParams {
  order: 'asc' | 'desc';
  startDate?: string;
  endDate?: string;
}

export const RetryAllModal = ({ open, onClose, status, onConfirm }: RetryAllModalProps) => {
  const { t } = useTranslation();
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const handleSubmit = (evt: FormEvent) => {
    evt.preventDefault();
    
    const params: RetryAllParams = {
      order,
      ...(startDate && { startDate }),
      ...(endDate && { endDate }),
    };

    onConfirm(params);
    onClose();
  };

  const handleClose = () => {
    // Reset form
    setOrder('asc');
    setStartDate('');
    setEndDate('');
    onClose();
  };

  return (
    <Modal
      width="small"
      open={open}
      onClose={handleClose}
      title={t('RETRY_ALL.TITLE', { status })}
      actionButton={
        <Button type="submit" theme="primary" form="retry-all-form">
          {t('RETRY_ALL.CONFIRM')}
        </Button>
      }
    >
      <form id="retry-all-form" onSubmit={handleSubmit}>
        <SelectField
          label={t('RETRY_ALL.ORDER')}
          id="retry-order"
          options={[
            { text: t('RETRY_ALL.ORDER_ASC'), value: 'asc' },
            { text: t('RETRY_ALL.ORDER_DESC'), value: 'desc' },
          ]}
          name="order"
          value={order}
          onChange={(event) => setOrder(event.target.value as 'asc' | 'desc')}
        />
        <InputField
          label={t('RETRY_ALL.START_DATE')}
          id="start-date"
          name="startDate"
          type="datetime-local"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <InputField
          label={t('RETRY_ALL.END_DATE')}
          id="end-date"
          name="endDate"
          type="datetime-local"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
      </form>
    </Modal>
  );
};
