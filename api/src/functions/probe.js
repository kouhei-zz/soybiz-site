const { app } = require('@azure/functions');
const { randomUUID } = require('node:crypto');
app.http('probe', {
  methods: ['GET'], authLevel: 'anonymous', route: 'probe',
  handler: async () => ({
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
    jsonBody: { source: 'azure-functions', utc: new Date().toISOString(), requestId: randomUUID() }
  })
});
