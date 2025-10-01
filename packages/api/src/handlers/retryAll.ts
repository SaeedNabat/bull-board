import { BullBoardRequest, ControllerHandlerReturnType } from '../../typings/app';
import { BaseAdapter } from '../queueAdapters/base';
import { queueProvider } from '../providers/queue';

async function retryAll(
  req: BullBoardRequest,
  queue: BaseAdapter,
): Promise<ControllerHandlerReturnType> {
  const { queueStatus } = req.params;
  const order = (req.query?.order as 'asc' | 'desc') || 'asc';

  const jobs = await queue.getJobs([queueStatus]);
  
  // Optimize: Extract timestamps once and sort in desired direction
  const jobsWithTimestamps = jobs.map(job => ({
    job,
    timestamp: job.toJSON().timestamp
  }));

  jobsWithTimestamps.sort((a, b) => 
    order === 'asc' 
      ? a.timestamp - b.timestamp 
      : b.timestamp - a.timestamp
  );

  const sortedJobs = jobsWithTimestamps.map(item => item.job);

  // Make batch size configurable via environment variable
  const batchSize = parseInt(process.env.RETRY_BATCH_SIZE || '20', 10);

  const errors: Array<{ jobId: string | number; error: string }> = [];
  let successCount = 0;

  for (let i = 0; i < sortedJobs.length; i += batchSize) {
    const batch = sortedJobs.slice(i, i + batchSize);
    
    // Process batch with error handling for individual jobs
    const results = await Promise.allSettled(
      batch.map(async (job) => {
        try {
          await job.retry(queueStatus);
          return { success: true, jobId: job.toJSON().id };
        } catch (error) {
          return { 
            success: false, 
            jobId: job.toJSON().id, 
            error: error instanceof Error ? error.message : String(error) 
          };
        }
      })
    );

    // Track successes and failures
    results.forEach((result) => {
      if (result.status === 'fulfilled' && result.value.success) {
        successCount++;
      } else if (result.status === 'fulfilled' && !result.value.success) {
        errors.push({ jobId: result.value.jobId, error: result.value.error });
      } else if (result.status === 'rejected') {
        errors.push({ jobId: 'unknown', error: result.reason });
      }
    });
  }

  return { 
    status: 200, 
    body: { 
      total: sortedJobs.length,
      succeeded: successCount,
      failed: errors.length,
      errors: errors.length > 0 ? errors : undefined
    } 
  };
}

export const retryAllHandler = queueProvider(retryAll);
