// pm2 start deploy/ecosystem.config.cjs  — keeps Ochenaa running and restarts it if it crashes
module.exports = {
  apps: [{
    name: 'ochena',
    script: 'server.js',
    node_args: '--env-file=.env --max-old-space-size=2048',
    instances: 1,            // chat matching lives in one process
    autorestart: true,
    max_memory_restart: '2G', // Oracle's free server has plenty of memory
    time: true,
  }],
};
