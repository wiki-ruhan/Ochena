// pm2 start deploy/ecosystem.config.cjs   (for a VPS) — keeps Ochena running and restarts it if it crashes
module.exports = {
  apps: [{ name: 'ochena', script: 'server.js', node_args: '--env-file=.env', instances: 1, autorestart: true, max_memory_restart: '400M' }],
};
