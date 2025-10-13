import { BullBoardRequest, ControllerHandlerReturnType } from '../../typings/app';
import { BaseAdapter } from '../queueAdapters/base';
import { queueProvider } from '../providers/queue';

const DEFAULT_BATCH_SIZE = 100; // Number of jobs to process in each batch

/**
 * Processes an array of items in batches with sequential processing
 */
async function processInBatches<T, R>(
  items: T[],
  batchSize: number,
  processItem: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    for (const item of batch) {
      const result = await processItem(item);
      results.push(result);
    }
  }
  
  return results;
}

async function retryAll(
  req: BullBoardRequest,
  queue: BaseAdapter
): Promise<ControllerHandlerReturnType> {
  const { queueStatus } = req.params;
  const { 
    order = 'asc', 
    startDate, 
    endDate,
    batchSize = DEFAULT_BATCH_SIZE 
  } = req.body || {};

  // Get all job IDs first to avoid loading all job data at once
  const jobCounts = await queue.getJobCounts();
  const totalJobs = jobCounts[queueStatus as keyof typeof jobCounts] || 0;
  
  if (totalJobs === 0) {
    return { status: 200, body: { message: 'No jobs to retry', retriedCount: 0 } };
  }

  // Process jobs in batches
  let processedCount = 0;
  let currentPage = 0;
  const pageSize = Math.min(batchSize, 1000); // Limit page size to prevent memory issues
  let hasMoreJobs = true;

  while (hasMoreJobs) {
    // Get a page of jobs
    const jobs = await queue.getJobs(
      [queueStatus],
      currentPage * pageSize,
      (currentPage + 1) * pageSize - 1
    );

    if (!jobs || jobs.length === 0) {
      hasMoreJobs = false;
      continue;
    }

    // Filter by date range if provided
    let filteredJobs = jobs;
    if (startDate || endDate) {
      const startTimestamp = startDate ? new Date(startDate).getTime() : 0;
      const endTimestamp = endDate ? new Date(endDate).getTime() : Infinity;

      filteredJobs = jobs.filter((job) => {
        const jobJson = job.toJSON();
        const jobTimestamp = jobJson.timestamp || 0;
        return jobTimestamp >= startTimestamp && jobTimestamp <= endTimestamp;
      });
    }

    // Sort by timestamp based on order
    filteredJobs.sort((a, b) => {
      const aTimestamp = a.toJSON().timestamp || 0;
      const bTimestamp = b.toJSON().timestamp || 0;
      return order === 'asc' ? aTimestamp - bTimestamp : bTimestamp - aTimestamp;
    });

    // Process the current batch of jobs sequentially
    for (const job of filteredJobs) {
      const jobId = job.toJSON().id ?? '(unknown)';
      try {
        await job.retry(queueStatus);
        processedCount++;
      } catch (error) {
        console.error(`Failed to retry job ${jobId}:`, error);
        // Continue with the next job even if one fails
      }
    }

    currentPage++;
    
    // Stop if we've processed all jobs or if we got fewer jobs than requested
    if (jobs.length < pageSize) {
      hasMoreJobs = false;
    }
  }

  return { 
    status: 200, 
    body: { 
      message: `Successfully retried ${processedCount} jobs`,
      retriedCount: processedCount
    } 
  };
}

export const retryAllHandler = queueProvider(retryAll);