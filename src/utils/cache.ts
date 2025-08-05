import NodeCache from 'node-cache';

const cache = new NodeCache({
  stdTTL: 3600, // Default TTL: 1 hour
  checkperiod: 600, // Check for expired items every 10 minutes
});

export { cache };