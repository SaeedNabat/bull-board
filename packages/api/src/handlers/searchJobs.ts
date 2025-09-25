import {
  BullBoardRequest,
  ControllerHandlerReturnType,
  QueueJob,
  Status,
  JobStatus,
} from '../../typings/app';
import { BaseAdapter } from '../queueAdapters/base';
import { formatJob } from './queues';

interface SearchableJobData {
  id: string | number | null | undefined;
  name: string;
  data: any;
  opts: any;
  returnValue: any;
  failedReason: string;
}

function isJobDataMatch(job: SearchableJobData, searchQuery: string): boolean {
  const query = searchQuery.toLowerCase();

  if (job.id && job.id.toString().toLowerCase().includes(query)) {
    return true;
  }

  if (job.name && job.name.toLowerCase().includes(query)) {
    return true;
  }

  try {
    const dataString = JSON.stringify(job.data).toLowerCase();
    if (dataString.includes(query)) {
      return true;
    }
  } catch {}

  try {
    const optsString = JSON.stringify(job.opts).toLowerCase();
    if (optsString.includes(query)) {
      return true;
    }
  } catch {}

  try {
    if (job.returnValue) {
      const returnValueString = JSON.stringify(job.returnValue).toLowerCase();
      if (returnValueString.includes(query)) {
        return true;
      }
    }
  } catch {}

  if (job.failedReason && job.failedReason.toLowerCase().includes(query)) {
    return true;
  }

  return false;
}

export async function searchJobsHandler({
  queues,
  query,
  params,
}: BullBoardRequest): Promise<ControllerHandlerReturnType> {
  const { queueName, status: statusParam, searchQuery } = params;
  const page = parseInt(query.page as string) || 1;
  const jobsPerPage = parseInt(query.jobsPerPage as string) || 10;

  if (!searchQuery || typeof searchQuery !== 'string') {
    return {
      body: {
        queues: [],
        pagination: {
          pageCount: 0,
          range: { start: 0, end: 0 },
          start: 0,
          end: 0,
        },
      },
    };
  }

  const queue = queues.get(queueName);
  if (!queue) {
    return {
      body: {
        queues: [],
        pagination: {
          pageCount: 0,
          range: { start: 0, end: 0 },
          start: 0,
          end: 0,
        },
      },
    };
  }

  const status = statusParam as Status;
  const counts = await queue.getJobCounts();

  const jobStatuses: JobStatus[] = queue.getJobStatuses();

  let jobs: QueueJob[] = [];
  if (status === 'latest') {
    for (const jobStatus of jobStatuses) {
      const endIdx = Math.max(0, (counts as Record<Status, number>)[jobStatus] - 1);
      const statusJobs = await queue.getJobs([jobStatus], 0, endIdx);
      jobs.push(...statusJobs);
    }
  } else {
    const endIdx = Math.max(0, (counts as Record<Status, number>)[status] - 1);
    jobs = await queue.getJobs([status as JobStatus], 0, endIdx);
  }

  const filteredJobs = jobs.filter((job) => {
    const jobProps = job.toJSON();
    const searchableJob: SearchableJobData = {
      id: jobProps.id,
      name: jobProps.name,
      data: jobProps.data,
      opts: jobProps.opts,
      returnValue: jobProps.returnvalue,
      failedReason: jobProps.failedReason,
    };

    return isJobDataMatch(searchableJob, searchQuery);
  });

  const totalJobs = filteredJobs.length;
  const pageCount = Math.ceil(totalJobs / jobsPerPage) || 1;
  const start = (page - 1) * jobsPerPage;
  const end = Math.min(start + jobsPerPage, totalJobs);
  const paginatedJobs = filteredJobs.slice(start, end);

  const formattedJobs = paginatedJobs.map((job) => formatJob(job, queue as BaseAdapter));

  return {
    body: {
      queues: [
        {
          name: queueName,
          displayName: (queue as BaseAdapter).getDisplayName() || undefined,
          description: (queue as BaseAdapter).getDescription() || undefined,
          counts: counts as Record<Status, number>,
          jobs: formattedJobs,
          statuses: (queue as BaseAdapter).getStatuses(),
          pagination: {
            pageCount,
            range: { start, end: end - 1 },
          },
          readOnlyMode: (queue as BaseAdapter).readOnlyMode,
          allowRetries: (queue as BaseAdapter).allowRetries,
          allowCompletedRetries: (queue as BaseAdapter).allowCompletedRetries,
          isPaused: await queue.isPaused(),
          type: (queue as BaseAdapter).type,
          delimiter: (queue as BaseAdapter).delimiter,
        },
      ],
    },
  };
}
