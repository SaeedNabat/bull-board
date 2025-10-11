import { BullBoardRequest, ControllerHandlerReturnType } from '../../typings/app';
import { BaseAdapter } from '../queueAdapters/base';
import { queueProvider } from '../providers/queue';

async function retryAll(
  req: BullBoardRequest,
  queue: BaseAdapter,
): Promise<ControllerHandlerReturnType> {
  const { queueStatus } = req.params;
  const { order = 'asc', startDate, endDate } = req.body || {};

  let jobs = await queue.getJobs([queueStatus]);

  // Filter by date range if provided
  if (startDate || endDate) {
    const startTimestamp = startDate ? new Date(startDate).getTime() : 0;
    const endTimestamp = endDate ? new Date(endDate).getTime() : Infinity;

    jobs = jobs.filter((job) => {
      const jobJson = job.toJSON();
      const jobTimestamp = jobJson.timestamp || 0;
      return jobTimestamp >= startTimestamp && jobTimestamp <= endTimestamp;
    });
  }

  // Sort by timestamp based on order
  jobs.sort((a, b) => {
    const aTimestamp = a.toJSON().timestamp || 0;
    const bTimestamp = b.toJSON().timestamp || 0;
    return order === 'asc' ? aTimestamp - bTimestamp : bTimestamp - aTimestamp;
  });

  // Retry jobs in order
  for (const job of jobs) {
    await job.retry(queueStatus);
  }

  return { status: 200, body: {} };
}

export const retryAllHandler = queueProvider(retryAll);
